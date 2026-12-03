import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse835,matches} from './parse.js';
import {reviewPage,importKey} from './store.js';
import {staffRouteReleased} from '../workforce/staffRelease.js';
import {requirePermission,type Actor} from '../workforce/policy.js';

const sample=readFileSync(new URL('../../test-fixtures/synthetic-hha-export.835',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const actor:Actor={uid:'tester',grant:{active:true,role:'office',offices:['HOU'],permissions:['remittances.read','remittances.import']}};
test('sample balances claim payments to the BPR after PLB and exposes service and claim CAS separately',()=>{
 const [p]=parse835(sample);assert.ok(p);assert.equal(p.amount,42000);assert.equal(p.trace,'DEMO-1203');
 assert.deepEqual(p.claims.map(c=>c.paid),[24000,20000,0]);assert.equal(p.claims[0]!.lines[0]!.adjustments[0]!.cents,6000);
 assert.equal(p.claims[2]!.adjustments[0]!.reason,'197');assert.equal(p.providerAdjustments[0]!.cents,2000);
 const r=reviewPage([p],'denied',0,0);assert.deepEqual(r.counts,{all:3,paid:2,adjusted:2,denied:1});assert.equal(r.claims[0]!.reference,'DEMO-1003');
 assert(!matches({...p.claims[2]!,status:'1'},'denied'));assert(!matches({...p.claims[2]!,status:'22',paid:-100},'denied'));
});
test('interchange separators, repeated CAS groups, different envelopes and reversals',()=>{
 const text=sample.replace('CAS*CO*45*60','CAS*CO*45*40**94*20*1').replace('CLP*DEMO-1002*1*200*200','CLP*DEMO-1002*22*-200*-200');
 const p=parse835(text.replaceAll('*','|').replaceAll('~','!'))[0]!;
 assert.deepEqual(p.claims[0]!.lines[0]!.adjustments.map(a=>a.cents),[4000,2000]);assert.equal(p.claims[1]!.paid,-20000);
 assert.equal(importKey(parse835(sample)),importKey(parse835(sample.replaceAll('000000001','000000002').replaceAll('~\n','~'))));
 assert.throws(()=>importKey(parse835(sample+sample)),/overlapping_remittance/);
});
test('rejects incomplete or inconsistent files, wrong transaction types and ambiguous amounts',()=>{
 for(const bad of [sample.slice(0,-8),sample.replace('SE*20','SE*4'),sample.replace('GE*1*1','GE*2*1'),sample.replace('ST*835','ST*837'),sample.replace('X221A1','X279A1'),sample.replace('BPR*I*420','BPR*I*4xyz'),sample.replace('CAS*CO*197*100','CAS*CO*197*'),sample.replace('IEA*1*000000001','IEA*1*000000005')])assert.throws(()=>parse835(bad));
});
test('read and import require explicit Phase 2 release, office scope, permitted roles and grants',()=>{
 for(const mode of [{},{WORKFORCE_STAFF_PHASED_RELEASE:'true'},{WORKFORCE_STAFF_LATER_MODULES_APPROVED:'scheduling'}])assert.equal(staffRouteReleased(actor,'/staff/remittances/review',Date.now(),mode),false);
 process.env.WORKFORCE_STAFF_LATER_MODULES_APPROVED='remittances';
 assert.equal(staffRouteReleased(actor,'/staff/remittances/review'),true);
 assert.doesNotThrow(()=>requirePermission(actor,'remittances.read','HOU'));
 assert.throws(()=>requirePermission(actor,'remittances.read','OTHER'));
 assert.throws(()=>requirePermission({...actor,grant:{...actor.grant,role:'supervisor'}},'remittances.read','HOU'));
 assert.throws(()=>requirePermission({...actor,grant:{...actor.grant,permissions:['remittances.read']}},'remittances.import','HOU'));
});

test('line-delimited exports retain the final interchange terminator',()=>{
 const raw=sample.trimEnd().replaceAll('~\n','\n').replace(/~$/,'\n');
 assert.equal(parse835(raw)[0]!.claims.length,3);
});
