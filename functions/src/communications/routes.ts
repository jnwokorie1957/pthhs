import {CommunicationsError,exact,object,identifier,revision,type Actor} from './models.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';
import type {NotificationDeliveryAdapter} from '../revisions/notifications.js';
import {SourceSync,type SourceWorkspace,type SyncKind} from './sources.js';
import type {Store} from './store.js';

export async function communicationsRoute(store:Store,actor:Actor,method:string,path:string,input:unknown,transport?:()=>Promise<NotificationDeliveryAdapter>,workspace?:SourceWorkspace){
 const service=new CommunicationsService(store,actor),messaging=new Messaging(service,transport),data=object(input??{});
 if(method==='GET'&&path==='/settings'){exact(data,[]);return {ok:true,settings:await service.settings()}}
 if(method==='POST'&&path==='/settings')return {ok:true,settings:await service.configure(data)};
 if(method==='GET'&&path==='/contacts'){exact(data,['cursor']);if(data.cursor!==undefined&&typeof data.cursor!=='string')throw new CommunicationsError('invalid_communications_cursor');return {ok:true,...await service.contacts(data.cursor as string|undefined)}}
 if(method==='POST'&&path==='/contacts')return {ok:true,contact:await service.saveContact(data)};
 if(method==='GET'&&path==='/sync'){exact(data,['cursor']);const page=await store.page<import('./sources.js').SyncState>(actor.office,'sync',data.cursor===undefined?undefined:identifier(data.cursor));return {ok:true,...page,items:page.items.map(({id,state,baselineComplete,lastCompletedAt,processed,pending,error})=>({id,state,baselineComplete,lastCompletedAt,processed,remaining:pending.length,error}))}}
 if(method==='POST'&&path==='/sync'){exact(data,['kind']);if(!workspace)throw new CommunicationsError('communications_source_unavailable',503);const state=await new SourceSync(service,workspace).run(data.kind as SyncKind);return {ok:true,state:state.state,remaining:state.pending.length,processed:state.processed,baselineComplete:state.baselineComplete}}
 if(method==='GET'&&path==='/threads'){exact(data,['cursor']);return {ok:true,...await messaging.threads(data.cursor===undefined?undefined:identifier(data.cursor))}}
 const thread=path.match(/^\/threads\/([A-Za-z0-9_-]+)\/messages$/);
 if(method==='GET'&&thread){exact(data,['cursor']);return {ok:true,...await messaging.messages(thread[1]!,data.cursor===undefined?undefined:identifier(data.cursor))}}
 if(method==='POST'&&path==='/messages')return {ok:true,message:await messaging.prepare(data)};
 const action=path.match(/^\/messages\/([A-Za-z0-9_-]+)\/(send|reconcile)$/);
 if(method==='POST'&&action){exact(data,action[2]==='send'?['revision']:[]);return {ok:true,message:action[2]==='send'?await messaging.send(action[1]!,revision(data.revision)):await messaging.reconcile(action[1]!)}}
 throw new CommunicationsError('communications_route_not_found',404);
}
