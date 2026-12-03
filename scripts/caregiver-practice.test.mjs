import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';

test('separate practice applications retain their own answers and step only in the active session',()=>{
  const listeners=new Map();
  const window={CaregiverEntry:{personal:true}};
  const document={addEventListener:(type,fn)=>listeners.set(type,fn),getElementById:()=>null};
  vm.runInNewContext(fs.readFileSync(new URL('../public/assets/caregiver-practice.js',import.meta.url),'utf8'),
    {window,document,location:{search:'?preview=john-doe'},URLSearchParams,crypto:{randomUUID}});
  const practice=window.CaregiverPractice,user={uid:'sample'};
  practice.enable({...user,applicationsEnabled:true});
  const first=practice.create();
  practice.request('/application',{answers:{firstName:'Alex'}},user);
  practice.rememberStep('Contact information');
  const second=practice.create();
  assert.notEqual(first,second);
  assert.equal(practice.resume(),'PAS attendant role');
  assert.equal(practice.request('/application',undefined,user).application,null);
  assert.equal(practice.items().length,2);
  practice.select(first);
  assert.equal(practice.resume(),'Contact information');
  assert.equal(practice.request('/application',undefined,user).application.answers.firstName,'Alex');
  assert.throws(()=>practice.request('/application',{answers:{}},{uid:'different'}),/account changed/);
  listeners.get('workforce-session-cleared')();
  assert.equal(practice.active,false);
  assert.equal(practice.items().length,0);
});
