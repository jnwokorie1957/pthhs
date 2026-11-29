import {getFirestore,type Firestore} from 'firebase-admin/firestore';
import {randomUUID} from 'node:crypto';
import {CommunicationsError,identifier,type Entity} from './models.js';

export interface Page<T>{items:T[];next:string|null}
export interface Transaction {get<T>(collection:string,id:string):Promise<T|null>;put(collection:string,id:string,value:unknown):void}
export interface Store {
  get<T>(office:string,collection:string,id:string):Promise<T|null>;
  page<T>(office:string,collection:string,after?:string,limit?:number):Promise<Page<T>>;
  transaction<T>(office:string,action:(tx:Transaction)=>Promise<T>):Promise<T>;
}
function collectionName(value:string){if(!/^[a-zA-Z][a-zA-Z0-9_]{0,90}$/.test(value))throw new CommunicationsError('invalid_communications_collection');return value}
export function audit(tx:Transaction,actor:string,action:string,target:string,at:string){const id=randomUUID();tx.put('audit',id,{id,actor,action,target,at})}
export function changed<T extends Entity>(prior:T|null,expected:number,next:T):T{if((prior?.revision??0)!==expected)throw new CommunicationsError('communications_revision_conflict',409);return {...next,revision:expected+1}}
export class FirestoreCommunicationsStore implements Store {
 constructor(private db:Firestore=getFirestore(),private guard=true){}
 private rows(office:string,collection:string){return this.db.collection('communicationsOffices').doc(identifier(office)).collection(collectionName(collection))}
 async get<T>(office:string,collection:string,id:string){const row=await this.rows(office,collection).doc(identifier(id)).get();return row.exists?row.data() as T:null}
 async page<T>(office:string,collection:string,after?:string,limit=40){if(!Number.isInteger(limit)||limit<1||limit>100)throw new CommunicationsError('invalid_communications_page');let q=this.rows(office,collection).orderBy('__name__').limit(limit+1);if(after)q=q.startAfter(identifier(after));const rows=(await q.get()).docs;return {items:rows.slice(0,limit).map(row=>row.data() as T),next:rows.length>limit?rows[limit-1]!.id:null}}
 async transaction<T>(office:string,action:(tx:Transaction)=>Promise<T>){identifier(office);return this.db.runTransaction(async transaction=>{
  if(this.guard){const current=(await transaction.get(this.db.collection('workspaceSettings').doc('owner'))).data();if(current?.officeId!==office)throw new CommunicationsError('communications_office_changed',409)}
  return action({get:async<T>(collection:string,id:string)=>{const row=await transaction.get(this.rows(office,collection).doc(identifier(id)));return row.exists?row.data() as T:null},put:(collection,id,value)=>{if(Buffer.byteLength(JSON.stringify(value))>200000)throw new CommunicationsError('communications_record_too_large');transaction.set(this.rows(office,collection).doc(identifier(id)),value as Record<string,unknown>)}});
 })}
}

/** Serial transactions and rollback are used by the synthetic harness and contract tests. */
export class MemoryCommunicationsStore implements Store {
 rows=new Map<string,unknown>();private tail:Promise<unknown>=Promise.resolve();
 private key(office:string,collection:string,id:string){return [identifier(office),collectionName(collection),identifier(id)].join('/')}
 async get<T>(office:string,collection:string,id:string){return structuredClone(this.rows.get(this.key(office,collection,id))??null) as T|null}
 async page<T>(office:string,collection:string,after?:string,limit=40){const prefix=identifier(office)+'/'+collectionName(collection)+'/',keys=[...this.rows.keys()].filter(key=>key.startsWith(prefix)&&(!after||key.slice(prefix.length)>identifier(after))).sort();return {items:keys.slice(0,limit).map(key=>structuredClone(this.rows.get(key)) as T),next:keys.length>limit?keys[limit-1]!.slice(prefix.length):null}}
 async transaction<T>(office:string,action:(tx:Transaction)=>Promise<T>):Promise<T>{const pending=this.tail.then(async()=>{const copy=new Map(this.rows);const result=await action({get:async<T>(collection:string,id:string)=>structuredClone(copy.get(this.key(office,collection,id))??null) as T|null,put:(collection,id,value)=>copy.set(this.key(office,collection,id),structuredClone(value))});this.rows=copy;return result});this.tail=pending.catch(()=>{});return pending}
}
