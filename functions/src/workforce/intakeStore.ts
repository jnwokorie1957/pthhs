import {applicationMailJob} from "./applicationMailPolicy.js";
import {initialHhaTransfer} from "./hhaApplicationPolicy.js";
import { createHash, randomUUID } from "node:crypto";
import { getFirestore, type Transaction } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { FORM_BUCKET } from "../forms/library.js";
import { parseGrant, requirePermission, validId, WorkforceError, type Actor } from "./policy.js";
import { saveIntake, submitIntake, type Intake } from "./intake.js";
import { prepareDocument, documentKind, documentSummary, missingRequiredDocuments, type DocumentKind, type PrivateDocument } from "./documents.js";
import { formSchema, formRecord, requireSignedCch, type FormKind, type FormRecord } from "./eforms.js";
import { EMPLOYER_NAME, EMPLOYER_ADDRESS, chicagoDate } from "./dates.js";
import { directoryEntry } from "./directory.js";
import { kmsDocumentCipher, type DocumentCipher } from "./documentEncryption.js";
import type { DocumentAccessCheck } from "./documentAccess.js";
import {publicOpportunity,type Opportunity} from './opportunities.js';
import {intakePacket} from './packet.js';

export function privateDocumentPath(uid: string, id: string, extension: "jpg" | "pdf" = "jpg"): string {
  if (!validId(uid) || !validId(id) || !["jpg", "pdf"].includes(extension)) throw new WorkforceError(400, "invalid_document_id");
  return `workforce-private/${uid}/${id}.${extension}`;
}
export function requireDocumentOwner(doc: PrivateDocument, uid: string): void {
  if (doc.uid !== uid) throw new WorkforceError(404, "document_not_found");
  if (doc.state !== "pending_review" || !doc.generation || !doc.sha256) throw new WorkforceError(409, "document_not_ready");
}
export class IntakeStore {
  constructor(private db = getFirestore(), private bucket = getStorage().bucket(FORM_BUCKET), private cipher?: DocumentCipher) {}
  private position(uid:string,id:string){if(!validId(id))throw new WorkforceError(400,'invalid_application_id');return this.app(uid).collection('positions').doc(id);}
  async applications(uid:string){
    const primary=await this.load(uid),positions=await this.app(uid).collection('positions').limit(100).get();
    return {items:[...(primary?[{applicationId:'',state:primary.state,revision:primary.revision,updatedAt:primary.updatedAt,submittedAt:primary.submittedAt,opportunity:primary.opportunity||null}]:[]),...positions.docs.map(d=>{const a=d.data() as Intake;return {applicationId:d.id,state:a.state,revision:a.revision,updatedAt:a.updatedAt,submittedAt:a.submittedAt,opportunity:a.opportunity||null};})]};
  }
  async startPosition(uid:string,id:string,office:string){
    if(!validId(id))throw new WorkforceError(400,'invalid_application_id');if(!validId(office))throw new WorkforceError(503,'intake_office_unconfigured');
    return this.db.runTransaction(async tx=>{
      const account=await this.employeeGuard(tx,uid),primaryRef=this.app(uid),primary=await tx.get(primaryRef);
      const listing=await tx.get(this.db.collection('workforceOpportunities').doc(id)),job=listing.data() as Opportunity|undefined;
      if(!job||!publicOpportunity(job))throw new WorkforceError(409,'opportunity_unavailable');
      if(job.office!==office)throw new WorkforceError(409,'office_application_review_required');
      const previous=primary.exists?primary.data() as Intake:null;
      const opportunity={id,location:job.public.location,weeklyHours:job.public.weeklyHours,office:job.office},now=new Date().toISOString();
      if(previous?.state!=='submitted'){
        if(previous?.opportunity&&previous.opportunity.id!==id)throw new WorkforceError(409,'finish_current_application');
        if(previous?.opportunity?.id===id)return {applicationId:'',application:previous};
        const next={...saveIntake(uid,previous,previous?.revision||0,previous?.answers||{},office,false,now),opportunity};
        if(!account.exists)tx.create(account.ref,{uid,employmentStatus:'applicant',office,createdAt:now});
        tx.set(primaryRef,next);tx.create(primaryRef.collection('versions').doc(String(next.revision)),next);this.audit(tx,uid,'application_position_selected',uid,{opportunityId:id});return {applicationId:'',application:next};
      }
      if(previous.opportunity?.id===id)return {applicationId:'',application:previous};
      const ref=this.position(uid,id),old=await tx.get(ref);if(old.exists)return {applicationId:id,application:old.data() as Intake};
      const existingPositions=await tx.get(primaryRef.collection('positions').limit(100));if(existingPositions.docs.length>=100)throw new WorkforceError(429,'application_limit_reached');
      // Reuse only basic information. Every new application needs its own policy
      // responses and signature; signed personnel forms remain separate records.
      const answers=Object.fromEntries(Object.entries(previous.answers).filter(([key])=>intakePacket.fields.some(f=>f.id===key)&&!key.startsWith('orientation_')&&!key.startsWith('read_page_')&&!key.startsWith('terms_page_')&&!['jobDescriptionRead','jobDescriptionQuestions','applicationDate'].includes(key)));
      const next={...saveIntake(uid,null,0,answers,office,false,now),id,opportunity};
      tx.create(ref,next);tx.create(ref.collection('versions').doc(String(next.revision)),next);this.audit(tx,uid,'position_application_started',uid,{opportunityId:id});return {applicationId:id,application:next};
    });
  }
  async loadPosition(uid:string,id:string){const doc=await this.position(uid,id).get();if(!doc.exists)throw new WorkforceError(404,'application_not_found');const app=doc.data() as Intake;if(app.uid!==uid)throw new WorkforceError(403,'application_forbidden');return app;}
  async savePosition(uid:string,id:string,revision:number,answers:unknown){return this.db.runTransaction(async tx=>{
    await this.employeeGuard(tx,uid);const ref=this.position(uid,id),old=await tx.get(ref);if(!old.exists)throw new WorkforceError(404,'application_not_found');const previous=old.data() as Intake;
    const next=saveIntake(uid,previous,revision,answers,previous.office,false,new Date().toISOString());tx.set(ref,next);tx.create(ref.collection('versions').doc(String(next.revision)),next);this.audit(tx,uid,'position_application_saved',uid,{opportunityId:id,revision:next.revision});return next;
  });}
  async submitPosition(uid:string,id:string,revision:number,signature:unknown){return this.db.runTransaction(async tx=>{
    await this.employeeGuard(tx,uid);const ref=this.position(uid,id),old=await tx.get(ref),primary=await tx.get(this.app(uid));if(!old.exists||primary.data()?.state!=='submitted')throw new WorkforceError(409,'application_not_found');
    const currentJob=await tx.get(this.db.collection('workforceOpportunities').doc(id)),listing=currentJob.data() as Opportunity|undefined;if(!listing||!publicOpportunity(listing)||listing.office!==(old.data() as Intake).office)throw new WorkforceError(409,'opportunity_unavailable');
    const app=old.data() as Intake,next=submitIntake(uid,app,revision,signature,new Date().toISOString());
    const docs=await tx.get(this.db.collection('workforcePrivateDocuments').where('uid','==',uid).limit(100));
    const forms=await Promise.all((['cch','i9','w4','new_hire'] as FormKind[]).map(kind=>tx.get(this.db.collection('workforceFormDrafts').doc(`${uid}_${kind}`))));
    requireSignedCch(forms[0]?.data() as FormRecord|undefined,uid,app.office,next.signature!.name);
    const job=applicationMailJob(next,docs.docs.map(d=>d.data() as PrivateDocument),forms.filter(d=>d.exists).map(d=>d.data() as FormRecord));
    tx.create(this.db.collection('workforceApplicationMail').doc(`${uid}_position_${id}_${next.revision}`),{...job,positionId:id});
    tx.set(ref,next);tx.create(ref.collection('versions').doc(String(next.revision)),next);this.audit(tx,uid,'position_application_submitted',uid,{opportunityId:id,revision:next.revision});return next;
  });}
  async formContext(uid:string,ein:string) {
    const account=await this.db.collection("workforceAccounts").doc(uid).get();
    const start=account.data()?.firstDayOfEmployment;
    const date=typeof start==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(start)?start.split("-"):null;
    const [year,month,day]=chicagoDate(new Date()).split("-");
    return {name:EMPLOYER_NAME,address:EMPLOYER_ADDRESS,companyAddress:EMPLOYER_NAME+"\n"+EMPLOYER_ADDRESS,
      offerAccepted:typeof account.data()?.jobOfferAcceptedAt==='string'&&Number.isFinite(Date.parse(account.data()!.jobOfferAcceptedAt)),
      ein:/^\d{2}-?\d{7}$/.test(ein)?ein:"",firstDay:date?`${date[1]}/${date[2]}/${date[0]}`:"",street:"11602 Burdine St # A",city:"Houston",state:"TX",zip:"77035",phone:"7139777721",fax:"7139777728",signingDate:`${month}/${day}/${year}`};
  }
  async loadForm(uid: string, kind: FormKind, actorId = uid) {
    if (!validId(uid)) throw new WorkforceError(400, "invalid_account_id");
    return this.db.runTransaction(async tx => {
      if (actorId !== uid) {
        const grant = await tx.get(this.db.collection("workforceStaff").doc(actorId)), app = await tx.get(this.app(uid));
        if (!grant.exists || !app.exists) throw new WorkforceError(403,"workforce_forbidden");
        const actor: Actor = {uid:actorId,grant:parseGrant(grant.data())};
        requirePermission(actor,"applications.review",app.data()!.office);requirePermission(actor,"documents.review",app.data()!.office);
      }
      const ref = this.db.collection("workforceFormDrafts").doc(`${uid}_${kind}`), doc = await tx.get(ref);
      this.audit(tx, actorId, "official_form_read", uid, {kind});
      return doc.exists ? doc.data() as FormRecord : null;
    });
  }
  async saveForm(uid: string, kind: FormKind, input: unknown) {
    const schema = await formSchema(kind);
    return this.db.runTransaction(async tx => {
      const application = await tx.get(this.app(uid)), account = await tx.get(this.db.collection("workforceAccounts").doc(uid));
      const ref = this.db.collection("workforceFormDrafts").doc(`${uid}_${kind}`), old = await tx.get(ref);
      if (!application.exists) throw new WorkforceError(409, "application_not_found");
      const app = application.data() as Intake;
      const name = [app.answers.firstName, app.answers.lastName].filter(Boolean).join(" ");
      const next = formRecord(uid, app.office, schema, old.exists ? old.data() as FormRecord : null, input, name,
        typeof account.data()?.jobOfferAcceptedAt === "string" && Number.isFinite(Date.parse(account.data()!.jobOfferAcceptedAt)), new Date().toISOString());
      tx.set(ref, next); tx.create(ref.collection("versions").doc(String(next.revision)), next);
      if(next.state === "submitted" && app.state === "submitted") {
        const eventKey=`form-${kind}-${next.revision}`;
        tx.create(this.db.collection("workforceApplicationMail").doc(`${uid}_${app.revision}_${eventKey}`),
          {...applicationMailJob(app,[],[next]),eventKey,createdAt:next.updatedAt});
      }
      this.audit(tx, uid, next.state === "submitted" ? "official_form_submitted" : "official_form_saved", uid, {kind,revision:next.revision,office:app.office});
      return next;
    });
  }
  async reserveAddressLookup(uid: string) {
    await this.db.runTransaction(async tx => {
      const ref = this.db.collection("workforceAddressLimits").doc(uid), doc = await tx.get(ref), now = Date.now();
      const globalRef = this.db.collection("workforceAddressLimits").doc("_project_daily"), global = await tx.get(globalRef);
      const day = new Date(now).toISOString().slice(0, 10), daily = global.data()?.day === day ? Number(global.data()?.attempts ?? 0) : 0;
      if (daily >= 1000) throw new WorkforceError(429, "address_lookup_limit");
      const old = doc.data(), sameWindow = typeof old?.startedAt === "number" && now - old.startedAt < 600000;
      const attempts = sameWindow ? Number(old?.attempts ?? 0) : 0;
      if (attempts >= 60) throw new WorkforceError(429, "address_lookup_limit");
      tx.set(ref, { startedAt: sameWindow ? old!.startedAt : now, attempts: attempts + 1 });
      tx.set(globalRef, { day, attempts: daily + 1 });
    });
  }
  private app(uid: string) {
    if (!validId(uid)) throw new WorkforceError(400, "invalid_account_id");
    return this.db.collection("workforceApplications").doc(uid);
  }
  private audit(tx: Transaction, actor: string, action: string, target: string, extra: Record<string, unknown> = {}) {
    tx.create(this.db.collection("workforcePersonnelAudit").doc(randomUUID()), { actor, action, target, at: new Date().toISOString(), ...extra });
  }
  private async employeeGuard(tx: Transaction, uid: string) {
    const sourceLink=await tx.get(this.db.collection("workforceHhaLinks").doc(uid));
    if(sourceLink.exists)throw new WorkforceError(409,"existing_caregiver_on_file");
    const account = await tx.get(this.db.collection("workforceAccounts").doc(uid));
    if (account.exists && account.data()?.employmentStatus !== "applicant") throw new WorkforceError(409, "employee_reactivation_review");
    return account;
  }
  async caregiverSummaries(uid:string){
    const ref=this.app(uid);
    const fields=["state","opportunity.location","submittedAt","updatedAt"];
    const [[primary], positions]=await Promise.all([
      this.db.getAll(ref,{fieldMask:fields}),
      ref.collection("positions").limit(100).select(...fields).get()
    ]);
    const records=[...(primary?.exists?[{id:"primary",doc:primary}]:[]),...positions.docs.map(doc=>({id:doc.id,doc}))];
    const general=await ref.collection("generalApplications").select(...fields).limit(100).get();
    records.push(...general.docs.map(doc=>({id:doc.id,doc})));
    return {items:records.map(({id,doc})=>{
      const state=doc.get("state"),location=doc.get("opportunity.location");
      if(state!=="draft"&&state!=="submitted") throw new WorkforceError(409,"application_status_unavailable");
      return {applicationId:id,state,submittedAt:doc.get("submittedAt")||null,updatedAt:doc.get("updatedAt")||null,opportunity:typeof location==="string"?{location}:null};
    })};
  }
  private generalRef(uid:string,id:string){
    if(!/^general-[0-9a-f]{32}$/.test(id))throw new WorkforceError(400,"invalid_application_id");
    return this.app(uid).collection("generalApplications").doc(id);
  }
  async startGeneral(uid:string,office:string){
    if(!validId(office))throw new WorkforceError(503,"intake_office_unconfigured");
    const id="general-"+randomUUID().replaceAll("-","");
    return this.db.runTransaction(async tx=>{
      await this.employeeGuard(tx,uid);
      const parent=this.app(uid),primary=await tx.get(parent);
      if(!primary.exists||(primary.data()?.state==="draft"&&!primary.data()?.opportunity))return {applicationId:"primary"};
      if(!["draft","submitted"].includes(primary.data()?.state)||primary.data()?.office!==office)throw new WorkforceError(409,"office_application_review_required");
      const slot=parent.collection("control").doc("generalDraft"),previous=(await tx.get(slot)).data();
      if(previous?.id){const active=await tx.get(this.generalRef(uid,previous.id));if(active.data()?.state==="draft")return {applicationId:previous.id as string};}
      if((previous?.count||0)>=100)throw new WorkforceError(429,"application_limit_reached");
      const ref=this.generalRef(uid,id),draft=saveIntake(uid,null,0,{},office,false,new Date().toISOString());
      tx.create(ref,draft);tx.create(ref.collection("versions").doc(String(draft.revision)),draft);
      tx.set(slot,{id,count:(previous?.count||0)+1});this.audit(tx,uid,"general_application_started",uid,{applicationId:id});
      return {applicationId:id};
    });
  }
  async generalApplication(uid:string,id:string,actorId=uid){
    return this.db.runTransaction(async tx=>{
      const doc=await tx.get(this.generalRef(uid,id)),record=doc.data() as Intake|undefined;
      if(!record||record.uid!==uid)throw new WorkforceError(404,"application_not_found");
      this.audit(tx,actorId,"application_read",uid,{applicationId:id});return record;
    });
  }
  async load(uid: string) {
    return this.db.runTransaction(async tx => {
      const document = await tx.get(this.app(uid));
      this.audit(tx, uid, "application_read", uid);
      return document.exists ? document.data() as Intake : null;
    });
  }
  async save(uid: string, revision: number, answers: unknown, office: string, generalId?:string) {
    if (!validId(office)) throw new WorkforceError(503, "intake_office_unconfigured");
    return this.db.runTransaction(async tx => {
      const account = await this.employeeGuard(tx, uid);
      const ref = generalId?this.generalRef(uid,generalId):this.app(uid), document = await tx.get(ref), now = new Date().toISOString();
      if(generalId && (!document.exists||document.data()?.uid!==uid||document.data()?.office!==office))throw new WorkforceError(404,"application_not_found");
      const next = saveIntake(uid, document.exists ? document.data() as Intake : null, revision, answers, office, false, now);
      if (!account.exists) tx.create(account.ref, { uid, employmentStatus: "applicant", office, createdAt: now });
      tx.set(ref, next);
      if(!generalId)tx.set(this.db.collection("workforceCaregiverDirectory").doc(uid), directoryEntry(next));
      tx.create(ref.collection("versions").doc(String(next.revision)), next);
      this.audit(tx, uid, "application_saved", uid, { revision: next.revision, office: next.office });
      return next;
    });
  }
  async submit(uid: string, revision: number, signature: unknown, generalId?:string) {
    return this.db.runTransaction(async tx => {
      await this.employeeGuard(tx, uid);
      const ref=generalId?this.generalRef(uid,generalId):this.app(uid), doc=await tx.get(ref);
      if (!doc.exists) throw new WorkforceError(404, "application_not_found");
      const application = doc.data() as Intake;
      const documents = await tx.get(this.db.collection("workforcePrivateDocuments").where("uid", "==", uid).limit(100));
      const exception = await tx.get(this.db.collection("workforceDocumentExceptions").doc(uid));
      const review = exception.data();
      const approvedException = review?.approved === true && review.office === application.office && typeof review.approvedBy === "string"
        && typeof review.approvedAt === "string" && Array.isArray(review.kinds) ? { approved: true, kinds: review.kinds as DocumentKind[] } : undefined;
      if (missingRequiredDocuments(documents.docs.map(d => d.data() as PrivateDocument), approvedException).length) throw new WorkforceError(409, "required_documents_missing");
      const next = submitIntake(uid, application, revision, signature, new Date().toISOString());
      const cch = await tx.get(this.db.collection("workforceFormDrafts").doc(`${uid}_cch`));
      requireSignedCch(cch.data() as FormRecord | undefined, uid, application.office, next.signature!.name);
      const mailForms = await Promise.all((["i9","w4","new_hire","cch"] as FormKind[]).map(kind=>tx.get(this.db.collection("workforceFormDrafts").doc(`${uid}_${kind}`))));
      const mailJob = applicationMailJob(next, documents.docs.map(doc=>doc.data() as PrivateDocument),mailForms.filter(doc=>doc.exists).map(doc=>doc.data() as FormRecord));
      const jobKey=generalId?uid+"_"+generalId+"_"+next.revision:uid+"_"+next.revision;
      tx.create(this.db.collection("workforceApplicationMail").doc(jobKey),generalId?{...mailJob,generalId}:mailJob);
      tx.set(ref, next); tx.create(ref.collection("versions").doc(String(next.revision)), next);
      tx.set(this.db.collection("workforceCaregiverDirectory").doc(uid), directoryEntry(next));
      // Use the immutable application as the transfer source. Keep answers and files out of the queue.
      if(!generalId)tx.create(this.db.collection("workforceOnboardingJobs").doc(uid), {
        applicationUid: uid, applicationRevision: next.revision, office: next.office, submittedAt: next.submittedAt,
        hha: initialHhaTransfer(uid, next.office),
        adp: { target: "approved_hire", state: "awaiting_connection" }
      });
      this.audit(tx, uid, "application_submitted", uid, { revision: next.revision, office: next.office });
      return next;
    });
  }
  async hrRead(actorId: string, uid: string, documentAccess = false) {
    return this.db.runTransaction(async tx => {
      const grant = await tx.get(this.db.collection("workforceStaff").doc(actorId));
      if (!grant.exists) throw new WorkforceError(403, "workforce_forbidden");
      const actor: Actor = { uid: actorId, grant: parseGrant(grant.data()) };
      requirePermission(actor, "applications.review");
      const doc = await tx.get(this.app(uid));
      if (!doc.exists) throw new WorkforceError(404, "application_not_found");
      const application = doc.data() as Intake;
      requirePermission(actor, "applications.review", application.office);
      if (documentAccess) requirePermission(actor, "documents.review", application.office);
      this.audit(tx, actorId, documentAccess ? "personnel_folder_access" : "hr_application_read", uid);
      return application;
    });
  }
  async queue(actor: Actor) {
    requirePermission(actor, "applications.review");
    const items = [];
    for (const office of actor.grant.offices) {
      const result = await this.db.collection("workforceApplications").where("office", "==", office).limit(50).get();
      for (const d of result.docs) {
        const app = d.data() as Intake;
        items.push({ uid: app.uid, displayName:[app.answers.firstName,app.answers.lastName].filter(Boolean).join(" "), office: app.office, state: app.state, updatedAt: app.updatedAt, revision: app.revision,
          weeklyHours: app.answers.weeklyHours ?? null, hoursReviewRequired: app.answers.weeklyHours === "40" });
      }
    }
    return { items, limitPerOffice: 50 };
  }
  async recheckHhaTransfer(actorId:string,uid:string){
    return this.db.runTransaction(async tx=>{
      const grant=await tx.get(this.db.collection("workforceStaff").doc(actorId)),application=await tx.get(this.app(uid)),ref=this.db.collection("workforceOnboardingJobs").doc(uid),snapshot=await tx.get(ref);
      if(!grant.exists||!application.exists||!snapshot.exists)throw new WorkforceError(404,"application_not_found");
      const actor:Actor={uid:actorId,grant:parseGrant(grant.data())},app=application.data()!,job=snapshot.data()!,hha=job.hha;
      requirePermission(actor,"applications.review",app.office);requirePermission(actor,"documents.review",app.office);
      if(app.state!=="submitted"||job.office!==app.office||job.applicationUid!==uid||job.applicationRevision!==app.revision||hha?.schema!==1||hha.target!=="applicant")throw new WorkforceError(409,"hha_transfer_review_required");
      if(hha.state==="verified"||hha.state==="preview_only")return {state:hha.state};
      if(Number(hha.leaseUntil||0)>Date.now())throw new WorkforceError(409,"hha_transfer_in_progress");
      // A recheck preserves dispatch evidence. It cannot repeat uncertain writes.
      const state=hha.attachAttempted?"attaching":hha.caregiverId?"created":hha.createAttempted?"creating":"queued";
      tx.update(ref,{hha:{...hha,state,reason:"",leaseUntil:0}});this.audit(tx,actorId,"hha_applicant_recheck_requested",uid,{revision:app.revision,office:app.office});return {state};
    });
  }
  async listDocuments(uid: string, actorId = uid) {
    // uid always comes from verified identity or a separate HR scope check.
    if (actorId !== uid) await this.hrRead(actorId, uid, true);

    await this.db.collection("workforcePersonnelAudit").add({ actor: actorId, action: "document_folder_list", target: uid, at: new Date().toISOString() });
    const docs = await this.db.collection("workforcePrivateDocuments").where("uid", "==", uid).limit(100).get();
    const submissionEmail = actorId===uid ? null : await this.db.runTransaction(async tx=>{
      const app=await tx.get(this.app(uid));if(app.data()?.state!=="submitted")return null;
      const job=await tx.get(this.db.collection("workforceApplicationMail").doc(uid+"_"+app.data()!.revision));
      return job.exists?{status:job.data()!.status,reason:job.data()!.reason||null,summaryStatus:job.data()!.summaryStatus||null}:null;
    });
    if(actorId===uid&&(await this.load(uid))?.state==='submitted')return {items:[],receivedKinds:[...new Set(docs.docs.map(d=>d.data()).filter(d=>['pending_review','pending_security_review'].includes(d.state)).map(d=>d.kind))],limit:100,submissionEmail:null};
    return { items: docs.docs.map(d => documentSummary(d.data() as PrivateDocument)), limit: 100, submissionEmail };
  }
  async upload(uid: string, kindInput: unknown, encoded: unknown, id: string = randomUUID()) {
    const kind = documentKind(kindInput);
    // Limit attempts before image decoding, including malformed attempts.
    await this.db.runTransaction(async tx => {
      const ref = this.db.collection("workforceUploadLimits").doc(uid), doc = await tx.get(ref),app=await tx.get(this.app(uid));
      if(app.data()?.state==='submitted'){const existing=await tx.get(this.db.collection('workforcePrivateDocuments').where('uid','==',uid).limit(100));if(existing.docs.some(d=>d.data().kind===kind&&d.data().state!=='security_rejected'))throw new WorkforceError(409,'document_already_submitted');}
      const now = Date.now(), old = doc.data(), sameHour = typeof old?.startedAt === "number" && now - old.startedAt < 3_600_000;
      const attempts = sameHour ? Number(old?.attempts ?? 0) : 0;
      if (attempts >= 20) throw new WorkforceError(429, "upload_limit_reached");
      tx.set(ref, { startedAt: sameHour ? old!.startedAt : now, attempts: attempts + 1 });
    });
    const prepared = await prepareDocument(encoded), bytes = prepared.bytes, path = privateDocumentPath(uid, id, prepared.extension);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const encrypted = await (this.cipher ?? kmsDocumentCipher()).encrypt(bytes, path);
    const storedSha256 = createHash("sha256").update(encrypted.bytes).digest("hex");
    const ref = this.db.collection("workforcePrivateDocuments").doc(id);
    const record: PrivateDocument = { id, uid, kind, state: "upload_pending", createdAt: new Date().toISOString(), size: bytes.length, sha256, generation: null, extension: prepared.extension, contentType: prepared.contentType, encryption: encrypted.envelope, storedSha256 };
    await this.db.runTransaction(async tx => {
      // A folder belongs to an existing application, never an arbitrary target UID.
      const application = await tx.get(this.app(uid));
      if (!application.exists) throw new WorkforceError(409, "save_application_first");
      if(application.data()?.state==='submitted'){const existing=await tx.get(this.db.collection('workforcePrivateDocuments').where('uid','==',uid).limit(100));if(existing.docs.some(d=>d.data().kind===kind&&d.data().state!=='security_rejected'))throw new WorkforceError(409,'document_already_submitted');}
      const limit = this.db.collection("workforceDocumentLimits").doc(uid), count = await tx.get(limit);
      if (Number(count.data()?.count ?? 0) >= 100) throw new WorkforceError(429, "document_folder_limit_reached");
      tx.set(limit, { count: Number(count.data()?.count ?? 0) + 1 });
      tx.create(ref, { ...record, retentionClass: kind === "direct_deposit" ? "employment_payroll" : kind === "insurance_card" ? "employment_insurance" : "employment_identity", legalHold: false });
      this.audit(tx, uid, "document_upload_started", id, { kind });
    });
    try {
      const file = this.bucket.file(path + ".enc");
      await file.save(encrypted.bytes, { resumable: false, validation: "crc32c", preconditionOpts: { ifGenerationMatch: 0 },
        metadata: { contentType: "application/octet-stream", cacheControl: "private, no-store", contentDisposition: "attachment", metadata: { sha256: storedSha256 } } });
      const [metadata] = await file.getMetadata();
      const generation = String(metadata.generation ?? "");
      if (!/^\d+$/.test(generation)) throw Error();
      const completed: PrivateDocument = { ...record, generation, state: prepared.state };
      await this.db.runTransaction(async tx => {
        const pending = await tx.get(ref), application = await tx.get(this.app(uid));
        if (pending.data()?.state !== "upload_pending") throw new WorkforceError(409, "document_not_ready");
        if (kind === "identity" || kind === "social_security") {
          const documents = await tx.get(this.db.collection("workforcePrivateDocuments").where("uid", "==", uid).limit(100));
          const receipts = documents.docs.map(doc => doc.data() as PrivateDocument);
          if (!missingRequiredDocuments([...receipts, completed]).length) {
            // The mail worker can retry delivery by this stable upload ID.
            // The recipient must sign in with the applicable staff grants.
            tx.create(this.db.collection("workforceIdentityMail").doc(id), {
              to: ["irab@pthhs.net"],
              cc: ["jnwokorie@pthhs.net"],
              message: {
                subject: "Caregiver identification documents received",
                text: "A caregiver uploaded their photo ID and Social Security card. Sign in to review the files and their status: "
                  + "https://pthhs.net/primetime/workforce#application=" + encodeURIComponent(uid)
              }
            });
          }
        }
        const app=application.data() as Intake;
        if(app.state === "submitted") {
          const eventKey=`document-${id}`;
          tx.create(this.db.collection("workforceApplicationMail").doc(`${uid}_${app.revision}_${eventKey}`),
            {...applicationMailJob(app,[completed],[]),eventKey,createdAt:completed.createdAt});
        }
        tx.update(ref, { generation, state: prepared.state });
        this.audit(tx, uid, "document_uploaded", id, { kind, size: bytes.length });
      });
      return documentSummary(completed);
    } catch {
      // An orphaned object is never exposed as a completed upload. No automatic
      // deletion: retention/hold policy and orphan recovery need operator review.
      await ref.update({ state: "upload_failed" }).catch(() => undefined);
      throw new WorkforceError(503, "document_upload_unconfirmed");
    }
  }
  async download(uid: string, id: string, actorId: string, release?: DocumentAccessCheck) {
    if (!release) throw new WorkforceError(403, "document_verification_required");
    await release();
    privateDocumentPath(uid, id);
    const record = await this.db.runTransaction(async tx => {
      if (actorId !== uid) {
        const grant = await tx.get(this.db.collection("workforceStaff").doc(actorId));
        const application = await tx.get(this.app(uid));
        if (!grant.exists || !application.exists) throw new WorkforceError(403, "workforce_forbidden");
        const actor: Actor = { uid: actorId, grant: parseGrant(grant.data()) };
        requirePermission(actor, "applications.review", application.data()!.office);
        requirePermission(actor, "documents.review", application.data()!.office);
      }
      const doc = await tx.get(this.db.collection("workforcePrivateDocuments").doc(id));
      if (!doc.exists) throw new WorkforceError(404, "document_not_found");
      const record = doc.data() as PrivateDocument;
      requireDocumentOwner(record, uid);
      this.audit(tx, actorId, "document_download", id);
      return record;
    });
    const path = privateDocumentPath(uid, id, record.extension ?? "jpg");
    const [stored] = await this.bucket.file(path + (record.encryption ? ".enc" : ""), { generation: record.generation! }).download({ validation: "crc32c" });
    await release();
    if (record.encryption && createHash("sha256").update(stored).digest("hex") !== record.storedSha256) throw new WorkforceError(503, "document_integrity_error");
    const bytes = record.encryption ? await (this.cipher ?? kmsDocumentCipher()).decrypt(stored, record.encryption, path) : stored;
    if (bytes.length !== record.size || createHash("sha256").update(bytes).digest("hex") !== record.sha256) throw new WorkforceError(503, "document_integrity_error");
    await release();
    return bytes;
  }

  // Server-side only. The scanner reads the exact object generation and checks
  // its digest before reporting a verdict. A new upload always gets a new ID.
  async recordPdfScan(id: string, generation: string, sha256: string, verdict: "clean" | "rejected") {
    if (!validId(id) || !/^\d+$/.test(generation) || !/^[0-9a-f]{64}$/.test(sha256)
      || (verdict !== "clean" && verdict !== "rejected")) throw new WorkforceError(400, "invalid_pdf_scan");
    const ref = this.db.collection("workforcePrivateDocuments").doc(id);
    const state = verdict === "clean" ? "pending_review" : "security_rejected";
    return this.db.runTransaction(async tx => {
      const snapshot = await tx.get(ref);
      const document = snapshot.data() as PrivateDocument | undefined;
      if (!document || document.extension !== "pdf" || document.generation !== generation || document.sha256 !== sha256) {
        throw new WorkforceError(409, "pdf_scan_version_mismatch");
      }
      if (document.state === state) return { state };
      if (document.state !== "pending_security_review") throw new WorkforceError(409, "document_not_ready");
      tx.update(ref, { state });
      this.audit(tx, "pdf-scanner", "document_security_scan", id, { verdict });
      return { state };
    });
  }
}
