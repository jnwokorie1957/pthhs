import test from 'node:test';
import assert from 'node:assert/strict';
import {businessDeadline,OfficeOperations,operationsDefaults} from './operationsPolicy.js';
import {ReplyAlerts,type ReplyAlert} from './replyAlerts.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';
import {MemoryCommunicationsStore} from './store.js';
import type {Actor} from './models.js';
const actor:Actor={id:'synthetic-manager',office:'100',permissions:['read','manage','send']};
test('reply deadlines continue through office hours across weekends and daylight saving',()=>{
 const policy=operationsDefaults();assert.equal(businessDeadline('2026-12-04T22:50:00Z',30,policy,'America/Chicago'),'2026-12-07T14:20:00.000Z');
 assert.equal(businessDeadline('2027-03-12T22:50:00Z',30,policy,'America/Chicago'),'2027-03-15T13:20:00.000Z');
});
test('reply alerts deduplicate signed messages, escalate unanswered replies, hold uncertain email and close after an answer',async()=>{
 let at=new Date('2026-12-01T15:00:00Z'),sends=0;const service=new CommunicationsService(new MemoryCommunicationsStore(),actor,()=>at),policy=new OfficeOperations(service);
 await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});
 await policy.save({revision:0,responseMinutes:10,escalationMinutes:20,emailEnabled:true,emailRecipient:'synthetic@example.invalid'});
 const contact=await service.saveContact({revision:0,name:'Synthetic',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission'}),messages=new Messaging(service,async()=>({submit:async()=>({state:'accepted',providerId:'SM'+'3'.repeat(32)}),reconcile:async()=>({state:'delivered',providerId:'SM'+'3'.repeat(32)})}));
 const input={sid:'SM'+'1'.repeat(32),account:'AC'+'1'.repeat(32),from:contact.phone,to:'+12025550199',body:'Synthetic question'};await messages.incoming(input);await messages.incoming(input);
 const alerts=new ReplyAlerts(service,{prepareNotice:async()=>async()=>{sends++;throw Error('Lost response');}});assert.equal((await alerts.list()).items.length,1);
 await alerts.advance();await alerts.advance();assert.equal(sends,1);
 let row=(await alerts.list()).items[0]!;await alerts.acknowledge(row.id,row.revision);at=new Date(at.getTime()+21*60000);await alerts.advance();row=(await alerts.list()).items[0]!;assert.equal(row.stage,'escalated');assert.equal(row.acknowledgedAt,null);assert.equal(sends,2);
 const draft=await messages.prepare({contactId:contact.id,revision:1,key:'answer',body:'Synthetic answer'});await messages.send(draft.id,1);assert.equal((await alerts.list()).items.length,0);await alerts.advance();assert.equal((await service.store.get<ReplyAlert>('100','replyAlerts',row.id))?.state,'closed');
 await messages.incoming({...input,sid:'SM'+'2'.repeat(32),body:'STOP'});assert.equal((await alerts.list()).items.length,0);
});
test('closing an alert page does not invalidate its continuation cursor',async()=>{
 const service=new CommunicationsService(new MemoryCommunicationsStore(),actor,()=>new Date('2026-12-01T15:00:00Z'));await service.configure({revision:0});
 await service.store.transaction('100',async tx=>{for(let index=0;index<45;index++){const id='synthetic-'+String(index).padStart(3,'0');tx.put('replyAlerts',id,{id,revision:1,updatedAt:'2026-12-01T14:00:00Z',threadId:id,messageId:id,inboundAt:'2026-12-01T14:00:00Z',stage:'new',state:'open',assigneeId:null,acknowledgedAt:null,acknowledgedBy:null});}});
 const alerts=new ReplyAlerts(service),first=await alerts.advance();assert.ok(first.next);const second=await alerts.advance(first.next!);assert.equal(second.next,null);assert.equal((await alerts.list()).items.length,0);
});
