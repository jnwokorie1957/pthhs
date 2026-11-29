import test from 'node:test';
import assert from 'node:assert/strict';
import {staffCommunicationsActor,currentStaffCommunicationsActor} from './staff.js';
import {requirePermission,type Actor as StaffActor} from '../workforce/policy.js';
import {staffRouteReleased} from '../workforce/staffRelease.js';
test('communications grants are explicit and office-scoped without clinical/admin inheritance',()=>{
 const staff:StaffActor={uid:'synthetic-staff',grant:{active:true,role:'office',offices:['100'],permissions:['communications.read','communications.send']}};
 assert.deepEqual(staffCommunicationsActor(staff,'100').permissions,['read','send']);assert.throws(()=>staffCommunicationsActor(staff,'200'));assert.throws(()=>staffCommunicationsActor({...staff,grant:{...staff.grant,permissions:[]}},'100'));assert.throws(()=>currentStaffCommunicationsActor(staff.uid,{...staff.grant,active:false},'100'),/communications_forbidden/);
 assert.throws(()=>requirePermission(staff,'documents.review','100'));assert.throws(()=>currentStaffCommunicationsActor(staff.uid,{...staff.grant,role:'supervisor',permissions:['communications.read','communications.recognition']},'100'));
});
test('recognition is a separate narrow personnel purpose and obeys staff release controls',()=>{
 const staff:StaffActor={uid:'synthetic-hr',grant:{active:true,role:'hr',offices:['100'],permissions:['communications.read','communications.recognition']}};assert.ok(staffCommunicationsActor(staff,'100').permissions.includes('recognition'));assert.throws(()=>requirePermission(staff,'documents.review','100'));
 assert.equal(staffRouteReleased(staff,'/staff/communications/contacts',Date.now(),{WORKFORCE_STAFF_PHASED_RELEASE:'true',WORKFORCE_STAFF_LATER_MODULES_APPROVED:''}),false);
 assert.equal(staffRouteReleased(staff,'/staff/communications/contacts',Date.now(),{WORKFORCE_STAFF_PHASED_RELEASE:'true',WORKFORCE_STAFF_LATER_MODULES_APPROVED:'communications'}),true);
});
