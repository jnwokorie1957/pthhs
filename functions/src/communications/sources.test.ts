import test from 'node:test';
import assert from 'node:assert/strict';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {SourceSync,birthdayMonthDay,clientStatus,type SourceWorkspace} from './sources.js';
import {defaults,type Actor,type Contact,type SourceEvent} from './models.js';
const actor:Actor={id:'synthetic-owner',office:'100',permissions:['read','manage','send','recognition']};
test('source baseline resumes, skips foreign offices, and repeated changes do not duplicate events',async()=>{
 let clock=new Date('2026-11-28T15:00:00Z'),status='Active',discovery=0,fail=false;
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>clock);
 await service.configure({revision:0,clientMonitoringEnabled:true,activeClientStatuses:['Active'],inactiveClientStatuses:['Inactive'],dischargedClientStatuses:['Discharged']});
 const workspace={settings:async()=>({dataApproved:true,settings:{officeId:'100',revision:1,enabledReads:['SearchPatients','GetPatientDemographics','GetPatientChangesV2']}}),query:async(input:any)=>{
  if(input.operation==='SearchPatients')discovery++;
  if(fail&&input.id==='2')throw Error('source unavailable');
  return {operation:input.operation,source:'hhaexchange',truncated:false,fetchedAt:clock.toISOString(),records:input.operation==='SearchPatients'?[{PatientID:'1'},{PatientID:'2'},{PatientID:'3'}]:input.operation==='GetPatientChangesV2'?[{OfficeID:'100',PatientID:'1',ServiceStartDate:'2020-01-01',DischargeDate:status==='Discharged'?'2026-11-28':''}]:[{PatientID:input.id,OfficeID:input.id==='3'?'200':'100',FirstName:'Synthetic',LastName:input.id,PatientStatusName:status,LastModifiedDate:status}]};
 }} as unknown as SourceWorkspace;
 const sync=new SourceSync(service,workspace);const first=await sync.run('clients',1);assert.equal(first.baselineComplete,false);assert.equal(first.pending.length,2);
 fail=true;await assert.rejects(sync.run('clients',1));fail=false;const completed=await sync.run('clients',2);assert.equal(completed.baselineComplete,true);assert.equal(discovery,1);assert.equal((await service.contacts()).items.length,2);
 assert.equal((await store.page<SourceEvent>('100','events')).items.every(row=>row.kind==='baseline'),true);
 status='Discharged';clock=new Date('2026-11-29T15:00:00Z');await sync.run('clients');await sync.run('clients');const events=(await store.page<SourceEvent>('100','events')).items;assert.equal(events.filter(row=>row.kind==='discharged').length,1);assert.ok(!events.some(row=>row.kind==='admitted'));
});
test('recognition projection drops birth year and does not accept unknown status mappings',()=>{
 assert.equal(birthdayMonthDay('1984-02-29T00:00:00'),'02-29');assert.equal(birthdayMonthDay('2/29/1984'),'02-29');assert.equal(birthdayMonthDay('1984-02-31'),'');assert.equal(clientStatus('Unmapped',defaults()),'unknown');
});
test('a changed source phone invalidates prior outreach permission and routing',async()=>{
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor),sync=new SourceSync(service,{} as SourceWorkspace);
 const row:Omit<Contact,'revision'|'updatedAt'|'phone'|'smsAllowed'|'reviewedAt'|'reviewReference'|'addressReviewedAt'>={id:'synthetic',kind:'caregiver',name:'Synthetic Caregiver',firstName:'Synthetic',status:'active',source:'hhaexchange',externalId:'123',sourceStatus:'Active',sourceUpdatedAt:'',fetchedAt:new Date().toISOString(),candidatePhone:'+12025550120',birthday:'11-28',address:'',candidateAddress:'',sourceHash:'first'};
 let contact=await sync.upsert(row,true);contact=await service.saveContact({id:contact.id,revision:contact.revision,name:contact.name,kind:contact.kind,phone:row.candidatePhone,smsAllowed:true,reviewReference:'Synthetic review'}) as Contact;
 const changed=await sync.upsert({...row,candidatePhone:'+12025550121',sourceHash:'second'},false);assert.equal(changed.smsAllowed,false);assert.equal(changed.phone,'');
});
