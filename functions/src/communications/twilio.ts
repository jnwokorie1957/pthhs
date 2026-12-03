import {smsOptedOut} from './smsPreferences.js';
import {getApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {defineString} from 'firebase-functions/params';
import type {Request} from 'firebase-functions/v2/https';
import type {Response} from 'express';
import twilio from 'twilio';
import {resources} from '../portalResources.js';
import {TwilioRestAdapter,normalizeUsPhone,twilioResult,type TwilioConfig} from '../revisions/notifications.js';
import {CommunicationsError,exact,identifier,object,text,type Actor,type Message,type Settings} from './models.js';
import {FirestoreCommunicationsStore} from './store.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';

export const communicationsSmsEnabled=defineString('COMMUNICATIONS_SMS_ENABLED',{default:'false'});
export const CALLBACK_BASE='https://pthhs.net/primetime/api/communications/provider';
export async function providerCredentials():Promise<TwilioConfig>{
 try{
  const credential=getApp().options.credential;if(!credential)throw Error();const token=await credential.getAccessToken();
  const response=await fetch(`https://secretmanager.googleapis.com/v1/projects/${resources.project}/secrets/primetime-sms-credentials/versions/latest:access`,{headers:{Authorization:'Bearer '+token.access_token},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error();const raw=await response.text();if(raw.length>24000)throw Error();const payload=JSON.parse(raw).payload?.data;if(typeof payload!=='string'||payload.length>16000)throw Error();const data=object(JSON.parse(Buffer.from(payload,'base64').toString('utf8')));exact(data,['accountSid','authToken','from','messagingServiceSid']);new TwilioRestAdapter(data as unknown as TwilioConfig);return data as unknown as TwilioConfig;
 }catch{throw new CommunicationsError('communications_twilio_setup_required',503)}
}
export function assertProviderSender(config:TwilioConfig,sender:string){if(!sender||config.from&&normalizeUsPhone(config.from)!==sender)throw new CommunicationsError('communications_provider_sender_mismatch',409)}
export async function outgoingProvider(){if(communicationsSmsEnabled.value()!=='true')throw new CommunicationsError('communications_sms_release_disabled',423);const config={...await providerCredentials(),statusCallbackUrl:CALLBACK_BASE+'/status'},db=getFirestore(),office=identifier((await db.collection('workspaceSettings').doc('owner').get()).data()?.officeId),settings=await new FirestoreCommunicationsStore(db).get<Settings>(office,'settings','office');assertProviderSender(config,settings?.senderNumber??'');return new TwilioRestAdapter(config,fetch,phone=>smsOptedOut(config,phone))}
export function verifiedForm(input:{signature:string;url:string;raw:string;authToken:string;account:string;expectedAccount:string}){
 if(input.raw.length>24000||!input.signature)throw new CommunicationsError('invalid_provider_signature',403);
 const form=new URLSearchParams(input.raw),values:Record<string,string>={};for(const [key,value]of form){if(Object.hasOwn(values,key))throw new CommunicationsError('duplicate_provider_parameter',403);values[key]=value}
 if(!twilio.validateRequest(input.authToken,input.signature,input.url,values)||values.AccountSid!==input.expectedAccount)throw new CommunicationsError('invalid_provider_signature',403);return values;
}
export async function communicationsProviderHttp(req:Request,res:Response,path:string){
 try{
  if(req.method!=='POST'||req.get('Content-Type')?.split(';')[0]?.trim()!=='application/x-www-form-urlencoded'||req.rawBody.length>24000)throw new CommunicationsError('invalid_provider_request',400);
  const workspace=(await getFirestore().collection('workspaceSettings').doc('owner').get()).data(),office=identifier(workspace?.officeId),store=new FirestoreCommunicationsStore(),settings=await store.get<Settings>(office,'settings','office');
  if(!settings?.senderNumber)throw new CommunicationsError('communications_sender_setup_required',423);
  const query=object(req.query);exact(query,path==='/status'?['outboxId','attemptId']:[]);const id=path==='/status'?identifier(query.outboxId):'',attempt=path==='/status'?identifier(query.attemptId):'';
  if(!['/status','/inbound'].includes(path))throw new CommunicationsError('provider_route_not_found',404);
  const externalUrl=CALLBACK_BASE+path+(path==='/status'?'?outboxId='+encodeURIComponent(id)+'&attemptId='+encodeURIComponent(attempt):''),config=await providerCredentials();
  const form=verifiedForm({signature:req.get('X-Twilio-Signature')??'',url:externalUrl,raw:req.rawBody.toString('utf8'),authToken:config.authToken,account:config.accountSid,expectedAccount:config.accountSid});
  if(!/^SM[a-fA-F0-9]{32}$/.test(form.MessageSid??''))throw new CommunicationsError('invalid_provider_message_id');
  const actor:Actor={id:'twilio',office,permissions:['read','send']},messaging=new Messaging(new CommunicationsService(store,actor));
  if(path==='/inbound'){
   if(normalizeUsPhone(form.To??'')!==settings.senderNumber)throw new CommunicationsError('provider_sender_mismatch',403);
   await messaging.incoming({verification:'twilio-signature',sid:form.MessageSid!,account:config.accountSid,from:form.From??'',to:form.To??'',body:text(form.Body??'',1600),...(form.OptOutType?{optOutType:form.OptOutType}:{})});
   res.status(200).type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response/>');
  }else{
   const message=await store.get<Message>(office,'messages',id);if(!message||normalizeUsPhone(form.To??'')!==message.phone||normalizeUsPhone(form.From??'')!==message.sender)throw new CommunicationsError('provider_message_mismatch',403);
   await messaging.receipt(id,attempt,twilioResult(form.MessageStatus,form.MessageSid!,form.ErrorCode));res.status(204).end();
  }
 }catch(error){res.status(error instanceof CommunicationsError?error.status:503).json({ok:false,error:error instanceof CommunicationsError?error.code:'communications_provider_unavailable'})}
}
