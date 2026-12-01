import {createHash,randomBytes,randomInt} from 'node:crypto';
import {getFirestore} from 'firebase-admin/firestore';
import {PDFDocument} from 'pdf-lib';
import {FieldVisits,fullySignedVisit,pendingVisitSigners} from './fieldVisits.js';
import {staffRouteReleased} from './staffRelease.js';
import {parseGrant,requirePermission,validId,WorkforceError} from './policy.js';
import {openDeliveryContact,sealDeliveryContact,type CopyChannel} from './deliveryContact.js';
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const memberKey=(office:string,memberId:string)=>createHash('sha256').update(JSON.stringify([office,memberId])).digest('hex');
export class AdmissionPackets{
 constructor(private db=getFirestore(),private visits:Pick<FieldVisits,'pdf'> & Partial<Pick<FieldVisits,'get'>>=new FieldVisits()){}
 private async read(tx:any,uid:string,id:string){
  if(!validId(id))throw new WorkforceError(400,'invalid_request');const row=(await tx.get(this.db.collection('workforceAdmissionPackets').doc(id))).data();if(!row)throw new WorkforceError(404,'admission_packet_not_found');
  const grant=(await tx.get(this.db.collection('workforceStaff').doc(uid))).data();if(!grant)throw new WorkforceError(403,'workforce_forbidden');requirePermission({uid,grant:parseGrant(grant)},'field_visits.manage',row.office);
  const items=[];for(const documentId of row.documentIds){const document=(await tx.get(this.db.collection('workforceFieldVisits').doc(documentId))).data();if(!document||document.office!==row.office||document.memberId!==row.memberId)throw new WorkforceError(409,'admission_packet_changed');items.push({id:documentId,title:document.title||'Client form',state:document.state,revision:document.revision,templateId:document.templateId,kind:document.kind,pendingSigners:document.pendingSigners});}
  return {id,office:row.office,memberId:row.memberId,clientName:row.clientName,createdAt:row.createdAt,createdBy:row.createdBy,items,completed:items.length>0&&items.every(item=>item.state==='signed')};
 }
 async create(uid:string,id:string,input:any){
  if(!validId(id)||!validId(input?.office)||typeof input.memberId!=='string'||!input.memberId.trim()||input.memberId.length>100||typeof input.clientName!=='string'||!input.clientName.trim()||input.clientName.length>160||!Array.isArray(input.documentIds)||!input.documentIds.length||input.documentIds.length>20||!input.documentIds.every(validId)||new Set(input.documentIds).size!==input.documentIds.length)throw new WorkforceError(400,'invalid_admission_packet');
  await this.db.runTransaction(async tx=>{const ref=this.db.collection('workforceAdmissionPackets').doc(id),prior=(await tx.get(ref)).data(),grant=(await tx.get(this.db.collection('workforceStaff').doc(uid))).data();if(!grant)throw new WorkforceError(403,'workforce_forbidden');requirePermission({uid,grant:parseGrant(grant)},'field_visits.manage',input.office);
   if(prior){if(prior.office!==input.office||prior.memberId!==input.memberId||JSON.stringify(prior.documentIds)!==JSON.stringify(input.documentIds))throw new WorkforceError(409,'admission_packet_changed');return;}
   for(const documentId of input.documentIds){const document=(await tx.get(this.db.collection('workforceFieldVisits').doc(documentId))).data();if(!document||document.office!==input.office||document.memberId!==input.memberId||document.clientName!==input.clientName)throw new WorkforceError(409,'admission_packet_changed');}
   tx.create(this.db.collection('workforceAdmissionMembers').doc(memberKey(input.office,input.memberId)).collection('packets').doc(id),{id});tx.create(ref,{office:input.office,memberId:input.memberId,clientName:input.clientName,documentIds:input.documentIds,createdBy:uid,createdAt:new Date().toISOString()});tx.create(this.db.collection('workforcePersonnelAudit').doc(),{actor:uid,action:'admission_packet_created',target:id,office:input.office,at:new Date().toISOString()});
  });return this.get(uid,id);
 }
 async get(uid:string,id:string){
  const packet=await this.db.runTransaction(tx=>this.read(tx,uid,id));
  for(const item of packet.items){
   if(item.state!=='signed'&&!item.pendingSigners&&this.visits.get){
    const record=await this.visits.get(uid,item.id);
    if(record.office!==packet.office||record.memberId!==packet.memberId||record.revision!==item.revision)throw new WorkforceError(409,'admission_packet_changed');
    item.pendingSigners=pendingVisitSigners(record.data);
   }
  }
  return packet;
 }
 async list(uid:string,office:string,memberId:string,after?:string){if(!validId(office)||typeof memberId!=='string'||!memberId.trim()||memberId.length>100||after!==undefined&&!validId(after))throw new WorkforceError(400,'invalid_request');return this.db.runTransaction(async tx=>{const grant=(await tx.get(this.db.collection('workforceStaff').doc(uid))).data();if(!grant)throw new WorkforceError(403,'workforce_forbidden');requirePermission({uid,grant:parseGrant(grant)},'field_visits.manage',office);let query=this.db.collection('workforceAdmissionMembers').doc(memberKey(office,memberId)).collection('packets').orderBy('__name__').limit(51);if(after)query=query.startAfter(after);const result=await tx.get(query),items=[];for(const doc of result.docs.slice(0,50)){const packet=await this.read(tx,uid,doc.id);if(packet.office!==office||packet.memberId!==memberId)throw new WorkforceError(409,'admission_packet_changed');items.push(packet);}return {items,next:result.docs.length>50?result.docs[49]!.id:null};});}
 private async shareableVisit(tx:any,uid:string,id:string){
  if(!validId(id))throw new WorkforceError(400,'invalid_request');
  const visit=(await tx.get(this.db.collection('workforceFieldVisits').doc(id))).data();
  if(!visit||visit.kind!=='orientation')throw new WorkforceError(404,'visit_copy_unavailable');
  const grant=(await tx.get(this.db.collection('workforceStaff').doc(uid))).data();
  if(!grant)throw new WorkforceError(403,'workforce_forbidden');
  requirePermission({uid,grant:parseGrant(grant)},'field_visits.manage',visit.office);
  if(visit.state!=='signed')throw new WorkforceError(409,'form_not_complete');
  return {office:String(visit.office),memberId:String(visit.memberId),revision:Number(visit.revision)};
 }
 private contactRef(office:string,memberId:string,channel:CopyChannel){
  return this.db.collection('workforceMemberDeliveryContacts').doc(memberKey(office,memberId)+'-'+channel);
 }
 async contact(uid:string,id:string,kind:'packet'|'visit',channel:CopyChannel){
  const {contact,context}=await this.db.runTransaction(async tx=>{
   const record=kind==='visit'?await this.shareableVisit(tx,uid,id):await this.read(tx,uid,id);
   if('completed' in record&&!record.completed)throw new WorkforceError(409,'form_not_complete');
   const ref=this.contactRef(record.office,record.memberId,channel);
   return {contact:(await tx.get(ref)).data(),context:ref.path};
  });
  return contact?openDeliveryContact(contact as Parameters<typeof openDeliveryContact>[0],context):{destination:'',confirmedAt:null};
 }
 async share(uid:string,id:string,channel:unknown,destination?:string){
  if(channel!=='email'&&channel!=='sms')throw new WorkforceError(400,'invalid_request');
  const token=randomBytes(32).toString('base64url'),code=String(randomInt(1_000_000)).padStart(6,'0');
  const expiresAt=new Date(Date.now()+48*3600_000);
  const initial=await this.db.runTransaction(tx=>this.read(tx,uid,id));
  if(!initial.completed)throw new WorkforceError(409,'form_not_complete');
  for(const item of initial.items){
   if(item.kind!=='upload')throw new WorkforceError(409,'admission_forms_only');
   // Older signed records kept the template identity inside the encrypted payload.
   if(!item.templateId){
    const record=await this.visits.get?.(uid,item.id);
    if(!record?.data.templateId||record.revision!==item.revision)throw new WorkforceError(409,'admission_forms_only');
   }
  }
  const contactRef=this.contactRef(initial.office,initial.memberId,channel);
  const contact=destination?await sealDeliveryContact(destination,contactRef.path):null;
  await this.db.runTransaction(async tx=>{
   const packet=await this.read(tx,uid,id);
   if(!packet.completed)throw new WorkforceError(409,'form_not_complete');
   if(JSON.stringify(packet.items)!==JSON.stringify(initial.items))throw new WorkforceError(409,'admission_packet_changed');
   if(contact)tx.set(contactRef,contact);
   tx.create(this.db.collection('workforceAdmissionShares').doc(digest(token)),{packetId:id,issuedBy:uid,codeHash:digest(token+':'+code),expiresAt:expiresAt.toISOString(),tries:0,channel,...(contact?{recipientConfirmedAt:contact.confirmedAt}:{})});
   tx.create(this.db.collection('workforcePersonnelAudit').doc(),{actor:uid,action:'admission_packet_share_created',target:id,office:packet.office,channel,at:new Date().toISOString()});
  });
  return {token,code,expiresAt:expiresAt.toISOString(),...(destination?{destination}:{})};
 }
 async shareVisit(uid:string,id:string,channel:CopyChannel,destination:string){
  const visit=await this.db.runTransaction(tx=>this.shareableVisit(tx,uid,id));
  const record=await this.visits.get?.(uid,id);
  if(!record||record.revision!==visit.revision||!fullySignedVisit(record.data))throw new WorkforceError(409,'form_not_complete');
  const ref=this.contactRef(visit.office,visit.memberId,channel),contact=await sealDeliveryContact(destination,ref.path);
  const token=randomBytes(32).toString('base64url'),code=String(randomInt(1_000_000)).padStart(6,'0'),expiresAt=new Date(Date.now()+48*3600_000).toISOString();
  await this.db.runTransaction(async tx=>{
   const latest=await this.shareableVisit(tx,uid,id);
   if(latest.revision!==visit.revision||latest.office!==visit.office||latest.memberId!==visit.memberId)throw new WorkforceError(409,'revision_conflict');
   tx.set(ref,contact);
   tx.create(this.db.collection('workforceAdmissionShares').doc(digest(token)),{visitId:id,revision:visit.revision,issuedBy:uid,codeHash:digest(token+':'+code),expiresAt,tries:0,channel,recipientConfirmedAt:contact.confirmedAt});
   tx.create(this.db.collection('workforcePersonnelAudit').doc(),{actor:uid,action:'field_visit_copy_created',target:id,office:visit.office,channel,at:new Date().toISOString()});
  });
  return {token,code,expiresAt,destination};
 }
 async sharedPdf(token:unknown,code:unknown){
  const unavailable=()=>new WorkforceError(403,'admission_copy_unavailable');
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||typeof code!=='string'||!/^\d{6}$/.test(code))throw unavailable();
  const grant=await this.db.runTransaction(async tx=>{
   const ref=this.db.collection('workforceAdmissionShares').doc(digest(token)),share=(await tx.get(ref)).data();
   if(!share||Date.parse(share.expiresAt)<=Date.now()||share.tries>=5)return null;
   if(digest(token+':'+code)!==share.codeHash){tx.update(ref,{tries:share.tries+1});return null;}
   const actor=(await tx.get(this.db.collection('workforceStaff').doc(share.issuedBy))).data();
   const visit=typeof share.visitId==='string';
   const id=visit?share.visitId:share.packetId;
   if(!validId(id)||!actor||!staffRouteReleased({uid:share.issuedBy,grant:parseGrant(actor)},(visit?'/staff/field-visits/':'/staff/admission-packets/')+id))return null;
   if(visit){
    const current=await this.shareableVisit(tx,String(share.issuedBy),id);
    if(current.revision!==share.revision)return null;
   }
   return {uid:String(share.issuedBy),id:String(id),visit};
  });
  if(!grant)throw unavailable();
  const bytes=grant.visit?await this.visits.pdf(grant.uid,grant.id):await this.pdf(grant.uid,grant.id);
  await this.db.collection('workforcePersonnelAudit').add({action:grant.visit?'field_visit_copy_opened':'admission_packet_copy_opened',target:grant.id,issuedBy:grant.uid,at:new Date().toISOString()});
  return bytes;
 }
 async pdf(uid:string,id:string){const packet=await this.get(uid,id);if(!packet.completed)throw new WorkforceError(409,'form_not_complete');const combined=await PDFDocument.create();let size=0;for(const item of packet.items){const bytes=await this.visits.pdf(uid,item.id);size+=bytes.length;if(size>20_000_000)throw new WorkforceError(413,'admission_packet_export_limit');const pdf=await PDFDocument.load(bytes);if(combined.getPageCount()+pdf.getPageCount()>100)throw new WorkforceError(413,'admission_packet_export_limit');const pages=await combined.copyPages(pdf,pdf.getPageIndices());for(const page of pages)combined.addPage(page);}const latest=await this.get(uid,id);if(!latest.completed||JSON.stringify(latest.items)!==JSON.stringify(packet.items))throw new WorkforceError(409,'admission_packet_changed');await this.db.collection('workforcePersonnelAudit').add({actor:uid,action:'admission_packet_exported',target:id,office:packet.office,at:new Date().toISOString()});return Buffer.from(await combined.save());}
}
