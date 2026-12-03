import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import type {Firestore} from 'firebase-admin/firestore';
import {EnvelopeDocumentCipher} from '../workforce/documentEncryption.js';
import {RemittanceStore} from './store.js';

type Row=Record<string,any>;
class Ref {
  constructor(readonly path:string){}
  doc(id=randomUUID() as string){return new Ref(this.path+'/'+id);}
  collection(id:string){return this.doc(id);}
  orderBy(){return this;}
  limit(){return this;}
}
function fixture(){
  const rows=new Map<string,Row>();
  const snapshot=(ref:Ref)=>({id:ref.path.split('/').pop()!,exists:rows.has(ref.path),data:()=>rows.get(ref.path),get:(key:string)=>rows.get(ref.path)?.[key]});
  const db={collection:(path:string)=>new Ref(path),async runTransaction<T>(fn:(tx:unknown)=>Promise<T>){
    const writes=new Map<string,Row>();
    const result=await fn({get:async(ref:Ref)=>{
      if(ref.path.endsWith('/remittanceImports')){
        const docs=[...rows.keys()].filter(k=>k.startsWith(ref.path+'/')&&!k.slice(ref.path.length+1).includes('/')).map(k=>snapshot(new Ref(k)));
        return {docs,size:docs.length};
      }
      return snapshot(ref);
    },getAll:async(...refs:Ref[])=>refs.map(snapshot),create:(ref:Ref,row:Row)=>{
      assert(!rows.has(ref.path)&&!writes.has(ref.path));writes.set(ref.path,row);
    }});
    for(const [k,v] of writes)rows.set(k,v);
    return result;
  }};
  rows.set('workforceStaff/finance',{active:true,role:'office',offices:['houston'],permissions:['remittances.read','remittances.import']});
  rows.set('workforceStaff/reader',{active:true,role:'office',offices:['houston'],permissions:['remittances.read']});
  const cipher=new EnvelopeDocumentCipher('test-key',{wrap:async key=>Buffer.from(key),unwrap:async key=>Buffer.from(key)});
  return {rows,store:new RemittanceStore(db as unknown as Firestore,()=>cipher)};
}
const edi=readFileSync(new URL('../../test-fixtures/synthetic-hha-export.835',import.meta.url),'utf8').trim();
test('encrypted office-scoped library, repeat imports, overlapping files and audited reads',async()=>{
 process.env.WORKFORCE_STAFF_LATER_MODULES_APPROVED='remittances';
 const {store,rows}=fixture();
 const saved=await store.save('finance','houston',edi);
 const repeat=await store.save('finance','houston',edi.replaceAll('000000001','000000002'));
 assert.deepEqual(repeat,{id:saved.id,duplicate:true});
 const mixed=edi+'\n'+edi.replace('DEMO-1203','DEMO-OTHER');
 await assert.rejects(store.save('finance','houston',mixed),/overlapping_remittance/);
 const raw=[...rows.entries()].filter(([k])=>k.includes('/remittancePayloadParts/'));
 assert.equal(raw.length,1);assert(!Buffer.from(raw[0]![1].ciphertext).includes('DEMO-1001'));
 assert(!JSON.stringify([...rows.values()]).includes('Lone Star Example'));
 const list=await store.list('reader','houston','');assert.equal(list.items.length,1);assert.equal(list.items[0]!.id,saved.id);
 const detail=await store.review('reader','houston',saved.id,'denied',0,0);
 assert.equal(detail.claims[0]!.reference,'DEMO-1003');assert.equal(detail.payments[0]!.amount,42000);
 assert(!JSON.stringify(detail).includes('NM1*'));assert(!JSON.stringify(detail).includes('EXAMPLE*TWO'));
 await assert.rejects(store.save('reader','houston',edi),/workforce_forbidden/);
 await assert.rejects(store.review('reader','other',saved.id,'all',0,0),/workforce_forbidden/);
 const log=[...rows].filter(([k])=>k.startsWith('workforceAudit/')).map(([,v])=>v);
 assert(log.some(v=>v.action==='remittance_import'&&v.actor==='finance'&&v.office==='houston'&&v.at));
 assert(log.some(v=>v.action==='remittance_review'&&v.actor==='reader'&&v.target===saved.id));
 process.env.WORKFORCE_STAFF_LATER_MODULES_APPROVED='';
 await assert.rejects(store.review('reader','houston',saved.id,'all',0,0),/staff_phase_pending/);
});
