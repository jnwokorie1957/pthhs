import {PhonePhotos} from "./phonePhoto.js";
import { readings } from "./readings.js";
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { EnvelopeDocumentCipher } from "./documentEncryption.js";
import { IntakeStore } from "./intakeStore.js";
import type { Intake } from "./intake.js";
import type { Actor } from "./policy.js";

interface Ref { id?:string; get?:()=>Promise<unknown>; path: string; collection: (name: string) => unknown; update: (data: object) => Promise<void> }
function fixture() {
  const records = new Map<string, Record<string, unknown>>(), files = new Map<string, Buffer>();
  let failStorage = false, failFinalize = false;
  const storageOptions: unknown[] = [];
  function collection(path: string) {
    const doc = (id: string): Ref => ({ id,get:async()=>({ref:doc(id),exists:records.has(path+"/"+id),data:()=>structuredClone(records.get(path+"/"+id))}), path: path + "/" + id, collection: name => collection(path + "/" + id + "/" + name),
      update: async data => { records.set(path + "/" + id, { ...records.get(path + "/" + id), ...data }); } });
    return { doc,limit:()=>({get:async()=>({docs:[...records].filter(([p])=>p.startsWith(path+"/")&&p.split("/").length===path.split("/").length+1).map(([p,record])=>({id:p.split("/").at(-1),data:()=>structuredClone(record)}))})}), add: async (data: Record<string, unknown>) => { records.set(path + "/event-" + records.size, data); },
      where: (key: string, _: string, value: unknown) => ({ limit: () => ({ get: async () => ({ docs: [...records].filter(([p, record]) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length+1 && record[key] === value).map(([, record]) => ({ data: () => structuredClone(record) })) }) }) }) };
  }
  const db = { collection, runTransaction: async (fn: (transaction: unknown) => Promise<unknown>) => {
    const writes: [string, Record<string, unknown>][] = [];
    const result = await fn({ get: async (ref: Ref & { get?: () => Promise<unknown> }) => ref.get ? ref.get() : ({ exists: records.has(ref.path), ref, data: () => structuredClone(records.get(ref.path)) }),
      set: (ref: Ref, data: Record<string, unknown>) => writes.push([ref.path, structuredClone(data)]),
      create: (ref: Ref, data: Record<string, unknown>) => { assert.ok(!records.has(ref.path)); writes.push([ref.path, structuredClone(data)]); },
      update: (ref: Ref, data: Record<string, unknown>) => { if (failFinalize && data.state === "pending_review") throw Error("metadata failure"); writes.push([ref.path, { ...records.get(ref.path), ...data }]); } });
    for (const [path, data] of writes) records.set(path, data);
    return result;
  } };
  const bucket = { file: (path: string, generation?: { generation: string }) => ({
    save: async (bytes: Buffer, options: unknown) => { if (failStorage) throw Error("storage failure"); assert.ok(!files.has(path)); storageOptions.push(options); files.set(path, Buffer.from(bytes)); },
    getMetadata: async () => [{ generation: "123" }],
    download: async () => { assert.equal(generation?.generation, "123"); return [files.get(path)]; }
  }) };
  return {
    store: new IntakeStore(db as unknown as ConstructorParameters<typeof IntakeStore>[0], bucket as unknown as ConstructorParameters<typeof IntakeStore>[1], new EnvelopeDocumentCipher("synthetic-key", {wrap: async key => Buffer.from(key), unwrap: async key => Buffer.from(key)})),
    db:db as unknown as ConstructorParameters<typeof IntakeStore>[0], records, files, storageOptions, failStorage: () => { failStorage = true; }, failFinalize: () => { failFinalize = true; }
  };
}
const answers = { firstName: "Synthetic", lastName: "Applicant", applicationDate: "2026-11-05", email: "synthetic@example.invalid", phone: "555-0100", eligibleToWork: "Yes", conviction: "No", jobDescriptionRead: "Yes", ssn: "000-00-0000", birthDate: "2000-01-01", gender: "Female", ethnicity: "Unknown", street: "100 Synthetic Street", city: "Synthetic City", state: "TX", zip: "77000", highSchool_school: "Synthetic High School", ...Object.fromEntries(readings.flatMap(r => [...(r.initialsTopics||[]).map(topic=>[topic.id,"SA"]), [`read_page_${r.page}`, "Read"], ...(r.election ? [[`terms_page_${r.page}`, "Accept"]] : []), ...(r.agreement ? [[`terms_page_${r.page}`, "I have questions for HR before agreeing"]] : [])])), highSchool_completed: "2018", emergencyName: "Synthetic Contact", emergencyRelationship: "Friend", availableDate: "2026-11-10", weeklyHours: "20", emergencyPhone: "555-0101" };
const image = sharp({ create: { width: 200, height: 140, channels: 3, background: "#789abc" } }).png().toBuffer().then(b => b.toString("base64"));

