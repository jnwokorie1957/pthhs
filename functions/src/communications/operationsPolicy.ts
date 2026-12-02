import {authorize,CommunicationsError,exact,object,revision,text,type Entity} from './models.js';
import {audit,changed} from './store.js';
import {CommunicationsService} from './service.js';
import {Inbox,type TeamDirectory} from './inbox.js';
import {addDays,officeClock,zonedInstant} from './calendar.js';

export interface OperationsPolicy extends Entity {start:string;end:string;weekdays:number[];responseMinutes:number;escalationMinutes:number;managerId:string;emailRecipient:string;emailEnabled:boolean}
export function operationsDefaults():OperationsPolicy{return {id:'operations',revision:0,updatedAt:'',start:'08:00',end:'17:00',weekdays:[1,2,3,4,5],responseMinutes:30,escalationMinutes:120,managerId:'',emailRecipient:'',emailEnabled:false}}
export class OfficeOperations {
  constructor(private service:CommunicationsService,private directory?:TeamDirectory){}
  async settings(){await authorize(this.service.actor,'read');return {...operationsDefaults(),...await this.service.store.get<OperationsPolicy>(this.service.actor.office,'settings','operations')}}
  async save(input:unknown){
    const {actor,store,now}=this.service;await authorize(actor,'manage');const data=object(input);exact(data,['revision','start','end','weekdays','responseMinutes','escalationMinutes','managerId','emailRecipient','emailEnabled']);
    const prior=await this.settings(),next={...prior},expected=revision(data.revision);
    for(const key of ['start','end','managerId','emailRecipient'] as const)if(data[key]!==undefined)next[key]=text(data[key],key==='emailRecipient'?254:128);
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(next.end)||next.start>=next.end)throw new CommunicationsError('invalid_office_hours');
    if(data.weekdays!==undefined){if(!Array.isArray(data.weekdays)||!data.weekdays.length||data.weekdays.length>7||!data.weekdays.every(value=>Number.isInteger(value)&&value>=0&&value<=6))throw new CommunicationsError('invalid_office_weekdays');next.weekdays=[...new Set(data.weekdays as number[])];}
    for(const key of ['responseMinutes','escalationMinutes'] as const)if(data[key]!==undefined){if(!Number.isInteger(data[key])||Number(data[key])<1||Number(data[key])>10080)throw new CommunicationsError('invalid_reply_deadline');next[key]=Number(data[key]);}
    if(next.escalationMinutes<next.responseMinutes)throw new CommunicationsError('invalid_reply_escalation');
    if(data.emailEnabled!==undefined){if(typeof data.emailEnabled!=='boolean')throw new CommunicationsError('invalid_reply_email_setting');next.emailEnabled=data.emailEnabled;}
    if(next.emailEnabled&&!next.emailRecipient)throw new CommunicationsError('reply_email_recipient_required');
    if(next.emailRecipient&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(next.emailRecipient))throw new CommunicationsError('invalid_reply_email_recipient');
    if(data.managerId&&!(await new Inbox(this.service,this.directory).team()).some(person=>person.id===next.managerId))throw new CommunicationsError('conversation_assignee_not_available',409);
    return store.transaction(actor.office,async tx=>{const current=await tx.get<OperationsPolicy>('settings','operations'),saved=changed(current,expected,{...next,updatedAt:now().toISOString()});tx.put('settings','operations',saved);audit(tx,actor.id,'reply_policy_updated','operations',saved.updatedAt);return saved;});
  }
}

/** Counts only configured office hours; Friday evening deadlines continue on Monday. */
export function businessDeadline(from:string,minutes:number,policy:OperationsPolicy,timezone:string){
  const start=Date.parse(from);if(!Number.isFinite(start))throw new CommunicationsError('invalid_reply_time');
  let date=officeClock(new Date(start),timezone).date,remaining=minutes*60000;
  for(let day=0;day<90;day++,date=addDays(date,1)){
    if(!policy.weekdays.includes(new Date(date+'T12:00:00Z').getUTCDay()))continue;
    const left=Math.max(start,Date.parse(zonedInstant(date,policy.start,timezone))),right=Date.parse(zonedInstant(date,policy.end,timezone));
    const available=Math.max(0,right-left);if(remaining<=available)return new Date(left+remaining).toISOString();remaining-=available;
  }
  throw new CommunicationsError('reply_deadline_out_of_range');
}
