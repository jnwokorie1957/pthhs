import {Workflows} from './workflows.js';
import {Contacts} from './contacts.js';
import {Preferences} from './preferences.js';
import {Templates} from './templates.js';
import {Delivery} from './delivery.js';
import {OfficeOperations} from './operationsPolicy.js';
import {ReplyAlerts} from './replyAlerts.js';
import {Inbox,type TeamDirectory} from './inbox.js';
import {Connection,type ConnectionInspector} from './connection.js';
import {authorize,CommunicationsError,exact,object,identifier,revision,text,type Actor} from './models.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';
import type {NotificationDeliveryAdapter} from '../revisions/notifications.js';
import {SourceSync,type SourceWorkspace,type SyncKind} from './sources.js';
import {Outreach} from './outreach.js';
import {Reports} from './reports.js';
import {readiness} from './readiness.js';
import {notifyReport} from './reportMail.js';
import type {Store} from './store.js';

export async function communicationsRoute(store:Store,actor:Actor,method:string,path:string,input:unknown,transport?:()=>Promise<NotificationDeliveryAdapter>,workspace?:SourceWorkspace,options?:{connectionInspector?:ConnectionInspector;teamDirectory?:TeamDirectory}){
 const service=new CommunicationsService(store,actor),messaging=new Messaging(service,transport),outreach=new Outreach(service,workspace),reports=new Reports(service),data=object(input??{});
 if(method==='GET')await authorize(actor,'read');
 const workflows=new Workflows(service);
 if(method==='GET'&&path==='/workflow-triggers'){exact(data,['kind','cursor']);return {ok:true,...await workflows.triggers(text(data.kind,20),data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='GET'&&path==='/workflow-policy'){exact(data,[]);return {ok:true,policy:await workflows.policy()}}
 if(method==='POST'&&path==='/workflow-policy')return {ok:true,policy:await workflows.savePolicy(data)};
 if(method==='GET'&&path==='/workflows'){exact(data,['cursor']);return {ok:true,...await workflows.list(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/workflows')return {ok:true,workflow:await workflows.save(data)};
 if(method==='POST'&&path==='/workflows/advance'){exact(data,['cursor']);return {ok:true,...await workflows.advance(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='GET'&&path==='/workflow-calendar'){exact(data,['cursor']);return {ok:true,...await workflows.calendar(data.cursor===undefined?undefined:identifier(data.cursor))}}
 const workflowItem=path.match(/^\/workflows\/([A-Za-z0-9_-]+)(?:\/(preview|approve|pause|resume|cancel|queue))?$/);if(workflowItem){const id=workflowItem[1]!;if(method==='GET'&&!workflowItem[2]){exact(data,[]);return {ok:true,workflow:await workflows.detail(id)}}if(method==='POST'){if(workflowItem[2]==='queue'){exact(data,[]);return {ok:true,...await workflows.advance(undefined,id)}}if(workflowItem[2]==='preview'){exact(data,[]);return {ok:true,...await workflows.preview(id)}}if(['approve','pause','resume','cancel'].includes(workflowItem[2]??''))return {ok:true,workflow:await workflows.review(id,data,workflowItem[2] as 'approve'|'pause'|'resume'|'cancel')};}}
 const contacts=new Contacts(service);
 if(path==='/contact-index'&&method==='GET'){exact(data,[]);return {ok:true,index:await contacts.indexStatus()}}
 if(path==='/contact-index/advance'&&method==='POST'){exact(data,[]);return {ok:true,index:await contacts.advanceIndex()}}
 if(path==='/recipients/preview'&&method==='POST')return {ok:true,...await contacts.preview(data)};
 const contactItem=path.match(/^\/contacts\/([A-Za-z0-9_-]+)$/);if(method==='GET'&&contactItem){exact(data,[]);return {ok:true,contact:await contacts.detail(contactItem[1]!)}}
 const startConversation=path.match(/^\/contacts\/([A-Za-z0-9_-]+)\/conversation$/);if(method==='POST'&&startConversation){exact(data,[]);return {ok:true,thread:await contacts.conversation(startConversation[1]!)}}
 const association=path.match(/^\/threads\/([A-Za-z0-9_-]+)\/associate$/);if(method==='POST'&&association)return {ok:true,thread:await contacts.associate(association[1]!,data)};
 const preferences=new Preferences(service);
 if(method==='GET'&&path==='/preference-reviews'){exact(data,['cursor']);return {ok:true,...await preferences.reviewQueue(data.cursor===undefined?undefined:identifier(data.cursor))}}
 const preference=path.match(/^\/contacts\/([A-Za-z0-9_-]+)\/(preferences|opt-out)$/);if(preference){const id=preference[1]!;if(method==='GET'&&preference[2]==='preferences'){exact(data,['cursor','optOutCursor']);return {ok:true,...await preferences.detail(id,data.cursor===undefined?undefined:identifier(data.cursor),data.optOutCursor===undefined?undefined:identifier(data.optOutCursor))}}if(method==='POST')return preference[2]==='preferences'?{ok:true,preferences:await preferences.save(id,data)}:{ok:true,...await preferences.recordOptOut(id,data)};}
 const templates=new Templates(service);
 if(method==='GET'&&path==='/templates'){exact(data,['cursor']);return {ok:true,...await templates.list(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/templates')return {ok:true,template:await templates.save(data)};
 const templateItem=path.match(/^\/templates\/([A-Za-z0-9_-]+)(?:\/(approve|archive|preview|prepare))?$/);if(templateItem){const id=templateItem[1]!;if(method==='GET'&&!templateItem[2]){exact(data,['cursor']);return {ok:true,...await templates.detail(id,data.cursor===undefined?undefined:identifier(data.cursor))}}if(method==='POST'){if(templateItem[2]==='approve'||templateItem[2]==='archive')return {ok:true,template:await templates.review(id,data,templateItem[2])};if(templateItem[2]==='preview')return {ok:true,...await templates.preview(id,data)};if(templateItem[2]==='prepare')return {ok:true,message:await templates.prepare(id,data)};}}
 const delivery=new Delivery(service);
 if(method==='GET'&&path==='/delivery'){exact(data,['cursor','view']);return {ok:true,...await delivery.page(data.cursor===undefined?undefined:identifier(data.cursor),data.view===undefined?'attention':text(data.view,20))}}
 const deliveryItem=path.match(/^\/delivery\/([A-Za-z0-9_-]+)(?:\/(replacement|expire))?$/);if(deliveryItem){const id=deliveryItem[1]!;if(method==='GET'&&!deliveryItem[2]){exact(data,['cursor']);return {ok:true,...await delivery.detail(id,data.cursor===undefined?undefined:identifier(data.cursor))}}if(method==='POST'&&deliveryItem[2]==='replacement')return {ok:true,message:await delivery.replacement(id,data)};if(method==='POST'&&deliveryItem[2]==='expire'){exact(data,['revision']);return {ok:true,message:await messaging.expireClaim(id,revision(data.revision))}}}
 const operations=new OfficeOperations(service,options?.teamDirectory),alerts=new ReplyAlerts(service);
 if(method==='GET'&&path==='/operations'){exact(data,[]);return {ok:true,policy:await operations.settings()}}
 if(method==='POST'&&path==='/operations')return {ok:true,policy:await operations.save(data)};
 if(method==='GET'&&path==='/alerts'){exact(data,['cursor']);return {ok:true,...await alerts.list(data.cursor===undefined?undefined:identifier(data.cursor))}}
 const acknowledge=path.match(/^\/alerts\/([A-Za-z0-9_-]+)\/acknowledge$/);if(method==='POST'&&acknowledge){exact(data,['revision']);return {ok:true,alert:await alerts.acknowledge(acknowledge[1]!,revision(data.revision))}}
 const inbox=new Inbox(service,options?.teamDirectory);
 if(method==='GET'&&path==='/team'){exact(data,[]);return {ok:true,items:await inbox.team()}}
 const conversation=path.match(/^\/threads\/([A-Za-z0-9_-]+)(?:\/(notes|read|claim))?$/);
 if(conversation){const id=conversation[1]!;if(method==='GET'&&!conversation[2]){exact(data,['cursor']);return {ok:true,...await inbox.detail(id,data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'){if(!conversation[2])return {ok:true,thread:await inbox.update(id,data)};if(conversation[2]==='notes')return {ok:true,note:await inbox.note(id,data)};if(conversation[2]==='read'){exact(data,['seenAt']);return {ok:true,thread:await inbox.markRead(id,data.seenAt)}}if(conversation[2]==='claim'){exact(data,['release']);if(data.release!==undefined&&typeof data.release!=='boolean')throw new CommunicationsError('invalid_conversation_claim');return {ok:true,thread:await inbox.claim(id,data.release===true)}}}}
 const connection=new Connection(service,options?.connectionInspector);
 if(method==='GET'&&path==='/connection'){exact(data,[]);return {ok:true,...await connection.status()}}
 if(method==='POST'&&path==='/connection/probe'){exact(data,[]);return {ok:true,receipt:await connection.probe()}}
 if(method==='POST'&&path==='/connection/acceptance')return {ok:true,acceptance:await connection.recordAcceptance(data)};
 if(method==='GET'&&path==='/readiness'){exact(data,[]);return {ok:true,...await readiness(service,workspace)}}
 if(method==='POST'&&path==='/readiness/probe'){exact(data,[]);return {ok:true,...await readiness(service,workspace,true)}}
 if(method==='GET'&&path==='/settings'){exact(data,[]);return {ok:true,settings:await service.settings()}}
 if(method==='POST'&&path==='/settings')return {ok:true,settings:await service.configure(data)};
 if(method==='GET'&&path==='/contacts'){exact(data,['cursor','q','kind','status','purpose','eligible']);if(data.eligible!==undefined&&!['true','false'].includes(String(data.eligible)))throw new CommunicationsError('invalid_contact_filter');if(data.cursor!==undefined&&typeof data.cursor!=='string')throw new CommunicationsError('invalid_communications_cursor');return {ok:true,...await service.contacts(data.cursor as string|undefined,data.q===undefined?'':text(data.q,160),{kind:data.kind===undefined?undefined:text(data.kind,30),status:data.status===undefined?undefined:text(data.status,30),purpose:data.purpose===undefined?undefined:text(data.purpose,30),eligible:data.eligible==='true'})}}
 if(method==='POST'&&path==='/contacts')return {ok:true,contact:await service.saveContact(data)};
 if(method==='GET'&&path==='/birthdays'){exact(data,['cursor']);return {ok:true,...await outreach.birthdays(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/birthdays/plan'){exact(data,['cursor']);return {ok:true,...await outreach.plan(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='GET'&&path==='/mail'){exact(data,['cursor']);return {ok:true,...await outreach.mail(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/mail')return {ok:true,task:await outreach.createMail(data)};
 const mail=path.match(/^\/mail\/([A-Za-z0-9_-]+)$/);if(method==='POST'&&mail)return {ok:true,task:await outreach.updateMail(mail[1]!,data)};
 if(method==='GET'&&path==='/reports'){exact(data,['cursor']);return {ok:true,...await reports.list(data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/reports'){exact(data,['from','to']);return {ok:true,report:await reports.start(text(data.from,10),text(data.to,10))}}
 const report=path.match(/^\/reports\/([A-Za-z0-9_-]+)\/(advance|rows)$/);
 if(report&&method==='POST'&&report[2]==='advance'){exact(data,[]);return {ok:true,report:await reports.advance(report[1]!)}}
 if(report&&method==='GET'&&report[2]==='rows'){exact(data,['cursor']);return {ok:true,...await reports.rows(report[1]!,data.cursor===undefined?undefined:identifier(data.cursor))}}
 const notify=path.match(/^\/reports\/([A-Za-z0-9_-]+)\/notify$/);if(notify&&method==='POST'){await authorize(actor,'manage');exact(data,[]);const row=await store.get<import('./reports.js').Report>(actor.office,'reports',notify[1]!);if(!row)throw new CommunicationsError('report_not_found',404);return {ok:true,notice:await notifyReport(service,row)}}
 if(method==='GET'&&path==='/sync'){exact(data,['cursor']);const page=await store.page<import('./sources.js').SyncState>(actor.office,'sync',data.cursor===undefined?undefined:identifier(data.cursor));return {ok:true,...page,items:page.items.map(({id,state,baselineComplete,lastCompletedAt,processed,pending,error})=>({id,state,baselineComplete,lastCompletedAt,processed,remaining:pending.length,error}))}}
 if(method==='POST'&&path==='/sync'){exact(data,['kind']);if(!workspace)throw new CommunicationsError('communications_source_unavailable',503);const state=await new SourceSync(service,workspace).run(data.kind as SyncKind);return {ok:true,state:state.state,remaining:state.pending.length,processed:state.processed,baselineComplete:state.baselineComplete}}
 if(method==='GET'&&path==='/threads'){exact(data,['cursor','view','q']);return {ok:true,...await inbox.page(data.cursor===undefined?undefined:identifier(data.cursor),data.view===undefined?'all':text(data.view,30),data.q===undefined?'':text(data.q,160))}}
 const thread=path.match(/^\/threads\/([A-Za-z0-9_-]+)\/messages$/);
 if(method==='GET'&&thread){exact(data,['cursor','latest']);if(data.latest!==undefined&&data.latest!=='true')throw new CommunicationsError('invalid_conversation_order');return {ok:true,...await messaging.messages(thread[1]!,data.cursor===undefined?undefined:identifier(data.cursor),data.latest==='true')}}
 if(method==='POST'&&path==='/messages')return {ok:true,message:await messaging.prepare(data)};
 const action=path.match(/^\/messages\/([A-Za-z0-9_-]+)\/(send|reconcile|cancel)$/);
 if(method==='POST'&&action){exact(data,action[2]==='reconcile'?[]:['revision']);return {ok:true,message:action[2]==='send'?await messaging.send(action[1]!,revision(data.revision)):action[2]==='cancel'?await messaging.cancel(action[1]!,revision(data.revision)):await messaging.reconcile(action[1]!)}}
 throw new CommunicationsError('communications_route_not_found',404);
}
