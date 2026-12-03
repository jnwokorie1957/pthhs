import test from 'node:test';
import assert from 'node:assert/strict';
import twilio from 'twilio';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {Messaging} from './messaging.js';
import {verifiedForm,CALLBACK_BASE,assertProviderSender} from './twilio.js';
import type {Actor} from './models.js';
const actor:Actor={id:'synthetic-owner',office:'100',permissions:['read','manage','send','recognition']};
async function setup(){const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>new Date('2026-11-28T15:00:00Z'));await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});const contact=await service.saveContact({revision:0,name:'Synthetic Caregiver',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic recorded permission'});return {store,service,contact}}
test('concurrent sends have one provider attempt and a receipt updates the same thread',async()=>{
 const {service,contact}=await setup();let sends=0;const messaging=new Messaging(service,async()=>({submit:async()=>{sends++;return {state:'accepted',providerId:'SM'+'1'.repeat(32)}},reconcile:async()=>({state:'delivered',providerId:'SM'+'1'.repeat(32)})}));
 const message=await messaging.prepare({contactId:contact.id,revision:1,body:'Synthetic test',key:'once'});
 const results=await Promise.allSettled([messaging.send(message.id,1),messaging.send(message.id,1)]);assert.equal(sends,1);assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
 const delivered=await messaging.reconcile(message.id);assert.equal(delivered.state,'delivered');assert.equal((await messaging.messages(message.threadId)).items[0]?.state,'delivered');
 await messaging.receipt(message.id,delivered.attemptId!,{state:'accepted',providerId:delivered.providerId});assert.equal((await messaging.messages(message.threadId)).items[0]?.state,'delivered');
});
test('a possibly submitted timeout is never retried and STOP prevents later dispatch',async()=>{
 const {service,contact}=await setup();let sends=0;const messaging=new Messaging(service,async()=>({submit:async()=>{sends++;throw Error('lost response')},reconcile:async()=>({state:'unknown',providerId:null})}));
 const message=await messaging.prepare({contactId:contact.id,revision:1,body:'Synthetic test',key:'uncertain'});const unknown=await messaging.send(message.id,1);assert.equal(unknown.state,'unknown');await assert.rejects(messaging.send(message.id,unknown.revision),/requires_reconciliation/);assert.equal(sends,1);
 const incoming={sid:'SM'+'2'.repeat(32),account:'AC'+'1'.repeat(32),from:contact.phone,to:'+12025550199',body:'STOP'};
 await messaging.incoming(incoming);await messaging.incoming(incoming);assert.equal((await messaging.messages(message.threadId)).items.filter(item=>item.direction==='in').length,1);
 const second=await messaging.prepare({contactId:contact.id,revision:1,body:'Synthetic followup',key:'followup'});await assert.rejects(messaging.send(second.id,1),/not_eligible/);assert.equal(sends,1);
});
test('provider callbacks bind the signed URL and expected account',()=>{
 const token='synthetic-token',url=CALLBACK_BASE+'/inbound',params={AccountSid:'AC'+'1'.repeat(32),MessageSid:'SM'+'2'.repeat(32),From:'+12025550120',To:'+12025550199',Body:'Synthetic reply'};
 const raw=new URLSearchParams(params).toString(),signature=twilio.getExpectedTwilioSignature(token,url,params);
 assert.equal(verifiedForm({signature,url,raw,authToken:token,account:params.AccountSid,expectedAccount:params.AccountSid}).Body,'Synthetic reply');
 assert.throws(()=>assertProviderSender({accountSid:params.AccountSid,authToken:token,from:'+12025550198'},params.To),/provider_sender_mismatch/);
 assert.doesNotThrow(()=>assertProviderSender({accountSid:params.AccountSid,authToken:token,from:params.To},params.To));
 assert.throws(()=>verifiedForm({signature,url:url+'?changed=1',raw,authToken:token,account:params.AccountSid,expectedAccount:params.AccountSid}),/invalid_provider_signature/);
 assert.throws(()=>verifiedForm({signature,url,raw:raw+'&Body=duplicate',authToken:token,account:params.AccountSid,expectedAccount:params.AccountSid}),/duplicate_provider_parameter/);
});
