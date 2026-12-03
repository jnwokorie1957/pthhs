import test from 'node:test';
import assert from 'node:assert/strict';
import type {Firestore} from 'firebase-admin/firestore';
import {TwilioRestAdapter, type TwilioConfig} from '../revisions/notifications.js';
import {smsOptedOut} from './smsPreferences.js';
import {hash} from './models.js';
import {MemoryCommunicationsStore} from './store.js';

const sender = '+12025550199', recipient = '+12025550120';
const config: TwilioConfig = {accountSid: 'AC'+'1'.repeat(32), authToken: 'synthetic-token', from: sender};
function database(rows: Record<string, unknown>, reads: string[]) {
  const collection = (path: string): unknown => ({doc: (id: string) => ({
    get: async () => {reads.push(path+'/'+id);return {data: () => rows[path+'/'+id]};},
    collection: (name: string) => collection(path+'/'+id+'/'+name),
  })});
  return {collection} as unknown as Firestore;
}

test('one sender preference spans offices while contact records and other senders stay separate', async () => {
  const store = new MemoryCommunicationsStore(), id = hash(sender, recipient);
  await store.transaction('100', async tx => {
    tx.put('preferences', id, {optedOut: true});
    tx.put('contacts', 'synthetic-contact', {name: 'Synthetic person'});
  });
  assert.deepEqual(await store.get('200', 'preferences', id), {optedOut: true});
  assert.equal(await store.get('200', 'contacts', 'synthetic-contact'), null);
  assert.equal(await store.get('200', 'preferences', hash('+12025550198', recipient)), null);
  await store.transaction('200', async tx => tx.put('preferences', id, {optedOut: false}));
  assert.deepEqual(await store.get('100', 'preferences', id), {optedOut: false});
});

test('all SMS purposes can block before POST and hold safely when the preference lookup fails', async () => {
  const reads: string[] = [], path = 'communicationsSmsPreferences/'+hash(sender,recipient);
  const db = database({[path]: {optedOut: true}}, reads);
  let posts = 0;
  const request = async () => {posts++;throw Error('No provider call should occur');};
  const input = {outboxId: 'synthetic-message', attemptId: 'synthetic-attempt', to: recipient, body: 'Synthetic text'};
  const blocked = new TwilioRestAdapter(config, request as typeof fetch, phone => smsOptedOut(config,phone,db));
  assert.deepEqual(await blocked.submit(input), {state:'failed',providerId:null,errorCode:'sms_recipient_opted_out'});
  assert.deepEqual(reads, [path]);
  const unavailable = new TwilioRestAdapter(config, request as typeof fetch, async () => {throw Error('Private lookup failure');});
  assert.deepEqual(await unavailable.submit(input), {state:'not_submitted',providerId:null,errorCode:'sms_preferences_unavailable'});
  assert.equal(posts, 0);
});

test('a Messaging Service checks its reviewed receiving number and preserves provider reconciliation', async () => {
  const reads: string[] = [], serviceConfig = {accountSid:config.accountSid,authToken:config.authToken,messagingServiceSid:'MG'+'2'.repeat(32)};
  const db = database({
    'workspaceSettings/owner': {officeId:'100'},
    'communicationsOffices/100/settings/office': {senderNumber:sender},
    ['communicationsSmsPreferences/'+hash(sender,recipient)]: {optedOut:true},
  }, reads);
  assert.equal(await smsOptedOut(serviceConfig,recipient,db), true);
  const sid = 'SM'+'3'.repeat(32);
  const provider = new TwilioRestAdapter(config, async (_url, options) => {
    assert.equal(options?.method, 'GET');
    return new Response(JSON.stringify({sid,status:'delivered'}));
  }, async () => {throw Error('Preferences must not block receipt reconciliation');});
  assert.equal((await provider.reconcile({outboxId:'synthetic-message',attemptId:'synthetic-attempt',providerId:sid})).state,'delivered');
});
