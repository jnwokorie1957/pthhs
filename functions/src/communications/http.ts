import {getFirestore} from 'firebase-admin/firestore';
import type {Response} from 'express';
import type {Request} from 'firebase-functions/v2/https';
import {requirePrimetimeAdmin,PrimetimeAuthError} from '../auth/admin.js';
import {parseGrant,requirePermission} from '../workforce/policy.js';
import {CommunicationsError,identifier,type Actor,type Permission} from './models.js';
import {FirestoreCommunicationsStore} from './store.js';
import {communicationsRoute} from './routes.js';
import {outgoingProvider} from './twilio.js';
import type {SourceWorkspace} from './sources.js';

async function permissions(uid:string,office:string):Promise<Permission[]>{
 const allowed:Permission[]=['read','manage','send'];
 const staff=await getFirestore().collection('workforceStaff').doc(uid).get();
 if(staff.exists){const actor={uid,grant:parseGrant(staff.data())};try{requirePermission(actor,'communications.recognition',office);allowed.push('recognition')}catch{try{requirePermission(actor,'documents.review',office);allowed.push('recognition')}catch{/* Separate purpose authority remains required. */}}}
 return allowed;
}
export async function communicationsHttp(request:Request,response:Response,path:string,uid:string,workspace?:SourceWorkspace){
 try{
  if(!['GET','POST'].includes(request.method))throw new CommunicationsError('communications_method_not_allowed',405);
  if(request.method==='POST'&&(!request.is('application/json')||request.rawBody.length>24000))throw new CommunicationsError('invalid_communications_request');
  const settings=(await getFirestore().collection('workspaceSettings').doc('owner').get()).data(),office=identifier(settings?.officeId);
  const allowed=await permissions(uid,office);
  const actor:Actor={id:uid,office,permissions:allowed,recheck:async()=>{
   const principal=await requirePrimetimeAdmin(request),current=(await getFirestore().collection('workspaceSettings').doc('owner').get()).data();
   if(principal.uid!==uid||current?.officeId!==office||current?.revision!==settings?.revision)throw new CommunicationsError('communications_scope_changed',409);
   const fresh=await permissions(uid,office);if(allowed.some(permission=>!fresh.includes(permission)))throw new CommunicationsError('communications_permission_changed',403);
  }};
  const result=await communicationsRoute(new FirestoreCommunicationsStore(),actor,request.method,path,request.method==='GET'?request.query:request.body,outgoingProvider,workspace);
  await actor.recheck!();response.status(200).json({...result,officeId:office,permissions:allowed});
 }catch(error){response.status(error instanceof CommunicationsError?error.status:error instanceof PrimetimeAuthError?error.statusCode:503).json({ok:false,error:error instanceof CommunicationsError||error instanceof PrimetimeAuthError?error.code:'communications_unavailable'})}
}