test("application inbox supplies names without identity answers and stays office-scoped",async()=>{
 const f=fixture();await f.store.save("synthetic-a",0,answers,"synthetic-office");await f.store.save("synthetic-b",0,{...answers,firstName:"Other"},"other-office");
 const actor:Actor={uid:"synthetic-hr",grant:{active:true,role:"hr",offices:["synthetic-office"],permissions:["applications.review"]}};
 const result=await f.store.queue(actor);assert.equal(result.items.length,1);assert.equal(result.items[0]!.displayName,"Synthetic Applicant");
 assert.ok(!JSON.stringify(result).includes(answers.ssn));assert.ok(!JSON.stringify(result).includes(answers.birthDate));assert.ok(!JSON.stringify(result).includes("synthetic-b"));
 await assert.rejects(f.store.queue({...actor,grant:{...actor.grant,permissions:[]}}),/workforce_forbidden/);
});
test("application drafts persist by UID with immutable history and content-free audit metadata", async () => {
  const f = fixture();
  const first = await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  assert.equal(first.revision, 1); assert.equal((await f.store.load("synthetic-a"))?.uid, "synthetic-a");
  assert.equal(f.records.get("workforceCaregiverDirectory/synthetic-a")?.firstName,"Synthetic");
  const before = structuredClone(f.records.get("workforceApplications/synthetic-a/versions/1"));
  await f.store.save("synthetic-a", 1, { ...answers, firstName:"Renamed", city: "Synthetic City" }, "synthetic-office");
  assert.equal(f.records.get("workforceCaregiverDirectory/synthetic-a")?.firstName,"Renamed");
  assert.ok(!(f.records.get("workforceCaregiverDirectory/synthetic-a")?.namePrefixes as string[]).includes("synthetic"));
  assert.deepEqual(f.records.get("workforceApplications/synthetic-a/versions/1"), before);
  for (const [key, value] of f.records) if (key.startsWith("workforcePersonnelAudit/")) assert.ok(!JSON.stringify(value).includes("Synthetic Applicant"));
  assert.equal((f.records.get("workforceAccounts/synthetic-a")!).uid, "synthetic-a");
  await assert.rejects(f.store.save("synthetic-a", 0, answers, "synthetic-office"), /revision_conflict/);
});
test("active and former employment accounts cannot be replaced by a new applicant identity", async () => {
  const f = fixture();
  for (const employmentStatus of ["active", "inactive", "former"]) {
    f.records.set("workforceAccounts/synthetic-a", { uid: "synthetic-a", employmentStatus, existingEmployeeId: "synthetic-existing" });
    await assert.rejects(f.store.save("synthetic-a", 0, answers, "synthetic-office"), /employee_reactivation_review/);
    assert.equal(f.records.get("workforceAccounts/synthetic-a")!.existingEmployeeId, "synthetic-existing");
  }
});
test("HR reads require current explicit permission and exact office scope", async () => {
  const f = fixture(); await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  const grant = { active: true, role: "hr", offices: ["synthetic-office"], permissions: ["applications.review", "documents.review"] };
  f.records.set("workforceStaff/synthetic-hr", grant);
  assert.equal((await f.store.hrRead("synthetic-hr", "synthetic-a")).uid, "synthetic-a");
  for (const patch of [{ active: false }, { offices: ["other-office"] }, { permissions: [] }, { role: "supervisor" }]) {
    f.records.set("workforceStaff/synthetic-hr", { ...grant, ...patch });
    await assert.rejects(f.store.hrRead("synthetic-hr", "synthetic-a"));
  }
});

