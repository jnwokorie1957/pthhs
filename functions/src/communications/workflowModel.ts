import {CommunicationsError,hash,type Contact,type Entity,type Message,type Settings,type Thread} from './models.js';
import {addDays,officeClock} from './calendar.js';
import {operationsDefaults,type OperationsPolicy} from './operationsPolicy.js';
import type {ContactPreferences} from './consentModel.js';
import type {TextPurpose} from './templateModel.js';
export interface TextWorkflow extends Entity {name:string;kind:'scheduled'|'welcome'|'followup';state:'draft'|'approved'|'paused'|'cancelled';templateId:string;templateVersion:number;purpose:TextPurpose;language:string;contactIds:string[];dueAt:string;triggerMessageId:string|null;sourceEventId:string|null;ownerId:string;approvedBy:string|null;approvedAt:string|null;approvalVersion:number;approvedRecipients?:Record<string,{phone:string;body:string}>}
export interface FrequencyPolicy extends Entity {maxPerDay:number;minimumMinutes:number}
export interface FrequencyLedger {id:string;attempts:Record<string,{at:string;messageId:string}>}
export const frequencyDefaults=():FrequencyPolicy=>({id:'frequency',revision:0,updatedAt:'',maxPerDay:3,minimumMinutes:60});
export const frequencyId=(message:Message,settings:Settings,now:Date,offset=0)=>hash(message.sender,message.phone,addDays(officeClock(now,settings.timezone).date,offset));
export function reserveFrequency(prior:FrequencyLedger|null,message:Message,attempt:string,policy:FrequencyPolicy,now:Date,previous:FrequencyLedger|null=null):FrequencyLedger{const entries=Object.values(prior?.attempts??{});if(entries.length>=policy.maxPerDay||[...entries,...Object.values(previous?.attempts??{})].some(entry=>now.getTime()-Date.parse(entry.at)<policy.minimumMinutes*60000))throw new CommunicationsError('automation_frequency_hold',423);return {id:prior?.id??'',attempts:{...prior?.attempts,[attempt]:{at:now.toISOString(),messageId:message.id}}};}
export async function validateAutomation(read:<T>(collection:string,id:string)=>Promise<T|null>,message:Message,contact:Contact,settings:Settings,now:Date){
 if(!message.workflowId)return;
 const policy=await read<OperationsPolicy>('settings','operations')??operationsDefaults(),clock=officeClock(now,settings.timezone),weekday=new Date(clock.date+'T12:00:00Z').getUTCDay();if(!policy.weekdays.includes(weekday)||clock.time<policy.start||clock.time>=policy.end)throw new CommunicationsError('automation_outside_office_hours',423);
 if(!message.workflowId)return;
 const workflow=await read<TextWorkflow>('workflows',message.workflowId);if(workflow?.state==='paused')throw new CommunicationsError('workflow_paused',423);if(!workflow||workflow.state!=='approved'||workflow.approvalVersion!==message.workflowVersion)throw new CommunicationsError('workflow_withdrawn',409);
 const profile=await read<ContactPreferences>('contactPreferences',contact.id);if((profile?.language??'en').split('-')[0]!==workflow.language.split('-')[0])throw new CommunicationsError('workflow_language_changed',409);
 if(['inactive','discharged'].includes(contact.status)||contact.status==='unknown'&&contact.kind==='client')throw new CommunicationsError('workflow_contact_inactive',409);
 if(workflow.kind==='followup'){const trigger=workflow.triggerMessageId?await read<Message>('messages',workflow.triggerMessageId):null,thread=await read<Thread>('threads',message.threadId);if(!trigger||trigger.contactId!==message.contactId||trigger.phone!==message.phone||trigger.sender!==message.sender||!['accepted','delivered'].includes(trigger.state)||thread?.lastInboundAt&&thread.lastInboundAt>=(trigger.attemptedAt??trigger.updatedAt))throw new CommunicationsError('workflow_reply_received',409);}
}
