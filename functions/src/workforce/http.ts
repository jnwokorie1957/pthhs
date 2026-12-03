import { eligibilityRoute, refreshRosterPage } from '../eligibility/runtime.js';
import {smsOptedOut} from '../communications/smsPreferences.js';
import { workforceCommunicationsHttp } from '../communications/staffHttp.js';
import {resources} from "../portalResources.js";
import {AdmissionPackets} from './admissionPackets.js';
import {OpportunityMatching} from './matchingStore.js';
import {authorizationClient} from './authorizationCoverage.js';
import {staffRelease,releasedStaffActor,staffRouteReleased,laterModules,schedulingReleased} from './staffRelease.js';
import {MatchingMaps,matchingCommitments} from './matchingSource.js';
import {opportunitySms} from './matchingSms.js';
import {AdmissionLibrary} from './admissionLibrary.js';
import {ClientDirectory} from './clients.js';
import {StaffActivity} from './activity.js';
import {scheduledClients} from './scheduledClients.js';
import {FieldVisits,visitTemplateDefinitions} from './fieldVisits.js';
import {CaregiverOffice,GraphLicenseReminder,sendLicenseReminders} from './caregiverOffice.js';
import {CaregiverSync} from './caregiverSync.js';
import {onSchedule} from "firebase-functions/v2/scheduler";
import {ApplicationMail,GraphApplicationTransport} from "./applicationMail.js";
import {HhaApplicationSync} from "./hhaApplicationSync.js";
import {SoapApplicantGateway} from "./hhaApplicationGateway.js";
import type {HhaApplicationConfig} from "./hhaApplicationPolicy.js";
import {caregiverWindow} from "./portalWindow.js";
import {StaffOperations, hiringApplication} from './staffOperations.js';
import {caregiverEarlyAccess} from "./caregiverEarlyAccess.js";
import {canApplyWithCaregiverProfile} from "./existingCaregiverInterest.js";
import {getFirestore} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import {DocumentAccess, sensitiveDocumentPath, type DocumentAccessCheck, type DocumentPrincipal} from "./documentAccess.js";
import {DocumentVerificationMail, GraphVerificationTransport} from "./verificationMail.js";
import {DocumentSample} from "./documentSample.js";
import {cachedHhaNames} from "./hhaCachedNames.js";
import { randomUUID } from "node:crypto";
import { onRequest } from "firebase-functions/v2/https";
import { defineString } from "firebase-functions/params";
import { workforceIdentity, recentWorkforceIdentity } from "./auth.js";
import { WorkforceStore, workEmail } from "./store.js";
import { StaffCredentials } from "./staffCredentials.js";
import { AccountSupport } from "./accountSupport.js";
import {HhaDirectory} from "./hhaDirectory.js";
import {HhaProfileSource} from "./hhaSource.js";
import {HhaEnrollment} from "./hhaEnrollment.js";
import {FirestoreWorkspaceRepository,OperationsWorkspace} from "../operations/workspace.js";
import {operationalRead} from "../operations/reads.js";
import {HhaSoapClient} from "../integrations/hhaexchange/client.js";
import {hhaCredentials,hhaBaseUrl,getHhaCredentials} from "../integrations/hhaexchange/config.js";
import { WorkforceError,requirePermission } from "./policy.js";
import {HhaRecords} from './hhaRecords.js';
import type { Action } from "./opportunities.js";
import { IntakeStore } from "./intakeStore.js";
import { intakePacket, packetInventory } from "./packet.js";
import { MAX_DOCUMENT_BYTES } from "./documents.js";
import { GoogleAddressLookup } from "./addresses.js";
import { readFile } from "node:fs/promises";
import { readings, referencePages } from "./readings.js";
import { policyDocument } from "./policyDocuments.js";
import { renderOfficialForm, FORM_TITLES, type FormKind } from "./eforms.js";
import { renderApplication, renderDocumentPrint, renderPersonnelPacket, type PacketPart } from "./applicationPdf.js";
// Default closed. These do not authorize applicant collection or vendor writes.
const portalPreviewUntil = defineString("WORKFORCE_PORTAL_PREVIEW_UNTIL", { default: "" });
const portalLaunchAt = defineString("WORKFORCE_PORTAL_LAUNCH_AT", { default: "" });
const applicationEmailApproved = defineString("WORKFORCE_APPLICATION_EMAIL_APPROVED", { default: "false" });
const hhaApplicantApproved = defineString("WORKFORCE_HHA_APPLICANT_TRANSFER_APPROVED", { default: "false" });
const hhaApplicationDocumentType = defineString("WORKFORCE_HHA_APPLICATION_DOCUMENT_TYPE", { default: "" });
const hhaDocumentLookupId = defineString("WORKFORCE_HHA_DOCUMENT_LOOKUP_ID", { default: "" });
const hhaApplicantNotBefore = defineString("WORKFORCE_HHA_APPLICANT_NOT_BEFORE", { default: "" });
const staffEnabled = defineString("WORKFORCE_STAFF_APPROVED", { default: "false" });
const staffPhasedRelease = defineString("WORKFORCE_STAFF_PHASED_RELEASE", { default: "false" });
const staffLaterModules = defineString("WORKFORCE_STAFF_LATER_MODULES_APPROVED", { default: "" });
const signInProviders = defineString("WORKFORCE_SIGN_IN_PROVIDERS", { default: "" });
const publicEnabled = defineString("WORKFORCE_PUBLIC_OPPORTUNITIES_APPROVED", { default: "false" });
const collectionApproved = defineString("WORKFORCE_APPLICANT_COLLECTION_APPROVED", { default: "false" });
const packetApproved = defineString("WORKFORCE_PACKET_REVIEW_APPROVED", { default: "false" });
const documentsApproved = defineString("WORKFORCE_ID_DOCUMENTS_APPROVED", { default: "false" });
const retentionApproved = defineString("WORKFORCE_ID_RETENTION_APPROVED", { default: "false" });
const intakeOffice = defineString("WORKFORCE_INTAKE_OFFICE", { default: "" });
const placesApproved = defineString("WORKFORCE_GOOGLE_PLACES_APPROVED", { default: "false" });
const matchingMapsApproved=defineString("WORKFORCE_MATCHING_MAPS_APPROVED", { default: "false" });
const matchingSmsApproved=defineString("WORKFORCE_MATCHING_SMS_APPROVED", { default: "false" });
const employerEin = defineString("WORKFORCE_EMPLOYER_EIN", { default: "" });
const documentEmailApproved = defineString("WORKFORCE_DOCUMENT_EMAIL_APPROVED", { default: "false" });
const documentMailTenant = defineString("WORKFORCE_DOCUMENT_MAIL_TENANT", { default: "" });
const documentMailClient = defineString("WORKFORCE_DOCUMENT_MAIL_CLIENT", { default: "" });
const documentSampleUntil = defineString("WORKFORCE_DOCUMENT_SAMPLE_UNTIL", { default: "" });
// Explicit parameter declaration ensures deployed functions receive the KMS name.
const documentKmsKey = defineString("WORKFORCE_DOCUMENT_KMS_KEY", { default: "" });
const hhaDataApproved=defineString("PRIMETIME_OPERATIONAL_DATA_APPROVED",{default:"false"});
const hhaPortalApproved=defineString("WORKFORCE_HHA_PORTAL_APPROVED",{default:"false"});
const portalOrigin=defineString("WORKFORCE_PORTAL_ORIGIN",{default:"https://pthhs.net"});
function hhaWorkspace(lane:"interactive"|"background"="interactive"){
  const repository=new FirestoreWorkspaceRepository();let client:HhaSoapClient|undefined;
  return new OperationsWorkspace(repository,(input,scope)=>{client??=new HhaSoapClient(hhaBaseUrl.value(),getHhaCredentials(),{beforeRequest:()=>repository.reserveRead(lane),defer:seconds=>repository.deferReads(seconds)});return operationalRead(client,input,scope);},hhaDataApproved.value()==="true");
}
function hhaDirectory(actorId:string){return new HhaDirectory(hhaWorkspace(),()=>new WorkforceStore().actor(actorId));}
function matching(){return new OpportunityMatching({
 own:async uid=>(await hhaEnrollment()).owned(uid),
 profile:async(id,uid)=>(await hhaEnrollment()).inspect(await new WorkforceStore().actor(uid),id),
 maps:new MatchingMaps(matchingMapsApproved.value()==='true'&&placesApproved.value()==='true'),
 hours:(uid,office,id,shifts)=>matchingCommitments(hhaWorkspace('background'),uid,office,id,shifts),
 sms:()=>opportunitySms(matchingSmsApproved.value()==='true',fetch,smsOptedOut),
 portalOpen:async uid=>caregiverWindow(portalPreviewUntil.value(),portalLaunchAt.value()).open||!!await caregiverEarlyAccess(uid),
});}
async function hhaEnrollment(lane:"interactive"|"background"="interactive"){
  const workspace=hhaWorkspace(lane),settings=await workspace.settings(),office=settings.settings.officeId;
  if(!office||!settings.dataApproved)throw new WorkforceError(503,"hha_profile_unavailable");
  const sendReset=async(email:string)=>{
    const origin=new URL(portalOrigin.value());if(origin.protocol!=="https:"||origin.pathname!=="/"||origin.search||origin.hash)throw new WorkforceError(503,"portal_origin_unconfigured");
    const configuration=await fetch(`https://${resources.project}.firebaseapp.com/__/firebase/init.json`,{signal:AbortSignal.timeout(10000)});if(!configuration.ok)throw new WorkforceError(503,"reset_delivery_unavailable");
    const config=await configuration.json() as {apiKey?:string;projectId?:string};if(!config.apiKey||config.projectId!==resources.project)throw new WorkforceError(503,"reset_delivery_unavailable");
    const response=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key="+encodeURIComponent(config.apiKey),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestType:"PASSWORD_RESET",email,continueUrl:origin.origin+"/caregiver"}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw new WorkforceError(503,"reset_delivery_unavailable");
  };
  return new HhaEnrollment((office,actor)=>new HhaProfileSource(workspace,actor,office),office,sendReset);
}
async function documentPrincipal(req: Parameters<typeof recentWorkforceIdentity>[0]): Promise<DocumentPrincipal> {
  const uid = await recentWorkforceIdentity(req);
  const auth = getAuth(), user = await auth.getUser(uid);
  const token = await auth.verifyIdToken(req.get("authorization")!.slice(7).trim(), true);
  if (user.disabled || !user.emailVerified || !user.email || token.uid !== uid || user.email !== token.email || typeof token.auth_time !== "number") {
    throw new WorkforceError(401, "verified_identity_required");
  }
  return {uid, email: user.email, authTime: token.auth_time};
}
async function authorizeDocumentPath(principal: DocumentPrincipal, path: string) {
  if (!path.startsWith("/staff/") && !caregiverWindow(portalPreviewUntil.value(),portalLaunchAt.value()).open && !await caregiverEarlyAccess(principal.uid)) throw new WorkforceError(503,"caregiver_preview_closed");
  if (!sensitiveDocumentPath(path)) throw new WorkforceError(400, "invalid_document_request");
  const target = path.startsWith("/staff/") ? path.split("/")[3]! : principal.uid;
  const personnel = new IntakeStore();
  if (path.startsWith("/staff/")) {
    const staff = new WorkforceStore(), actor = await staff.actor(principal.uid);
    if(!staffRouteReleased(actor,path))throw new WorkforceError(423,'staff_phase_pending');
    if (await new StaffCredentials(staff).setupRequired(principal.uid)) throw new WorkforceError(403, "staff_password_setup_required");
    if (await staff.trainingRequired(actor)) throw new WorkforceError(403, "staff_training_required");
    await personnel.hrRead(principal.uid, target, true);
  } else if (!await personnel.load(target)) throw new WorkforceError(404, "application_not_found");
}
export const workforceApi = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onRequest({ region: "us-central1", maxInstances: 5, concurrency: 2, timeoutSeconds: 60, memory: "512MiB",secrets:[hhaCredentials] }, async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  const path = req.path.replace(/^\/(?:caregiver|primetime)\/workforce-api/, "");
  try {
    const window = caregiverWindow(portalPreviewUntil.value(), portalLaunchAt.value());
    const caregiverPath = path.startsWith("/application") || path.startsWith("/existing-caregiver/") || path === "/opportunities" || path.startsWith("/opportunities/");
    let earlyAccess:Awaited<ReturnType<typeof caregiverEarlyAccess>>=null;
    if(!window.open&&(caregiverPath||path==="/configuration")&&req.get?.("authorization")) {
      try {earlyAccess=await caregiverEarlyAccess(await workforceIdentity(req));} catch {/* Unverified callers stay closed. */}
    }
    const portalOpen=window.open||!!earlyAccess;
    if (caregiverPath && !portalOpen) throw new WorkforceError(503,"caregiver_preview_closed");
    const applicationsEnabled = staffEnabled.value() === "true" && collectionApproved.value() === "true" && packetApproved.value() === "true" && !!intakeOffice.value();
    const uploadsEnabled = applicationsEnabled && documentsApproved.value() === "true" && retentionApproved.value() === "true";
    const existingAccessEnabled=staffEnabled.value()==="true"&&hhaPortalApproved.value()==="true"&&hhaDataApproved.value()==="true";
    let release: DocumentAccessCheck | undefined;
    if (path.startsWith("/document-access/") || sensitiveDocumentPath(path)) {
      if (path.startsWith("/staff/") && staffEnabled.value() !== "true") throw new WorkforceError(503, "workforce_release_pending");
      if (!applicationsEnabled) throw new WorkforceError(503, "application_collection_pending");
      if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
      const principal = await documentPrincipal(req), access = new DocumentAccess();
      const check = async (target: string) => {
        const current = await documentPrincipal(req);
        if (current.uid !== principal.uid || current.email !== principal.email || current.authTime !== principal.authTime) throw new WorkforceError(403, "document_verification_required");
        await authorizeDocumentPath(current, target);
      };
      if (path.startsWith("/document-access/")) {
        if (documentEmailApproved.value() !== "true") throw new WorkforceError(503, "document_verification_unavailable");
        if (req.method !== "POST" || !req.is("application/json") || req.rawBody.length > 1000 || !req.body || Array.isArray(req.body)) throw new WorkforceError(400, "invalid_document_request");
        if (path === "/document-access/request" && Object.keys(req.body).every(k => k === "path") && sensitiveDocumentPath(req.body.path)) {
          const challenge = await access.request(principal, req.body.path, () => check(req.body.path));
          const delivery = await new DocumentVerificationMail(new GraphVerificationTransport(documentMailTenant.value(), documentMailClient.value())).send(challenge.challengeId, principal);
          res.json({...challenge, ...delivery}); return;
        }
        if (path === "/document-access/verify" && Object.keys(req.body).every(k => ["challengeId", "code"].includes(k))) {
          res.json(await access.verify(principal, req.body.challengeId, req.body.code, check)); return;
        }
        throw new WorkforceError(400, "invalid_document_request");
      }
      if (req.method !== "GET") throw new WorkforceError(405, "method_not_allowed");
      await access.consume(principal, path, req.get("x-document-access"), () => check(path));
      release = () => check(path);
    }
    if(path==='/matching/opt-out'&&req.method==='POST'){
      if(!req.is('application/json')||req.rawBody.length>100||!req.body||Object.keys(req.body).length)throw new WorkforceError(400,'invalid_request');
      res.json(await matching().optOut(await workforceIdentity(req)));return;
    }
    if(path.startsWith('/application/matching/')){
      if(!existingAccessEnabled)throw new WorkforceError(503,'existing_access_pending');const uid=await recentWorkforceIdentity(req),service=matching();
      if(path==='/application/matching/preferences'&&req.method==='GET'){res.json(await service.ownPreferences(uid));return;}
      if(path==='/application/matching/notices'&&req.method==='GET'){res.json(await service.notices(uid));return;}
      if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>64000||!req.body||Array.isArray(req.body))throw new WorkforceError(400,'invalid_request');
      if(path==='/application/matching/preferences'){res.json(await service.savePreferences(uid,req.body));return;}
      if(path==='/application/matching/address-suggest'){if(placesApproved.value()!=='true'||matchingMapsApproved.value()!=='true')throw new WorkforceError(423,'matching_maps_pending');await (await hhaEnrollment()).owned(uid);await new IntakeStore().reserveAddressLookup(uid);res.json(await new GoogleAddressLookup().lookup(req.body,false));return;}
      throw new WorkforceError(404,'route_not_found');
    }
    if (path === "/configuration" && req.method === "GET") {
      let existingCaregiverEnrollmentReady=false;if(existingAccessEnabled){try{const settings=await hhaWorkspace().settings(),office=settings.settings.officeId;if(office){const ready=await getFirestore().collection("workforceHhaRosterReady").doc(office).get();existingCaregiverEnrollmentReady=ready.exists&&ready.data()?.office===office&&typeof ready.data()?.completedAt==="string";}}catch{/* Source preparation remains closed when readiness cannot be confirmed. */}}
      const enabledSignInProviders=signInProviders.value().split(",").map(p=>p.trim()).filter(p=>["google.com","apple.com","microsoft.com","yahoo.com"].includes(p));
      res.json({ staffEnabled: staffEnabled.value() === "true", accountsEnabled: portalOpen&&(applicationsEnabled||existingAccessEnabled), applicationsEnabled: portalOpen&&applicationsEnabled, documentsEnabled: portalOpen&&uploadsEnabled, addressLookupEnabled: placesApproved.value() === "true", enabledSignInProviders: portalOpen?enabledSignInProviders:[],existingAccessEnabled: portalOpen&&existingAccessEnabled,existingCaregiverEnrollmentReady: portalOpen&&existingCaregiverEnrollmentReady,...(window.configured?{portalPreviewEndsAt:portalPreviewUntil.value(),portalLaunchAt:portalLaunchAt.value(),portalClosed:!portalOpen,earlyAccessSignInEnabled:!window.open,earlyAccessSignInProviders:!window.open?enabledSignInProviders:[],...(earlyAccess?{personalEarlyAccess:true,earlyAccessPhone:earlyAccess.phoneNumber}:{})}:{}) }); return;
    }
    if(path==="/existing-caregiver/access"&&req.method==="POST"){
      if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");
      if(!req.is("application/json")||req.rawBody.length>1000||!req.body||Array.isArray(req.body)||Object.keys(req.body).some(key=>key!=="email"))throw new WorkforceError(400,"invalid_request");
      res.json(await(await hhaEnrollment()).requestAccess(req.body.email,req.ip||"unknown"));return;
    }
    if (path === "/opportunities" && req.method === "GET") {
      await workforceIdentity(req);
      res.json(publicEnabled.value() === "true" && staffEnabled.value() === "true" ? await new WorkforceStore().publicList() : { items: [], release: "pending" }); return;
    }
    if (path === "/application/schedule" && req.method === "GET") {
      if (!existingAccessEnabled) throw new WorkforceError(503, "existing_access_pending");
      res.json(await new WorkforceStore().ownAssignmentSchedules(await recentWorkforceIdentity(req))); return;
    }
    if (path === "/opportunities/selections" && req.method === "GET") {
      if (!existingAccessEnabled) throw new WorkforceError(503, "existing_access_pending");
      res.json(await new WorkforceStore().ownOpportunitySelections(await workforceIdentity(req))); return;
    }
    const selectionResponse = path.match(/^\/opportunities\/([a-zA-Z0-9_-]{1,128})\/selection-response$/);
    if (selectionResponse && req.method === "POST") {
      if (!existingAccessEnabled) throw new WorkforceError(503, "existing_access_pending");
      if (!req.is("application/json") || req.rawBody.length > 100 || !req.body || Array.isArray(req.body) ||
          Object.keys(req.body).length !== 1) throw new WorkforceError(400, "invalid_request");
      res.json(await new WorkforceStore().respondToOpportunitySelection(
        await recentWorkforceIdentity(req), selectionResponse[1]!, req.body.response)); return;
    }
    const existingInterest = path.match(/^\/opportunities\/([a-zA-Z0-9_-]{1,128})\/existing-interest$/);
    if (existingInterest) {
      if (!existingAccessEnabled || publicEnabled.value() !== "true") {
        throw new WorkforceError(503, "existing_access_pending");
      }
      const store = new WorkforceStore();
      const id = existingInterest[1]!;
      if (req.method === "GET") {
        res.json(await store.existingCaregiverInterest(await workforceIdentity(req), id)); return;
      }
      if (req.method !== "POST") throw new WorkforceError(405, "method_not_allowed");
      if (!req.is("application/json") || req.rawBody.length > 100 || !req.body || Array.isArray(req.body) || Object.keys(req.body).length) {
        throw new WorkforceError(400, "invalid_request");
      }
      const uid = await recentWorkforceIdentity(req);
      const profile = await (await hhaEnrollment()).owned(uid);
      res.json(await store.existingCaregiverInterest(uid, id, profile)); return;
    }
    const interest = path.match(/^\/opportunities\/([a-zA-Z0-9_-]{1,128})\/interest$/);
    if (interest && req.method === "POST") {
      if (!applicationsEnabled || publicEnabled.value() !== "true") throw new WorkforceError(503,"application_collection_pending");
      const uid=await recentWorkforceIdentity(req);
      if (!req.is("application/json") || req.rawBody.length>100 || !req.body || Array.isArray(req.body) || Object.keys(req.body).length) throw new WorkforceError(400,"invalid_request");
      res.json(await new WorkforceStore().interest(uid,interest[1]!)); return;
    }
    // The schema has no completed records or original packet scans. Actual
    // collection requires separately reviewed server-side release parameters.
    if (path === "/application/packet" && req.method === "GET") { res.json({ packet: intakePacket, inventory: packetInventory }); return; }
    if (path === "/application/session" && req.method === "GET") {
      if (!applicationsEnabled&&!existingAccessEnabled) throw new WorkforceError(503, "application_collection_pending");
      const uid=await workforceIdentity(req),existing=existingAccessEnabled?await(await hhaEnrollment()).link(uid):null;await new AccountSupport().register(uid,existing?.office||intakeOffice.value());
      res.json({ uid, kind: "caregiver", applicationsEnabled, documentsEnabled: uploadsEnabled, addressLookupEnabled: placesApproved.value() === "true",existingCaregiver:!!existing,
        scheduleEnabled: !!existing && schedulingReleased(),
        existingOpportunityInterestEnabled: publicEnabled.value() === "true" && canApplyWithCaregiverProfile(existing) }); return;
    }
    const ownHhaRecord=path.match(/^\/application\/hha-records\/([a-z-]{1,40})$/);
    if(ownHhaRecord){
      if(!existingAccessEnabled)throw new WorkforceError(503,'existing_access_pending');
      if(req.method!=='GET'||Object.keys(req.query??{}).length)throw new WorkforceError(400,'invalid_request');
      const uid=await recentWorkforceIdentity(req),service=await hhaEnrollment();
      res.json(await new HhaRecords(hhaWorkspace(),()=>service.owned(uid),uid,true).read(ownHhaRecord[1]!));return;
    }
    if(path==="/application/hha-profile"||/^\/application\/hha-files\/[1-9]\d{0,9}$/.test(path)){
      if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");const uid=await recentWorkforceIdentity(req);
      if(path==="/application/hha-profile"&&req.method==="GET"){if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");res.json(await(await hhaEnrollment()).profile(uid));return;}
      const hhaFile=path.match(/^\/application\/hha-files\/([1-9]\d{0,9})$/);
      if(hhaFile&&req.method==="GET"){if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");const file=await(await hhaEnrollment()).file(uid,hhaFile[1]!);res.set("Content-Type",file.bytes.subarray(0,5).toString("ascii")==="%PDF-"?"application/pdf":"application/octet-stream");res.set("Content-Disposition","attachment; filename*=UTF-8''"+encodeURIComponent(file.filename));res.set("Content-Security-Policy","sandbox");res.send(file.bytes);return;}
      throw new WorkforceError(405,"method_not_allowed");
    }
    if (path === "/application" || path.startsWith("/application/")) {
      if (!applicationsEnabled) throw new WorkforceError(503, "application_collection_pending");
      const uid = await recentWorkforceIdentity(req), store = new IntakeStore();
      const officialForm = path.match(/^\/application\/forms\/(i9|w4|new_hire|cch)(\/pdf)?$/);
      if (officialForm) {
        if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
        const kind = officialForm[1] as FormKind;
        if (req.method === "GET") {
          const record = await store.loadForm(uid, kind);
          const employer=await store.formContext(uid,employerEin.value());
          if (!officialForm[2]) { res.json({ form: record, employer }); return; }
          if (!record) throw new WorkforceError(404, "form_not_found");
          res.set("Content-Type", "application/pdf"); res.set("Content-Disposition", `attachment; filename="private-${kind}.pdf"`);
          const bytes = await renderOfficialForm(record,employer); await release?.(); await release?.(); res.send(bytes); return;
        }
        if (req.method !== "POST" || officialForm[2] || !req.is("application/json") || req.rawBody.length > 64000) throw new WorkforceError(400,"invalid_request");
        res.json({ form: await store.saveForm(uid,kind,req.body) }); return;
      }
      const document = path.match(/^\/application\/reading-documents\/(\d{1,2})$/);
      if (document && req.method === "GET") {
        const content = policyDocument(Number(document[1]));
        if (!content) throw new WorkforceError(404, "route_not_found");
        res.json(content); return;
      }
      const reading = path.match(/^\/application\/reading-pages\/(\d{1,2})(\/2)?$/);
      if (reading && req.method === "GET") {
        const page = Number(reading[1]);
        if (![...readings.map(r => r.page), ...referencePages].includes(page)) throw new WorkforceError(404, "route_not_found");
        if (reading[2] && !readings.find(r=>r.page===page)?.hasContinuation) throw new WorkforceError(404,"route_not_found");
        const bytes = await readFile(new URL(`../../assets/workforce-packet/page-${String(page).padStart(2, "0")}${reading[2]?"-cont":""}.webp`, import.meta.url));
        res.set("Content-Type", "image/webp"); await release?.(); res.send(bytes); return;
      }
      if (["/application/address/suggest", "/application/address/details"].includes(path)) {
        if (placesApproved.value() !== "true") throw new WorkforceError(503, "address_lookup_unavailable");
        if (req.method !== "POST" || !req.is("application/json") || req.rawBody.length > 1500) throw new WorkforceError(400, "invalid_address_request");
        await store.reserveAddressLookup(uid);
        res.json(await new GoogleAddressLookup().lookup(req.body, path.endsWith("/details"))); return;
      }
      if (path === "/application" && req.method === "GET") { res.json({ application: await store.load(uid) }); return; }
      if (path === "/application/documents" && req.method === "GET") {
        if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
        res.json(await store.listDocuments(uid)); return;
      }
      const download = path.match(/^\/application\/documents\/([a-zA-Z0-9_-]{1,128})$/);
      if (download && req.method === "GET") {
        if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
        const bytes = await store.download(uid, download[1]!, uid, release);
        const pdf = bytes.subarray(0, 5).toString("ascii") === "%PDF-";
        res.set("Content-Type", pdf ? "application/pdf" : "image/jpeg"); res.set("Content-Disposition", `attachment; filename="private-document.${pdf ? "pdf" : "jpg"}"`); res.set("Content-Security-Policy", "sandbox");
        await release?.(); res.send(bytes); return;
      }
      if (req.method !== "POST") throw new WorkforceError(405, "method_not_allowed");
      const upload = path === "/application/documents";
      if (upload && !uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
      if (!req.is("application/json") || req.rawBody.length > (upload ? Math.ceil(MAX_DOCUMENT_BYTES / 3) * 4 + 2048 : 64000)
        || !req.body || typeof req.body !== "object" || Array.isArray(req.body)) throw new WorkforceError(400, "invalid_request");
      const allowed = upload ? ["kind", "base64"] : path === "/application/submit" ? ["revision", "signature"] : ["revision", "answers"];
      if (Object.keys(req.body).some(k => !allowed.includes(k))) throw new WorkforceError(400, "invalid_request");
      if (upload) { if (!documentKmsKey.value()) throw new WorkforceError(503, "document_key_unavailable"); res.json({ document: await store.upload(uid, req.body.kind, req.body.base64) }); return; }
      if (!Number.isInteger(req.body.revision) || req.body.revision < 0) throw new WorkforceError(400, "invalid_request");
      if (path === "/application") { res.json({ application: await store.save(uid, req.body.revision, req.body.answers, intakeOffice.value()) }); return; }
      if (path === "/application/submit") { res.json({ application: await store.submit(uid, req.body.revision, req.body.signature) }); return; }
      throw new WorkforceError(404, "route_not_found");
    }
    if (staffEnabled.value() !== "true") throw new WorkforceError(503, "workforce_release_pending");
    if (path.startsWith("/staff-auth/") && req.method === "POST") {
      if (!req.is("application/json") || req.rawBody.length > 1000 || !req.body || Array.isArray(req.body)) {
        throw new WorkforceError(400, "invalid_request");
      }
      const credentials = new StaffCredentials(new WorkforceStore());
      if (path === "/staff-auth/password-setup") {
        res.json(await credentials.sendSetup(workEmail(req.body.email), req.ip || "unknown", portalOrigin.value())); return;
      }
      if (path === "/staff-auth/resolve-username") {
        res.json(await credentials.resolve(req.body.username, req.body.password, req.ip || "unknown")); return;
      }
      if (path === "/staff-auth/credentials") {
        res.json(await credentials.set(await recentWorkforceIdentity(req), req.body.password, req.body.username)); return;
      }
      throw new WorkforceError(404, "route_not_found");
    }
    const uid = await workforceIdentity(req);
    const store = new WorkforceStore();
    const credentials = new StaffCredentials(store);
    const staffSession = async (actor: Awaited<ReturnType<typeof store.actor>>) => ({
      ...releasedStaffActor(actor), release:{phase:staffRelease(actor).phase,launchAt:staffRelease(actor).launchAt,modules:laterModules.filter(module=>staffRelease(actor).has(module))}, trainingRequired: await store.trainingRequired(actor),
      passwordSetupRequired: await credentials.setupRequired(actor.uid),
    });
    if (path === "/session" && req.method === "GET") {
      res.json(await staffSession(await store.actor(uid))); return;
    }
    if (path.startsWith("/staff/") && path !== "/staff/invitations/accept" && await credentials.setupRequired(uid)) {
      throw new WorkforceError(403, "staff_password_setup_required");
    }
    if (path === "/staff/training" && req.method === "POST") {
      if (!req.is("application/json") || req.rawBody.length > 100 || !req.body
        || Object.keys(req.body).length !== 1 || !["start", "complete"].includes(req.body.action)) {
        throw new WorkforceError(400, "invalid_request");
      }
      res.json(await store.recordTraining(uid, req.body.action)); return;
    }
    if (path.startsWith("/staff/") && path !== "/staff/invitations/accept") {
      if(!staffRouteReleased(await store.actor(uid),path))throw new WorkforceError(423,'staff_phase_pending');
      if (await store.trainingRequired(await store.actor(uid))) {
        throw new WorkforceError(403, "staff_training_required");
      }
    }
    if(path.startsWith('/staff/communications/')){await recentWorkforceIdentity(req);await workforceCommunicationsHttp(req,res,path.slice('/staff/communications'.length),uid,hhaWorkspace());return;}
    if (path.startsWith('/staff/eligibility/')) {
      await recentWorkforceIdentity(req);
      res.json(await eligibilityRoute(path,req,uid,hhaWorkspace));
      return;
    }
    if(path==='/staff/admission-packets/search'||path.startsWith('/staff/admission-packets/')){await recentWorkforceIdentity(req);const packets=new AdmissionPackets();if(path==='/staff/admission-packets/search'&&req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=1000){res.json(await packets.list(uid,req.body.office,req.body.memberId,req.body.after));return;}const packet=path.match(/^\/staff\/admission-packets\/([a-zA-Z0-9_-]{1,128})(\/pdf)?$/);if(packet){if(req.method==='GET'){if(packet[2]){res.set('Content-Type','application/pdf');res.set('Content-Disposition','attachment; filename="admission-packet.pdf"');res.set('Content-Security-Policy','sandbox');res.send(await packets.pdf(uid,packet[1]!));return;}res.json(await packets.get(uid,packet[1]!));return;}if(req.method==='POST'&&!packet[2]&&req.is('application/json')&&req.rawBody.length<=4000){res.json(await packets.create(uid,packet[1]!,req.body));return;}}throw new WorkforceError(400,'invalid_request');}
    if(path==='/staff/admission-templates'||path.startsWith('/staff/admission-templates/')){await recentWorkforceIdentity(req);const library=new AdmissionLibrary();if(path==='/staff/admission-templates'){if(req.method==='GET'&&typeof req.query.office==='string'){res.json(await library.list(uid,req.query.office));return;}if(req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=16_000_000){res.json(await library.upload(uid,req.body));return;}}const match=path.match(/^\/staff\/admission-templates\/([a-zA-Z0-9_-]{1,193})(\/pdf)?$/);if(match&&req.method==='GET'){if(match[2]){res.set('Content-Type','application/pdf');res.set('Content-Disposition','attachment; filename="admission-template.pdf"');res.set('Content-Security-Policy','sandbox');res.send(await library.get(uid,match[1]!,true));return;}res.json(await library.get(uid,match[1]!));return;}throw new WorkforceError(400,'invalid_request');}
    if(path==='/staff/activity'&&req.method==='GET'){await recentWorkforceIdentity(req);res.json(await new StaffActivity(()=>store.actor(uid)).list(String(req.query.stream||'opportunities'),typeof req.query.after==='string'?req.query.after:undefined));return;}
    if(path==='/staff/clients'||path.startsWith('/staff/clients/')){await recentWorkforceIdentity(req);const directory=new ClientDirectory(hhaWorkspace(),()=>store.actor(uid));if(path==='/staff/clients/search'&&req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=1000){res.json(await directory.list(req.body?.name,req.body?.after));return;}if(req.method!=='GET')throw new WorkforceError(405,'method_not_allowed');if(path==='/staff/clients'){res.json(await directory.list(typeof req.query.name==='string'?req.query.name:'',typeof req.query.after==='string'?req.query.after:undefined));return;}const coverage=path.match(/^\/staff\/clients\/(\d{1,10})\/coverage$/);if(coverage){const client=await directory.verify(coverage[1]!);res.json(await new StaffOperations().memberCoverage(uid,client.office,client.id));return;}const id=path.slice('/staff/clients/'.length);res.json(await directory.detail(id));return;}
    if(path.startsWith('/staff/matching/')){
      if(!existingAccessEnabled)throw new WorkforceError(503,'existing_access_pending');await recentWorkforceIdentity(req);
      const opening=path.match(/^\/staff\/matching\/openings\/([a-zA-Z0-9_-]{1,128})$/),qualification=path.match(/^\/staff\/matching\/qualifications\/([1-9]\d{0,9})$/),hours=path.match(/^\/staff\/matching\/hours\/([1-9]\d{0,9})$/);
      if(req.method==='GET'){if(hours){res.json(await matching().hoursReview(uid,hours[1]!));return;}if(opening){res.json(await matching().setup(uid,opening[1]!));return;}if(qualification){res.json(await matching().qualification(uid,qualification[1]!));return;}}
      if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>64000||!req.body||Array.isArray(req.body))throw new WorkforceError(400,'invalid_request');
      if(hours){res.json(await matching().hoursReview(uid,hours[1]!,req.body));return;}
      if(opening){res.json(await matching().setup(uid,opening[1]!,req.body));return;}if(qualification){res.json(await matching().qualification(uid,qualification[1]!,req.body));return;}
      if(path==='/staff/matching/address-suggest'){const actor=await store.actor(uid);requirePermission(actor,'accounts.support',req.body.office);requirePermission(actor,'opportunities.edit',req.body.office);if(typeof req.body.office!=='string'||placesApproved.value()!=='true'||matchingMapsApproved.value()!=='true')throw new WorkforceError(423,'matching_maps_pending');await new IntakeStore().reserveAddressLookup(uid);const {office,...query}=req.body;res.json(await new GoogleAddressLookup().lookup(query,false));return;}
      throw new WorkforceError(404,'route_not_found');
    }
    if(path==='/staff/field-visits'||path.startsWith('/staff/field-visits/')){
      await recentWorkforceIdentity(req);const visits=new FieldVisits();
      if(path==='/staff/field-visits/templates'&&req.method==='GET'){requirePermission(await store.actor(uid),'field_visits.manage');res.json({templates:visitTemplateDefinitions});return;}
      if(path==='/staff/field-visits/scheduled-clients'){
        if(req.method!=='POST'||!req.is('application/json')||req.rawBody.length>1000)throw new WorkforceError(400,'invalid_request');
        const {office,caregiverId,date}=req.body||{};
        if(typeof office!=='string'||!office)throw new WorkforceError(400,'invalid_request');
        res.json(await scheduledClients(hhaWorkspace(),uid,office,caregiverId,date,async()=>{requirePermission(await store.actor(uid),'field_visits.manage',office);}));return;
      }
      if(path==='/staff/field-visits/names'&&req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=1000){res.json(await visits.names(uid,req.body.office,req.body.kind,req.body.name,hhaWorkspace()));return;}
      if(path==='/staff/field-visits'&&req.method==='GET'&&typeof req.query.office==='string'){res.json(await visits.list(uid,req.query.office,typeof req.query.after==='string'?req.query.after:undefined));return;}
      const record=path.match(/^\/staff\/field-visits\/([a-zA-Z0-9_-]{1,128})(?:\/(pdf|preview|sign|amend))?$/);
      if(record){const id=record[1]!;if(req.method==='GET'){if(record[2]==='pdf'||record[2]==='preview'){const exporting=record[2]==='pdf';res.set('Content-Type','application/pdf');res.set('Content-Disposition',(exporting?'attachment':'inline')+'; filename="field-visit.pdf"');res.set('Content-Security-Policy','sandbox');res.send(exporting?await visits.pdf(uid,id):await visits.preview(uid,id));return;}if(!record[2]){res.json(await visits.get(uid,id));return;}}
       if(req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=16_000_000&&req.body&&!Array.isArray(req.body)){if(record[2]==='amend'){res.json(await visits.amend(uid,id,req.body));return;}res.json(record[2]==='sign'?await visits.sign(uid,id,req.body.revision,req.body.signature):await visits.save(uid,id,req.body.revision,req.body.data));return;}
      }throw new WorkforceError(400,'invalid_request');
    }
    const caregiverOfficePath=path.match(/^\/staff\/caregivers\/(portal|hhaexchange)\/([a-zA-Z0-9_-]{1,128})\/(license|schedule)$/);
    if(caregiverOfficePath||path==='/staff/id-expirations'||path==='/staff/caregiver-sync'){
      await recentWorkforceIdentity(req);const service=new CaregiverOffice();
      if(path==='/staff/caregiver-sync'&&req.method==='GET'){const actor=await store.actor(uid),settings=await hhaWorkspace().settings(),office=settings.settings.officeId;if(!office)throw new WorkforceError(503,'hha_profile_unavailable');requirePermission(actor,'accounts.support',office);const data=(await getFirestore().collection('workforceCaregiverSync').doc(office).get()).data();res.json({state:data?.state||'scheduled',lastCompletedAt:data?.lastCompletedAt||null,lastAttemptAt:data?.lastAttemptAt||null,remaining:data?.pending?.length||0});return;}
      if(path==='/staff/id-expirations'&&req.method==='GET'&&typeof req.query.office==='string'){res.json(await service.alerts(uid,req.query.office));return;}
      if(caregiverOfficePath){const [,source,id,kind]=caregiverOfficePath;
        if(req.method==='GET'){res.json(kind==='license'?await service.license(uid,source!,id!):await service.schedule(uid,source!,id!,hhaWorkspace(),typeof req.query.after==='string'?req.query.after:undefined));return;}
        if(kind==='license'&&req.method==='POST'&&req.is('application/json')&&req.rawBody.length<=500){res.json(await service.license(uid,source!,id!,req.body));return;}
      }throw new WorkforceError(400,'invalid_request');
    }
    const applicantPrint=path.match(/^\/staff\/applicants\/([a-zA-Z0-9_-]{1,128})\/print$/);
    if(applicantPrint&&req.method==='GET'){
      await recentWorkforceIdentity(req);
      if(typeof req.query.office!=='string')throw new WorkforceError(400,'invalid_request');
      res.json(await new StaffOperations().printableApplicant(uid,req.query.office,applicantPrint[1]!));return;
    }
    if (path === '/staff/applicants' || path.startsWith('/staff/authorizations')) {
      await recentWorkforceIdentity(req);
      const service = new StaffOperations();
      if(req.method==='GET'&&path==='/staff/authorizations/summary'){res.json(await service.expirationSummary(uid,typeof req.query.office==='string'?req.query.office:undefined));return;}
      if(req.method === 'GET' && (path === '/staff/applicants' || path === '/staff/authorizations')) {
        if(typeof req.query.office !== 'string' || req.query.after !== undefined && typeof req.query.after !== 'string') throw new WorkforceError(400,'invalid_request');
        res.json(path === '/staff/applicants' ? await service.applicants(uid,req.query.office,req.query.after as string|undefined) : await service.list(uid,req.query.office,req.query.after as string|undefined)); return;
      }
      const file = path.match(/^\/staff\/authorizations\/([a-zA-Z0-9_-]{1,128})\/document$/);
      if(file && req.method === 'GET') {await recentWorkforceIdentity(req,undefined,Date.now(),120);const bytes=await service.document(uid,file[1]!);await recentWorkforceIdentity(req,undefined,Date.now(),120);res.set('Content-Type','application/pdf');res.set('Content-Disposition','attachment; filename="authorization.pdf"');res.set('Content-Security-Policy','sandbox');res.send(bytes);return;}
      if(req.method !== 'POST' || !req.is('application/json') || req.rawBody.length > 24_000_000 || !req.body || Array.isArray(req.body))throw new WorkforceError(400,'invalid_request');
      if(path === '/staff/authorizations') {const client=await new ClientDirectory(hhaWorkspace(),()=>store.actor(uid)).verify(req.body.details?.clientId);res.json(await service.upload(uid,{...req.body,details:authorizationClient(req.body.details,client)}));return;}
      const renewal=path.match(/^\/staff\/authorizations\/([a-zA-Z0-9_-]{1,128})\/renewal$/);
      if(renewal){res.json(await service.renewal(uid,renewal[1]!,req.body));return;}
      throw new WorkforceError(404,'route_not_found');
    }
    if (path === "/staff/roster" && req.method === "GET") {
      if (!existingAccessEnabled) throw new WorkforceError(503,"existing_access_pending");
      await recentWorkforceIdentity(req);
      res.json(await hhaDirectory(uid).browse(getFirestore(), req.query.after)); return;
    }
    if(path==="/staff/roster/sync"&&req.method==="POST"){
      if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");await recentWorkforceIdentity(req);
      if(!req.is("application/json")||req.rawBody.length>300||!req.body||Object.keys(req.body).some(key=>key!=="jobId")||req.body.jobId!==undefined&&typeof req.body.jobId!=="string")throw new WorkforceError(400,"invalid_request");
      res.json(await(await hhaEnrollment("background")).sync(await store.actor(uid),req.body.jobId));return;
    }
    const staffHhaRecord=path.match(/^\/staff\/roster\/([1-9]\d{0,9})\/records\/([a-z-]{1,40})$/);
    if(staffHhaRecord){
      if(!existingAccessEnabled)throw new WorkforceError(503,'existing_access_pending');
      if(req.method!=='GET'||Object.keys(req.query??{}).length)throw new WorkforceError(400,'invalid_request');
      await recentWorkforceIdentity(req);const service=await hhaEnrollment();
      res.json(await new HhaRecords(hhaWorkspace(),async()=>service.inspect(await store.actor(uid),staffHhaRecord[1]!),uid,false).read(staffHhaRecord[2]!));return;
    }
    const rosterDetail=path.match(/^\/staff\/roster\/([1-9]\d{0,9})\/(detail|access|files\/([1-9]\d{0,9}))$/);
    if(rosterDetail){
      if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");await recentWorkforceIdentity(req);
      const actor=await store.actor(uid),service=await hhaEnrollment(),id=rosterDetail[1]!;
      let profile;
      try { profile = await service.stage(actor, id); }
      catch (error) {
        const code = (error as {code?:string})?.code;
        const canUseSavedProfile = req.method === "GET" && rosterDetail[2] === "detail"
          && ["read_budget_exhausted_retry_next_minute", "vendor_backoff_active", "hha_read_failed",
            "hha_source_temporarily_unavailable", "hha_profile_unavailable"].includes(code ?? "");
        if (!canUseSavedProfile) throw error;
        const saved = await hhaDirectory(uid).savedProfile(getFirestore(), id);
        if (!saved) throw new WorkforceError(503, "hha_profile_unavailable");
        const current = await store.actor(uid);
        requirePermission(current, "accounts.support", saved.office);
        const documentsAllowed = current.grant.permissions.includes("documents.review");
        if (!documentsAllowed) delete saved.fields.BirthDate;
        res.json({profile:saved, savedProfile:true, files:null, filesUnavailable:true,
          filesPermissionDenied:!documentsAllowed, accessEnabled:false}); return;
      }
      if(rosterDetail[2]==="access"&&req.method==="POST"){if(!existingAccessEnabled)throw new WorkforceError(503,"existing_access_pending");if(!req.is("application/json")||req.rawBody.length>100||!req.body||Object.keys(req.body).length)throw new WorkforceError(400,"invalid_request");res.json(await service.requestAccess(profile.email,"staff:"+uid,actor));return;}
      if(req.method!=="GET")throw new WorkforceError(405,"method_not_allowed");
      if(rosterDetail[3]){requirePermission(actor,"documents.review",profile.office);const file=await new HhaProfileSource(hhaWorkspace(),uid,profile.office).download(profile.id,rosterDetail[3]);requirePermission(await store.actor(uid),"documents.review",profile.office);res.set("Content-Type",file.bytes.subarray(0,5).toString("ascii")==="%PDF-"?"application/pdf":"application/octet-stream");res.set("Content-Disposition","attachment; filename*=UTF-8''"+encodeURIComponent(file.filename));res.set("Content-Security-Policy","sandbox");res.send(file.bytes);return;}
      let files=null;if(actor.grant.permissions.includes("documents.review")){try{files=await new HhaProfileSource(hhaWorkspace(),uid,profile.office).documents(profile.id);}catch{}}else delete profile.fields.BirthDate;
      const currentActor=await store.actor(uid);requirePermission(currentActor,"accounts.support",profile.office);const documentsAllowed=currentActor.grant.permissions.includes("documents.review");if(!documentsAllowed){files=null;delete profile.fields.BirthDate;}res.json({profile,files,filesUnavailable:!files,filesPermissionDenied:!documentsAllowed,accessEnabled:existingAccessEnabled});return;
    }
    const rosterProfile=path.match(/^\/staff\/roster\/([1-9]\d{0,9})\/profile$/);
    if(rosterProfile&&req.method==="GET"){if(!applicationsEnabled&&!existingAccessEnabled)throw new WorkforceError(503,"application_collection_pending");await recentWorkforceIdentity(req);res.json(await hhaDirectory(uid).profile(rosterProfile[1]!));return;}
    const accountProfile=path.match(/^\/staff\/accounts\/([a-zA-Z0-9_-]{1,128})\/profile$/);
    if(accountProfile&&req.method==="GET"){
      if(!applicationsEnabled&&!existingAccessEnabled)throw new WorkforceError(503,"application_collection_pending");await recentWorkforceIdentity(req);
      res.json(await new AccountSupport().profile(await store.actor(uid),accountProfile[1]!));return;
    }
    if(path==="/staff/accounts/lookup"||/^\/staff\/accounts\/[a-zA-Z0-9_-]{1,128}\/reset$/.test(path)){
      if(!applicationsEnabled&&!existingAccessEnabled)throw new WorkforceError(503,"application_collection_pending");await recentWorkforceIdentity(req);
      if(req.method!=="POST"||!req.is("application/json")||req.rawBody.length>1000||!req.body||Array.isArray(req.body))throw new WorkforceError(400,"invalid_request");
      const actor=await store.actor(uid),support=new AccountSupport();
      if(path.endsWith("/lookup")){
        if(Object.keys(req.body).some(k=>k!=="name"))throw new WorkforceError(400,"invalid_request");
        const portal=await support.search(actor,req.body.name);
        let roster:Awaited<ReturnType<HhaDirectory["search"]>>|null=null;
        let hhaCached=false;try{roster=await hhaDirectory(uid).search(req.body.name);}catch{if(existingAccessEnabled){try{const settings=await hhaWorkspace().settings(),office=settings.settings.officeId;if(office&&["SearchCaregivers","GetCaregiverDemographics"].every(operation=>settings.settings.enabledReads.includes(operation))){requirePermission(await store.actor(uid),"accounts.support",office);const snapshot=await getFirestore().collection("workforceHhaProfiles").where("office","==",office).select("id","office","firstName","lastName","status","code","fetchedAt").limit(5001).get();const cached=cachedHhaNames(await store.actor(uid),office,req.body.name,snapshot.docs.map(doc=>doc.data()));if((await hhaWorkspace().settings()).settings.revision!==settings.settings.revision)throw new WorkforceError(409,"revision_conflict");roster=cached;hhaCached=true;}}catch{/* No source names are fabricated. */}}}
        const current=await store.actor(uid);requirePermission(current,"accounts.support");
        const items=[...(roster?.items||[]),...portal.items.map(item=>({...item,source:"portal"}))].filter(item=>current.grant.offices.includes(item.office));
        res.json({items,hasMore:!!roster?.hasMore||portal.hasMore,hhaUnavailable:!roster||hhaCached,hhaCached});
      }
      else{if(Object.keys(req.body).length)throw new WorkforceError(400,"invalid_request");res.json(await support.reset(actor,path.split("/")[3]!));}return;
    }
    const hhaRecheck=path.match(/^\/staff\/applications\/([a-zA-Z0-9_-]{1,128})\/hha-transfer\/recheck$/);
    if(hhaRecheck&&req.method==="POST"){
      if(!applicationsEnabled)throw new WorkforceError(503,"application_collection_pending");await recentWorkforceIdentity(req);
      if(!req.is("application/json")||req.rawBody.length>100||!req.body||Array.isArray(req.body)||Object.keys(req.body).length)throw new WorkforceError(400,"invalid_request");
      res.json(await new IntakeStore().recheckHhaTransfer(uid,hhaRecheck[1]!));return;
    }
    if (path.startsWith("/staff/applications") && req.method === "GET") {
      if (!applicationsEnabled) throw new WorkforceError(503, "application_collection_pending");
      await recentWorkforceIdentity(req);
      const personnel = new IntakeStore();
      if (path === "/staff/applications") { res.json(await personnel.queue(await store.actor(uid))); return; }
      const packetPrint=path.match(/^\/staff\/applications\/([a-zA-Z0-9_-]{1,128})\/packet\/pdf$/);
      if(packetPrint){
        if(!uploadsEnabled)throw new WorkforceError(503,"document_collection_pending");
        const target=packetPrint[1]!,application=await personnel.hrRead(uid,target,true),context=await personnel.formContext(target,employerEin.value());
        const parts:PacketPart[]=[{title:"Employment application",status:`${application.state} - revision ${application.revision}`,bytes:await renderApplication(application)}];
        for(const kind of Object.keys(FORM_TITLES) as FormKind[]){
          const record=await personnel.loadForm(target,kind,uid),title=FORM_TITLES[kind];
          parts.push(record?{title,status:`${record.state} - revision ${record.revision}`,bytes:await renderOfficialForm(record,context)}:{title,status:"Not started"});
        }
        const documents=await personnel.listDocuments(target,uid);
        if(documents.items.length>20||documents.items.reduce((sum,doc)=>sum+doc.size,0)>20_000_000)throw new WorkforceError(413,"print_packet_too_large");
        for(const [kind,title] of Object.entries({identity:"Photo ID",social_security:"Social Security card",insurance_card:"Health insurance card",direct_deposit:"Direct deposit form",employment_authorization:"Employment authorization document",i9:"Previously uploaded I-9 document",w4:"Previously uploaded W-4 document"})){
          const matches=documents.items.filter(doc=>doc.kind===kind);
          if(!matches.length&&["identity","social_security"].includes(kind))parts.push({title,status:"Not submitted"});
          for(const doc of matches){
            const part:PacketPart={title,status:doc.state==="pending_review"?"Uploaded - available for review":doc.state.replaceAll("_"," ")+" - not included"};
            if(doc.state==="pending_review")part.bytes=await renderDocumentPrint(await personnel.download(target,doc.id,uid,release));parts.push(part);
          }
        }
        const bytes=await renderPersonnelPacket(parts,[application.answers.firstName,application.answers.lastName].filter(Boolean).join(" ")),current=await personnel.hrRead(uid,target,true);
        if(current.revision!==application.revision)throw new WorkforceError(409,"revision_conflict");
        res.set("Content-Type","application/pdf");res.set("Content-Disposition",'attachment; filename="private-caregiver-packet.pdf"');await release?.();res.send(bytes);return;
      }
      const applicationPrint=path.match(/^\/staff\/applications\/([a-zA-Z0-9_-]{1,128})\/pdf$/);
      if(applicationPrint){
        const application=await personnel.hrRead(uid,applicationPrint[1]!,true);
        res.set("Content-Type","application/pdf");res.set("Content-Disposition",'attachment; filename="private-employment-application.pdf"');
        const bytes = await renderApplication(application); await release?.(); res.send(bytes);return;
      }
      const staffForm = path.match(/^\/staff\/applications\/([a-zA-Z0-9_-]{1,128})\/forms\/(i9|w4|new_hire|cch)(\/pdf)?$/);
      if (staffForm) {
        if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
        const record = await personnel.loadForm(staffForm[1]!, staffForm[2] as FormKind, uid);
        if (!staffForm[3]) { res.json({form:record}); return; }
        if (!record) throw new WorkforceError(404,"form_not_found");
        res.set("Content-Type","application/pdf");res.set("Content-Disposition",`attachment; filename="private-${staffForm[2]}.pdf"`);const bytes = await renderOfficialForm(record,await personnel.formContext(staffForm[1]!,employerEin.value()));await release?.();res.send(bytes);return;
      }
      const detail = path.match(/^\/staff\/applications\/([a-zA-Z0-9_-]{1,128})(?:\/documents(?:\/([a-zA-Z0-9_-]{1,128})(\/print)?)?)?$/);
      if (!detail) throw new WorkforceError(404, "route_not_found");
      const target = detail[1]!, docs = path.includes("/documents");
      const application = await personnel.hrRead(uid, target, docs);
      if (!docs) {
        const transfer=(await getFirestore().collection("workforceOnboardingJobs").doc(target).get()).data()?.hha;
        const mayReadPrivate=(await store.actor(uid)).grant.permissions.includes('documents.review');
        res.json({application:mayReadPrivate?application:hiringApplication(application),hhaTransfer:transfer?{state:transfer.state,caregiverId:transfer.caregiverId||null,documentId:transfer.documentId||null,verifiedAt:transfer.verifiedAt||null,reason:transfer.reason||null,notBefore:hhaApplicantNotBefore.value()}:null});return;
      }
      if (!uploadsEnabled) throw new WorkforceError(503, "document_collection_pending");
      if (!detail[2]) { res.json(await personnel.listDocuments(target, uid)); return; }
      const bytes = await personnel.download(target, detail[2], uid, release);
      if(detail[3]){res.set("Content-Type","application/pdf");res.set("Content-Disposition",'attachment; filename="private-personnel-document.pdf"');const printed = await renderDocumentPrint(bytes);await release?.();res.send(printed);return;}
      const pdf = bytes.subarray(0, 5).toString("ascii") === "%PDF-";
      res.set("Content-Type", pdf ? "application/pdf" : "image/jpeg"); res.set("Content-Disposition", `attachment; filename="private-document.${pdf ? "pdf" : "jpg"}"`); res.set("Content-Security-Policy", "sandbox");
      await release?.(); res.send(bytes); return;
    }
    const assignment = path.match(/^\/staff\/assignment-schedules\/([a-zA-Z0-9_-]{1,128})\/([a-zA-Z0-9_-]{1,128})$/);
    if (assignment) {
      if (!existingAccessEnabled) throw new WorkforceError(503, "existing_access_pending");
      const staff = await recentWorkforceIdentity(req);
      if (req.method === "GET") { res.json(await store.assignmentSchedule(staff, assignment[1]!, assignment[2]!)); return; }
      if (req.method !== "POST" || !req.is("application/json") || req.rawBody.length > 2048 || !req.body ||
          Object.keys(req.body).some(k=>k !== "schedule" && k !== "revision")) throw new WorkforceError(400, "invalid_request");
      res.json(await store.assignmentSchedule(staff, assignment[1]!, assignment[2]!, {revision:req.body.revision,schedule:req.body.schedule})); return;
    }
    if (path === "/staff/team" && req.method === "GET") { res.json(await store.reviewTeam(uid)); return; }
    if (path === "/staff/opportunities" && req.method === "GET") { res.json(await store.list(uid)); return; }
    const caregiverApplicantProfile = path.match(/^\/staff\/opportunities\/([a-zA-Z0-9_-]{1,128})\/caregiver-applicants\/([a-zA-Z0-9_-]{1,128})$/);
    if (caregiverApplicantProfile && req.method === "GET") {
      const recentUid = await recentWorkforceIdentity(req);
      res.json(await store.existingCaregiverApplicantProfile(recentUid, caregiverApplicantProfile[1]!, caregiverApplicantProfile[2]!)); return;
    }
    const caregiverSelection = path.match(/^\/staff\/opportunities\/([a-zA-Z0-9_-]{1,128})\/caregiver-applicants\/([a-zA-Z0-9_-]{1,128})\/select$/);
    if (caregiverSelection && req.method === "POST") {
      if (!req.is("application/json") || req.rawBody.length > 100 || !req.body ||
          Object.keys(req.body).length !== 1 || !Number.isSafeInteger(req.body.revision)) {
        throw new WorkforceError(400, "invalid_request");
      }
      const recentUid = await recentWorkforceIdentity(req);
      res.json(await store.selectExistingCaregiver(recentUid, caregiverSelection[1]!, caregiverSelection[2]!, req.body.revision)); return;
    }
    const caregiverApplicants = path.match(/^\/staff\/opportunities\/([a-zA-Z0-9_-]{1,128})\/caregiver-applicants$/);
    if (caregiverApplicants && req.method === "GET") {
      const after = req.query.after;
      if (after !== undefined && typeof after !== "string") throw new WorkforceError(400, "invalid_request");
      res.json(await store.existingCaregiverApplicants(uid, caregiverApplicants[1]!, after)); return;
    }
    if (req.method !== "POST") throw new WorkforceError(405, "method_not_allowed");
    if (!req.is("application/json") || req.rawBody.length > 12000 || !req.body || typeof req.body !== "object" || Array.isArray(req.body)) throw new WorkforceError(400, "invalid_request");
    if (path === "/staff/invitations" || path === "/staff/invitations/accept") {
      const recentUid = await recentWorkforceIdentity(req);
      if (path === "/staff/invitations/accept") {
        const activation = req.body.activationCode;
        if (Object.keys(req.body).some(key => key !== "activationCode")
          || (activation !== undefined && (typeof activation !== "string" || !/^[a-f0-9-]{36}$/.test(activation)))) {
          throw new WorkforceError(400, "invalid_request");
        }
        res.json(await staffSession(await store.acceptStaffInvite(recentUid, Date.now(), activation)));
      } else {
        res.json(await store.inviteStaff(recentUid, req.body.email, req.body.grant));
      }
      return;
    }
    if (path === "/staff/grant") { res.json(await store.grant(uid, req.body.uid, req.body.grant)); return; }
    if (path === "/staff/opportunities") {
      const action: unknown = req.body.action;
      if (action !== undefined && !["submit", "approve", "publish", "close", "archive"].includes(action as string)) throw new WorkforceError(400, "invalid_action");
      res.json(await store.mutate(uid, req.body.id ?? randomUUID(), req.body.revision, req.body.data, action as Action | undefined, req.body.privacyConfirmed === true)); return;
    }
    throw new WorkforceError(404, "route_not_found");
  } catch (error) {
    // No request payloads, Firebase tokens, patient references or document data in logs.
    res.status(error instanceof WorkforceError ? error.status : 503).json({ error: error instanceof WorkforceError ? error.code : "workforce_unavailable" });
  }
});

