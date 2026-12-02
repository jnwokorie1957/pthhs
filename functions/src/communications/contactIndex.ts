import {hash,type Contact,type Entity} from './models.js';
import type {Transaction} from './store.js';
export interface ContactIndex extends Entity {fingerprint:string;tokens:string[]}
export const searchWords=(value:string)=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
export function queryTokens(value:string){const digits=value.replace(/\D/g,'');return /^[\d\s()+.-]+$/.test(value)&&digits.length>=3?['p:'+digits]:searchWords(value).map(word=>/^\d{3,}$/.test(word)?'p:'+word:'n:'+word.slice(0,40));}
export function contactIndex(contact:Contact):ContactIndex{
 const tokens=new Set<string>(['k:'+contact.kind,'s:'+contact.status]);for(const word of searchWords(contact.name+' '+contact.firstName))for(let length=1;length<=Math.min(word.length,40);length++)tokens.add('n:'+word.slice(0,length));
 for(const phone of [contact.phone,contact.candidatePhone]){const digits=phone.replace(/\D/g,'');for(let start=0;start<digits.length;start++)for(let length=3;length<=digits.length-start;length++)tokens.add('p:'+digits.slice(start,start+length));}
 const values=[...tokens].sort();return {id:contact.id,revision:contact.revision,updatedAt:contact.updatedAt,tokens:values,fingerprint:hash(values)};
}
export function writeContactIndex(tx:Transaction,contact:Contact,prior:ContactIndex|null){const next=contactIndex(contact);if(next.fingerprint!==prior?.fingerprint)tx.put('contactSearch',contact.id,next);}
