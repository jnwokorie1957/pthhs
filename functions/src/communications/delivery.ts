import {authorize,CommunicationsError,exact,hash,identifier,object,revision,text,type Contact,type Entity,type Message} from './models.js';
import type {Transaction} from './store.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';
export interface DeliveryEvent extends Entity {kind:string;state:string;attemptId:string|null;providerId:string|null;error:string|null;actorId:string}
export function deliveryEvent(tx:Transaction,message:Message,actorId=message.createdBy){const id=String(message.revision).padStart(10,'0')+'_'+hash(message.state,message.error,message.attemptId);const error=message.error&&/^[a-zA-Z0-9_]{1,100}$/.test(message.error)?message.error:null;const event:DeliveryEvent={id,revision:1,updatedAt:message.updatedAt,kind:'transition',state:message.state,attemptId:message.attemptId,providerId:message.providerId,error,actorId};tx.put('delivery_'+message.id,id,event);}
export function deliveryDiagnosis(message:Message){
  const code=message.error??'';
  if(message.state==='delivered')return {category:'delivered',title:'Delivery confirmed',action:'No delivery action required.',replacementAllowed:false};
  if(message.state==='unknown'||message.state==='claimed')return {category:'uncertain',title:'Submission outcome needs review',action:message.providerId?'Check the existing provider receipt.':'No provider receipt is available. Review the provider log before creating another message.',replacementAllowed:false};
  if(['sms_recipient_opted_out','twilio_21610'].includes(code))return {category:'opted_out',title:'Recipient opted out',action:'Review the recorded preference. Sending remains blocked until an authentic opt-in is recorded.',replacementAllowed:false};
  if(['twilio_21211','twilio_21614','twilio_30005','twilio_30006'].includes(code))return {category:'recipient',title:'Review the recipient number',action:'Verify the current mobile number and contact identity before preparing a replacement.',replacementAllowed:message.state==='failed'};
  if(code==='twilio_30007')return {category:'filtered',title:'Provider reports message filtering',action:'Review the sender setup, approved message purpose and provider guidance.',replacementAllowed:false};
  if(code==='provider_http_429'||code==='twilio_20429')return {category:'throttled',title:'Provider rate limit',action:'Review provider throughput and timing before preparing a replacement.',replacementAllowed:message.state==='failed'};
  if(/setup|configuration|sender|release_disabled|delivery_disabled|provider_http_40[13]|twilio_20003|twilio_30034/.test(code))return {category:'configuration',title:'Messaging configuration needs attention',action:'Open Setup and inspect the provider connection and release settings.',replacementAllowed:message.state==='failed'};
  if(message.state==='accepted')return {category:'accepted',title:'Accepted by provider',action:'Await a delivery callback or check this receipt. Acceptance is separate from delivery.',replacementAllowed:false};
  if(message.state==='draft')return {category:'draft',title:'Draft awaiting review',action:'Review the recipient and message before sending.',replacementAllowed:false};
  if(message.state==='queued')return {category:'queued',title:'Queued or safely deferred',action:code?'Review the hold reason before dispatch.':'Await the configured send time and current eligibility checks.',replacementAllowed:false};
  return {category:message.state,title:message.state==='failed'?'Delivery failed':'Message suppressed',action:'Review the original attempt and current contact before preparing a replacement.',replacementAllowed:['failed','suppressed'].includes(message.state)};
}
export class Delivery {
  constructor(private service:CommunicationsService){}
  async page(after?:string,view='attention'){
    const {actor,store}=this.service;await authorize(actor,'read');if(!['all','attention'].includes(view))throw new CommunicationsError('invalid_delivery_view');const page=await store.page<Message>(actor.office,'messages',after,40,'dueAt','desc'),items=[];
    for(const message of page.items){if(message.direction!=='out'||view==='attention'&&!['failed','unknown','claimed','queued'].includes(message.state))continue;const contact=message.contactId?await store.get<Contact>(actor.office,'contacts',message.contactId):null;items.push({message,contactName:contact?.name??'Unassigned conversation',diagnosis:deliveryDiagnosis(message)});}return {items,next:page.next};
  }
  async detail(id:string,after?:string){const {actor,store}=this.service;await authorize(actor,'read');const message=await store.get<Message>(actor.office,'messages',identifier(id));if(!message)throw new CommunicationsError('message_not_found',404);const contact=message.contactId?await store.get<Contact>(actor.office,'contacts',message.contactId):null;return {message,contact:contact?this.service.contactView(contact):null,diagnosis:deliveryDiagnosis(message),events:await store.page<DeliveryEvent>(actor.office,'delivery_'+id,after,40,'updatedAt','asc')};}
  async replacement(id:string,input:unknown){await authorize(this.service.actor,'send');const data=object(input);exact(data,['contactRevision','key','reason']);const key=identifier(data.key),expected=revision(data.contactRevision),reason=text(data.reason,500);if(!reason)throw new CommunicationsError('replacement_review_required');const detail=await this.detail(id);if(!detail.diagnosis.replacementAllowed||!detail.message.contactId)throw new CommunicationsError('delivery_replacement_not_safe',409);
    return new Messaging(this.service).prepare({contactId:detail.message.contactId,revision:expected,key:hash('replacement',id,key),body:detail.message.body},{messageId:id,reason});
  }
}