// Dedicated Cloud Function for the document button and its verification flow.
export const workforceDocumentDecrypt = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onRequest(
  {region: "us-central1", maxInstances: 3, concurrency: 2, timeoutSeconds: 60, memory: "512MiB"},
  (req, res) => {
    res.set("Cache-Control", "no-store");
    const path = req.path.replace(/^\/(?:caregiver|primetime)\/workforce-api/, "");
    if (/^\/document-access\/sample\/(request|verify|pdf)$/.test(path)) {
      return (async () => {
        try {
          const until = Date.parse(documentSampleUntil.value());
          if (!Number.isFinite(until) || Date.now() >= until || documentEmailApproved.value() !== "true") throw new WorkforceError(404, "route_not_found");
          const principal = await documentPrincipal(req);
          const check = async () => {
            const current = await documentPrincipal(req);
            if (current.uid !== principal.uid || current.email !== principal.email || current.authTime !== principal.authTime
              || current.email.toLowerCase() !== "jeremynwokorie@gmail.com") throw new WorkforceError(403, "workforce_forbidden");
            const actor = await new WorkforceStore().actor(current.uid);
            if (actor.grant.role !== "owner") throw new WorkforceError(403, "workforce_forbidden");
            requirePermission(actor, "documents.review");
          };
          await check();
          const sample = new DocumentSample(new DocumentVerificationMail(new GraphVerificationTransport(documentMailTenant.value(), documentMailClient.value())));
          if (path.endsWith("/pdf") && req.method === "GET") {
            const bytes = await sample.open(principal, req.get("x-document-access"), check);
            res.type("application/pdf").set("Content-Disposition", 'inline; filename="Primetime-secure-document-sample.pdf"').send(bytes); return;
          }
          if (req.method !== "POST" || !req.is("application/json") || req.rawBody.length > 1000 || !req.body || Array.isArray(req.body)) throw new WorkforceError(400, "invalid_document_request");
          if (path.endsWith("/request") && Object.keys(req.body).length === 0) { res.json(await sample.request(principal, check)); return; }
          if (path.endsWith("/verify") && Object.keys(req.body).every(k => ["challengeId", "code"].includes(k))) {
            res.json(await sample.verify(principal, req.body.challengeId, req.body.code, check)); return;
          }
          throw new WorkforceError(400, "invalid_document_request");
        } catch (error) { res.status(error instanceof WorkforceError ? error.status : 503).json({error: error instanceof WorkforceError ? error.code : "workforce_unavailable"}); }
      })();
    }
    if (!sensitiveDocumentPath(path) && !["/document-access/request", "/document-access/verify"].includes(path)) {
      res.status(404).json({error: "route_not_found"}); return;
    }
    return workforceApi!(req, res);
  }
);

