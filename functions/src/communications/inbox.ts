import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {parseGrant,requirePermission} from '../workforce/policy.js';
import {authorize,CommunicationsError,exact,hash,identifier,object,revision,text,type Actor,type Contact,type Entity,type Thread} from './models.js';
import {audit,changed} from './store.js';
import {CommunicationsService} from './service.js';

export interface InboxThread extends Thread {
  status?:'open'|'waiting'|'resolved';assigneeId?:string|null;tags?:string[];
  lastOutboundAt?:string;readBy?:Record<string,string>;
  replyClaim?:{actorId:string;until:string}|null;
}
export interface InternalNote extends Entity {body:string;createdBy:string}
export type TeamDirectory=()=>Promise<{id:string;name:string}[]>;
export function assertReplyClaim(thread:InboxThread|null,actor:Actor,now:Date){if(thread?.replyClaim&&thread.replyClaim.actorId!==actor.id&&Date.parse(thread.replyClaim.until)>now.getTime())throw new CommunicationsError('conversation_reply_claimed',409)}
export function assertContactIdentity(thread:Thread|null,contact:Contact,links:{ids:string[]}|null){if(links&&links.ids.length>1&&(thread?.contactId!==contact.id||thread.identityReview?.phoneHash!==hash(contact.phone)))throw new CommunicationsError('shared_phone_identity_review',409)}
export async function communicationsTeam(actor:Actor){
  const docs=await getFirestore().collection('workforceStaff').where('offices','array-contains',actor.office).limit(100).get();
  const people=[{id:actor.id,name:'You'}];
  for(const doc of docs.docs){if(doc.id===actor.id)continue;try{const staff={uid:doc.id,grant:parseGrant(doc.data())};requirePermission(staff,'communications.read',actor.office);people.push({id:doc.id,name:doc.id});}catch{/* Assignment never expands staff authority. */}}
  try{const users=await getAuth().getUsers(people.slice(0,100).map(person=>({uid:person.id})));for(const person of people){if(person.id===actor.id)continue;const user=users.users.find(user=>user.uid===person.id);if(user)person.name=user.displayName||user.email||person.name;}}catch{/* An unavailable profile name does not expand or suppress grants. */}
  return people.slice(0,100);
}
export class Inbox {
  constructor(private service:CommunicationsService,private directory:TeamDirectory=()=>communicationsTeam(service.actor)){}
  private async editPermission(){await authorize(this.service.actor,this.service.actor.permissions.includes('manage')?'manage':'send')}
  async team(){await authorize(this.service.actor,'read');return this.directory()}
  async page(after?:string,view='all',query=''){
    const {actor,store}=this.service;await authorize(actor,'read');if(!['all','mine','unassigned','waiting','attention','resolved'].includes(view))throw new CommunicationsError('invalid_inbox_view');
    const needle=text(query,160).toLowerCase(),page=await store.page<InboxThread>(actor.office,'threads',after,40,'lastMessageAt','desc');
    const items=[];
    for(const row of page.items){const state=row.status??'open',unread=!!row.lastInboundAt&&(row.readBy?.[actor.id]??'')<row.lastInboundAt;
      if(view==='mine'&&row.assigneeId!==actor.id||view==='unassigned'&&!!row.assigneeId||view==='waiting'&&state!=='waiting'||view==='resolved'&&state!=='resolved'||view==='attention'&&(!unread||state==='resolved'))continue;
      const contact=row.contactId?await store.get<Contact>(actor.office,'contacts',row.contactId):null,contactName=contact?.name??'Unassigned conversation';
      if(needle&&![contactName,row.phone,...row.tags??[]].some(value=>value.toLowerCase().includes(needle)))continue;
      items.push({...row,contactName,unread});
    }
    return {items,next:page.next};
  }
  async detail(id:string,after?:string){
    const {actor,store}=this.service;await authorize(actor,'read');const thread=await store.get<InboxThread>(actor.office,'threads',identifier(id));if(!thread)throw new CommunicationsError('conversation_not_found',404);
    const contact=thread.contactId?await store.get<Contact>(actor.office,'contacts',thread.contactId):null;return {thread,contact:contact?this.service.contactView(contact):null,notes:await store.page<InternalNote>(actor.office,'notes_'+id,after,40,'updatedAt','asc')};
  }
  async update(id:string,input:unknown){
    const {actor,store,now}=this.service;await this.editPermission();identifier(id);const data=object(input);exact(data,['revision','status','assigneeId','tags']);
    const expected=revision(data.revision);let assignee:string|null|undefined;
    if(data.assigneeId!==undefined){assignee=data.assigneeId===null?null:identifier(data.assigneeId);if(assignee&&!(await this.team()).some(person=>person.id===assignee))throw new CommunicationsError('conversation_assignee_not_available',409);}
    const state=data.status===undefined?undefined:text(data.status,20);if(state&&!['open','waiting','resolved'].includes(state))throw new CommunicationsError('invalid_conversation_status');
    let tags:string[]|undefined;if(data.tags!==undefined){if(!Array.isArray(data.tags)||data.tags.length>10)throw new CommunicationsError('invalid_conversation_tags');tags=[...new Set(data.tags.map(value=>text(value,40)).filter(Boolean))];}
    return store.transaction(actor.office,async tx=>{
      const prior=await tx.get<InboxThread>('threads',id);if(!prior)throw new CommunicationsError('conversation_not_found',404);
      const saved=changed(prior,expected,{...prior,...(state?{status:state as NonNullable<InboxThread['status']>} :{}),...(assignee!==undefined?{assigneeId:assignee}:{}),...(tags?{tags}:{}),updatedAt:now().toISOString()});
      tx.put('threads',id,saved);audit(tx,actor.id,'conversation_updated',id,saved.updatedAt);return saved;
    });
  }
  async note(id:string,input:unknown){
    await this.editPermission();const {actor,store,now}=this.service,data=object(input);exact(data,['key','body']);identifier(id);const key=identifier(data.key),body=text(data.body,2000);if(!body)throw new CommunicationsError('conversation_note_required');
    return store.transaction(actor.office,async tx=>{const thread=await tx.get<InboxThread>('threads',id),old=await tx.get<InternalNote>('notes_'+id,key);if(!thread)throw new CommunicationsError('conversation_not_found',404);if(old){if(old.body!==body||old.createdBy!==actor.id)throw new CommunicationsError('conversation_note_key_conflict',409);return old;}const note={id:key,revision:1,updatedAt:now().toISOString(),body,createdBy:actor.id};tx.put('notes_'+id,key,note);audit(tx,actor.id,'conversation_note_added',id,note.updatedAt);return note;});
  }
  async markRead(id:string,seenAt:unknown){
    const {actor,store,now}=this.service;await authorize(actor,'read');identifier(id);const seen=text(seenAt,30);if(!Number.isFinite(Date.parse(seen))||Date.parse(seen)>now().getTime())throw new CommunicationsError('invalid_conversation_read_time');
    return store.transaction(actor.office,async tx=>{const prior=await tx.get<InboxThread>('threads',id);if(!prior)throw new CommunicationsError('conversation_not_found',404);const readBy={...prior.readBy,[actor.id]:(prior.readBy?.[actor.id]??'')>seen?prior.readBy![actor.id]!:seen};const recent=Object.entries(readBy).sort((a,b)=>b[1].localeCompare(a[1])).slice(0,100);const saved={...prior,readBy:Object.fromEntries(recent),revision:prior.revision+1,updatedAt:now().toISOString()};tx.put('threads',id,saved);return saved;});
  }
  async claim(id:string,release=false){
    const {actor,store,now}=this.service;await this.editPermission();identifier(id);
    return store.transaction(actor.office,async tx=>{const prior=await tx.get<InboxThread>('threads',id);if(!prior)throw new CommunicationsError('conversation_not_found',404);assertReplyClaim(prior,actor,now());const saved={...prior,replyClaim:release?null:{actorId:actor.id,until:new Date(now().getTime()+120000).toISOString()},revision:prior.revision+1,updatedAt:now().toISOString()};tx.put('threads',id,saved);return saved;});
  }
}
