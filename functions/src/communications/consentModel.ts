import {CommunicationsError,exact,hash,object,revision,text,type Actor,type Contact,type Entity} from './models.js';
import {textPurposes,type TextPurpose} from './templateModel.js';
import {calendarDate,zonedInstant} from './calendar.js';
export interface PurposeReview {allowed:boolean;phoneHash:string;reference:string;reviewedAt:string;reviewedBy:string;expiresAt:string|null}
export interface ContactPreferences extends Entity {language:string;enforcePurposes:boolean;reviews:Partial<Record<TextPurpose,PurposeReview>>}
export function preferenceDefaults(id:string):ContactPreferences{return {id,revision:0,updatedAt:'',language:'en',enforcePurposes:false,reviews:{}};}
export function consentStatus(profile:ContactPreferences|null,contact:Contact,purpose:TextPurpose,now:Date){
  if(!contact.phone||!contact.smsAllowed||!contact.reviewReference)return {allowed:false,reason:'phone_permission_needs_review',expiresAt:null};
  if(profile?.enforcePurposes){const review=profile.reviews[purpose];if(!review?.allowed)return {allowed:false,reason:'purpose_not_approved',expiresAt:review?.expiresAt??null};if(review.phoneHash!==hash(contact.phone))return {allowed:false,reason:'phone_changed',expiresAt:review.expiresAt};if(!review.reference||!Number.isFinite(Date.parse(review.reviewedAt))||Date.parse(review.reviewedAt)>now.getTime())return {allowed:false,reason:'purpose_review_invalid',expiresAt:review.expiresAt};if(review.expiresAt&&(!Number.isFinite(Date.parse(review.expiresAt))||Date.parse(review.expiresAt)<=now.getTime()))return {allowed:false,reason:'purpose_review_expired',expiresAt:review.expiresAt};return {allowed:true,reason:'purpose_review_current',expiresAt:review.expiresAt};}
  const reviewed=Date.parse(contact.reviewedAt),expiresAt=Number.isFinite(reviewed)?new Date(reviewed+30*86400000).toISOString():null;return {allowed:Number.isFinite(reviewed)&&reviewed<=now.getTime()&&now.getTime()-reviewed<=30*86400000,reason:'legacy_phone_review',expiresAt};
}
export function buildPreferences(input:unknown,prior:ContactPreferences|null,contact:Contact,actor:Actor,now:Date,timezone:string){
  const data=object(input);exact(data,['revision','language','reviews']);const expected=revision(data.revision);if((prior?.revision??0)!==expected)throw new CommunicationsError('communications_revision_conflict',409);const next={...preferenceDefaults(contact.id),...prior,reviews:{...prior?.reviews},revision:expected+1,updatedAt:now.toISOString()};
  if(data.language!==undefined)try{next.language=Intl.getCanonicalLocales(text(data.language,35))[0]!;if(!next.language)throw Error();}catch{throw new CommunicationsError('invalid_contact_language');}
  if(data.reviews!==undefined){const reviews=object(data.reviews);exact(reviews,textPurposes);if(Object.keys(reviews).length)next.enforcePurposes=true;
    for(const [purpose,value]of Object.entries(reviews)){if(purpose==='recognition'&&!actor.permissions.includes('recognition'))throw new CommunicationsError('communications_forbidden',403);const review=object(value);exact(review,['allowed','reference','expiresOn']);if(typeof review.allowed!=='boolean')throw new CommunicationsError('invalid_purpose_permission');const reference=text(review.reference??'',500);if(!reference)throw new CommunicationsError('purpose_review_reference_required');
      if(review.allowed&&(!contact.phone||!contact.smsAllowed||!contact.reviewReference||!reference))throw new CommunicationsError('review_phone_permission_first',409);
      let expiresAt:string|null=review.allowed?new Date(now.getTime()+30*86400000).toISOString():null;
      if(review.expiresOn!==undefined){expiresAt=review.expiresOn===null?null:zonedInstant(calendarDate(text(review.expiresOn,10)),'23:59',timezone);if(expiresAt&&Date.parse(expiresAt)<=now.getTime())throw new CommunicationsError('permission_expiry_must_be_future');}
      next.reviews[purpose as TextPurpose]={allowed:review.allowed,phoneHash:hash(contact.phone),reference,reviewedAt:now.toISOString(),reviewedBy:actor.id,expiresAt};
    }
  }return next;
}