export const workforceApplicationMail = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onSchedule({region:"us-central1",schedule:"every 5 minutes",timeZone:"America/Chicago",timeoutSeconds:300,memory:"512MiB",maxInstances:1},async()=>{
 const allowed=()=>applicationEmailApproved.value()==="true"&&documentEmailApproved.value()==="true"&&staffEnabled.value()==="true"&&collectionApproved.value()==="true"&&packetApproved.value()==="true"&&documentsApproved.value()==="true"&&retentionApproved.value()==="true"&&!!documentKmsKey.value()&&caregiverWindow(portalPreviewUntil.value(),portalLaunchAt.value()).open;
 if(!allowed())return;
 await new ApplicationMail(new GraphApplicationTransport(documentMailTenant.value(),documentMailClient.value()),allowed,employerEin.value()).run();
});

// New portal submissions only. Neither legacy roster refresh nor ADP has a
// write consumer here. Prelaunch office samples can never be promoted by time.
export const workforceHhaApplications = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onSchedule({region:"us-central1",schedule:"every 5 minutes",timeZone:"America/Chicago",timeoutSeconds:300,memory:"512MiB",maxInstances:1,concurrency:1,retryCount:0,secrets:[hhaCredentials]},async()=>{
  const configuration=():HhaApplicationConfig=>({enabled:hhaApplicantApproved.value()==="true"&&staffEnabled.value()==="true"&&hhaPortalApproved.value()==="true"&&hhaDataApproved.value()==="true"
    &&collectionApproved.value()==="true"&&packetApproved.value()==="true"&&documentsApproved.value()==="true"&&retentionApproved.value()==="true"
    &&!!documentKmsKey.value()&&hhaBaseUrl.value()==="https://cloud.hhaexchange.com/Integration/ENT/V1.8/ws.asmx"
    &&Date.parse(hhaApplicantNotBefore.value())>=Date.parse(portalLaunchAt.value()),
    office:intakeOffice.value(),discipline:"PCA",documentType:hhaApplicationDocumentType.value(),documentLookupId:hhaDocumentLookupId.value(),notBefore:hhaApplicantNotBefore.value()});
  const repository=new FirestoreWorkspaceRepository();
  const client=new HhaSoapClient(hhaBaseUrl.value(),getHhaCredentials(),{beforeRequest:()=>repository.reserveRead("background"),defer:seconds=>repository.deferReads(seconds)});
  await new HhaApplicationSync(new SoapApplicantGateway(client),configuration).run();
});

