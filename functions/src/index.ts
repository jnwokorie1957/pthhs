import { getFirestore } from 'firebase-admin/firestore';
export { workforceOpportunityMatching, workforceApi, workforceCaregiverSync, workforceLicenseReminders, workforceDocumentDecrypt, workforceApplicationMail, workforceHhaApplications, workforceEligibilityRoster } from "./workforce/http.js";
import { submitLinkedScheduleCreation, LINKED_SCHEDULE_EVIDENCE_VERIFIER_AVAILABLE } from "./operations/linkedScheduleCreations.js";
import { collectionActionAllowed } from "./auth/workflowPermissions.js";
import { communicationsHttp } from "./communications/http.js";
import { communicationsProviderHttp } from "./communications/twilio.js";
import { communicationsSmsEnabled, outgoingProvider } from "./communications/twilio.js";
import { communicationsAutomationEnabled } from "./communications/config.js";
import { tickCommunications } from "./communications/workers.js";
import { FirestoreCommunicationsStore } from "./communications/store.js";
import { submitCollectionNote } from "./operations/collectionNotes.js";
import { submitReferralCreation } from "./operations/referralCreations.js";
import { submitContractCreation } from "./operations/contractCreations.js";
import { submitCaregiverPicture } from "./operations/caregiverPictures.js";
import { DOCUMENT_CREATION_WRITES, submitDocumentCreation } from "./operations/documentCreations.js";
import { DOCUMENT_REPLACEMENT_WRITES, submitDocumentReplacement } from "./operations/documentReplacements.js";
import { submitMedicalCreation } from "./operations/medicalCreations.js";
import { submitPatientClinical } from "./operations/patientClinical.js";
import { DOCUMENT_METADATA_WRITES, submitDocumentMetadata } from "./operations/documentMetadata.js";
import { submitPatientNote } from "./operations/patientNotes.js";
import { AVAILABILITY_CREATIONS, submitAvailabilityCreation } from "./operations/availabilityCreations.js";
import { submitPatientContract } from "./operations/patientContracts.js";
import { submitRateCreation } from "./operations/rateCreations.js";
import { submitTopic } from "./operations/topics.js";
import { submitDocumentType } from "./operations/documentTypes.js";
import { AVAILABILITY_WRITES, submitAvailability } from "./operations/availability.js";
import { logger } from "firebase-functions";
import { FirebaseFormStore } from "./forms/library.js";
import { formRoute } from "./forms/routes.js";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import {
  PrimetimeAuthError,
  requirePrimetimeAdmin,
} from "./auth/admin.js";
import {
  getHhaCredentials,
  hhaBaseUrl,
  hhaCredentials,
} from "./integrations/hhaexchange/config.js";
import { HhaSoapClient } from "./integrations/hhaexchange/client.js";
import { checkHhaHealth } from "./integrations/hhaexchange/health.js";
import { SyncStateStore } from "./sync/state.js";
import { defineString } from "firebase-functions/params";
import { OperationsWorkspace, FirestoreWorkspaceRepository } from "./operations/workspace.js";
import { operationalRead } from "./operations/reads.js";
import { submitRate } from "./operations/writes.js";
import { workspaceRoute } from "./operations/routes.js";
import { manualSnapshotRoute } from "./operations/manualSnapshots.js";
import { assertLiveDataMode, viewRoute } from "./views/visits.js";
import { FirestoreFeedStore, refreshLiveFeed, readLiveFeed } from "./views/liveFeed.js";
import { FirestoreOfficeDayStore, refreshOfficeDay, readOfficeDay } from "./views/officeDay.js";
import { MaintenanceService, maintenanceRoute } from "./maintenance/service.js";
import { MaintenanceSearch } from "./maintenance/search.js";
import { visitCallRead } from "./operations/visitCalls.js";
import { WorkflowError } from "./operations/reads.js";
import { RevisionBackend, type RevisionActor, type RevisionApprovals } from "./revisions/service.js";
import { revisionRoute } from "./revisions/routes.js";
import {smsOptedOut} from "./communications/smsPreferences.js";
import { createSmsAdapter, handleSmsCallback } from "./revisions/sms.js";
import type { NotificationDeliveryAdapter } from "./revisions/notifications.js";

