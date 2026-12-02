import test from 'node:test';
import assert from 'node:assert/strict';
import {CommunicationsService} from './service.js';
import {MemoryCommunicationsStore} from './store.js';
import {SourceSync,type SourceWorkspace} from './sources.js';
import {Reports,type ReportRow} from './reports.js';
import type {Actor,SourceEvent} from './models.js';

const actor:Actor={id:'synthetic-researcher',office:'100',permissions:['read','manage']};
async function change(status:string,start:string,discharge:string,newClient=false){
 let clock=new Date('2026-11-28T15:00:00Z'),changed=false;
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>clock),calls:string[]=[];
 await service.configure({revision:0,clientMonitoringEnabled:true,activeClientStatuses:['Active'],inactiveClientStatuses:['Inactive'],dischargedClientStatuses:['Discharged']});
 const workspace={settings:async()=>({dataApproved:true,settings:{officeId:actor.office,revision:1,enabledReads:['SearchPatients','GetPatientDemographics','GetPatientChangesV2']}}),query:async(input:{operation:string;id?:string})=>{
  assert.ok(['SearchPatients','GetPatientDemographics','GetPatientChangesV2'].includes(input.operation));calls.push(input.operation);
  const records=input.operation==='SearchPatients'?[{PatientID:'1'}]:input.operation==='GetPatientChangesV2'?[{OfficeID:actor.office,PatientID:newClient?'2':'1',ServiceStartDate:start,DischargeDate:discharge}]:[{OfficeID:actor.office,PatientID:input.id,FirstName:'Synthetic',LastName:'Example',PatientStatusName:changed?status:'Active',LastModifiedDate:clock.toISOString()}];
  return {operation:input.operation,source:'hhaexchange',truncated:false,fetchedAt:clock.toISOString(),records};
 }} as unknown as SourceWorkspace;
 const sync=new SourceSync(service,workspace);await sync.run('clients');changed=true;clock=new Date('2026-11-29T15:00:00Z');await sync.run('clients');
 return {store,service,sync,calls,event:(await store.page<SourceEvent>(actor.office,'events')).items.find(row=>row.kind!=='baseline')!};
}

test('client discharge observations never borrow service-start or unvalidated discharge date strings',async()=>{
 for(const [start,end] of [['2020-01-01','2026-11-29'],['2020-01-01',''],['','2026-11-29'],['2026-02-30','not-a-date'],['2026-11-29Tbad','2026-11-29T09:00:00-06:00']]){
  const {event}=await change('Discharged',start!,end!);assert.equal(event.kind,'discharged');assert.equal(event.effectiveDate,null);assert.equal(event.observedAt,'2026-11-29T15:00:00.000Z');
 }
});

test('inactive and ordinary client updates retain unknown effective dates without extra reads',async()=>{
 for(const status of ['Inactive','Active']){const {event,calls}=await change(status,'2020-01-01','2026-11-29');assert.equal(event.kind,status==='Inactive'?'inactive':'updated');assert.equal(event.effectiveDate,null);assert.deepEqual(calls,['SearchPatients','GetPatientDemographics','GetPatientChangesV2','GetPatientDemographics']);}
});

test('new-client categorization and repeat-change deduplication survive unknown effective dates',async()=>{
 const {event,sync,store}=await change('Active','2026-11-29','',true);assert.equal(event.kind,'admitted');assert.equal(event.effectiveDate,null);await sync.run('clients');assert.equal((await store.page<SourceEvent>(actor.office,'events')).items.filter(row=>row.kind==='admitted').length,1);
});

test('change reports select and display office observation days across a 25-hour period, retaining original events',async()=>{
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>new Date('2026-12-01T15:00:00Z'));
 const observations=['2026-11-01T04:59:59.999Z','2026-11-01T05:00:00.000Z','2026-11-02T05:59:59.999Z','2026-11-02T06:00:00.000Z'];
 await store.transaction(actor.office,async tx=>{for(const [index,observedAt]of observations.entries()){const row:SourceEvent={id:'synthetic-'+index,revision:1,updatedAt:observedAt,contactId:'synthetic-client',kind:'discharged',observedAt,effectiveDate:index===1?'2020-01-01':'2026-11-01',sourceHash:'synthetic',name:'Synthetic Example',contactKind:'client'};tx.put('events',row.id,row);}});
 const original=JSON.stringify((await store.page<SourceEvent>(actor.office,'events')).items),reports=new Reports(service);let report=await reports.start('2026-11-01','2026-11-02');assert.equal(Date.parse(report.toInstant)-Date.parse(report.fromInstant),25*3600000);
 while(report.state!=='complete')report=await reports.advance(report.id);
 const rows=(await reports.rows(report.id)).items;
 assert.equal(rows.length,2);assert.equal(report.counts.changes,2);
 assert.deepEqual(rows.map(row=>({date:row.date,dateBasis:Reflect.get(row,'dateBasis'),observedAt:Reflect.get(row,'observedAt'),effectiveDate:Reflect.get(row,'effectiveDate')})).sort((a,b)=>String(a.observedAt).localeCompare(String(b.observedAt))),observations.slice(1,3).map(observedAt=>({date:'2026-11-01',dateBasis:'observed',observedAt,effectiveDate:null})));
 assert.equal(JSON.stringify((await store.page<SourceEvent>(actor.office,'events')).items),original);
});

test('reading completed legacy report rows does not rewrite stored date history or complete reports',async()=>{
 const store=new MemoryCommunicationsStore(),service=new CommunicationsService(store,actor,()=>new Date('2026-12-01T15:00:00Z')),reports=new Reports(service),report=await reports.start('2026-11-28','2026-11-30');
 const row:ReportRow={id:'legacy-row',revision:1,updatedAt:report.asOf,category:'changes',name:'Synthetic Example',contactId:'synthetic-client',detail:'discharged',date:'2020-01-01'};
 await store.transaction(actor.office,async tx=>{tx.put('reports',report.id,{...report,state:'complete',counts:{changes:1},checkedAt:report.asOf});tx.put('report_'+report.id,row.id,row);});
 const before=JSON.stringify([...store.rows]);assert.deepEqual((await reports.rows(report.id)).items,[row]);await reports.advance(report.id);assert.equal(JSON.stringify([...store.rows]),before);
});
