import {normalizeUsPhone,type TwilioConfig} from '../revisions/notifications.js';
import {authorize,CommunicationsError,exact,hash,identifier,object,text,type Entity,type Message,type Settings} from './models.js';
import {CommunicationsService} from './service.js';
import {CALLBACK_BASE,providerCredentials} from './twilio.js';

export interface ConnectionCheck {id:string;state:'ready'|'missing'|'not_checked';detail:string}
export interface ConnectionReceipt extends Entity {fingerprint:string;source:'twilio'|'synthetic';checks:ConnectionCheck[]}
export type ConnectionInspector=(settings:Settings)=>Promise<{source:ConnectionReceipt['source'];checks:ConnectionCheck[]}>;
export const connectionFingerprint=(office:string,settings:Settings)=>hash(office,settings.senderNumber,settings.testRecipient);

/** Fixed Twilio resources, GET only. Provider payloads and credentials never leave this boundary. */
export async function inspectTwilioConnection(settings:Settings,request:typeof fetch=fetch,credentials:()=>Promise<TwilioConfig>=providerCredentials){
  const config=await credentials(),checks:ConnectionCheck[]=[];
  const get=async(url:string)=>{
    const response=await request(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Basic '+Buffer.from(config.accountSid+':'+config.authToken).toString('base64'),Accept:'application/json'}});
    if(!response.ok)throw new CommunicationsError('communications_provider_inspection_unavailable',503);
    const raw=await response.text();if(raw.length>128000)throw new CommunicationsError('communications_provider_inspection_invalid',503);
    return object(JSON.parse(raw));
  };
  const check=(id:string,ready:boolean,yes:string,no:string)=>checks.push({id,state:ready?'ready':'missing',detail:ready?yes:no});
  const account=await get('https://api.twilio.com/2010-04-01/Accounts/'+config.accountSid+'.json');
  check('account',account.status==='active','Provider account is active.','The provider account is not active.');
  if(!settings.senderNumber)throw new CommunicationsError('communications_sender_setup_required',409);
  if(config.from)check('credential_sender',normalizeUsPhone(config.from)===settings.senderNumber,'Credential sender matches the reviewed number.','Credential sender differs from Setup.');
  const numbers=await get('https://api.twilio.com/2010-04-01/Accounts/'+config.accountSid+'/IncomingPhoneNumbers.json?PhoneNumber='+encodeURIComponent(settings.senderNumber)+'&PageSize=20');
  const matches=Array.isArray(numbers.incoming_phone_numbers)?numbers.incoming_phone_numbers.filter(value=>value&&typeof value==='object'&&(value as Record<string,unknown>).phone_number===settings.senderNumber) as Record<string,unknown>[]:[];
  const number=matches.length===1?matches[0]:undefined;
  check('sender_owned',!!number,'Reviewed sender is present in this account.','Exactly one matching sender must exist in this account.');
  const capabilities=number?.capabilities as Record<string,unknown>|undefined;
  check('sms_capability',capabilities?.sms===true,'Sender supports SMS.','SMS capability was not verified.');
  if(config.messagingServiceSid){
    const serviceUrl='https://messaging.twilio.com/v1/Services/'+config.messagingServiceSid;
    const service=await get(serviceUrl),pool=await get(serviceUrl+'/PhoneNumbers?PageSize=50');
    const senders=Array.isArray(pool.phone_numbers)?pool.phone_numbers as Record<string,unknown>[]:[];
    check('sender_pool',senders.length===1&&senders[0]?.phone_number===settings.senderNumber&&!((pool.meta as Record<string,unknown>|undefined)?.next_page_url),'Service uses only the reviewed agency number.','Use a service sender pool containing only the reviewed agency number.');
    const useNumber=service.use_inbound_webhook_on_number===true;
    check('inbound_callback',useNumber?number?.sms_url===CALLBACK_BASE+'/inbound'&&number?.sms_method==='POST':service.inbound_request_url===CALLBACK_BASE+'/inbound'&&service.inbound_method==='POST','Incoming replies route to the signed agency endpoint.','Configure the incoming POST callback shown in Setup.');
    try{const registration=await get(serviceUrl+'/Compliance/Usa2p?PageSize=20');const entries=registration.us_app_to_person;
      const statuses=Array.isArray(entries)?entries.map(value=>String((value as Record<string,unknown>).campaign_status??'unknown')):[];
      checks.push({id:'sender_registration',state:statuses.some(status=>status==='VERIFIED')?'ready':'not_checked',detail:statuses.length?'Provider campaign status: '+statuses.filter(status=>/^[A-Z_]{1,40}$/.test(status)).join(', '):'Check the registration or toll-free verification appropriate to this sender in Twilio.'});
    }catch{checks.push({id:'sender_registration',state:'not_checked',detail:'Provider registration status could not be read. Review it in Twilio.'});}
  }else{
    check('inbound_callback',number?.sms_url===CALLBACK_BASE+'/inbound'&&number?.sms_method==='POST','Incoming replies route to the signed agency endpoint.','Configure this number’s incoming POST callback shown in Setup.');
    checks.push({id:'sender_registration',state:'not_checked',detail:'Review the registration or toll-free verification appropriate to this sender in Twilio.'});
  }
  return {source:'twilio' as const,checks};
}

export class Connection {
  constructor(private service:CommunicationsService,private inspect:ConnectionInspector=inspectTwilioConnection){}
  async status(){
    const {actor,store}=this.service;await authorize(actor,'read');const settings=await this.service.settings();
    const receipt=await store.get<ConnectionReceipt>(actor.office,'connectionChecks','latest');
    const acceptance=await store.get<Entity&{fingerprint:string}>(actor.office,'connectionAcceptance','latest');
    const fingerprint=connectionFingerprint(actor.office,settings);
    const messages=await store.page<Message>(actor.office,'messages',undefined,40,'dueAt','desc');
    const testMessages=messages.items.filter(message=>message.direction==='out'&&message.state==='delivered'&&message.phone===settings.testRecipient&&message.sender===settings.senderNumber).map(message=>({id:message.id,label:message.dueAt+' · '+message.body.slice(0,80)}));
    return {receipt:receipt?.fingerprint===fingerprint?receipt:null,acceptance:acceptance?.fingerprint===fingerprint?acceptance:null,testMessages,callbacks:{inbound:CALLBACK_BASE+'/inbound',status:CALLBACK_BASE+'/status'}};
  }
  async probe(){
    const {actor,store,now}=this.service;await authorize(actor,'manage');const settings=await this.service.settings(),result=await this.inspect(settings);
    await authorize(actor,'manage');return store.transaction(actor.office,async tx=>{
      const current=await tx.get<Settings>('settings','office'),prior=await tx.get<ConnectionReceipt>('connectionChecks','latest');
      if(!current||connectionFingerprint(actor.office,current)!==connectionFingerprint(actor.office,settings))throw new CommunicationsError('communications_configuration_changed',409);
      const receipt:ConnectionReceipt={id:'latest',revision:(prior?.revision??0)+1,updatedAt:now().toISOString(),fingerprint:connectionFingerprint(actor.office,current),source:result.source,checks:result.checks};
      tx.put('connectionChecks','latest',receipt);return receipt;
    });
  }
  async recordAcceptance(input:unknown){
    const {actor,store,now}=this.service;await authorize(actor,'manage');const data=object(input);exact(data,['messageId','handsetConfirmed','reference']);
    const id=identifier(data.messageId),reference=text(data.reference,500);if(data.handsetConfirmed!==true||!reference)throw new CommunicationsError('handset_confirmation_required');
    return store.transaction(actor.office,async tx=>{
      const message=await tx.get<Message>('messages',id),settings=await tx.get<Settings>('settings','office'),prior=await tx.get<Entity>('connectionAcceptance','latest'),probe=await tx.get<ConnectionReceipt>('connectionChecks','latest');
      if(!settings||settings.deliveryMode!=='test'||!message||message.direction!=='out'||message.phone!==settings.testRecipient||message.sender!==settings.senderNumber||message.state!=='delivered'||!message.providerId)throw new CommunicationsError('designated_test_delivery_required',409);
      const fingerprint=connectionFingerprint(actor.office,settings);if(!probe||probe.fingerprint!==fingerprint)throw new CommunicationsError('current_connection_probe_required',409);
      const thread=await tx.get<{lastInboundAt?:string}>('threads',message.threadId),preference=await tx.get<{optedOut:boolean}>('preferences',hash(message.sender,message.phone));
      const receipt={id:'latest',revision:(prior?.revision??0)+1,updatedAt:now().toISOString(),fingerprint,source:probe.source,messageId:id,handsetConfirmedAt:now().toISOString(),confirmedBy:actor.id,reference,delivered:true,replyObserved:!!thread?.lastInboundAt&&thread.lastInboundAt>=message.dueAt,optOutObserved:preference?.optedOut===true};
      tx.put('connectionAcceptance','latest',receipt);return receipt;
    });
  }
}