// Deployment approval is separate from owner feature preferences. The browser
// cannot enable PHI processing or HHA write execution through settings.
const permanentAvailabilityCreateApproved = defineString("PRIMETIME_PERMANENT_AVAILABILITY_CREATE_APPROVED", { default: "false" });
const specialAvailabilityCreateApproved = defineString("PRIMETIME_SPECIAL_AVAILABILITY_CREATE_APPROVED", { default: "false" });
const collectionNoteApproved = defineString("PRIMETIME_COLLECTION_NOTE_WRITE_APPROVED", { default: "false" });
const linkedScheduleCreationApproved = defineString("PRIMETIME_LINKED_SCHEDULE_CREATE_APPROVED", { default: "false" });
const referralCreationApproved = defineString("PRIMETIME_REFERRAL_SOURCE_CREATE_APPROVED", { default: "false" });
const contractCreationApproved = defineString("PRIMETIME_PATIENT_CONTRACT_CREATE_APPROVED", { default: "false" });
const caregiverPictureApproved = defineString("PRIMETIME_CAREGIVER_PICTURE_WRITE_APPROVED", { default: "false" });
const patientDocumentCreationApproved = defineString("PRIMETIME_PATIENT_DOCUMENT_CREATE_APPROVED", { default: "false" });
const caregiverDocumentCreationApproved = defineString("PRIMETIME_CAREGIVER_DOCUMENT_CREATE_APPROVED", { default: "false" });
const patientDocumentReplacementApproved = defineString("PRIMETIME_PATIENT_DOCUMENT_REPLACEMENT_APPROVED", { default: "false" });
const caregiverDocumentReplacementApproved = defineString("PRIMETIME_CAREGIVER_DOCUMENT_REPLACEMENT_APPROVED", { default: "false" });
const medicalCreationWriteApproved = defineString("PRIMETIME_CAREGIVER_MEDICAL_DUE_CREATE_APPROVED", { default: "false" });
const patientClinicalWriteApproved = defineString("PRIMETIME_PATIENT_CLINICAL_COMMENT_WRITE_APPROVED", { default: "false" });
const patientDocumentMetadataApproved = defineString("PRIMETIME_PATIENT_DOCUMENT_METADATA_WRITE_APPROVED", { default: "false" });
const caregiverDocumentMetadataApproved = defineString("PRIMETIME_CAREGIVER_DOCUMENT_METADATA_WRITE_APPROVED", { default: "false" });
const patientNoteWriteApproved = defineString("PRIMETIME_INTERNAL_PATIENT_NOTE_CREATE_APPROVED", { default: "false" });
const patientContractWriteApproved = defineString("PRIMETIME_PATIENT_CONTRACT_ID_WRITE_APPROVED", { default: "false" });
const operationalDataApproved = defineString("PRIMETIME_OPERATIONAL_DATA_APPROVED", { default: "false" });
const rateWriteApproved = defineString("PRIMETIME_RATE_WRITE_APPROVED", { default: "false" });

const permanentAvailabilityWriteApproved = defineString("PRIMETIME_PERMANENT_AVAILABILITY_WRITE_APPROVED", { default: "false" });
const specialAvailabilityWriteApproved = defineString("PRIMETIME_SPECIAL_AVAILABILITY_WRITE_APPROVED", { default: "false" });

const documentTypeWriteApproved = defineString("PRIMETIME_DOCUMENT_TYPE_WRITE_APPROVED", { default: "false" });

const topicWriteApproved = defineString("PRIMETIME_INSERVICE_TOPIC_CREATE_APPROVED", { default: "false" });

