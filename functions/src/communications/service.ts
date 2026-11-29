import {normalizeUsPhone} from '../revisions/notifications.js';
import {authorize,CommunicationsError,defaults,exact,hash,identifier,object,revision,text,type Actor,type Contact,type Settings} from './models.js';
import {audit,changed,type Store} from './store.js';

export class CommunicationsService {
 constructor(public store:Store,public actor:Actor,public now=()=>new Date()){}
 async settings(){await authorize(this.actor,'read');return await this.store.get<Settings>(this.actor.office,'settings','office')??defaults()}
 async configure(input:unknown){await authorize(this.actor,'manage');const data=object(input),allowed=Object.keys(defaults()).filter(key=>!['id','updatedAt'].includes(key));exact(data,allowed);const expected=revision(data.revision),prior=await this.settings();const next={...prior};
  for(const key of ['deliveryMode','timezone','birthdayTime','reportTime','birthdayTemplate','mailTemplate','reportRecipient','leapDay'] as const)if(data[key]!==undefined)(next as unknown as Record<string,unknown>)[key]=text(data[key],key.includes('Template')?4000:180);
  if(!['disabled','test','live'].includes(next.deliveryMode)||!['feb28','mar1','exact'].includes(next.leapDay)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.birthdayTime)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.reportTime))throw new CommunicationsError('invalid_communications_settings');
  try{new Intl.DateTimeFormat('en',{timeZone:next.timezone}).format(this.now())}catch{throw new CommunicationsError('invalid_communications_timezone')}
  if(next.reportRecipient&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.reportRecipient))throw new CommunicationsError('invalid_report_recipient');
  for(const key of ['senderNumber','testRecipient'] as const)if(data[key]!==undefined)next[key]=data[key]===''?'':normalizeUsPhone(text(data[key],40));
  for(const key of ['recognitionEnabled','clientMonitoringEnabled'] as const)if(data[key]!==undefined){if(typeof data[key]!=='boolean')throw new CommunicationsError('invalid_communications_settings');next[key]=data[key] as boolean}
  for(const key of ['activeClientStatuses','inactiveClientStatuses','dischargedClientStatuses'] as const)if(data[key]!==undefined){if(!Array.isArray(data[key])||(data[key] as unknown[]).length>20)throw new CommunicationsError('invalid_status_mapping');next[key]=(data[key] as unknown[]).map(value=>text(value,100));}
  const mapped=[...next.activeClientStatuses,...next.inactiveClientStatuses,...next.dischargedClientStatuses].map(value=>value.toLowerCase());if(new Set(mapped).size!==mapped.length)throw new CommunicationsError('overlapping_status_mapping');
  if(next.deliveryMode!=='disabled'&&(!next.senderNumber||next.deliveryMode==='test'&&!next.testRecipient))throw new CommunicationsError('communications_sender_setup_required');
  if(data.recognitionEnabled!==undefined||next.recognitionEnabled&&['birthdayTemplate','birthdayTime','leapDay'].some(key=>data[key]!==undefined))await authorize(this.actor,'recognition');
  const at=this.now().toISOString();await authorize(this.actor,'manage');return this.store.transaction(this.actor.office,async tx=>{const current=await tx.get<Settings>('settings','office');const saved=changed(current,expected,{...next,updatedAt:at});tx.put('settings','office',saved);audit(tx,this.actor.id,'settings_updated','office',at);return saved});
 }
 async contacts(after?:string,query=''){
  await authorize(this.actor,'read');const needle=text(query,160).toLowerCase(),digits=needle.replace(/\D/g,''),phoneQuery=/^[\d\s()+.-]+$/.test(needle)&&digits.length>=3;
  const page=await this.store.page<Contact>(this.actor.office,'contacts',after);
  return {...page,items:page.items.filter(row=>!needle||[row.name,row.firstName,row.phone,row.candidatePhone].some(value=>value.toLowerCase().includes(needle))||phoneQuery&&[row.phone,row.candidatePhone].some(value=>value.replace(/\D/g,'').includes(digits))).map(row=>this.contactView(row))};
 }
 contactView(row:Contact){const {birthday,...publicContact}=row;return this.actor.permissions.includes('recognition')?row:publicContact}
 async saveContact(input:unknown){await authorize(this.actor,'manage');const data=object(input);exact(data,['id','revision','name','firstName','kind','phone','smsAllowed','reviewReference','address','status']);const id=data.id?identifier(data.id):hash('office',text(data.name,160),text(data.kind,30)),expected=revision(data.revision),name=text(data.name,160),kind=text(data.kind,30) as Contact['kind'];if(!name||!['caregiver','client','professional'].includes(kind)||typeof data.smsAllowed!=='boolean')throw new CommunicationsError('invalid_communications_contact');const phone=data.phone?normalizeUsPhone(text(data.phone,40)):'',reference=text(data.reviewReference??'',500);if(data.smsAllowed&&(!phone||!reference))throw new CommunicationsError('contact_review_required');const at=this.now().toISOString();
  return this.store.transaction(this.actor.office,async tx=>{const prior=await tx.get<Contact>('contacts',id);if(prior&&prior.kind!==kind)throw new CommunicationsError('contact_identity_changed',409);const requestedStatus=data.status===undefined?prior?.status??'unknown':text(data.status,30);if(!['active','inactive','discharged','unknown'].includes(requestedStatus))throw new CommunicationsError('invalid_contact_status');if(prior?.source==='hhaexchange'&&requestedStatus!==prior.status)throw new CommunicationsError('source_status_is_read_only',409);const previousLink=prior?.phone&&prior.phone!==phone?await tx.get<{ids:string[]}>('phoneLinks',hash(prior.phone)):null;
   const currentLink=phone?await tx.get<{ids:string[]}>('phoneLinks',hash(phone)):null;
   if(currentLink&&currentLink.ids.length>=20&&!currentLink.ids.includes(id))throw new CommunicationsError('shared_phone_review_required',409);
   const saved=changed(prior,expected,{...prior,id,name,firstName:text(data.firstName??name.split(' ')[0],80),kind,status:requestedStatus as Contact['status'],source:prior?.source??'office',externalId:prior?.externalId??'',sourceStatus:prior?.sourceStatus??'',sourceUpdatedAt:prior?.sourceUpdatedAt??'',fetchedAt:prior?.fetchedAt??'',sourceHash:prior?.sourceHash??'',candidatePhone:prior?.candidatePhone??'',birthday:prior?.birthday??'',candidateAddress:prior?.candidateAddress??'',phone,smsAllowed:data.smsAllowed as boolean,reviewReference:reference,reviewedAt:reference?at:'',address:data.address===undefined?prior?.address??'':text(data.address,1000),addressReviewedAt:data.address===undefined?prior?.addressReviewedAt??'':data.address?at:'',revision:expected+1,updatedAt:at});if(previousLink&&prior?.phone)tx.put('phoneLinks',hash(prior.phone),{ids:previousLink.ids.filter(value=>value!==id)});
   if(phone)tx.put('phoneLinks',hash(phone),{ids:[...new Set([...(currentLink?.ids??[]),id])]});
   tx.put('contacts',id,saved);audit(tx,this.actor.id,'contact_reviewed',id,at);return this.contactView(saved)});
 }
}
