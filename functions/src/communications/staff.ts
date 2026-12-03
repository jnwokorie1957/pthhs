import {parseGrant,requirePermission,type Actor as StaffActor,type Permission as StaffPermission} from '../workforce/policy.js';
import {CommunicationsError,type Actor,type Permission} from './models.js';
export const COMMUNICATIONS_STAFF_PERMISSIONS:Readonly<Record<Permission,StaffPermission>>={read:'communications.read',manage:'communications.manage',send:'communications.send',recognition:'communications.recognition'};
export function staffCommunicationsActor(staff:StaffActor,office:string):Actor{
 requirePermission(staff,'communications.read',office);const allowed:Permission[]=[];
 for(const [permission,grant]of Object.entries(COMMUNICATIONS_STAFF_PERMISSIONS))try{requirePermission(staff,grant,office);allowed.push(permission as Permission)}catch{/* A permission is explicit, including for owner roles. */}
 return {id:staff.uid,office,permissions:allowed};
}
export function currentStaffCommunicationsActor(uid:string,raw:unknown,office:string){try{return staffCommunicationsActor({uid,grant:parseGrant(raw)},office)}catch{throw new CommunicationsError('communications_forbidden',403)}}