const rateCreationApproved = defineString("PRIMETIME_CAREGIVER_RATE_CREATE_APPROVED", { default: "false" });
const revisionSourceApproved = defineString("PRIMETIME_REVISION_SOURCE_APPROVED", { default: "false" });
const revisionMonitorApproved = defineString("PRIMETIME_REVISION_MONITOR_APPROVED", { default: "false" });
const smsCapabilityApproved = defineString("PRIMETIME_SMS_CAPABILITY_APPROVED", { default: "false" });
const smsConfigurationApproved = defineString("PRIMETIME_SMS_CONFIGURATION_APPROVED", { default: "false" });
const smsSendApproved = defineString("PRIMETIME_SMS_SEND_APPROVED", { default: "false" });

const API_PREFIX = "/primetime/api";

function revisionBackend(actor: RevisionActor) {
  const repository = new FirestoreWorkspaceRepository();
  let client: HhaSoapClient | undefined;
  const workspace = new OperationsWorkspace(repository, (input, scope) => {
    client ??= new HhaSoapClient(hhaBaseUrl.value(), getHhaCredentials(), { beforeRequest: () => repository.reserveRead(), defer: seconds => repository.deferReads(seconds) });
    return operationalRead(client, input, scope);
  }, operationalDataApproved.value() === "true");
  const approvals: RevisionApprovals = { data: operationalDataApproved.value() === "true", source: revisionSourceApproved.value() === "true", monitor: revisionMonitorApproved.value() === "true",
    smsCapability: smsCapabilityApproved.value() === "true", smsConfiguration: smsConfigurationApproved.value() === "true", smsSend: smsSendApproved.value() === "true" };
  let backend: RevisionBackend;
  const adapter: NotificationDeliveryAdapter = {
    submit: async input => {
      let provider;
      try {
        const configuration = await backend.smsConfiguration(actor);
        provider = await createSmsAdapter(configuration.config, configuration.context, {isOptedOut: smsOptedOut});
        const fresh = await backend.smsConfiguration(actor);
        if (!provider || fresh.fingerprint !== configuration.fingerprint || !fresh.config.policyApproved || !fresh.config.sourceApproved
          || !await backend.smsDispatchAllowed(actor, configuration.context.officeId)) return { state: "not_submitted", providerId: null, errorCode: "sms_policy_deferred_before_dispatch" };
      } catch { return { state: "not_submitted", providerId: null, errorCode: "sms_preparation_deferred_before_dispatch" }; }
      return provider.submit(input);
    },
    reconcile: async input => {
      const configuration = await backend.smsConfiguration(actor), provider = await createSmsAdapter(configuration.config, configuration.context, {isOptedOut: smsOptedOut});
      return provider ? provider.reconcile(input) : { state: "unknown", providerId: input.providerId, errorCode: "sms_reconciliation_not_configured" };
    },
  };
  backend = new RevisionBackend(repository, workspace, approvals, adapter);
  return backend;
}

// The handler stays deployed with closed defaults; it reads no operational
// facts and sends nothing until release, source acceptance and office policy agree.
// API-only discovery excludes the undeployed scheduled handler. The matching
// deploy filter must name primetimeApi, so no existing function is deleted.
export const primetimeRevisionMonitor = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onSchedule({ region: "us-central1", schedule: "* * * * *", timeZone: "America/Chicago",
  labels: { "primetime-component": "visit-review-monitor" },
  timeoutSeconds: 300, memory: "256MiB", maxInstances: 1, concurrency: 1, retryCount: 0, secrets: [hhaCredentials] }, async () => {
  // The owner-authorized read-only feed is independent of diagnosis/SMS stages.
  // Existing operational release, office/read policy and shared quotas still apply.
  try {
    logger.info("Primetime live API feed", await refreshLiveFeed(liveReadWorkspace("background"), new FirestoreFeedStore()));
  } catch {
    logger.warn("Primetime live API feed deferred", { code: "feed_storage_unavailable" });
  }
  try {
    logger.info("Primetime office-day API cache", await refreshOfficeDay(liveReadWorkspace("background"), new FirestoreOfficeDayStore()));
  } catch {
    logger.warn("Primetime office-day API cache deferred", { code: "office_day_cache_unavailable" });
  }
  try {
    const result = await revisionBackend({ actorId: "revision_monitor", roles: ["admin"], mode: "live" }).monitor();
    logger.info("Primetime revision monitor", result);
  } catch (error) {
    logger.warn("Primetime revision monitor deferred", { code: error instanceof WorkflowError ? error.code : "monitor_unavailable" });
  }
});

