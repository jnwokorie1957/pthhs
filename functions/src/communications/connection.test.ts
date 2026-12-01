import test from 'node:test';
import assert from 'node:assert/strict';
import {Connection,inspectTwilioConnection} from './connection.js';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {Messaging} from './messaging.js';
import {CALLBACK_BASE} from './twilio.js';
import {defaults,type Actor} from './models.js';

const actor:Actor={id:'synthetic-manager',office:'100',permissions:['read','manage','send']};
test('connection evidence requires a current designated delivery, distinguishes simulation and expires after sender changes',async()=>{
  const service=new CommunicationsService(new MemoryCommunicationsStore(),actor),connection=new Connection(service,async()=>({source:'synthetic',checks:[{id:'test',state:'ready',detail:'Simulated'}]}));
  await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});
  const contact=await service.saveContact({revision:0,name:'Synthetic',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission'});
  await connection.probe();const sid='SM'+'1'.repeat(32),messaging=new Messaging(service,async()=>({submit:async()=>({state:'delivered',providerId:sid}),reconcile:async()=>({state:'delivered',providerId:sid})}));
  let message=await messaging.prepare({contactId:contact.id,revision:1,key:'test',body:'Synthetic handset test'});
  await assert.rejects(connection.recordAcceptance({messageId:message.id,handsetConfirmed:true,reference:'Test'}),/designated_test_delivery_required/);
  message=await messaging.send(message.id,message.revision);
  await messaging.incoming({sid:'SM'+'2'.repeat(32),account:'AC'+'1'.repeat(32),from:contact.phone,to:message.sender,body:'STOP'});
  const receipt=await connection.recordAcceptance({messageId:message.id,handsetConfirmed:true,reference:'Synthetic handset confirmation'});
  assert.equal(receipt.source,'synthetic');assert.equal(receipt.replyObserved,true);assert.equal(receipt.optOutObserved,true);
  assert.equal((await connection.status()).testMessages[0]?.id,message.id);
  await service.configure({revision:1,testRecipient:'+12025550121'});assert.equal((await connection.status()).acceptance,null);assert.equal((await connection.status()).receipt,null);
  assert.equal((await new Connection(new CommunicationsService(service.store,{...actor,office:'200'})).status()).acceptance,null);
});

test('provider inspection makes bounded fixed-host GETs and returns no account credentials or raw phone records',async()=>{
  const settings={...defaults(),senderNumber:'+12025550199'},requests:string[]=[],secret='synthetic-secret';
  const result=await inspectTwilioConnection(settings,async(url,options)=>{
    requests.push(String(url));assert.equal(options?.method,'GET');assert.equal(options?.redirect,'error');assert.ok(!options?.body);
    assert.ok(String(url).startsWith('https://api.twilio.com/2010-04-01/Accounts/AC'+'1'.repeat(32)));
    return new Response(JSON.stringify(String(url).includes('IncomingPhoneNumbers')?{incoming_phone_numbers:[{phone_number:settings.senderNumber,capabilities:{sms:true},sms_url:CALLBACK_BASE+'/inbound',sms_method:'POST',private_extra:secret}]}:{status:'active'}));
  },async()=>({accountSid:'AC'+'1'.repeat(32),authToken:secret,from:settings.senderNumber}));
  assert.equal(requests.length,2);assert.equal(result.source,'twilio');assert.ok(result.checks.filter(check=>check.id!=='sender_registration').every(check=>check.state==='ready'));assert.doesNotMatch(JSON.stringify(result),new RegExp(secret));
});
