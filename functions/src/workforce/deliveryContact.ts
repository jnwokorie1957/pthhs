import {kmsDocumentCipher, type DocumentEnvelope} from './documentEncryption.js';
import {WorkforceError} from './policy.js';

export type CopyChannel = 'email' | 'sms';

export function confirmedDeliveryContact(channel: unknown, input: unknown): string {
 if(channel!=='email'&&channel!=='sms')throw new WorkforceError(400,'invalid_request');
 const confirmation=input as {destination?:unknown;confirmed?:unknown}|undefined;
 if(confirmation?.confirmed!==true||typeof confirmation.destination!=='string')throw new WorkforceError(400,'delivery_contact_required');
 const value=confirmation.destination.trim();
 if(channel==='email'){
  if(value.length>254||!(/^[A-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i).test(value))throw new WorkforceError(400,'invalid_delivery_contact');
  return value;
 }
 if(!/^\+?[\d ().-]{10,21}$/.test(value))throw new WorkforceError(400,'invalid_delivery_contact');
 const digits=value.replace(/\D/g,'');
 const phone=digits.length===10?'1'+digits:digits;
 if(!/^1[2-9]\d{9}$/.test(phone))throw new WorkforceError(400,'invalid_delivery_contact');
 return '+'+phone;
}

type StoredContact={payload:string;envelope:DocumentEnvelope;confirmedAt:string};
export async function sealDeliveryContact(destination:string,context:string):Promise<StoredContact>{
 const {bytes,envelope}=await kmsDocumentCipher().encrypt(Buffer.from(destination),context);
 return {payload:bytes.toString('base64'),envelope,confirmedAt:new Date().toISOString()};
}
export async function openDeliveryContact(contact:StoredContact,context:string){
 const bytes=await kmsDocumentCipher().decrypt(Buffer.from(contact.payload,'base64'),contact.envelope,context);
 return {destination:bytes.toString('utf8'),confirmedAt:contact.confirmedAt};
}
