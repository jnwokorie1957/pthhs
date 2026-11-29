import test from 'node:test';
import assert from 'node:assert/strict';
import {ClientDirectory} from './clients.js';
import {readRequest, type ReadInput} from '../operations/reads.js';
import type {Actor} from './policy.js';

test('client mailing address goes through the actual SOAP patient-ID contract', async () => {
  const actor: Actor = {uid:'synthetic-staff',grant:{active:true,role:'owner',offices:['100'],permissions:['field_visits.manage']}};
  const requests: string[] = [];
  const workspace = {
    settings: async () => ({dataApproved:true,settings:{officeId:'100',revision:1,enabledReads:['SearchPatients','GetPatientDemographics','GetPatientAddress']}}),
    query: async (input: ReadInput) => {
      if (input.operation === 'GetPatientAddress') requests.push(readRequest(input));
      return {source:'hhaexchange',operation:input.operation,truncated:false,fetchedAt:'2026-11-28T15:00:00Z',
        records:input.operation === 'GetPatientAddress' ? [{Address1:'100 Synthetic Street',City:'Houston',State:'TX',Zip5:'77001'}]
          : [{PatientID:'123',OfficeID:'100',FirstName:'Synthetic',LastName:'Member',AdmissionID:'TEST-123',PatientStatusName:'Active'}]};
    },
  };
  const result = await new ClientDirectory(workspace as never, async () => actor).detail('123');
  assert.deepEqual(requests,['<PatientID>123</PatientID>']);
  assert.equal(result.addresses[0]?.Address1,'100 Synthetic Street');
  assert.equal(result.addressAvailable,true);
});
