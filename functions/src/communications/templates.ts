import {authorize,CommunicationsError,exact,hash,identifier,object,revision,text,type Contact} from './models.js';
import {audit,changed} from './store.js';
import {CommunicationsService} from './service.js';
import {Messaging} from './messaging.js';
import {renderTemplate,templateVariables,templateVersionId,textPurposes,type TextPurpose,type TextTemplate} from './templateModel.js';
function templateId(value:unknown){const id=identifier(value);if(id.length>64)throw new CommunicationsError('invalid_template_id');return id;}
export class Templates {
  constructor(private service:CommunicationsService){}
  private async editPermission(purpose:TextPurpose){await authorize(this.service.actor,'manage');if(purpose==='recognition')await authorize(this.service.actor,'recognition');}
  async list(after?:string){await authorize(this.service.actor,'read');return this.service.store.page<TextTemplate>(this.service.actor.office,'templates',after);}
  async detail(id:string,after?:string){const {actor,store}=this.service;await authorize(actor,'read');templateId(id);const template=await store.get<TextTemplate>(actor.office,'templates',id);if(!template)throw new CommunicationsError('template_not_found',404);return {template,versions:await store.page<TextTemplate>(actor.office,'templateHistory_'+id,after)};}
  async save(input:unknown){
    const {actor,store,now}=this.service;await authorize(actor,'manage');const data=object(input);exact(data,['id','key','revision','name','language','purpose','body']);const expected=revision(data.revision),id=data.id?templateId(data.id):hash('template',actor.office,actor.id,identifier(data.key)),name=text(data.name,160),purpose=text(data.purpose,30) as TextPurpose,body=text(data.body,1600);
    if(!name||!body||!textPurposes.includes(purpose))throw new CommunicationsError('invalid_text_template');templateVariables(body);let language:string;try{language=Intl.getCanonicalLocales(text(data.language,35))[0]!;if(!language)throw Error();}catch{throw new CommunicationsError('invalid_template_language');}
    await this.editPermission(purpose);const old=await store.get<TextTemplate>(actor.office,'templates',id);if(old)await this.editPermission(old.purpose);
    return store.transaction(actor.office,async tx=>{const prior=await tx.get<TextTemplate>('templates',id);if(prior&&expected===0&&prior.ownerId===actor.id&&prior.name===name&&prior.language===language&&prior.purpose===purpose&&prior.body===body)return prior;
      const saved=changed(prior,expected,{id,revision:expected+1,updatedAt:now().toISOString(),name,language,purpose,body,state:'draft' as const,ownerId:prior?.ownerId??actor.id,approvedBy:null,approvedAt:null,withdrawnThroughVersion:prior?.withdrawnThroughVersion??0});tx.put('templates',id,saved);tx.put('templateHistory_'+id,templateVersionId(saved.revision),saved);audit(tx,actor.id,'template_drafted',id,saved.updatedAt);return saved;
    });
  }
  async review(id:string,input:unknown,action:'approve'|'archive'){
    const {actor,store,now}=this.service;templateId(id);const data=object(input);exact(data,['revision']);const expected=revision(data.revision),snapshot=(await this.detail(id)).template;await this.editPermission(snapshot.purpose);
    return store.transaction(actor.office,async tx=>{const prior=await tx.get<TextTemplate>('templates',id);if(!prior)throw new CommunicationsError('template_not_found',404);if(prior.state==='archived'&&action==='approve')throw new CommunicationsError('revise_archived_template_first',409);
      const saved=changed(prior,expected,{...prior,state:action==='approve'?'approved' as const:'archived' as const,approvedBy:action==='approve'?actor.id:prior.approvedBy,approvedAt:action==='approve'?now().toISOString():prior.approvedAt,updatedAt:now().toISOString(),withdrawnThroughVersion:action==='archive'?expected+1:prior.withdrawnThroughVersion??0});tx.put('templates',id,saved);tx.put('templateHistory_'+id,templateVersionId(saved.revision),saved);audit(tx,actor.id,'template_'+action,id,saved.updatedAt);return saved;
    });
  }
  async preview(id:string,input:unknown){
    const {actor,store}=this.service;await authorize(actor,'read');templateId(id);const data=object(input);exact(data,['revision','contactId']);const version=revision(data.revision),template=await store.get<TextTemplate>(actor.office,'templateHistory_'+id,templateVersionId(version));if(!template)throw new CommunicationsError('template_version_not_found',404);
    const contact=data.contactId?await store.get<Contact>(actor.office,'contacts',identifier(data.contactId)):null;if(data.contactId&&!contact)throw new CommunicationsError('contact_unavailable',404);
    return {template,...renderTemplate(template,contact??{name:'Example Caregiver',firstName:'Example'}),contact:contact?this.service.contactView(contact):null,synthetic:!contact};
  }
  async prepare(id:string,input:unknown){
    const {actor}=this.service;await authorize(actor,'send');const data=object(input);exact(data,['revision','contactId','contactRevision','key']);const preview=await this.preview(id,{revision:data.revision,contactId:data.contactId});if(preview.template.purpose==='recognition')await authorize(actor,'recognition');if(!preview.contact||preview.missing.length||preview.template.state!=='approved')throw new CommunicationsError('template_preview_needs_review',409);
    return new Messaging(this.service).prepare({contactId:identifier(data.contactId),revision:revision(data.contactRevision),key:identifier(data.key),body:preview.body},undefined,{id,version:preview.template.revision,purpose:preview.template.purpose,language:preview.template.language});
  }
}
