import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const compile=spawnSync(process.execPath,[path.join(root,'functions/node_modules/typescript/bin/tsc')],{cwd:path.join(root,'functions'),stdio:'inherit'});if(compile.status!==0)process.exit(compile.status??1);
const [{MemoryCommunicationsStore},{CommunicationsService},{SourceSync},{Outreach},{Messaging},{communicationsRoute},{officeClock,addDays},{readiness}]=await Promise.all([
 import('../functions/lib/communications/store.js'),import('../functions/lib/communications/service.js'),import('../functions/lib/communications/sources.js'),import('../functions/lib/communications/outreach.js'),import('../functions/lib/communications/messaging.js'),import('../functions/lib/communications/routes.js'),import('../functions/lib/communications/calendar.js'),import('../functions/lib/communications/readiness.js')]);
const store=new MemoryCommunicationsStore(),actor={id:'synthetic-owner',office:'100',permissions:['read','manage','send','recognition']},today=officeClock(new Date(),'America/Chicago').date;
let seedTime=new Date();const service=new CommunicationsService(store,actor,()=>seedTime??new Date());
await service.configure({revision:0,recognitionEnabled:true,clientMonitoringEnabled:true,deliveryMode:'test',senderNumber:'+12025550199',testRecipient:'+12025550120',activeClientStatuses:['Active'],inactiveClientStatuses:['Inactive'],dischargedClientStatuses:['Discharged']});
const workspace={settings:async()=>({dataApproved:true,settings:{officeId:'100',officeTimezone:'America/Chicago',revision:1,enabledReads:['SearchCaregivers','GetCaregiverDemographics','SearchPatients','GetPatientDemographics','GetPatientAddress','GetPatientChangesV2','GetCaregiverChangesV2','GetReferralSource','GetReferralSourceContact']}}),query:async(input)=>{
 let records=[];if(input.operation==='SearchCaregivers')records=[{CaregiverID:'1001'}];if(input.operation==='GetCaregiverDemographics')records=[{ID:'1001',OfficeIDs:'["100"]',FirstName:'Morgan',LastName:'Example','Status/Name':'Active',EmployeeType:'Employee',BirthDate:'1985-'+today.slice(5),LastModifiedDate:today,'NotificationPreferences/MobileOrSMS':'+12025550120'}];
 if(input.operation==='SearchPatients')records=[{PatientID:'2001'}];if(input.operation==='GetPatientDemographics')records=[{PatientID:'2001',OfficeID:'100',FirstName:'Avery',LastName:'Example',PatientStatusName:'Active',LastModifiedDate:today}];if(input.operation==='GetPatientAddress')records=[{Address1:'100 Synthetic Street',City:'Houston',State:'TX',Zip5:'77001'}];
 if(input.operation==='GetPatientChangesV2')records=[{PatientID:'2001',OfficeID:'100',ServiceStartDate:addDays(today,-1)}];if(input.operation==='GetCaregiverChangesV2')records=[{CaregiverID:'1001',OfficeID:'100'}];if(input.operation==='GetReferralSource')records=[{ReferralSourceID:'3001'}];if(input.operation==='GetReferralSourceContact')records=[{ReferralSourceContactID:'3002',ReferralSourceContactName:'Casey Example',Phone1:'+12025550122',Position:'Case manager'}];return {source:'hhaexchange',operation:input.operation,records,truncated:false,fetchedAt:new Date().toISOString()};
}};
const sync=new SourceSync(service,workspace);await sync.run('caregivers');let contacts=(await service.contacts()).items;const caregiver=contacts.find(contact=>contact.kind==='caregiver');await service.saveContact({id:caregiver.id,revision:caregiver.revision,name:caregiver.name,firstName:'Morgan',kind:'caregiver',phone:'+12025550120',smsAllowed:true,reviewReference:'Synthetic permission for local simulation only'});
seedTime=new Date(Date.now()-86400000);await sync.upsert({id:'synthetic-client',kind:'client',name:'Avery Example',firstName:'Avery',status:'active',source:'synthetic',externalId:'2001',sourceStatus:'Active',sourceUpdatedAt:'',fetchedAt:seedTime.toISOString(),candidatePhone:'',birthday:'',address:'100 Synthetic Street\nHouston TX 77001',candidateAddress:'100 Synthetic Street\nHouston TX 77001',sourceHash:'synthetic-admission'},false,addDays(today,-1),true);
await sync.run('referrals');seedTime=null;await new Outreach(service,workspace).collectMailTasks();
const sid=id=>'SM'+createHash('sha256').update(id).digest('hex').slice(0,32),transport=async()=>({submit:async input=>({state:'accepted',providerId:sid(input.outboxId)}),reconcile:async input=>({state:'delivered',providerId:input.providerId})});
const port=Number(process.env.COMMUNICATIONS_DEMO_PORT||4188);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid demo port');
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Primetime communications — synthetic walkthrough</title><link rel="stylesheet" href="/primetime/communications.css"></head><body class="comms-demo"><main><p><strong>Synthetic walkthrough.</strong> All contacts, source data, incoming replies and delivery receipts are simulated. No external service is called.</p><section id="communicationsRoot"></section></main><script>window.communicationsDemo=true;</script><script src="/primetime/communications.js" defer></script></body></html>';
const server=createServer(async(req,res)=>{try{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)){res.writeHead(403);res.end();return}
 const url=new URL(req.url,'http://127.0.0.1:'+port);res.setHeader('Cache-Control','no-store');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return}
 if(['/primetime/communications.js','/primetime/communications.css'].includes(url.pathname)){res.setHeader('Content-Type',url.pathname.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8');res.end(await readFile(path.join(root,'public',url.pathname)));return}
 if(!url.pathname.startsWith('/api/communications/')){res.writeHead(404);res.end();return}
 let body='';for await(const part of req){body+=part;if(body.length>24000)throw Error('Request too large')}
 const input=req.method==='GET'?Object.fromEntries(url.searchParams):JSON.parse(body||'{}'),route=url.pathname.slice('/api/communications'.length);let result;
 if(route==='/readiness'||route==='/readiness/probe'){const status=await readiness(service,workspace,false);for(const check of status.checks)if(check.id==='provider_credentials'){check.state='ready';check.action='Synthetic provider only. No secret or external service was accessed.'}result={ok:true,...status,providerDelivery:'simulated'};}
 else if(route==='/demo/reply'&&req.method==='POST'){const thread=await store.get('100','threads',input.threadId);if(!thread)throw Error('Choose an existing conversation');result={ok:true,message:await new Messaging(service).incoming({sid:sid(randomUUID()),account:'AC'+'1'.repeat(32),from:thread.phone,to:thread.sender,body:'Thank you! This was a lovely surprise.'})};}
 else result=await communicationsRoute(store,actor,req.method,route,input,transport,workspace);
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify({...result,officeId:'100',permissions:actor.permissions}));
 }catch(error){res.writeHead(error.status||400,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:false,error:error.code||error.message}))}});
server.listen(port,'127.0.0.1',()=>console.log('Synthetic communications walkthrough: http://127.0.0.1:'+port));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
