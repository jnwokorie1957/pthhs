import {createHash} from 'node:crypto';
import {getFirestore, type Transaction} from 'firebase-admin/firestore';
import {kmsDocumentCipher, type DocumentCipher, type DocumentEnvelope} from '../workforce/documentEncryption.js';
import {WorkforceError,parseGrant,requirePermission,validId,type Permission} from '../workforce/policy.js';
import {matches, parse835, type Filter, type Payment} from './parse.js';

const chunkSize=384*1024;
export const pageSize=25;
export function importKey(payments:Payment[]){
  const keys=payments.map(p=>p.fingerprint).sort();
  if(new Set(keys).size!==keys.length)throw new WorkforceError(409,'overlapping_remittance');
  return createHash('sha256').update(keys.join('|')).digest('hex');
}
export function reviewPage(payments:Payment[],filter:Filter,page:number,selected:number){
  const payment=payments[selected];if(!payment)throw new WorkforceError(400,'invalid_payment');
  const claims=payment.claims.filter(c=>matches(c,filter));
  const start=page*pageSize;
  return {
    payments:payments.map(({payer,payee,trace,date,amount,direction,method,claims})=>({payer,payee,trace,date,amount,direction,method,claims:claims.length})),
    counts:{all:payment.claims.length,paid:payment.claims.filter(c=>matches(c,'paid')).length,adjusted:payment.claims.filter(c=>matches(c,'adjusted')).length,denied:payment.claims.filter(c=>matches(c,'denied')).length},
    claims:claims.slice(start,start+pageSize),total:claims.length,page,pageSize,providerAdjustments:payment.providerAdjustments
  };
}
export class RemittanceStore{
  constructor(private db=getFirestore(),private cipher:()=>DocumentCipher=kmsDocumentCipher){}
  private office(id:string){return this.db.collection('workforceRemittanceOffices').doc(id);}
  private async authorize(tx:Transaction,uid:string,office:string,action:Permission){
    const staff=await tx.get(this.db.collection('workforceStaff').doc(uid));
    if(!staff.exists)throw new WorkforceError(403,'workforce_forbidden');
    const actor={uid,grant:parseGrant(staff.data())};
    requirePermission(actor,'remittances.read',office);
    if(action!=='remittances.read')requirePermission(actor,action,office);
  }
  private audit(tx:Transaction,actor:string,office:string,action:string,target:string){
    tx.create(this.db.collection('workforceAudit').doc(),{actor,office,action,target,at:new Date().toISOString()});
  }
  async save(uid:string,office:string,raw:string){
    const payments=parse835(raw),id=importKey(payments),base=this.office(office),ref=base.collection('remittanceImports').doc(id);
    const context='hha-835/'+office+'/'+id;
    const encrypted=await this.cipher().encrypt(Buffer.from(raw,'utf8'),context);
    const markerRefs=payments.map(p=>base.collection('remittanceTransactionKeys').doc(p.fingerprint));
    return this.db.runTransaction(async tx=>{
      await this.authorize(tx,uid,office,'remittances.import');
      const [existing,...markers]=await tx.getAll(ref,...markerRefs);
      if(existing!.exists){this.audit(tx,uid,office,'remittance_duplicate',id);return {id,duplicate:true};}
      if(markers.some(marker=>marker.exists))throw new WorkforceError(409,'overlapping_remittance');
      const parts=Math.ceil(encrypted.bytes.length/chunkSize),at=new Date().toISOString();
      tx.create(ref,{at,importedBy:uid,payments:payments.length,claims:payments.reduce((n,p)=>n+p.claims.length,0),parts,envelope:encrypted.envelope});
      for(let i=0;i<parts;i++)tx.create(ref.collection('remittancePayloadParts').doc(String(i)),{ciphertext:encrypted.bytes.subarray(i*chunkSize,(i+1)*chunkSize)});
      for(const marker of markerRefs)tx.create(marker,{importId:id});
      this.audit(tx,uid,office,'remittance_import',id);
      return {id,duplicate:false};
    });
  }
  async list(uid:string,office:string,after:string){
    const collection=this.office(office).collection('remittanceImports');
    return this.db.runTransaction(async tx=>{
      await this.authorize(tx,uid,office,'remittances.read');
      let query=collection.orderBy('at','desc').limit(21);
      if(after){
        const cursor=await tx.get(collection.doc(after));
        if(!cursor.exists)throw new WorkforceError(400,'invalid_cursor');
        query=query.startAfter(cursor);
      }
      const result=await tx.get(query),items=result.docs.slice(0,20).map(d=>({id:d.id,at:d.get('at'),claims:d.get('claims'),payments:d.get('payments')}));
      this.audit(tx,uid,office,'remittance_list',office);
      return {items,next:result.size>20?items[19]!.id:null};
    });
  }
  async review(uid:string,office:string,id:string,filter:Filter,page:number,selected:number){
    const ref=this.office(office).collection('remittanceImports').doc(id);
    const stored=await this.db.runTransaction(async tx=>{
      await this.authorize(tx,uid,office,'remittances.read');
      const doc=await tx.get(ref);if(!doc.exists)throw new WorkforceError(404,'remittance_not_found');
      const count=doc.get('parts');if(!Number.isInteger(count)||count<1||count>12)throw new WorkforceError(503,'remittance_unavailable');
      const docs=await tx.getAll(...Array.from({length:count},(_,i)=>ref.collection('remittancePayloadParts').doc(String(i))));
      return {bytes:Buffer.concat(docs.map(chunk=>chunk.get('ciphertext') as Buffer)),envelope:doc.get('envelope') as DocumentEnvelope};
    });
    const raw=await this.cipher().decrypt(stored.bytes,stored.envelope,'hha-835/'+office+'/'+id);
    let result;
    try{result=reviewPage(parse835(raw.toString('utf8')),filter,page,selected);}finally{raw.fill(0);}
    await this.db.runTransaction(async tx=>{await this.authorize(tx,uid,office,'remittances.read');this.audit(tx,uid,office,'remittance_review',id);});
    return result;
  }
}
export async function remittanceRoute(path:string,req:{method:string;is(type:string):unknown;rawBody:Buffer;body?:any},uid:string){
  const body=req.body;
  if(req.method!=='POST'||!req.is('application/json')||!body||typeof body!=='object'||Array.isArray(body)||!validId(body.office))throw new WorkforceError(400,'invalid_request');
  const only=(keys:string[])=>Object.keys(body).every(k=>keys.includes(k));
  const db=getFirestore(),staff=await db.collection('workforceStaff').doc(uid).get();
  if(!staff.exists)throw new WorkforceError(403,'workforce_forbidden');
  const actor={uid,grant:parseGrant(staff.data())};requirePermission(actor,'remittances.read',body.office);
  const store=new RemittanceStore(db);
  if(path==='/staff/remittances/import'){
    requirePermission(actor,'remittances.import',body.office);
    if(!only(['office','edi'])||typeof body.edi!=='string'||req.rawBody.length>8*1024*1024)throw new WorkforceError(400,'invalid_request');
    return store.save(uid,body.office,body.edi);
  }
  if(req.rawBody.length>2048)throw new WorkforceError(400,'invalid_request');
  if(path==='/staff/remittances/list'&&only(['office','after'])&&(!body.after||/^[a-f0-9]{64}$/.test(body.after)))return store.list(uid,body.office,body.after||'');
  if(path==='/staff/remittances/review'&&only(['office','id','filter','page','selected'])&&typeof body.id==='string'&&/^[a-f0-9]{64}$/.test(body.id)&&
    ['all','paid','adjusted','denied'].includes(body.filter)&&Number.isSafeInteger(body.page)&&body.page>=0&&Number.isSafeInteger(body.selected)&&body.selected>=0)return store.review(uid,body.office,body.id,body.filter,body.page,body.selected);
  throw new WorkforceError(400,'invalid_request');
}
