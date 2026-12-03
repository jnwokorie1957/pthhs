import test from 'node:test';
import assert from 'node:assert/strict';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {communicationsRoute} from './routes.js';
import type {Actor,Contact} from './models.js';
const actor:Actor={id:'synthetic-owner',office:'100',permissions:['read','manage','send','recognition']};
test('communications isolate offices and reject lost concurrent revisions',async()=>{
 const store=new MemoryCommunicationsStore(),a=new CommunicationsService(store,actor);
 const input={revision:0,name:'Synthetic Caregiver',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission review'};
 const first=await a.saveContact(input);assert.equal(first.revision,1);
 assert.equal((await a.contacts(undefined,'(202) 555-0120')).items[0]?.id,first.id);
 assert.equal((await a.contacts(undefined,'caregiver')).items[0]?.id,first.id);
 assert.equal((await a.contacts(undefined,'no matching person')).items.length,0);
 const attempts=await Promise.allSettled([a.saveContact({...input,id:first.id,revision:1,name:'Synthetic One'}),a.saveContact({...input,id:first.id,revision:1,name:'Synthetic Two'})]);
 assert.equal(attempts.filter(value=>value.status==='fulfilled').length,1);
 assert.equal((await new CommunicationsService(store,{...actor,office:'200'}).contacts()).items.length,0);
 await assert.rejects(new CommunicationsService(store,{...actor,permissions:['read']}).saveContact(input),/communications_forbidden/);
});
test('recognition fields and unreviewed contacts retain their purpose boundary',async()=>{
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor);
 await assert.rejects(service.saveContact({revision:0,name:'Synthetic',kind:'caregiver',phone:'+12025550120',smsAllowed:true}),/contact_review_required/);
 const contact=await service.saveContact({revision:0,name:'Synthetic',kind:'caregiver',phone:'',smsAllowed:false});
 await store.transaction('100',async tx=>{const row=await tx.get<Contact>('contacts',contact.id);tx.put('contacts',contact.id,{...row,birthday:'11-28'})});
 const view=await new CommunicationsService(store,{...actor,permissions:['read']}).contacts();assert.ok(!('birthday' in view.items[0]!));
 await assert.rejects(communicationsRoute(store,actor,'POST','/settings',{revision:0,secret:'no'}),/unknown_communications_field/);
 await assert.rejects(service.configure({revision:0,activeClientStatuses:['Active'],inactiveClientStatuses:['active']}),/overlapping_status_mapping/);
});