test("official form drafts preserve versions and HR access rechecks current grants with the actual reader in the audit", async () => {
 const f=fixture();await f.store.save("synthetic-a",0,answers,"synthetic-office");
 const first=await f.store.saveForm("synthetic-a","w4",{revision:0,fields:{}});
 assert.equal(first.state,"draft");assert.equal((await f.store.loadForm("synthetic-a","w4"))?.revision,1);
 assert.ok(f.records.has("workforceFormDrafts/synthetic-a_w4/versions/1"));
 const grant={active:true,role:"hr",offices:["synthetic-office"],permissions:["applications.review","documents.review"]};
 f.records.set("workforceStaff/synthetic-hr",grant);
 assert.equal((await f.store.loadForm("synthetic-a","w4","synthetic-hr"))?.uid,"synthetic-a");
 assert.ok([...f.records.values()].some(r=>r.action==="official_form_read"&&r.actor==="synthetic-hr"));
 for(const patch of [{active:false},{offices:["other-office"]},{permissions:["applications.review"]},{role:"supervisor"}]){
  f.records.set("workforceStaff/synthetic-hr",{...grant,...patch});await assert.rejects(f.store.loadForm("synthetic-a","w4","synthetic-hr"));
 }
 for(const r of f.records.values())if(r.action==="official_form_saved")assert.ok(!("fields"in r));
});
test("private upload stores only sanitized bytes, generation-bound retrieval and safe metadata", async () => {
  const f = fixture(); await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  const doc = await f.store.upload("synthetic-a", "identity", await image);
  assert.equal(doc.state, "pending_review"); assert.ok(!JSON.stringify(doc).includes("workforce-private"));
  assert.equal((await f.store.listDocuments("synthetic-a")).items.length, 1);
  const bytes = await f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {});
  assert.equal((await sharp(bytes).metadata()).format, "jpeg");
  await assert.rejects(f.store.download("synthetic-b", doc.id, "synthetic-b", async () => {}), /document_not_found/);
  const options = f.storageOptions[0] as { preconditionOpts: { ifGenerationMatch: number }; metadata: { cacheControl: string; metadata: object } };
  assert.equal(options.preconditionOpts.ifGenerationMatch, 0); assert.equal(options.metadata.cacheControl, "private, no-store");
  assert.ok(!JSON.stringify(options).includes("originalFilename"));
});
test("upload/storage and metadata-finalization failures cannot appear as completed uploads", async () => {
  for (const mode of ["storage", "metadata"]) {
    const f = fixture(); await f.store.save("synthetic-a", 0, answers, "synthetic-office");
    mode === "storage" ? f.failStorage() : f.failFinalize();
    await assert.rejects(f.store.upload("synthetic-a", "social_security", await image), /document_upload_unconfirmed/);
    const doc = [...f.records].find(([key]) => key.startsWith("workforcePrivateDocuments/"))![1];
    assert.equal(doc.state, "upload_failed");
    await assert.rejects(f.store.download("synthetic-a", doc.id as string, "synthetic-a", async () => {}), /document_not_ready/);
  }
});
test("revoking HR document permission blocks a subsequent direct file download", async () => {
  const f = fixture(); await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  const doc = await f.store.upload("synthetic-a", "identity", await image);
  f.records.set("workforceStaff/synthetic-hr", { active: true, role: "hr", offices: ["synthetic-office"], permissions: ["applications.review", "documents.review"] });
  await f.store.download("synthetic-a", doc.id, "synthetic-hr", async () => {});
  f.records.get("workforceStaff/synthetic-hr")!.permissions = ["applications.review"];
  await assert.rejects(f.store.download("synthetic-a", doc.id, "synthetic-hr", async () => {}), /workforce_forbidden/);
});
test("missing application, attempt quotas, total folder cap and integrity failure stay closed", async () => {
  const f = fixture();
  await assert.rejects(f.store.upload("synthetic-a", "identity", await image), /save_application_first/);
  await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  f.records.set("workforceUploadLimits/synthetic-a", { startedAt: Date.now(), attempts: 20 });
  await assert.rejects(f.store.upload("synthetic-a", "identity", await image), /upload_limit_reached/);
  f.records.delete("workforceUploadLimits/synthetic-a");
  f.records.set("workforceDocumentLimits/synthetic-a", { count: 100 });
  await assert.rejects(f.store.upload("synthetic-a", "identity", await image), /document_folder_limit_reached/);
  f.records.delete("workforceDocumentLimits/synthetic-a");
  const doc = await f.store.upload("synthetic-a", "identity", await image);
  f.files.set(`workforce-private/synthetic-a/${doc.id}.jpg.enc`, Buffer.from("tampered synthetic bytes"));
  await assert.rejects(f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {}), /document_integrity_error/);
});
test("submitted intake and its signature have immutable version history", async () => {
  const f = fixture(); const first = await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  await f.store.upload("synthetic-a", "identity", await image); await f.store.upload("synthetic-a", "social_security", await image);
  const signature = { name: "Synthetic Applicant", documentRead: true, electronicConsent: true };
  await assert.rejects(f.store.submit("synthetic-a", first.revision, signature), /cch_signature_required/);
  await f.store.saveForm("synthetic-a", "cch", {revision: 0, fields: {"Applicant Name Print": signature.name}, submit: true, signature: {...signature, formRead: true}});
  const submitted = await f.store.submit("synthetic-a", first.revision, signature);
  assert.equal(submitted.state, "submitted");
  const original = f.records.get("workforceApplications/synthetic-a/versions/1") as unknown as Intake;
  assert.equal(original.state, "draft"); assert.equal(original.signature, null);
  await assert.rejects(f.store.submit("synthetic-a", submitted.revision, { name: [answers.firstName, answers.lastName].join(" "), documentRead: true, electronicConsent: true }), /application_already_submitted/);
  assert.deepEqual([...f.records].filter(([path]) => path.startsWith("workforceOnboardingJobs/")), [
    ["workforceOnboardingJobs/synthetic-a", {
      applicationUid: "synthetic-a", applicationRevision: submitted.revision,
      office: "synthetic-office", submittedAt: submitted.updatedAt,
      hha: { target: "applicant", state: "queued", schema: 1, employeeId: "PTA-27b1066a2f74a6be37b2f1136fe5" },
      adp: { target: "approved_hire", state: "awaiting_connection" }
    }]
  ]);
});

