import test from 'node:test';
import assert from 'node:assert/strict';
import {Templates} from './templates.js';
import {Messaging} from './messaging.js';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import type {Actor} from './models.js';
const actor:Actor={id:'synthetic-editor',office:'100',permissions:['read','manage','send','recognition']};
async function setup(){const service=new CommunicationsService(new MemoryCommunicationsStore(),actor);await service.configure({revision:0,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120'});const contact=await service.saveContact({revision:0,name:'Synthetic Caregiver',firstName:'Synthetic',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic purpose review'});return {service,contact,templates:new Templates(service)};}
test('reviewed template versions remain immutable and an archive cannot revive previously prepared wording',async()=>{
 const {service,contact,templates}=await setup(),input={revision:0,key:'welcome',name:'Synthetic welcome',language:'en-US',purpose:'welcome',body:'Hello {firstName}, from {agencyName}.'};let template=await templates.save(input);assert.equal((await templates.save(input)).id,template.id);
 template=await templates.review(template.id,{revision:1},'approve');const prepare=(version:number,key:string)=>templates.prepare(template.id,{revision:version,contactId:contact.id,contactRevision:1,key});const first=await prepare(2,'first'),held=await prepare(2,'held');
 template=await templates.save({...input,id:template.id,revision:2,body:'Updated hello {name}.'});const messaging=new Messaging(service,async()=>({submit:async()=>({state:'accepted',providerId:'SM'+'1'.repeat(32)}),reconcile:async()=>({state:'delivered',providerId:'SM'+'1'.repeat(32)})}));assert.equal((await messaging.send(first.id,1)).state,'accepted');
 template=await templates.review(template.id,{revision:3},'archive');await assert.rejects(messaging.send(held.id,1),/template_not_approved/);
 template=await templates.save({...input,id:template.id,revision:4,body:'New reviewed wording for {name}.'});template=await templates.review(template.id,{revision:5},'approve');await assert.rejects(messaging.send(held.id,1),/template_not_approved/);
 const latest=await prepare(6,'latest');assert.equal(latest.templateVersion,6);assert.equal((await messaging.send(latest.id,1)).state,'accepted');const old=await templates.preview(template.id,{revision:2,contactId:contact.id});assert.equal(old.template.body,input.body);
});
test('template previews expose missing variables, reject unsupported fields and retain office/purpose authority',async()=>{
 const {service,contact,templates}=await setup();await assert.rejects(templates.save({revision:0,key:'bad',name:'Bad',language:'en',purpose:'general',body:'DOB {birthday}'}),/unsupported_template_variable/);
 const limited=new Templates(new CommunicationsService(service.store,{...actor,permissions:['read','manage','send']}));await assert.rejects(limited.save({revision:0,key:'birthday',name:'Birthday',language:'en',purpose:'recognition',body:'Happy birthday {firstName}'}),/forbidden/);
 let row=await templates.save({revision:0,key:'missing',name:'Missing-name check',language:'es',purpose:'general',body:'Hola {firstName}'});row=await templates.review(row.id,{revision:1},'approve');
 await service.saveContact({id:contact.id,revision:1,name:contact.name,firstName:'',kind:'caregiver',phone:contact.phone,smsAllowed:true,reviewReference:'Synthetic review'});assert.deepEqual((await templates.preview(row.id,{revision:2,contactId:contact.id})).missing,['firstName']);await assert.rejects(templates.prepare(row.id,{revision:2,contactId:contact.id,contactRevision:2,key:'missing'}),/needs_review/);
 await assert.rejects(new Templates(new CommunicationsService(service.store,{...actor,office:'200'})).detail(row.id),/not_found/);
});
