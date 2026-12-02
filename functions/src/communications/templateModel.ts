import {CommunicationsError,type Contact,type Entity,type Message} from './models.js';
export const textPurposes=['general','recognition','welcome','followup'] as const;
export type TextPurpose=typeof textPurposes[number];
export interface TextTemplate extends Entity {name:string;language:string;purpose:TextPurpose;body:string;state:'draft'|'approved'|'archived';ownerId:string;approvedBy:string|null;approvedAt:string|null;withdrawnThroughVersion:number}
export const templateVersionId=(value:number)=>'v'+String(value).padStart(10,'0');
export function templateVariables(body:string){const variables=[...body.matchAll(/\{([^{}]+)\}/g)].map(match=>match[1]!);if(variables.some(value=>!['name','firstName','agencyName'].includes(value))||/[{}]/.test(body.replace(/\{(?:name|firstName|agencyName)\}/g,'')))throw new CommunicationsError('unsupported_template_variable');return [...new Set(variables)];}
export function renderTemplate(template:Pick<TextTemplate,'body'>,contact:Pick<Contact,'name'|'firstName'>){const variables=templateVariables(template.body),values={name:contact.name,firstName:contact.firstName,agencyName:'Primetime Home Health Services'},missing=variables.filter(name=>!values[name as keyof typeof values]);let body=template.body;for(const variable of variables)body=body.replaceAll('{'+variable+'}',values[variable as keyof typeof values]||'{'+variable+'}');if(body.length>1600)missing.push('message_length');return {body,missing};}
export function assertTemplate(template:TextTemplate|null,current:TextTemplate|null,contact:Pick<Contact,'name'|'firstName'>,body:string){if(!template||template.state!=='approved'||!current||current.state==='archived'||template.revision<=(current.withdrawnThroughVersion??0))throw new CommunicationsError('template_not_approved',409);const rendered=renderTemplate(template,contact);if(rendered.missing.length||rendered.body!==body)throw new CommunicationsError('template_recipient_changed',409);}

export interface TemplateContext {id:string;version:number;purpose:TextPurpose;language:string}
export async function validatePinnedTemplate(read:(collection:string,id:string)=>Promise<TextTemplate|null>,message:Message,contact:Pick<Contact,'name'|'firstName'>){
 if(!message.templateId)return;
 if(!Number.isSafeInteger(message.templateVersion)||!message.templateVersion)throw new CommunicationsError('template_not_approved',409);
 const current=await read('templates',message.templateId),version=await read('templateHistory_'+message.templateId,templateVersionId(message.templateVersion));if(version?.purpose!==message.purpose||version?.language!==message.language)throw new CommunicationsError('template_not_approved',409);assertTemplate(version,current,contact,message.body);
}