test("HHA rechecks require current office and document permissions and retain uncertain-write evidence",async()=>{
 const f=fixture();await f.store.save("synthetic-a",0,answers,"synthetic-office");
 const app=f.records.get("workforceApplications/synthetic-a")!;app.state="submitted";
 f.records.set("workforceOnboardingJobs/synthetic-a",{applicationUid:"synthetic-a",applicationRevision:app.revision,office:app.office,hha:{schema:1,target:"applicant",state:"review_required",createAttempted:true,attachAttempted:true,caregiverId:"101"}});
 const grant={active:true,role:"hr",offices:["synthetic-office"],permissions:["applications.review","documents.review"]};
 for(const patch of [{active:false},{offices:["other-office"]},{permissions:["applications.review"]},{role:"supervisor"}]){
  f.records.set("workforceStaff/synthetic-hr",{...grant,...patch});await assert.rejects(f.store.recheckHhaTransfer("synthetic-hr","synthetic-a"),/workforce_forbidden|invalid_staff_grant/);
 }
 f.records.set("workforceStaff/synthetic-hr",grant);assert.deepEqual(await f.store.recheckHhaTransfer("synthetic-hr","synthetic-a"),{state:"attaching"});
 const hha=f.records.get("workforceOnboardingJobs/synthetic-a")!.hha as Record<string,unknown>;assert.equal(hha.createAttempted,true);assert.equal(hha.attachAttempted,true);assert.equal(hha.target,"applicant");
});
test("required personnel documents are enforced by the server and PDF quarantine cannot be downloaded", async () => {
  const f = fixture(); const draft = await f.store.save("synthetic-a", 0, answers, "synthetic-office");
  const signature = { name: [answers.firstName, answers.lastName].join(" "), documentRead: true, electronicConsent: true };
  await assert.rejects(f.store.submit("synthetic-a", draft.revision, signature), /required_documents_missing/);
  await f.store.upload("synthetic-a", "identity", await image);
  const pdf = Buffer.from("%PDF-1.7\nSynthetic untrusted PDF\n%%EOF\n");
  const doc = await f.store.upload("synthetic-a", "social_security", pdf.toString("base64"));
  assert.equal(doc.state, "pending_security_review");
  await assert.rejects(f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {}), /document_not_ready/);
  const record = f.records.get("workforcePrivateDocuments/" + doc.id)!;
  const generation = String(record.generation), digest = String(record.sha256);
  await assert.rejects(f.store.recordPdfScan(doc.id, generation + "1", digest, "clean"), /pdf_scan_version_mismatch/);
  await assert.rejects(f.store.recordPdfScan(doc.id, generation, "0".repeat(64), "clean"), /pdf_scan_version_mismatch/);
  assert.deepEqual(await f.store.recordPdfScan(doc.id, generation, digest, "clean"), {state:"pending_review"});
  assert.deepEqual(await f.store.recordPdfScan(doc.id, generation, digest, "clean"), {state:"pending_review"});
  assert.deepEqual(await f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {}), pdf);
  await assert.rejects(f.store.recordPdfScan(doc.id, generation, digest, "rejected"), /document_not_ready/);
  const rejected = await f.store.upload("synthetic-a", "insurance_card", pdf.toString("base64"));
  const rejectedRecord = f.records.get("workforcePrivateDocuments/" + rejected.id)!;
  assert.deepEqual(await f.store.recordPdfScan(rejected.id, String(rejectedRecord.generation), String(rejectedRecord.sha256), "rejected"), {state:"security_rejected"});
  await assert.rejects(f.store.download("synthetic-a", rejected.id, "synthetic-a", async () => {}), /document_not_ready/);
  await f.store.saveForm("synthetic-a", "cch", {revision: 0, fields: {"Applicant Name Print": signature.name}, submit: true, signature: {...signature, formRead: true}});
  const submitted = await f.store.submit("synthetic-a", draft.revision, signature);
  assert.equal(submitted.state, "submitted"); // HR/security eligibility is still pending.
  assert.ok(f.files.has(`workforce-private/synthetic-a/${doc.id}.pdf.enc`));
});
test("address request quotas bound both individual and project-wide requests", async () => {
  const f = fixture(); await f.store.reserveAddressLookup("synthetic-a");
  assert.equal(f.records.get("workforceAddressLimits/synthetic-a")?.attempts, 1);
  f.records.set("workforceAddressLimits/synthetic-a", { startedAt: Date.now(), attempts: 60 });
  await assert.rejects(f.store.reserveAddressLookup("synthetic-a"), /address_lookup_limit/);
  f.records.set("workforceAddressLimits/_project_daily", { day: new Date().toISOString().slice(0, 10), attempts: 1000 });
  await assert.rejects(f.store.reserveAddressLookup("synthetic-b"), /address_lookup_limit/);
});

