import test from 'node:test';
import assert from 'node:assert/strict';
import {Delivery} from './delivery.js';
import {Messaging} from './messaging.js';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {ReplyAlerts} from './replyAlerts.js';
import {TwilioRestAdapter} from '../revisions/notifications.js';
import type {Actor} from './models.js';
const actor:Actor={id:'synthetic-operator',office:'100',permissions:['read','manage','send']};
async function setup(){const service=new CommunicationsService(new MemoryCommunicationsStore(),actor);await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});const contact=await service.saveContact({revision:0,name:'Synthetic',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic recorded permission'});return {service,contact};}
test('delivery history keeps the failed attempt and a reviewed idempotent replacement stays a draft',async()=>{
 const {service,contact}=await setup(),messaging=new Messaging(service,async()=>({submit:async()=>({state:'failed',providerId:null,errorCode:'twilio_21614'}),reconcile:async()=>({state:'unknown',providerId:null})}));
 let message=await messaging.prepare({contactId:contact.id,revision:1,key:'original',body:'Synthetic message'});message=await messaging.send(message.id,1);const delivery=new Delivery(service),detail=await delivery.detail(message.id);
 assert.deepEqual(detail.events.items.map(event=>event.state),['draft','claimed','failed']);assert.equal(detail.diagnosis.category,'recipient');
 const input={contactRevision:1,key:'replacement',reason:'Synthetic number review completed'},replacement=await delivery.replacement(message.id,input);assert.equal(replacement.state,'draft');assert.equal(replacement.replacementFor,message.id);await assert.rejects(delivery.replacement(message.id,{...input,reason:'A different review'}),/key_conflict/);assert.equal((await delivery.replacement(message.id,input)).id,replacement.id);assert.equal((await delivery.detail(message.id)).message.state,'failed');
 const uncertain=new Messaging(service,async()=>({submit:async()=>{throw Error('Lost response');},reconcile:async()=>({state:'unknown',providerId:null})}));let held=await uncertain.prepare({contactId:contact.id,revision:1,key:'uncertain',body:'Synthetic uncertain message'});held=await uncertain.send(held.id,1);await assert.rejects(delivery.replacement(held.id,input),/replacement_not_safe/);
});
test('a reply racing provider acceptance remains actionable and an unavailable lookup cannot regress acceptance',async()=>{
 const {service,contact}=await setup();let instant=Date.now();service.now=()=>new Date(instant);const sid='SM'+'1'.repeat(32);let messaging:Messaging;
 messaging=new Messaging(service,async()=>({submit:async()=>{instant+=1000;await messaging.incoming({sid:'SM'+'2'.repeat(32),account:'AC'+'1'.repeat(32),from:contact.phone,to:'+12025550199',body:'Synthetic reply during submission'});return {state:'accepted',providerId:sid};},reconcile:async()=>({state:'unknown',providerId:sid,errorCode:'provider_http_503'})}));
 let message=await messaging.prepare({contactId:contact.id,revision:1,key:'racing',body:'Synthetic outbound'});message=await messaging.send(message.id,1);assert.equal((await new ReplyAlerts(service).list()).items.length,1);
 assert.equal((await messaging.reconcile(message.id)).state,'accepted');const detail=await new Delivery(service).detail(message.id);assert.ok(detail.events.items.some(event=>event.kind==='receipt_check'&&event.state==='unknown'));
 const count=detail.events.items.length;await messaging.receipt(message.id,message.attemptId!,{state:'accepted',providerId:sid});assert.equal((await new Delivery(service).detail(message.id)).events.items.length,count);
});
test('provider rejection exposes only its bounded numeric diagnostic code',async()=>{
 let calls=0;const adapter=new TwilioRestAdapter({accountSid:'AC'+'1'.repeat(32),authToken:'synthetic-secret',from:'+12025550199'},async()=>{calls++;return new Response(JSON.stringify({code:21610,message:'synthetic-private-provider-detail'}),{status:400});});
 const result=await adapter.submit({outboxId:'synthetic-message',attemptId:'synthetic-attempt',to:'+12025550120',body:'Synthetic'});assert.equal(result.errorCode,'twilio_21610');assert.equal(calls,1);assert.doesNotMatch(JSON.stringify(result),/private-provider-detail/);
});
