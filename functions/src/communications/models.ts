import {createHash} from 'node:crypto';

export type Permission = 'read' | 'manage' | 'send' | 'recognition';
export interface Actor {id:string;office:string;permissions:readonly Permission[];recheck?:()=>Promise<void>}
export interface Entity {id:string;revision:number;updatedAt:string}
export interface Settings extends Entity {
  timezone:string;deliveryMode:'disabled'|'test'|'live';testRecipient:string;senderNumber:string;
  recognitionEnabled:boolean;clientMonitoringEnabled:boolean;birthdayTime:string;reportTime:string;
  birthdayTemplate:string;mailTemplate:string;reportRecipient:string;leapDay:'feb28'|'mar1'|'exact';
  activeClientStatuses:string[];inactiveClientStatuses:string[];dischargedClientStatuses:string[];
}
export interface Contact extends Entity {
  kind:'caregiver'|'client'|'professional';name:string;firstName:string;status:'active'|'inactive'|'discharged'|'unknown';
  source:'hhaexchange'|'office'|'synthetic';externalId:string;sourceStatus:string;sourceUpdatedAt:string;fetchedAt:string;
  candidatePhone:string;phone:string;smsAllowed:boolean;reviewedAt:string;reviewReference:string;
  birthday:string;address:string;candidateAddress:string;addressReviewedAt:string;sourceHash:string;
}
export interface Thread extends Entity {contactId:string|null;phone:string;sender:string;lastMessageAt:string;unread:boolean;lastInboundAt?:string;lastInboundId?:string;pendingFollowups?:string[];identityReview?:{actorId:string;reference:string;phoneHash:string;reviewedAt:string}}
export type MessageState='draft'|'queued'|'claimed'|'accepted'|'delivered'|'failed'|'unknown'|'suppressed'|'received';
export interface Message extends Entity {
  threadId:string;contactId:string|null;phone:string;sender:string;body:string;direction:'in'|'out';
  state:MessageState;kind:'manual'|'birthday';dueAt:string;attemptId:string|null;providerId:string|null;
  error:string|null;leaseUntil:string|null;createdBy:string;templateRevision:number|null;occurrence:string|null;attemptedAt?:string;replacementFor?:string;replacementReason?:string;templateId?:string;templateVersion?:number;purpose?:'general'|'recognition'|'welcome'|'followup';language?:string;workflowId?:string;workflowVersion?:number;frequencyKey?:string;
}
export interface SourceEvent extends Entity {contactId:string;kind:'baseline'|'newly_observed'|'admitted'|'inactive'|'discharged'|'updated';effectiveDate:string|null;observedAt:string;sourceHash:string;name:string;contactKind:Contact['kind']}
export interface MailTask extends Entity {contactId:string;eventId:string;name:string;address:string;body:string;state:'needs_review'|'ready'|'prepared'|'mailed'|'cancelled';assignee:string;note:string}
export class CommunicationsError extends Error {constructor(public code:string,public status=400){super(code)}}
export const hash=(...values:unknown[])=>createHash('sha256').update(JSON.stringify(values)).digest('hex');
export function identifier(value:unknown):string{if(typeof value!=='string'||! /^[A-Za-z0-9_-]{1,150}$/.test(value))throw new CommunicationsError('invalid_communications_id');return value}
export function text(value:unknown,max=2000):string{if(typeof value!=='string'||value.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))throw new CommunicationsError('invalid_communications_text');return value.trim()}
export function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw new CommunicationsError('invalid_communications_request');return value as Record<string,unknown>}
export function exact(value:Record<string,unknown>,keys:readonly string[]){if(Object.keys(value).some(key=>!keys.includes(key)))throw new CommunicationsError('unknown_communications_field')}
export function revision(value:unknown):number{if(!Number.isSafeInteger(value)||Number(value)<0)throw new CommunicationsError('invalid_communications_revision');return value as number}
export async function authorize(actor:Actor,permission:Permission){identifier(actor.office);if(!actor.permissions.includes(permission))throw new CommunicationsError('communications_forbidden',403);await actor.recheck?.()}
export function defaults(timezone='America/Chicago'):Settings{return {id:'office',revision:0,updatedAt:'',timezone,deliveryMode:'disabled',testRecipient:'',senderNumber:'',recognitionEnabled:false,clientMonitoringEnabled:false,birthdayTime:'09:00',reportTime:'09:00',birthdayTemplate:'Happy birthday, {firstName}! Wishing you a wonderful day from everyone at Primetime.',mailTemplate:'Dear {name},\n\nThank you for being part of the Primetime community. We appreciate you.\n\nPrimetime Home Health Services',reportRecipient:'',leapDay:'exact',activeClientStatuses:[],inactiveClientStatuses:[],dischargedClientStatuses:[]}}