test("linked HHA caregivers retain their office physical records instead of entering new-applicant identity collection",async()=>{const f=fixture();f.records.set("workforceHhaLinks/legacy",{uid:"legacy",caregiverId:"101",office:"synthetic-office"});await assert.rejects(f.store.save("legacy",0,answers,"synthetic-office"),/existing_caregiver_on_file/);assert.equal(f.records.has("workforceApplications/legacy"),false);assert.equal(f.files.size,0);});

test("insurance is optional and a completed identity pair queues a private portal notice", async () => {
 const f = fixture();
 await f.store.save("synthetic-a", 0, answers, "synthetic-office");
 const insurance = await f.store.upload("synthetic-a", "insurance_card", await image);
 assert.equal(insurance.state, "pending_review");
 await f.store.upload("synthetic-a", "social_security", await image);
 const messages = () => [...f.records.entries()].filter(([path]) => path.startsWith("workforceIdentityMail/"));
 assert.equal(messages().length, 0);
 const id = await f.store.upload("synthetic-a", "identity", await image);
 const queued = f.records.get("workforceIdentityMail/" + id.id);
 assert.deepEqual(queued?.to, ["irab@pthhs.net"]);
 assert.deepEqual(queued?.cc, ["jnwokorie@pthhs.net"]);
 const notice = queued?.message as {text: string; attachments?: unknown};
 assert.match(notice.text, /https:\/\/pthhs\.net\/primetime\/workforce#application=synthetic-a$/);
 assert.equal(notice.attachments, undefined);
 assert.ok(!notice.text.includes(answers.ssn));
 await f.store.upload("synthetic-a", "social_security", await image);
 assert.equal(messages().length, 2);
});

test("file storage contains ciphertext and every download needs a fresh access check", async () => {
 const f = fixture(); await f.store.save("synthetic-a", 0, answers, "synthetic-office");
 const doc = await f.store.upload("synthetic-a", "identity", await image);
 const stored = f.files.get("workforce-private/synthetic-a/" + doc.id + ".jpg.enc")!;
 assert.equal(stored.subarray(0, 3).toString("hex") === "ffd8ff", false);
 await assert.rejects(f.store.download("synthetic-a", doc.id, "synthetic-a"), /document_verification_required/);
 let checks = 0;
 await assert.rejects(f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {
  if (++checks === 2) throw Error("access_revoked");
 }), /access_revoked/);
 assert.equal(checks, 2);
 const legacy = f.records.get("workforcePrivateDocuments/" + doc.id)!;
 const original = await f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {});
 delete legacy.encryption; delete legacy.storedSha256;
 f.files.set("workforce-private/synthetic-a/" + doc.id + ".jpg", original);
 assert.deepEqual(await f.store.download("synthetic-a", doc.id, "synthetic-a", async () => {}), original);
});

