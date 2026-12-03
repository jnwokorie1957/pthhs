import {appendFileSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {verifyScheduledDeployment} from './verify-revision-monitor-deployment.mjs';

export const FUNCTION_NAME = 'projects/primetimehomehealthservices/locations/us-central1/functions/primetimeCommunications';
export const JOB_NAME = 'projects/primetimehomehealthservices/locations/us-central1/jobs/firebase-schedule-primetimeCommunications-us-central1';

export function expectedCommunicationsConfiguration(source) {
  const options = source.match(/export const primetimeCommunications\s*=[\s\S]*?onSchedule\(\{([\s\S]*?)\}, async/u)?.[1];
  if (!options || !/region:\s*"us-central1"/.test(options) || !/schedule:\s*"\*\/5 \* \* \* \*"/.test(options)
    || !/timeZone:\s*"America\/Chicago"/.test(options) || !/timeoutSeconds:\s*300/.test(options)
    || !/retryCount:\s*0/.test(options)) throw Error('communications_source_configuration_unrecognized');
  return {schedule:'*/5 * * * *',timeZone:'America/Chicago',attemptDeadline:'300s',retryCount:0};
}

export async function runVerification({source, fetcher, getAccessToken, output=console, summaryPath}={}) {
  try {
    const result = await verifyScheduledDeployment({expected:expectedCommunicationsConfiguration(source),functionName:FUNCTION_NAME,jobName:JOB_NAME,fetcher,getAccessToken});
    const message = 'Communications infrastructure: PASS (five-minute Scheduler, Function target and OIDC identity verified). Source, SMS and report-email acceptance remain separate.';
    output.log(message);
    if (summaryPath) appendFileSync(summaryPath, '\n'+message+'\n');
    return {exitCode:0,result};
  } catch (error) {
    const code = /^(monitor|communications)_[a-z0-9_]+$/.test(error?.message) ? error.message : 'communications_verification_unavailable';
    const message = `Communications infrastructure: FAIL (${code}). No function invocation, source read or message send was performed.`;
    output.error(message);
    if (summaryPath) appendFileSync(summaryPath, '\n'+message+'\n');
    return {exitCode:1,error:code};
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const source = readFileSync(new URL('../src/index.ts', import.meta.url),'utf8');
  process.exitCode = (await runVerification({source,summaryPath:process.env.GITHUB_STEP_SUMMARY})).exitCode;
}
