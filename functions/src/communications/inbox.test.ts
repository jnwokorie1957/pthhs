import test from 'node:test';
import assert from 'node:assert/strict';
import {Inbox,type InboxThread} from './inbox.js';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {Messaging} from './messaging.js';
import type {Actor} from './models.js';
const actor:Actor={id:'synthetic-a',office:'100',permissions:['read','manage','send']};
async function setup(){let instant=new Date('2026-12-01T15:00:00Z');const now=()=>instant,service=new CommunicationsService(new MemoryCommunicationsStore(),actor,now),directory=async()=>[{id:actor.id,name:'Synthetic A'},{id:'synthetic-b',name:'Synthetic B'}];
 await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});const contact=await service.saveContact({revision:0,name:'Synthetic caregiver',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission'}),messaging=new Messaging(service,async()=>({submit:async()=>({state:'accepted',providerId:'SM'+'1'.repeat(32)}),reconcile:async()=>({state:'delivered',providerId:'SM'+'1'.repeat(32)})})),message=await messaging.prepare({contactId:contact.id,revision:1,key:'initial',body:'Synthetic text'});
 return {service,messaging,contact,message,inbox:new Inbox(service,directory),directory,now,advance:(milliseconds:number)=>{instant=new Date(instant.getTime()+milliseconds)}};
}
test('team workflow preserves revisions, office boundaries, private notes and the current sender claim',async()=>{
 const s=await setup(),id=s.message.threadId;let thread=(await s.inbox.detail(id)).thread;
 thread=await s.inbox.update(id,{revision:thread.revision,assigneeId:'synthetic-b',status:'open',tags:['follow-up']});
 await assert.rejects(s.inbox.update(id,{revision:1,status:'resolved'}),/revision_conflict/);
 assert.equal((await s.inbox.page(undefined,'unassigned')).items.length,0);
 await s.inbox.note(id,{key:'note-one',body:'Synthetic internal handoff'});await s.inbox.note(id,{key:'note-one',body:'Synthetic internal handoff'});
 assert.equal((await s.inbox.detail(id)).notes.items.length,1);assert.equal((await s.messaging.messages(id)).items.length,1);
 await assert.rejects(s.inbox.update(id,{revision:thread.revision,assigneeId:'unknown-staff'}),/assignee_not_available/);
 await s.inbox.claim(id);const other=new CommunicationsService(s.service.store,{...actor,id:'synthetic-b'},s.now),inboxB=new Inbox(other,s.directory);
 await assert.rejects(inboxB.claim(id),/reply_claimed/);
 await assert.rejects(new Messaging(other).prepare({contactId:s.contact.id,revision:1,key:'blocked',body:'Do not submit'}),/reply_claimed/);
 s.advance(121000);await inboxB.claim(id);await assert.rejects(s.messaging.send(s.message.id,1),/reply_claimed/);
 await assert.rejects(new Inbox(new CommunicationsService(s.service.store,{...actor,office:'200'},s.now),s.directory).detail(id),/not_found/);
});
test('a newer incoming reply stays unread when an older page is acknowledged and read markers never move backwards',async()=>{
 const s=await setup(),id=s.message.threadId;await s.messaging.send(s.message.id,1);assert.equal((await s.inbox.detail(id)).thread.status,'waiting');
 s.advance(1000);await s.messaging.incoming({sid:'SM'+'2'.repeat(32),account:'AC'+'1'.repeat(32),from:s.contact.phone,to:'+12025550199',body:'Synthetic reply'});
 assert.equal((await s.inbox.page(undefined,'attention')).items.length,1);
 await s.inbox.markRead(id,s.message.dueAt);assert.equal((await s.inbox.page(undefined,'attention')).items.length,1);
 await s.inbox.markRead(id,s.now().toISOString());assert.equal((await s.inbox.page(undefined,'attention')).items.length,0);
 await s.inbox.markRead(id,s.message.dueAt);assert.equal((await s.inbox.page(undefined,'attention')).items.length,0);
 const thread=await s.service.store.get<InboxThread>('100','threads',id);assert.equal(thread?.status,'open');
});