test("submitting a form after application submission atomically queues only that completed form",async()=>{
 const f=fixture();await f.store.save('synthetic-a',0,answers,'synthetic-office');
 const app=f.records.get('workforceApplications/synthetic-a')!;Object.assign(app,{state:'submitted',signature:{uid:'synthetic-a'}});
 const input={revision:0,fields:{employeeSSN:'000-00-0000',firstName:'Synthetic',middleName:'N/A',lastName:'Applicant',address:'100 Test Road',city:'Houston',state:'TX',zip:'77000'},submit:true,signature:{name:'Synthetic Applicant',electronicConsent:true,formRead:true}};
 const form=await f.store.saveForm('synthetic-a','new_hire',input);const job=f.records.get('workforceApplicationMail/synthetic-a_1_form-new_hire-1')!;
 assert.equal(job.eventKey,'form-new_hire-1');assert.equal(job.to,'irab@pthhs.net');assert.deepEqual(job.documents,[]);assert.deepEqual(job.forms,[{kind:'new_hire',revision:form.revision,sourceSha256:form.sourceSha256}]);
 await assert.rejects(f.store.saveForm('synthetic-a','new_hire',{...input,revision:1}),/form_already_submitted/);
 assert.equal([...f.records.keys()].filter(k=>k.startsWith('workforceApplicationMail/')).length,1);
});

test('late direct-deposit uploads queue a separate encrypted, quarantined document job',async()=>{
 const f=fixture();await f.store.save('synthetic-a',0,answers,'synthetic-office');Object.assign(f.records.get('workforceApplications/synthetic-a')!,{state:'submitted',signature:{uid:'synthetic-a'}});
 const doc=await f.store.upload('synthetic-a','direct_deposit',Buffer.from('%PDF-1.7\nOffice test only\n%%EOF\n').toString('base64'));
 const job=f.records.get(`workforceApplicationMail/synthetic-a_1_document-${doc.id}`)!;
 assert.equal(doc.state,'pending_security_review');assert.deepEqual(job.forms,[]);assert.equal((job.documents as any[])[0].id,doc.id);assert.equal((job.documents as any[]).length,1);assert.ok(f.records.get('workforcePrivateDocuments/'+doc.id)!.encryption);
});

