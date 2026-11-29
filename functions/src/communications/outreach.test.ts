import test from 'node:test';
import assert from 'node:assert/strict';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {SourceSync,type SourceWorkspace} from './sources.js';
import {Outreach} from './outreach.js';
import {Reports,type ReportRow} from './reports.js';
import {Messaging} from './messaging.js';
import {birthdayDate,zonedInstant} from './calendar.js';
import type {Actor,Contact,Message} from './models.js';
const actor:Actor={id:'synthetic-owner',office:'100',permissions:['read','manage','send','recognition']};
async function setup(){let clock=new Date('2026-11-28T15:00:00Z');const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>clock);await service.configure({revision:0,recognitionEnabled:true,senderNumber:'+12025550199'});return {store,service,setClock:(value:string)=>{clock=new Date(value)}}}
function sourceContact(overrides:Partial<Contact>={}):Omit<Contact,'revision'|'updatedAt'|'phone'|'smsAllowed'|'reviewedAt'|'reviewReference'|'addressReviewedAt'>{return {id:'synthetic-contact',kind:'caregiver',name:'Synthetic Caregiver',firstName:'Synthetic',status:'active',source:'synthetic',externalId:'123',sourceStatus:'Active',sourceUpdatedAt:'',fetchedAt:'2026-11-28T15:00:00Z',candidatePhone:'+12025550120',birthday:'11-28',address:'',candidateAddress:'',sourceHash:'synthetic-source',...overrides}}
test('birthday planning uses the office date and a stable yearly job, including concurrent calls',async()=>{
 const {service,store,setClock}=await setup(),sync=new SourceSync(service,{} as SourceWorkspace);const contact=await sync.upsert(sourceContact(),true);await service.saveContact({id:contact.id,revision:1,name:contact.name,kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission'});
 const outreach=new Outreach(service);await Promise.all([outreach.plan(),outreach.plan()]);const messages=(await store.page<Message>('100','messages')).items;assert.equal(messages.length,1);assert.match(messages[0]!.body,/Happy birthday/);assert.equal(messages[0]!.state,'queued');
 await service.configure({revision:1,deliveryMode:'test',testRecipient:'+12025550120'});setClock('2026-11-29T15:00:00Z');const messaging=new Messaging(service);await assert.rejects(messaging.send(messages[0]!.id,1),/birthday_date_or_window_changed/);
});
test('calendar handling distinguishes leap policy and the daylight-saving boundary',()=>{
 assert.equal(birthdayDate('02-29',2027,'exact'),null);assert.equal(birthdayDate('02-29',2027,'feb28'),'2027-02-28');assert.equal(birthdayDate('02-29',2028,'exact'),'2028-02-29');
 assert.equal(zonedInstant('2027-03-13','09:00','America/Chicago'),'2027-03-13T15:00:00.000Z');assert.equal(zonedInstant('2027-03-14','09:00','America/Chicago'),'2027-03-14T14:00:00.000Z');assert.throws(()=>zonedInstant('2027-03-14','02:30','America/Chicago'),/does_not_exist/);
});
test('mail preparation is separate from mailing and a changed address requires renewed preparation',async()=>{
 const {service}=await setup(),sync=new SourceSync(service,{} as SourceWorkspace);let contact=await sync.upsert(sourceContact({kind:'client',birthday:''}),true);contact=await service.saveContact({id:contact.id,revision:1,name:contact.name,kind:'client',phone:'',smsAllowed:false,address:'100 Synthetic Street'}) as Contact;
 const outreach=new Outreach(service);let mail=await outreach.createMail({contactId:contact.id,key:'welcome'});assert.equal(mail.state,'ready');mail=await outreach.updateMail(mail.id,{revision:mail.revision,state:'prepared'});assert.equal(mail.state,'prepared');
 await service.saveContact({id:contact.id,revision:contact.revision,name:contact.name,kind:'client',phone:'',smsAllowed:false,address:'200 Synthetic Street'});
 await assert.rejects(outreach.updateMail(mail.id,{revision:mail.revision,state:'mailed'}),/address_changed/);
 mail=await outreach.updateMail(mail.id,{revision:mail.revision,state:'ready'});mail=await outreach.updateMail(mail.id,{revision:mail.revision,state:'prepared'});await assert.rejects(outreach.updateMail(mail.id,{revision:mail.revision,state:'mailed',body:'Changed after preparation'}),/content_changed_prepare_again/);mail=await outreach.updateMail(mail.id,{revision:mail.revision,state:'mailed'});assert.equal(mail.state,'mailed');
});
test('weekly reports resume atomically, reconcile row counts, and exclude baseline imports',async()=>{
 const {service,store,setClock}=await setup(),sync=new SourceSync(service,{} as SourceWorkspace);await sync.upsert(sourceContact(),true);await sync.upsert(sourceContact({id:'new-client',kind:'client',birthday:'',sourceHash:'new-client'}),false,'2026-11-28',true);setClock('2026-11-30T15:00:00Z');
 const reports=new Reports(service);let report=await reports.start('2026-11-28','2026-11-30');const original=report.id;await assert.rejects(reports.start('2026-11-28','2026-12-01'),/not_closed/);while(report.state!=='complete')report=await reports.advance(report.id);
 const rows=(await store.page<ReportRow>('100','report_'+report.id)).items;assert.equal(report.counts.changes,1);assert.equal(rows.filter(row=>row.category==='changes').length,1);assert.equal(rows.find(row=>row.category==='changes')?.detail,'admitted');assert.equal((await reports.start('2026-11-28','2026-11-30')).id,original);assert.equal((await reports.advance(original)).revision,report.revision);
});
