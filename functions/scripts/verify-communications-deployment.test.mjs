import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FUNCTION_NAME,JOB_NAME,expectedCommunicationsConfiguration,runVerification} from './verify-communications-deployment.mjs';

const source = readFileSync(new URL('../src/index.ts',import.meta.url),'utf8');
const uri='https://primetimecommunications-synthetic-uc.a.run.app', account='synthetic@primetimehomehealthservices.iam.gserviceaccount.com';
function resources() {
  return {
    fn:{name:FUNCTION_NAME,state:'ACTIVE',environment:'GEN_2',serviceConfig:{uri,serviceAccountEmail:account}},
    job:{name:JOB_NAME,state:'ENABLED',schedule:'*/5 * * * *',timeZone:'America/Chicago',attemptDeadline:'300s',retryConfig:{retryCount:0},httpTarget:{uri,httpMethod:'POST',oidcToken:{serviceAccountEmail:account}}},
  };
}
async function verify(values=resources()) {
  const calls=[], messages=[];
  const result=await runVerification({source,getAccessToken:async()=>'synthetic-token',fetcher:async(url,options)=>{
    calls.push({url,options});
    return new Response(JSON.stringify(url.includes('cloudscheduler')?values.job:values.fn));
  },output:{log:message=>messages.push(message),error:message=>messages.push(message)}});
  return {calls,messages,result};
}

test('the worker verifier reads only fixed infrastructure resources and never invokes the worker',async()=>{
  const {calls,messages,result}=await verify();
  assert.equal(result.exitCode,0);assert.equal(calls.length,2);
  assert.deepEqual(calls.map(call=>call.url).sort(),['https://cloudfunctions.googleapis.com/v2/'+FUNCTION_NAME,'https://cloudscheduler.googleapis.com/v1/'+JOB_NAME].sort());
  assert.ok(calls.every(call=>call.options.method==='GET'&&!call.options.body&&call.options.redirect==='error'));
  assert.match(messages[0],/acceptance remain separate/);
});

test('a paused schedule, wrong target or retry policy fails despite an active Function',async()=>{
  for (const change of [value=>value.job.state='PAUSED',value=>value.job.schedule='* * * * *',value=>value.job.httpTarget.uri='https://other.example',value=>value.job.retryConfig.retryCount=1]) {
    const values=resources();change(values);assert.equal((await verify(values)).result.exitCode,1);
  }
  assert.throws(()=>expectedCommunicationsConfiguration(source.replace('schedule: "*/5 * * * *"','schedule: "0 * * * *"')),/configuration_unrecognized/);
});

test('credential failures produce a bounded diagnostic without leaking exception text',async()=>{
  const messages=[];
  const result=await runVerification({source,getAccessToken:async()=>{throw Error('synthetic-private-token');},fetcher:async()=>{throw Error('must not request');},output:{log:message=>messages.push(message),error:message=>messages.push(message)}});
  assert.equal(result.exitCode,1);assert.doesNotMatch(JSON.stringify({result,messages}),/synthetic-private-token/);
});
