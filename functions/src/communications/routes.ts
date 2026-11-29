import {CommunicationsError,exact,object,type Actor} from './models.js';
import {CommunicationsService} from './service.js';
import type {Store} from './store.js';

export async function communicationsRoute(store:Store,actor:Actor,method:string,path:string,input:unknown){
 const service=new CommunicationsService(store,actor),data=object(input??{});
 if(method==='GET'&&path==='/settings'){exact(data,[]);return {ok:true,settings:await service.settings()}}
 if(method==='POST'&&path==='/settings')return {ok:true,settings:await service.configure(data)};
 if(method==='GET'&&path==='/contacts'){exact(data,['cursor']);if(data.cursor!==undefined&&typeof data.cursor!=='string')throw new CommunicationsError('invalid_communications_cursor');return {ok:true,...await service.contacts(data.cursor as string|undefined)}}
 if(method==='POST'&&path==='/contacts')return {ok:true,contact:await service.saveContact(data)};
 throw new CommunicationsError('communications_route_not_found',404);
}