function apiPath(path: string): string {
  if (path.startsWith(API_PREFIX)) {
    return path.slice(API_PREFIX.length) || "/";
  }
  return path || "/";
}

function liveReadWorkspace(lane: "interactive" | "background" = "interactive") {
  const repository = new FirestoreWorkspaceRepository();
  let client: HhaSoapClient | undefined;
  const workspace = new OperationsWorkspace(repository, (input, scope) => {
    client ??= new HhaSoapClient(hhaBaseUrl.value(), getHhaCredentials(), { beforeRequest: () => repository.reserveRead(lane), defer: seconds => repository.deferReads(seconds) });
    return operationalRead(client, input, scope);
  }, operationalDataApproved.value() === "true");
  return Object.assign(workspace, { cachedCaregiver: async (id: string) => {
    const row = (await getFirestore().collection('workforceHhaProfiles').doc(id).get()).data();
    return row && row.id === id && typeof row.office === 'string' && typeof row.fetchedAt === 'string' && row.fields
      ? {id,office:row.office as string,fetchedAt:row.fetchedAt as string,fields:row.fields as Record<string,string|null>} : null;
  }});
}

export const primetimeCommunications = process.env.PRIMETIME_API_ONLY_DEPLOY === "true" ? undefined : onSchedule({
  region: "us-central1", schedule: "*/5 * * * *", timeZone: "America/Chicago",
  timeoutSeconds: 300, memory: "256MiB", maxInstances: 1, concurrency: 1, retryCount: 0, secrets: [hhaCredentials],
}, async () => {
  if (communicationsAutomationEnabled.value() !== "true") return;
  try {
    const workspace = liveReadWorkspace("background"), configuration = await workspace.settings();
    if (!configuration.settings.officeId) return;
    const permissions: import("./communications/models.js").Permission[] = ["read", "manage", "recognition"];
    if (communicationsSmsEnabled.value() === "true") permissions.push("send");
    const result = await tickCommunications(new FirestoreCommunicationsStore(), {
      id: "system:communications", office: configuration.settings.officeId, permissions,
    }, workspace, outgoingProvider);
    logger.info("Primetime communications worker", result);
  } catch { logger.warn("Primetime communications deferred", { code: "communications_worker_deferred" }); }
});

