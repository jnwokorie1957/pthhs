import test from "node:test";
import assert from "node:assert/strict";
import {deviceValid,mobile,codeVerifiedForSignIn} from "./caregiverVerification.js";
test("a remembered browser remains bound to the verified account, revocation state and expiry",()=>{
 const record={uid:"sample",expires:30000,authTime:100,remember:true,revokedAt:"v1"};
 assert.equal(deviceValid(record,"sample",110,"v1",29999),true);
 assert.equal(deviceValid(record,"another",100,"v1",100),false);
 assert.equal(deviceValid(record,"sample",110,"v2",100),false);
 assert.equal(deviceValid(record,"sample",110,"v1",30000),false);
 assert.equal(deviceValid(undefined,"sample",110,"v1",100),false);
});
test("a browser without remembered access requires its issuing sign-in",()=>{
 const record={uid:"sample",expires:30000,authTime:100,remember:false,revokedAt:"v1"};
 assert.equal(deviceValid(record,"sample",100,"v1",100),true);
 assert.equal(deviceValid(record,"sample",101,"v1",100),false);
});
test("verification destinations use normalized US mobile numbers",()=>{
 assert.equal(mobile("(713) 555-0142"),"+17135550142");
 assert.equal(mobile("+17135550142"),"+17135550142");
 assert.equal(mobile("713555"),"");assert.equal(mobile("phone:7135550142"),"");
});
test("a code counts as recent only for the sign-in that completed it",()=>{
  const now=2000000;
  const verified={authTime:10,verified:now-1};
  assert.equal(codeVerifiedForSignIn(verified,10,now),true);
  assert.equal(codeVerifiedForSignIn(verified,11,now),false);
  assert.equal(codeVerifiedForSignIn({...verified,verified:now-900000},10,now),false);
  assert.equal(codeVerifiedForSignIn({...verified,verified:now+1},10,now),false);
  assert.equal(codeVerifiedForSignIn(undefined,10,now),false);
});