export const workforceCaregiverSync=process.env.PRIMETIME_API_ONLY_DEPLOY==='true'?undefined:onSchedule({region:'us-central1',schedule:'*/15 9-16 * * 1-5',timeZone:'America/Chicago',timeoutSeconds:540,memory:'512MiB',maxInstances:1,concurrency:1,retryCount:0,secrets:[hhaCredentials]},async()=>{
 if(!staffRelease({uid:'scheduler',grant:{active:true,role:'office',offices:[],permissions:[]}}).has('caregivers'))return;
 if(staffEnabled.value()!=='true'||hhaPortalApproved.value()!=='true'||hhaDataApproved.value()!=='true')return;
 await new CaregiverSync(hhaWorkspace('background')).run();
});
export const workforceLicenseReminders=process.env.PRIMETIME_API_ONLY_DEPLOY==='true'?undefined:onSchedule({region:'us-central1',schedule:'*/15 8-17 * * *',timeZone:'America/Chicago',timeoutSeconds:120,memory:'256MiB',maxInstances:1,retryCount:0},async()=>{
 if(!staffRelease({uid:'scheduler',grant:{active:true,role:'office',offices:[],permissions:[]}}).has('hr'))return;
 if(staffEnabled.value()!=='true'||documentEmailApproved.value()!=='true')return;
 await sendLicenseReminders(new GraphLicenseReminder(documentMailTenant.value(),documentMailClient.value()));
});

export const workforceOpportunityMatching=process.env.PRIMETIME_API_ONLY_DEPLOY==='true'?undefined:onSchedule({region:'us-central1',schedule:'* 8-18 * * *',timeZone:'America/Chicago',timeoutSeconds:120,memory:'512MiB',maxInstances:1,retryCount:0,secrets:[hhaCredentials]},async()=>{
 if(staffEnabled.value()!=='true'||publicEnabled.value()!=='true'||hhaPortalApproved.value()!=='true'||hhaDataApproved.value()!=='true'||matchingMapsApproved.value()!=='true')return;
 await matching().tick();
});

export const workforceEligibilityRoster=process.env.PRIMETIME_API_ONLY_DEPLOY==='true'?undefined:onSchedule({region:'us-central1',schedule:'every 1 minutes',timeZone:'America/Chicago',timeoutSeconds:55,memory:'256MiB',maxInstances:1,concurrency:1,retryCount:0,secrets:[hhaCredentials]},async()=>{
 if(staffEnabled.value()!=='true'||hhaPortalApproved.value()!=='true'||hhaDataApproved.value()!=='true')return;
 try {await refreshRosterPage(()=>hhaWorkspace('background'));} catch {console.warn('eligibility_roster_unavailable');}
});
