import {signatureAppearance,signatureDigest,styleSignature,type SignatureAppearance} from './signature.js';
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, StandardFonts } from "pdf-lib";
import { WorkforceError, validId } from "./policy.js";
import { EMPLOYER_NAME, EMPLOYER_ADDRESS, chicagoDate, newHireEmployerContact } from "./dates.js";
export type FormKind = "i9" | "w4" | "new_hire" | "cch";
export const FORM_TITLES = {i9: "Form I-9", w4: "Form W-4", new_hire: "Texas New Hire Report", cch: "DPS CCH Verification Form"} satisfies Record<FormKind, string>;
type FormRect = NonNullable<FormField["rect"]>;
export interface FormField { id: string; type: string; label: string; maxLength: number; options?: string[]; sensitive?: boolean; required?: boolean; rect?:{x:number;y:number;width:number;height:number} }
export interface FormSchema { kind: FormKind; file: string; edition: string; sourceSha256: string; fields: FormField[]; signatureRect?:FormRect; signatureDateRect?:FormRect; employerFields?:{key:string;label:string;rect:{x:number;y:number;width:number;height:number}}[] }
export interface FormRecord {
 newHireEmployer?: typeof newHireEmployerContact;
 employeeConfirmationPage?: true;
 uid: string; kind: FormKind; office: string; revision: number; state: "draft" | "submitted"; fields: Record<string,string|boolean>; updatedAt: string;
 edition: string; sourceSha256: string;
 signature: null | { name: string; uid: string; signedAt: string; electronicConsent: true; formRead: true; appearance?:SignatureAppearance; appearanceSha256?:string; fieldsSha256: string };
}
type Signature = NonNullable<FormRecord["signature"]>;
type StoredFormRecord = Omit<FormRecord,"signature"> & {signature: (Signature & {drawingJson?:string}) | null};

// Firestore Standard cannot store an array of strokes containing arrays of points.
// Preserve the original coordinates and their digest in both the record and its signed revision.
export function storeFormRecord(record:FormRecord):StoredFormRecord {
 const signature=record.signature;
 if(signature?.appearance?.style!=="drawn")return record;
 const {appearance,...attestation}=signature;
 return {...record,signature:{...attestation,drawingJson:JSON.stringify(appearance)}};
}
export function readFormRecord(stored:StoredFormRecord):FormRecord {
 const signature=stored.signature;
 if(!signature || signature.drawingJson===undefined)return stored;
 const {drawingJson,...attestation}=signature;
 try {
  const appearance=signatureAppearance(JSON.parse(drawingJson));
  if(appearance.style==="drawn" && signatureDigest(appearance)===attestation.appearanceSha256) {
   return {...stored,signature:{...attestation,appearance}};
  }
 } catch { /* Return the same error for malformed data and a digest mismatch. */ }
 throw new WorkforceError(409,"stored_signature_unavailable");
}
export class FormValidationError extends WorkforceError {
 constructor(code:string,public readonly fieldIds:string[]) { super(400,code); }
}
export async function formSchema(kind: FormKind): Promise<FormSchema> {
 const schemas = JSON.parse(await readFile(new URL("../../assets/workforce-forms/schema.json",import.meta.url),"utf8")); return schemas[kind];
}
export async function officialFormBytes(schema: FormSchema): Promise<Buffer> {
 const bytes = await readFile(new URL(`../../assets/workforce-forms/${schema.kind === "i9" ? "i9-2025.pdf" : schema.kind === "w4" ? "w4-2026.pdf" : schema.kind === "cch" ? "dps-cch.pdf" : "new-hire-texas.pdf"}`,import.meta.url));
 if(createHash("sha256").update(bytes).digest("hex") !== schema.sourceSha256) throw new WorkforceError(503,"official_form_unavailable"); return bytes;
}
const normalizedName = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

export function requireSignedCch(form: FormRecord | null | undefined, uid: string, office: string, name: string) {
 if (form?.kind !== "cch" || form.state !== "submitted" || form.uid !== uid || form.office !== office
   || form.signature?.uid !== uid || normalizedName(form.signature.name) !== normalizedName(name)) {
  throw new WorkforceError(409, "cch_signature_required");
 }
}