function seedPosition(f:ReturnType<typeof fixture>,id:string,office='synthetic-office',state='published'){
 f.records.set('workforceOpportunities/'+id,{id,office,state,revision:1,review:{revision:1},public:{location:id,recruitingZip:'77000',weeklyHours:20,schedule:'weekdays',assistance:['personal_care'],type:'assignment'},internalNotes:'Private staff note',internalReference:'Private reference'});
}
async function submittedSeed(f:ReturnType<typeof fixture>){
 const a=await f.store.load('synthetic-a')||await f.store.save('synthetic-a',0,answers,'synthetic-office');
 const signed={...a,state:'submitted',submittedAt:new Date().toISOString(),signature:{name:'Synthetic Applicant',uid:'synthetic-a',signedAt:new Date().toISOString()}};
 f.records.set('workforceApplications/synthetic-a',signed);
 f.records.set('workforceFormDrafts/synthetic-a_cch',{uid:'synthetic-a',office:'synthetic-office',kind:'cch',revision:1,state:'submitted',sourceSha256:'pinned-source',signature:{name:'Synthetic Applicant',uid:'synthetic-a'}});
 return structuredClone(signed);
}
test('different positions have separate drafts and signatures while the submitted application stays unchanged',async()=>{
 const f=fixture(),original=await submittedSeed(f);seedPosition(f,'houston');seedPosition(f,'katy');
 const first=await f.store.startPosition('synthetic-a','houston','synthetic-office'),second=await f.store.startPosition('synthetic-a','katy','synthetic-office');
 assert.equal(first.applicationId,'houston');assert.equal(second.applicationId,'katy');assert.equal(first.application.signature,null);assert.equal(first.application.answers.firstName,'Synthetic');assert.equal(first.application.answers.terms_page_17,undefined);assert.equal(first.application.answers.jobDescriptionRead,undefined);assert.ok(!JSON.stringify(first).includes('Private staff note'));
 const saved=await f.store.savePosition('synthetic-a','houston',first.application.revision,answers);assert.equal(saved.opportunity?.id,'houston');assert.equal((await f.store.loadPosition('synthetic-a','katy')).revision,1);
 const signed=await f.store.submitPosition('synthetic-a','houston',saved.revision,{name:'Synthetic Applicant',electronicConsent:true,documentRead:true});assert.equal(signed.state,'submitted');assert.ok(signed.signature?.opportunitySha256);
 assert.deepEqual(f.records.get('workforceApplications/synthetic-a'),original);assert.ok(f.records.has('workforceApplicationMail/synthetic-a_position_houston_3'));assert.equal(f.records.has('workforceOnboardingJobs/synthetic-a'),false);
 await assert.rejects(f.store.savePosition('synthetic-a','houston',signed.revision,answers),/application_already_submitted/);await assert.rejects(f.store.submitPosition('synthetic-a','houston',signed.revision,{name:'Synthetic Applicant',electronicConsent:true,documentRead:true}),/application_already_submitted/);
 assert.equal((await f.store.startPosition('synthetic-a','houston','synthetic-office')).application.state,'submitted');assert.equal((await f.store.applications('synthetic-a')).items.length,3);
 await assert.rejects(f.store.loadPosition('another-user','houston'),/application_not_found/);
});
test('position starts reject closed, cross-office and existing-employment accounts and cannot retarget a draft',async()=>{
 const f=fixture();seedPosition(f,'houston');seedPosition(f,'katy');seedPosition(f,'other','other-office');seedPosition(f,'closed','synthetic-office','closed');
 const first=await f.store.startPosition('synthetic-a','houston','synthetic-office');assert.equal(first.application.opportunity?.id,'houston');
 await assert.rejects(f.store.startPosition('synthetic-a','katy','synthetic-office'),/finish_current_application/);await assert.rejects(f.store.startPosition('synthetic-a','other','synthetic-office'),/office_application_review_required/);await assert.rejects(f.store.startPosition('synthetic-a','closed','synthetic-office'),/opportunity_unavailable/);
 f.records.set('workforceAccounts/synthetic-a',{employmentStatus:'active'});await assert.rejects(f.store.startPosition('synthetic-a','houston','synthetic-office'),/employee_reactivation_review/);
});
test('submitted caregivers receive upload receipts without file identifiers and cannot replace received files',async()=>{
 const f=fixture();await f.store.save('synthetic-a',0,answers,'synthetic-office');await f.store.upload('synthetic-a','identity',await image);await submittedSeed(f);
 const listing=await f.store.listDocuments('synthetic-a');assert.deepEqual(listing.items,[]);assert.ok('receivedKinds'in listing&&listing.receivedKinds.includes('identity'));assert.ok(!JSON.stringify(listing).includes('sha256'));await assert.rejects(f.store.upload('synthetic-a','identity',await image),/document_already_submitted/);
});

