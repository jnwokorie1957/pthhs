import {resources} from '../portalResources.js';
import {GraphVerificationTransport} from '../workforce/verificationMail.js';
import {authorize,CommunicationsError,hash,identifier,type Entity,type Message,type Settings,type Thread} from './models.js';
import {CommunicationsService} from './service.js';
import {OfficeOperations,businessDeadline,type OperationsPolicy} from './operationsPolicy.js';
import {communicationsReplyEmailEnabled} from './config.js';
import type {InboxThread} from './inbox.js';
export interface ReplyAlert extends Entity {threadId:string;messageId:string;inboundAt:string;stage:'new'|'overdue'|'escalated';state:'open'|'closed';assigneeId:string|null;acknowledgedAt:string|null;acknowledgedBy:string|null;responseDueAt?:string;escalationDueAt?:string}
export function replyAlert(message:Message,assigneeId:string|null):ReplyAlert{return {id:hash('reply',message.id),revision:1,updatedAt:message.updatedAt,threadId:message.threadId,messageId:message.id,inboundAt:message.dueAt,stage:'new',state:'open',assigneeId,acknowledgedAt:null,acknowledgedBy:null}}
export interface ReplyNoticeTransport {prepareNotice():Promise<(recipient:string)=>Promise<void>>}
class GraphReplyNotices extends GraphVerificationTransport implements ReplyNoticeTransport {
  async prepareNotice(){const token=await this.prepareToken();return async(recipient:string)=>{const response=await this.request('https://graph.microsoft.com/v1.0/users/'+encodeURIComponent(resources.sender)+'/sendMail',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({message:{subject:'Primetime office reply needs attention',body:{contentType:'Text',content:'An office conversation needs attention. Open the protected Agency communications inbox to review and acknowledge it.\n\nhttps://pthhs.net/primetime'},toRecipients:[{emailAddress:{address:recipient}}]},saveToSentItems:false})});if(response.status!==202)throw Error('reply_notice_unconfirmed');};}
}
export class ReplyAlerts {
  constructor(private service:CommunicationsService,private transport?:ReplyNoticeTransport){}
  async list(after?:string){const {actor,store}=this.service;await authorize(actor,'read');const page=await store.page<ReplyAlert>(actor.office,'replyAlerts',after,40,'__name__','asc',{field:'state',value:'open'}),items=[];
    for(const alert of page.items){const thread=await store.get<InboxThread>(actor.office,'threads',alert.threadId);if(thread?.lastInboundId===alert.messageId&&thread.status!=='resolved'&&(!thread.lastOutboundAt||thread.lastOutboundAt<alert.inboundAt))items.push(alert);}return {items,next:page.next};}
  async acknowledge(id:string,expected:number){const {actor,store,now}=this.service;await authorize(actor,actor.permissions.includes('manage')?'manage':'send');identifier(id);return store.transaction(actor.office,async tx=>{const alert=await tx.get<ReplyAlert>('replyAlerts',id);if(!alert)throw new CommunicationsError('reply_alert_not_found',404);if(alert.revision!==expected)throw new CommunicationsError('communications_revision_conflict',409);const saved={...alert,revision:alert.revision+1,updatedAt:now().toISOString(),acknowledgedAt:now().toISOString(),acknowledgedBy:actor.id};tx.put('replyAlerts',id,saved);return saved;});}
  async advance(after?:string){
    const {actor,store,now}=this.service;await authorize(actor,'manage');const policy=await new OfficeOperations(this.service).settings(),settings=await this.service.settings(),page=await store.page<ReplyAlert>(actor.office,'replyAlerts',after,40,'__name__','asc',{field:'state',value:'open'});
    let send:((recipient:string)=>Promise<void>)|undefined;
    if(policy.emailEnabled&&policy.emailRecipient&&(this.transport||communicationsReplyEmailEnabled.value()==='true'))try{send=await(this.transport??new GraphReplyNotices(process.env.WORKFORCE_DOCUMENT_MAIL_TENANT??'',process.env.WORKFORCE_DOCUMENT_MAIL_CLIENT??'')).prepareNotice();}catch{/* The UI queue remains usable without mail configuration. */}
    let notices=0;
    for(const row of page.items){const alert=await store.transaction(actor.office,async tx=>{
      const current=await tx.get<ReplyAlert>('replyAlerts',row.id),thread=await tx.get<InboxThread>('threads',row.threadId),currentPolicy=await tx.get<OperationsPolicy>('settings','operations'),currentSettings=await tx.get<Settings>('settings','office');
      if(!current||current.state==='closed')return null;if((currentPolicy?.revision??0)!==policy.revision||currentSettings?.revision!==settings.revision)throw new CommunicationsError('communications_configuration_changed',409);
      if(!thread||thread.lastInboundId!==row.messageId||thread.status==='resolved'||thread.lastOutboundAt&&thread.lastOutboundAt>=row.inboundAt){const closed={...current,state:'closed' as const,revision:current.revision+1,updatedAt:now().toISOString()};tx.put('replyAlerts',current.id,closed);return null;}
      const responseDueAt=businessDeadline(current.inboundAt,policy.responseMinutes,policy,settings.timezone),escalationDueAt=businessDeadline(current.inboundAt,policy.escalationMinutes,policy,settings.timezone),stage=now().toISOString()>=escalationDueAt?'escalated':now().toISOString()>=responseDueAt?'overdue':'new';
      const saved:ReplyAlert={...current,stage,assigneeId:stage==='escalated'&&policy.managerId?policy.managerId:thread.assigneeId??null,responseDueAt,escalationDueAt,revision:current.revision+1,updatedAt:now().toISOString(),...(stage!==current.stage?{acknowledgedAt:null,acknowledgedBy:null}:{})};tx.put('replyAlerts',current.id,saved);return saved;
    });
    if(alert&&send&&!alert.acknowledgedAt&&notices<3){const key=hash(alert.id,alert.stage),claimed=await store.transaction(actor.office,async tx=>{const old=await tx.get<Entity>('replyAlertMail',key),current=await tx.get<ReplyAlert>('replyAlerts',alert.id);if(old||!current||current.state!=='open'||current.acknowledgedAt||current.stage!==alert.stage)return false;tx.put('replyAlertMail',key,{id:key,revision:1,updatedAt:now().toISOString(),state:'unknown',alertId:alert.id,stage:alert.stage});return true;});
      if(claimed){notices++;let state='unknown';try{await authorize(actor,'manage');const fresh=await new OfficeOperations(this.service).settings();if(fresh.revision!==policy.revision||!fresh.emailEnabled||fresh.emailRecipient!==policy.emailRecipient)throw Error();await send(policy.emailRecipient);state='accepted';}catch{/* An uncertain submission is held, never automatically resent. */}await store.transaction(actor.office,async tx=>{const prior=await tx.get<Entity>('replyAlertMail',key);if(prior)tx.put('replyAlertMail',key,{...prior,revision:prior.revision+1,updatedAt:now().toISOString(),state,alertId:alert.id,stage:alert.stage});});}
    }}return {next:page.next};
  }
}