export function formRecord(uid: string, office: string, schema: FormSchema, previous: FormRecord|null, input: unknown, fullName: string, offerAccepted: boolean, now: string): FormRecord {
 const body = input as {revision?:unknown;fields?:unknown;submit?:unknown;signature?:{name?:unknown;electronicConsent?:unknown;formRead?:unknown;appearance?:unknown}};
 if(!validId(uid)||!validId(office)||!body||Object.keys(body).some(k=>!["revision","fields","submit","signature"].includes(k))||body.revision !== (previous?.revision??0)||!body.fields||typeof body.fields!=="object"||Array.isArray(body.fields)) throw new WorkforceError(409,"form_revision_conflict");
 if(previous?.uid && (previous.uid!==uid||previous.kind!==schema.kind||previous.office!==office)) throw new WorkforceError(403,"workforce_forbidden");
 if(previous?.state === "submitted") throw new WorkforceError(409,"form_already_submitted");
 if(previous && previous.sourceSha256!==schema.sourceSha256) throw new WorkforceError(409,"form_version_review_required");
 const fields:Record<string,string|boolean>={};
 for(const [key,raw] of Object.entries(body.fields)) {
  const field=schema.fields.find(f=>f.id===key);
  const value=field?.sensitive && typeof raw==="string"?raw.replace(/[ -]/g,""):raw;
  if(!field||(field.type==="checkbox"?typeof value!=="boolean":typeof value!=="string"||value.length>field.maxLength||/[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d]/.test(value)||field.type==="select"&&value!==""&&!field.options?.includes(value))) throw new FormValidationError("invalid_form_fields",field?[key]:[]);
  fields[key]=typeof value==="string"?value.trim():value;
 }
 if(schema.kind==="cch"&&!fields["Applicant Name Print"]&&fullName.trim())fields["Applicant Name Print"]=fullName.trim();
 const next:FormRecord={uid,office,kind:schema.kind,revision:(previous?.revision??0)+1,state:"draft",fields,updatedAt:now,edition:schema.edition,sourceSha256:schema.sourceSha256,signature:null};
 if(schema.kind==="new_hire")next.newHireEmployer={...newHireEmployerContact};
 if(body.submit===true){
  if(schema.kind==="i9"&&!offerAccepted) throw new WorkforceError(409,"i9_offer_required");
  const signature=body.signature;
  if(!fullName.trim()) throw new FormValidationError("application_name_required",["official-signature-name"]);
  if(typeof signature?.name!=="string" || signature.name.length>250 || normalizedName(signature.name)!==normalizedName(fullName))
   throw new FormValidationError("signature_required",["official-signature-name"]);
  if(signature.formRead!==true) throw new FormValidationError("signature_required",["official-form-read"]);
  if(signature.electronicConsent!==true) throw new FormValidationError("signature_required",["official-electronic-consent"]);
  const required=schema.kind==="i9"?["Last Name (Family Name)","First Name Given Name","Address Street Number and Name","City or Town","State","ZIP Code","Date of Birth mmddyyyy"]:(schema.kind==="new_hire"||schema.kind==="cch")?schema.fields.filter(f=>f.required).map(f=>f.id):schema.fields.slice(0,5).map(f=>f.id);
  const missing=required.filter(id=>!String(fields[id]??"").trim());
  if(missing.length)throw new FormValidationError("form_incomplete",missing);
  if(schema.kind==="cch"&&normalizedName(String(fields["Applicant Name Print"]??""))!==normalizedName(fullName))throw new FormValidationError("signature_required",["Applicant Name Print"]);
  const choices=schema.kind==="i9"?["CB_1","CB_2","CB_3","CB_4"]:schema.kind==="w4"?schema.fields.slice(5,8).map(f=>f.id):[];
  if(choices.length && !(schema.kind==="w4"&&fields[schema.fields[15]!.id]===true) && choices.filter(id=>fields[id]===true).length!==1)throw new FormValidationError("form_incomplete",choices);
  if(schema.kind==="w4"&&fields[schema.fields[15]!.id]!==true){
   const invalid=schema.fields.slice(9,12).filter(f=>typeof fields[f.id]!=="string"||!/^\d{1,9}(?:\.\d{1,2})?$/.test(String(fields[f.id])));
   if(invalid.length)throw new FormValidationError("form_incomplete",invalid.map(f=>f.id));
  }
  const ssn=schema.kind==="i9"?"US Social Security Number":schema.kind==="new_hire"?"employeeSSN":schema.kind==="w4"?schema.fields[4]!.id:null;
  if(ssn&&fields[ssn]&&!/^\d{3}-?\d{2}-?\d{4}$/.test(String(fields[ssn])))throw new FormValidationError("form_incomplete",[ssn]);
  if(schema.kind==="i9"){
   if(fields.CB_3===true&&!fields["3 A lawful permanent resident Enter USCIS or ANumber"])throw new FormValidationError("form_incomplete",["3 A lawful permanent resident Enter USCIS or ANumber"]);
   if(fields.CB_4===true){
    if(!fields["Exp Date mmddyyyy"])throw new FormValidationError("form_incomplete",["Exp Date mmddyyyy"]);
    const identifiers=["USCIS ANumber","Form I94 Admission Number","Foreign Passport Number and Country of IssuanceRow1"];
    if(identifiers.filter(k=>fields[k]).length!==1)throw new FormValidationError("form_incomplete",identifiers);
   }
  }
  let appearance:SignatureAppearance;
  try { appearance=signatureAppearance(signature.appearance); }
  catch { throw new FormValidationError("invalid_signature",["official-signature-name"]); }
  if(schema.kind==="new_hire")next.employeeConfirmationPage=true;
  next.state="submitted";next.signature={name:signature.name.trim(),uid,signedAt:now,electronicConsent:true,formRead:true,appearance,appearanceSha256:signatureDigest(appearance),fieldsSha256:createHash("sha256").update(JSON.stringify(Object.fromEntries(Object.entries(fields).sort(([a],[b])=>a.localeCompare(b))))).digest("hex")};
 }
 return next;
}
export interface EmployerContext { name?:string; address?:string; companyAddress?:string; ein?:string; firstDay?:string; street?:string; city?:string; state?:string; zip?:string; phone?:string; fax?:string; signingDate?:string;offerAccepted?:boolean }
export async function renderOfficialForm(stored:StoredFormRecord,employer:EmployerContext={}):Promise<Buffer>{
 const record=readFormRecord(stored);
 const schema=await formSchema(record.kind),doc=await PDFDocument.load(await officialFormBytes(schema)),form=doc.getForm();
 if(record.sourceSha256!==schema.sourceSha256)throw new WorkforceError(409,"form_version_review_required");
 if(record.kind==="i9") {form.getTextField("Employers Business or Org Name").setText(EMPLOYER_NAME);form.getTextField("Employers Business or Org Address").setText(EMPLOYER_ADDRESS);}
 else if(record.kind==="w4") {form.getTextField("topmostSubform[0].Page1[0].f1_12[0]").setText(EMPLOYER_NAME + "\n" + EMPLOYER_ADDRESS);if(/^\d{2}-?\d{7}$/.test(employer.ein||""))form.getTextField("topmostSubform[0].Page1[0].f1_14[0]").setText(employer.ein!);if(employer.firstDay)form.getTextField("topmostSubform[0].Page1[0].f1_13[0]").setText(employer.firstDay);}
 if(record.kind==="new_hire"||record.kind==="cch"){
  const font=await doc.embedFont(StandardFonts.Helvetica);
  const signatureFields = record.kind === "cch" ? [
   {id:"Applicant Signature",rect:schema.signatureRect}, {id:"Date",rect:schema.signatureDateRect}
  ] : [];
  for(const f of [...schema.fields,...signatureFields,...(schema.employerFields||[]).map(f=>({id:"employer_"+f.key,label:f.label,rect:f.rect,type:"text",maxLength:100}))]){
   const rect=f.rect!;const field=form.createTextField(f.id);field.addToPage(doc.getPages()[0]!,{...rect,font,borderWidth:0});field.setFontSize(9);
  }
  // Existing signed reports retain the employer field mapping used when they were signed.
  const defaults:EmployerContext=record.kind==="new_hire"&&(record.newHireEmployer||record.state==="draft")
    ? record.newHireEmployer??newHireEmployerContact
    : {...newHireEmployerContact,address:EMPLOYER_ADDRESS,...employer};
  for(const f of schema.employerFields||[])form.getTextField("employer_"+f.key).setText(String(defaults[f.key as keyof EmployerContext]||"").toUpperCase());
 }
 for(const [id,value]of Object.entries(record.fields)){
  if(!schema.fields.some(f=>f.id===id))throw new WorkforceError(400,"invalid_form_fields");
  const field=form.getField(id);
  if(field instanceof PDFCheckBox){value===true?field.check():field.uncheck();field.defaultUpdateAppearances();}
  else if(field instanceof PDFDropdown){if(value)field.select(String(value));}
  else if(field instanceof PDFTextField)field.setText(String(value));
 }
 if(record.signature){
  const [year,month,day]=chicagoDate(record.signature.signedAt).split("-"),date=`${month}/${day}/${year}`;
  if(record.kind==="i9"){await styleSignature(doc,form.getTextField("Signature of Employee"),record.signature.name,record.signature.appearance);form.getTextField("Today's Date mmddyyy").setText(date);}
  else if(record.kind==="w4"){const font=await doc.embedFont(StandardFonts.Helvetica);const signatureField=form.createTextField("Employee electronic signature");signatureField.addToPage(doc.getPages()[0]!,{x:101,y:89,width:350,height:24,borderWidth:0,font});await styleSignature(doc,signatureField,record.signature.name,record.signature.appearance);doc.getPages()[0]!.drawText(date,{x:466,y:94,size:10,font});}
  else if(record.kind==="cch"){await styleSignature(doc,form.getTextField("Applicant Signature"),record.signature.name,record.signature.appearance);form.getTextField("Date").setText(date);}
  else {
   const font=await doc.embedFont(StandardFonts.Helvetica);
   const reviewer=record.employeeConfirmationPage ? "office" : "HR";
   doc.getPages()[0]!.drawText(`Prepared for ${reviewer} review ${date} - not filed with Texas`,{x:36,y:10,size:8,font});
   if(record.employeeConfirmationPage){
    const receipt=doc.addPage([612,792]);
    receipt.drawText("Employee confirmation",{x:48,y:712,size:22,font});
    receipt.drawText("Texas Employer New Hire Reporting Form",{x:48,y:680,size:14,font});
    receipt.drawText(EMPLOYER_NAME,{x:48,y:651,size:12,font});
    receipt.drawText("The employee reviewed the report and confirmed the information electronically.",{x:48,y:607,size:11,font});
    receipt.drawText("Employee signature",{x:48,y:546,size:11,font});
    const mark=form.createTextField("Employee electronic confirmation");
    mark.addToPage(receipt,{x:48,y:488,width:360,height:48,borderWidth:0,font});
    await styleSignature(doc,mark,record.signature.name,record.signature.appearance);
    receipt.drawText(`Signed on ${date} (Central time)`,{x:48,y:455,size:12,font});
   }
  }
 }
 else { const font=await doc.embedFont(StandardFonts.Helvetica);doc.getPages()[0]!.drawText("DRAFT - NOT SIGNED",{x:36,y:10,size:8,font}); }
 const locked=record.kind==="i9"?["Employers Business or Org Name","Employers Business or Org Address"]:record.kind==="w4"?["topmostSubform[0].Page1[0].f1_12[0]","topmostSubform[0].Page1[0].f1_13[0]","topmostSubform[0].Page1[0].f1_14[0]"]:(schema.employerFields||[]).map(field=>"employer_"+field.key);
 if(record.kind==="cch")locked.push("Date",...(record.signature?["Applicant Name Print","Applicant Signature"]:[]));
 for(const id of locked)form.getField(id).enableReadOnly();
 doc.setModificationDate(new Date(record.updatedAt));return Buffer.from(await doc.save());
}
