import test from 'node:test';
import assert from 'node:assert/strict';
import {credentialRef,loadCredentials} from './credentials.js';
import {configuredConnector} from './connector.js';
import {productionProject} from '../portalResources.js';

const project='synthetic-eligibility',ref=credentialRef(project,project,'test','2')!;
const data={environment:'test',submitterId:'SYNTHETIC',password:'TEST-ONLY',providerNpi:'1234567893',receiverId:'617591011TIELT'};
const response=(payload:unknown)=>new Response(JSON.stringify({payload:{data:Buffer.from(JSON.stringify(payload)).toString('base64')}}));
test('the worker pins a numeric version and separates test and production projects',()=>{
  assert.ok(ref);assert.ok(credentialRef(productionProject,productionProject,'production','1'));
  assert.equal(credentialRef(project,project,'test','latest'),undefined);
  assert.equal(credentialRef(project,project,'production','2'),undefined);
  assert.equal(credentialRef(productionProject,productionProject,'test','2'),undefined);
  assert.equal(credentialRef(project,'other-project','test','2'),undefined);
});
test('approved synthetic wiring resolves only the pinned secret and validates its stage',async()=>{
  const cfg=await loadCredentials(ref,()=>true,async(url,init)=>{
    assert.equal(url,'https://secretmanager.googleapis.com/v1/projects/synthetic-eligibility/secrets/tmhp-eligibility-test/versions/2:access');
    assert.equal(init?.redirect,'error');return response(data);
  },async()=>'synthetic-token');
  assert.equal(cfg.providerNpi,data.providerNpi);
  for(const payload of [{...data,environment:'production'},{...data,password:null},{...data,providerNpi:'bad'}]){
    await assert.rejects(loadCredentials(ref,()=>true,async()=>response(payload),async()=>'synthetic-token'),/connection_pending/);
  }
});
test('a missing certified codec or closed gate never reads credentials or transmits',async()=>{
  const unexpected=async()=>{assert.fail('unexpected credential access');};
  await assert.rejects(loadCredentials(ref,()=>false,unexpected,unexpected),/connection_pending/);
  const connector=configuredConnector(undefined,unexpected);
  const result=await connector.verify({asOf:'2026-12-01',traceId:'synthetic',identity:{medicaidId:'000000001',lastName:'Synthetic',birthDate:null}});
  assert.equal(result.reason,'connection_pending');
});