export const primetimeApi = onRequest(
  {
    region: "us-central1",
    timeoutSeconds: 120,
    memory: "256MiB",
    maxInstances: 10,
    secrets: [hhaCredentials],
  },
  async (request, response) => {
    response.set("Cache-Control", "no-store");
    response.set("X-Robots-Tag", "noindex, nofollow, noarchive");

    const path = apiPath(request.path);
    if (path.startsWith("/communications/provider/")) {
      await communicationsProviderHttp(request, response, path.slice("/communications/provider".length));
      return;
    }
    if (path === "/revisions/sms/status") {
      try {
        const actor: RevisionActor = { actorId: "sms_status_callback", roles: ["admin"], mode: "live" }, backend = revisionBackend(actor);
        const configuration = await backend.smsConfiguration(actor), { box, context } = await backend.outbox(actor);
        await handleSmsCallback(configuration.config, { method: request.method, query: request.query, rawForm: request.rawBody.toString("utf8"),
          signature: request.get("X-Twilio-Signature") ?? "", contentType: request.get("Content-Type") ?? "" }, box, context);
        response.status(204).end();
      } catch (error) { response.status(error instanceof WorkflowError ? error.status : 503).json({ ok: false, error: error instanceof WorkflowError ? error.code : "sms_callback_unavailable" }); }
      return;
    }

    let principal;
    try {
      principal = await requirePrimetimeAdmin(request);
    } catch (error) {
      if (error instanceof PrimetimeAuthError) {
        response.status(error.statusCode).json({ error: error.code });
        return;
      }

      logger.error("Primetime authentication failed unexpectedly", {
        errorName: error instanceof Error ? error.name : "unknown",
      });
      response.status(500).json({ error: "auth_internal_error" });
      return;
    }

    try { assertLiveDataMode(request.method, path, request.get("X-Primetime-Data-Mode")); }
    catch (error) {
      response.status(error instanceof WorkflowError ? error.status : 400).json({ ok: false, error: error instanceof WorkflowError ? error.code : "invalid_data_mode" });
      return;
    }

    if (path.startsWith("/communications/")) {
      await communicationsHttp(request, response, path.slice("/communications".length), principal.uid, liveReadWorkspace("background"));
      return;
    }

    if (path === "/forms" || path.startsWith("/forms/")) {
      if (request.method === "POST" && (!request.is("application/json") || request.rawBody.length > 2_800_000)) {
        response.status(400).json({ ok: false, error: "invalid_form_request" }); return;
      }
      const result = await formRoute(new FirebaseFormStore(), request.method, path, request.method === "GET" ? request.query : request.body, principal.uid, operationalDataApproved.value() === "true");
      if (result.download) {
        response.set("Content-Type", result.download.record.contentType);
        response.set("Content-Disposition", `attachment; filename="${result.download.record.filename}"`);
        response.set("X-Content-Type-Options", "nosniff");
        response.set("Content-Security-Policy", "sandbox");
        response.set("X-Content-SHA256", result.download.record.sha256);
        response.status(200).send(result.download.bytes);
      } else response.status(result.status).json(result.body);
      return;
    }

    if (path.startsWith("/revisions/")) {
      if (request.method === "POST" && (!request.is("application/json") || Buffer.byteLength(JSON.stringify(request.body ?? {}), "utf8") > 24576)) {
        response.status(400).json({ ok: false, error: "invalid_json_request" }); return;
      }
      const actor: RevisionActor = { actorId: principal.uid, roles: principal.roles, mode: request.get("X-Primetime-Data-Mode")?.trim().toLowerCase() === "demo" ? "demo" : "live" };
      const result = await revisionRoute(revisionBackend(actor), actor, request.method, path, request.method === "GET" ? request.query : request.body);
      response.status(result?.status ?? 404).json(result?.body ?? { ok: false, error: "not_found" }); return;
    }

    if (path.startsWith("/maintenance/")) {
      if (request.method === "POST" && (!request.is("application/json") || request.rawBody.length > 16384)) {
        response.status(400).json({ ok: false, error: "invalid_maintenance_request" }); return;
      }
      const workspace = liveReadWorkspace();
      const search = new MaintenanceSearch(workspace, new FirestoreWorkspaceRepository());
      const service = new MaintenanceService(new FirestoreWorkspaceRepository(), workspace,
        value => readOfficeDay(workspace, new FirestoreOfficeDayStore(), value), (value, actor) => visitCallRead(workspace, value, actor), undefined,
        async (date, id, receipt) => { const row = await search.evidence(date, id, receipt); return row ? { ...row, error: row.error ?? null } : null; });
      const result = await maintenanceRoute(service, principal, request.method, path, request.method === "GET" ? request.query : request.body, search);
      response.status(result.status).json(result.body); return;
    }
    if (path === "/views/office-day") {
      try {
        if (request.method !== "GET") throw new WorkflowError("method_not_allowed", 405);
        response.status(200).json(await readOfficeDay(liveReadWorkspace(), new FirestoreOfficeDayStore(), request.query));
      } catch (error) {
        response.status(error instanceof WorkflowError ? error.status : 503).json({ ok: false,
          error: error instanceof WorkflowError ? error.code : "office_day_cache_unavailable", retryAfterSeconds: 60 });
      }
      return;
    }
    if (path === "/views/feed") {
      try {
        if (request.method !== "GET") throw new WorkflowError("method_not_allowed", 405);
        response.status(200).json(await readLiveFeed(liveReadWorkspace(), new FirestoreFeedStore(), request.query, principal.uid));
      } catch (error) {
        response.status(error instanceof WorkflowError ? error.status : 503).json({ ok: false,
          error: error instanceof WorkflowError ? error.code : "live_api_feed_unavailable", retryAfterSeconds: 60 });
      }
      return;
    }
    if (path === "/data/status" || path === "/views/visits") {
      const repository = new FirestoreWorkspaceRepository();
      let client: HhaSoapClient | undefined;
      const service = new OperationsWorkspace(repository, (input, scope) => {
        client ??= new HhaSoapClient(hhaBaseUrl.value(), getHhaCredentials(), { beforeRequest: () => repository.reserveRead(), defer: seconds => repository.deferReads(seconds) });
        return operationalRead(client, input, scope);
      }, operationalDataApproved.value() === "true");
      const result = await viewRoute(service, request.method, path, request.query, principal.uid);
      response.status(result!.status).json(result!.body);
      return;
    }

    if (path.startsWith("/workspace/")) {
      if (!collectionActionAllowed(principal.roles, request.method, path, request.body)) {
        response.status(403).json({ ok: false, error: path.includes("linked-schedule") || request.body?.family === "linked_schedule_create" ? "scheduling_reviewer_role_required" : "collections_reviewer_role_required" });
        return;
      }
      const bodyLimit = path === "/workspace/manual-snapshots" ? 450_000 : /^\/workspace\/(?:document-replacements|document-creations|caregiver-pictures)\/(prepare|review|execute)$/.test(path) ? 2_820_000 : 16000;
      if (request.method === "POST" && (!request.is("application/json") || JSON.stringify(request.body ?? {}).length > bodyLimit)) {
        response.status(400).json({ ok: false, error: "invalid_json_request" });
        return;
      }
      const repository = new FirestoreWorkspaceRepository();
      const client = new HhaSoapClient(hhaBaseUrl.value(), getHhaCredentials(), { beforeRequest: () => repository.reserveRead(), defer: seconds => repository.deferReads(seconds) });
      const service = new OperationsWorkspace(repository, (input, projectionScope) => operationalRead(client, input, projectionScope), operationalDataApproved.value() === "true", { approved: rateWriteApproved.value() === "true", submit: (before, hourlyRate) => submitRate(client, before, hourlyRate) }, undefined, { enabled: AVAILABILITY_WRITES.filter((_, index) => (index === 0 ? permanentAvailabilityWriteApproved : specialAvailabilityWriteApproved).value() === "true"), submit: (operation, facts) => submitAvailability(client, operation, facts) }, { approved: documentTypeWriteApproved.value() === "true", submit: facts => submitDocumentType(client, facts) }, { approved: topicWriteApproved.value() === "true", submit: facts => submitTopic(client, facts) }, { approved: rateCreationApproved.value() === "true", submit: facts => submitRateCreation(client, facts) }, { approved: patientContractWriteApproved.value() === "true", submit: facts => submitPatientContract(client, facts) }, { enabled: AVAILABILITY_CREATIONS.filter((_, index) => (index === 0 ? permanentAvailabilityCreateApproved : specialAvailabilityCreateApproved).value() === "true"), submit: facts => submitAvailabilityCreation(client, facts) }, { approved: patientNoteWriteApproved.value() === "true", submit: facts => submitPatientNote(client, facts) }, { enabled: DOCUMENT_METADATA_WRITES.filter((_, index) => (index === 0 ? patientDocumentMetadataApproved : caregiverDocumentMetadataApproved).value() === "true"), submit: (facts, base64) => submitDocumentMetadata(client, facts, base64) }, { approved: patientClinicalWriteApproved.value() === "true", submit: facts => submitPatientClinical(client, facts) }, { approved: medicalCreationWriteApproved.value() === "true", submit: facts => submitMedicalCreation(client, facts) }, { enabled: DOCUMENT_REPLACEMENT_WRITES.filter((_, index) => (index === 0 ? patientDocumentReplacementApproved : caregiverDocumentReplacementApproved).value() === "true"), submit: (facts, base64) => submitDocumentReplacement(client, facts, base64) }, { enabled: DOCUMENT_CREATION_WRITES.filter((_, index) => (index === 0 ? patientDocumentCreationApproved : caregiverDocumentCreationApproved).value() === "true"), submit: (facts, base64) => submitDocumentCreation(client, facts, base64) }, { approved: caregiverPictureApproved.value() === "true", submit: (facts, base64) => submitCaregiverPicture(client, facts, base64) }, { approved: contractCreationApproved.value() === "true", submit: facts => submitContractCreation(client, facts) }, { approved: referralCreationApproved.value() === "true", submit: facts => submitReferralCreation(client, facts) }, { approved: collectionNoteApproved.value() === "true" && principal.roles.includes("collections_reviewer"), submit: facts => submitCollectionNote(client, facts) }, { approved: LINKED_SCHEDULE_EVIDENCE_VERIFIER_AVAILABLE && linkedScheduleCreationApproved.value() === "true" && principal.roles.includes("scheduling_reviewer"), submit: facts => submitLinkedScheduleCreation(client, facts) });
      const result = path === "/workspace/manual-snapshots"
        ? await manualSnapshotRoute(service, repository, request.method, request.method === "GET" ? request.query : request.body, principal.uid)
        : await workspaceRoute(service, request.method, path, request.method === "GET" ? request.query : request.body, principal.uid);
      response.status(result?.status ?? 404).json(result?.body ?? { error: "not_found" });
      return;
    }

    if (request.method === "GET" && path === "/integration/health") {
      try {
        response.status(200).json({ ok: true, sync: await new SyncStateStore().health() });
      } catch {
        response.status(503).json({ ok: false, error: "integration_state_unavailable" });
      }
      return;
    }

    if (request.method === "GET" && path === "/session") {
      response.status(200).json({
        ok: true,
        uid: principal.uid,
        roles: principal.roles,
        ...(principal.email ? { email: principal.email } : {}),
        ...(principal.phoneNumber ? { phoneNumber: principal.phoneNumber } : {}),
      });
      return;
    }

    if (request.method === "GET" && path === "/status") {
      response.status(200).json({
        ok: true,
        service: "primetime-admin-api",
        stage: "auth-gated",
        hhaConnection: "not_tested",
      });
      return;
    }

    if (request.method === "GET" && path === "/hha/health") {
      const repository = new FirestoreWorkspaceRepository();
      const result = await checkHhaHealth({
        getCredentials: getHhaCredentials,
        createClient: (credentials, budget) => new HhaSoapClient(hhaBaseUrl.value(), credentials, budget),
        reserveRead: () => repository.reserveRead(),
        deferReads: seconds => repository.deferReads(seconds),
      });
      response.status(result.status).json(result.body);
      return;
    }

    logger.info("Unhandled Primetime API route", {
      method: request.method,
      path,
      uid: principal.uid,
    });

    response.status(404).json({ error: "not_found" });
  },
);

export { workforceEligibilityMonthly, workforceEligibilityWorker } from './eligibility/runtime.js';
