import {getFirestore} from 'firebase-admin/firestore';
import type {Request} from 'firebase-functions/v2/https';
import type {Response} from 'express';
import {recentWorkforceIdentity} from '../workforce/auth.js';
import {WorkforceError} from '../workforce/policy.js';
import {CommunicationsError,identifier} from './models.js';
import {currentStaffCommunicationsActor} from './staff.js';
import {FirestoreCommunicationsStore} from './store.js';
import {communicationsRoute} from './routes.js';
import {outgoingProvider} from './twilio.js';
import type {SourceWorkspace} from './sources.js';
export async function workforceCommunicationsHttp(req:Request,res:Response,path:string,uid:string,workspace:SourceWorkspace){try{
 if(!['GET','POST'].includes(req.method)||req.method==='POST'&&(!req.is('application/json')||req.rawBody.length>24000))throw new CommunicationsError('invalid_communications_request');
 if(req.get('X-Primetime-Data-Mode')?.trim().toLowerCase()==='demo')throw new CommunicationsError('demo_mode_live_request_denied',403);
 const db=getFirestore(),settings=(await db.collection('workspaceSettings').doc('owner').get()).data(),office=identifier(settings?.officeId),staff=await db.collection('workforceStaff').doc(uid).get(),actor=currentStaffCommunicationsActor(uid,staff.data(),office);
 actor.recheck=async()=>{if(await recentWorkforceIdentity(req)!==uid)throw new CommunicationsError('communications_identity_changed',403);const fresh=(await db.collection('workforceStaff').doc(uid).get()).data(),current=(await db.collection('workspaceSettings').doc('owner').get()).data();if(current?.officeId!==office||current?.revision!==settings?.revision)throw new CommunicationsError('communications_office_changed',409);const currentActor=currentStaffCommunicationsActor(uid,fresh,office);if(actor.permissions.some(permission=>!currentActor.permissions.includes(permission)))throw new CommunicationsError('communications_permission_changed',403)};
 const store=new FirestoreCommunicationsStore(db,true,async transaction=>{const row=(await transaction.get(db.collection('workforceStaff').doc(uid))).data(),current=currentStaffCommunicationsActor(uid,row,office);if(actor.permissions.some(permission=>!current.permissions.includes(permission)))throw new CommunicationsError('communications_permission_changed',403)});
 await actor.recheck();const result=await communicationsRoute(store,actor,req.method,path,req.method==='GET'?req.query:req.body,outgoingProvider,workspace);await actor.recheck();res.json({...result,officeId:office,permissions:actor.permissions});
 }catch(error){const known=error instanceof CommunicationsError||error instanceof WorkforceError;res.status(known?error.status:503).json({ok:false,error:known?error.code:'communications_unavailable'})}}