test('additional application limit is enforced before creating another record',async()=>{
 const f=fixture();await submittedSeed(f);seedPosition(f,'new-position');for(let i=0;i<100;i++)f.records.set('workforceApplications/synthetic-a/positions/position-'+i,{uid:'synthetic-a'});
 await assert.rejects(f.store.startPosition('synthetic-a','new-position','synthetic-office'),/application_limit_reached/);assert.equal(f.records.has('workforceApplications/synthetic-a/positions/new-position'),false);
});

test("a general application needs no job listing and preserves each submitted packet", async () => {
  const f=fixture(),uid="synthetic-a",office="synthetic-office";
  assert.deepEqual(await f.store.startGeneral(uid,office),{applicationId:"primary"});
  const first=await f.store.save(uid,0,answers,office);
  await f.store.upload(uid,"identity",await image);await f.store.upload(uid,"social_security",await image);
  const signature={name:"Synthetic Applicant",documentRead:true,electronicConsent:true};
  await f.store.saveForm(uid,"cch",{revision:0,fields:{"Applicant Name Print":signature.name},submit:true,signature:{...signature,formRead:true}});
  const original=await f.store.submit(uid,first.revision,signature);
  const id=(await f.store.startGeneral(uid,office)).applicationId;
  assert.match(id,/^general-[0-9a-f]{32}$/);assert.equal((await f.store.startGeneral(uid,office)).applicationId,id);
  const blank=await f.store.generalApplication(uid,id);assert.equal(blank.answers.firstName,undefined);
  await assert.rejects(f.store.generalApplication("synthetic-other",id),/application_not_found/);
  const draft=await f.store.save(uid,blank.revision,answers,office,id);
  const signed=await f.store.submit(uid,draft.revision,signature,id);
  assert.equal(signed.state,"submitted");
  assert.deepEqual(await f.store.load(uid),original);
  await assert.rejects(f.store.save(uid,signed.revision,answers,office,id),/application_already_submitted/);
  assert.equal(f.records.get("workforceApplicationMail/"+uid+"_"+id+"_"+signed.revision)?.generalId,id);
  assert.equal([...f.records.keys()].filter(k=>k.startsWith("workforceOnboardingJobs/")).length,1);
  assert.notEqual((await f.store.startGeneral(uid,office)).applicationId,id);
});

test("phone photo pairs one draft and kind, encrypts once and rejects reused links",async()=>{
  const f=fixture(),uid="sample",allow=async()=>true,empty=Buffer.alloc(0);
  const service=new PhonePhotos(f.db,f.store,async()=>({disabled:false} as Awaited<ReturnType<NonNullable<ConstructorParameters<typeof PhonePhotos>[2]>>>));
  f.records.set("workforceApplications/"+uid,{uid,state:"draft"});
  const session=await service.start(uid,{app:"primary",practice:false,kind:"identity"},false);
  await assert.rejects(()=>service.owner("other",session.id,false));
  await assert.rejects(()=>service.phone(session.token,false,empty,undefined,async()=>false));
  assert.equal((await service.phone(session.token,false,empty,undefined,allow)).kind,"identity");
  const jpeg=await sharp({create:{width:100,height:100,channels:3,background:"blue"}}).jpeg().toBuffer();
  await service.phone(session.token,true,jpeg,"image/jpeg",allow);
  assert.equal((await service.owner(uid,session.id,false)).state,"received");
  assert.equal(f.records.get("workforcePrivateDocuments/"+session.id)?.uid,uid);
  assert.equal(f.records.get("workforcePrivateDocuments/"+session.id)?.kind,"identity");
  assert.equal(f.files.size,1);assert.notDeepEqual([...f.files.values()][0],jpeg);
  await assert.rejects(()=>service.phone(session.token,true,jpeg,"image/jpeg",allow));
  await assert.rejects(()=>service.start(uid,{app:"primary",practice:true,kind:"identity"},false));
  const next=await service.start(uid,{app:"primary",practice:true,kind:"social_security"},true);
  await assert.rejects(()=>service.phone(next.token,true,jpeg,"image/jpeg",allow));
  await service.phone(next.token,true,empty,undefined,allow);assert.equal(f.files.size,1);
  const cancelled=await service.start(uid,{app:"primary",practice:false,kind:"insurance_card"},false);
  await service.owner(uid,cancelled.id,true);await assert.rejects(()=>service.phone(cancelled.token,false,empty,undefined,allow));
});
