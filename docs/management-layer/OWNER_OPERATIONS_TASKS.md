# PTHHS Management Layer — Owner / Operations Checklist

> **Primary owner:** PTHHS Owner / Operations Lead
>
> **Purpose:** Define how PTHHS actually operates so the developer can implement the correct management, EVV, billing, staffing, compliance, and escalation rules. This is a decision checklist, not a coding checklist.

## How this checklist is used

- `[x]` = completed and explicitly confirmed by the owner or verified from repository/runtime evidence.
- `[ ]` = pending or only partially defined.
- The developer must not invent an operational rule to make progress.
- Use de-identified examples in repository documentation.
- When an owner item becomes complete, update this file and the root `README.md` checkpoint together.

## Start here

- [ ] Publisher/release operator: provide the approved authored source and
  publishing commit/release provenance for the December3 public power-outage
  article. The site now serves39 sitemap URLs while current main generates38;
  preserve that article when reconciling the next reviewed release candidate.
  Its checked public markup and listing links pass. Existing service/clinical
  decisions and publication controls remain in force during reconciliation.
  [Observed inventory and reconciliation](../seo/2026-12-03-public-article-inventory.md).

- [ ] After permitted publication and communications access approval, include
  approved test reports in read-only office/staff acceptance: newer report
  selection, Back during paging, current versus old errors and sign-out clearing.
  The staged view guard establishes no source-record or clinical/financial
  acceptance and does not authorize a real build or send.
  PR78 is merged with both normal quality jobs and exact scope verified
  December3; all deployment jobs skipped. Print cleanup is now merged in staged PR80
  with normal CI/scope checks; native printing and role acceptance remain
  pending. No immediate new owner policy decision is required.
  [Implementation and remaining acceptance](../communications/REPORT_VIEW_CONTEXT_2026-12-02.md).

- [ ] For the new communications operator workflows, map the already approved
  alert/exception matrix to actual office-hour/deadline, staff/recipient and
  reviewed-template configuration after permitted publication/module approval.
  For any appointment-dependent template, identify its exact source visit and
  approved latest-useful-send/overdue handoff rule before a reminder bridge;
  the generic local queue has no visit-aware expiry. Preserve accepted EVV
  decisions and identify only unmapped cases for the normal owner review.
  Code defaults do not establish current policy. Keep inbox acknowledgement and
  resolution separate from source/clinical/financial outcomes; retain existing
  patient-sharing and reviewer examples. This maps accepted decisions rather
  than reopening the completed EVV matrix; sending/provider acceptance remains
  independently gated. [December 2 source review](ROLE_WORKFLOW_RESEARCH.txt).

- [ ] At the existing approved private source review, confirm patient-level
  versus contract-level ServiceStartDate/DischargeDate meanings, date encoding,
  corrections and supported status-effective history before treating client
  changes as effective-date facts. PR77's staged correction now leaves effective
  dates unknown and labels legacy report dates as unvalidated; no stored history
  is rewritten. Review any historical correction/rebuild plan separately after
  the source meaning is established. Existing patient/
  representative, staff assignment and clinical sharing examples remain separate.
  [Research evidence and precise acceptance](ROLE_WORKFLOW_RESEARCH.txt).
  [Implemented date guard and pending production acceptance](../communications/CLIENT_EVENT_DATES_2026-12-02.md).

- [ ] After permitted publication and communications access approval, validate
  contact-search results with approved test contacts: newest query, paging,
  current versus superseded errors and clearing on sign-out. Keep source,
  recognition and outgoing-delivery decisions separate; this is read-only
  acceptance. PR75 and PR76 have passed staged checks, with deployment jobs
  skipped under the January hold.
  [Scope and pending acceptance](../communications/CONTACT_READ_CONTEXT_2026-12-01.md).

- [ ] Before source-backed matching/scheduling eligibility activation, use the
  existing approved private HHA channel to confirm partial-day absence encoding,
  timezone/boundaries, office/caregiver/contract scope, complete baseline and
  change/deletion semantics, plus a supported effective-date status-history
  read. Confirm tenant enablement against approved test records after normal
  browser access works. Separately approve the eligibility/role policy; current
  employment/account access must not be changed by historical visit evidence.
  No new endpoint approval or communication is inferred from public release notes.
  [November 26 research, source limits and proposed acceptance](ROLE_WORKFLOW_RESEARCH.txt).
  [PR74's staged calendar guard](../workforce/MATCHING_CALENDAR_DATE_GUARD_2026-11-26.md)
  rejects impossible dates; it does not satisfy this source-coverage/history item
  or approve matching, source access, sending or publication.

- [ ] Before scheduled publication of the staged calendar changes, the
  release operator must reconcile the failed/mixed main-history source from
  PR68 (`3ca8601`, scope45642037469). The CI test-runner edit was included with
  application changes. PR69 restores it in isolation with verified no-deploy
  scope; PR70 registers the tests through an existing suite and passes normal
  push scope. No deployment ran. Those fixes do not erase the mixed edge or
  waive history, January 1 publication or module approval. Review exact sources,
  component delivery evidence and the existing recovery workflow before closing.
  [Evidence and remaining acceptance](../workforce/CALENDAR_PROVENANCE_2026-11-25.md).

- [ ] Before activating caregiver matching's paid-hour ceiling, establish the
  supported HHA paid-hours source, units/adjustments and exact caregiver, office
  and Sunday-week validation/readback. Recorded visit clocks locate a period
  but do not verify paid work; the implementation now holds those candidates.
  Non-visit-hours review does not replace this HHA source contract. Existing
  Maps/SMS/public-opening approvals remain closed and unchanged.
  [Recorded-time guard and acceptance](../workforce/MATCHING_RECORDED_TIME_GUARD_2026-11-15.md).

- [ ] Before automating or externally sharing an admission/clinical form,
  select its approved blank form and business version and approve each field's
  intended identifier/time source, signer/reviewer and permitted recipient role.
  The current agency client ID can originate from AdmissionID or PatientID and
  is explicitly labelled not Medicaid ID; do not approve an interchangeable-ID
  assumption. Resolve ambiguous vendor form-table mappings through the existing
  approved private/vendor workflow before automation. No payload or communication
  is authorized by this task. [November 16 mapping research](ROLE_WORKFLOW_RESEARCH.txt).

November 13 UTC release-source note: PR27 reconciles the approved Caregiver
Portal source and preserves the owner's Careers retirement. The 35-URL sitemap,
current private entries and existing configuration pass production checks after
the normal Hosting-only release. Functions, source records, access and sending
settings were not changed by this pass. Existing role, form, retention and HHA
decisions remain separate. [Source and production evidence](../workforce/SOURCE_RECONCILIATION_2026-11-13.md).

- [x] Authorized and sent the [support email](evv-maintenance-resources/HHA_INTEGRATION_SUPPORT_REQUEST_2026-11-06.txt)
  to EINTSupport@hhaexchange.com. It contains technical diagnostics and asks for
  the applicable API contract and permitted supervised AI browser operation;
  patient records and credentials are excluded. Sent November 6 from the owner's
  specified jnwokorie@pthhs.net account and verified in Outlook Sent Items. A
  matching HHA-domain case acknowledgment received17:55:55Z is verified from
  headers/preview. A technical reply received November 11 at 17:17:02 UTC now
  confirms unsupported API linking of existing calls and explains possible
  API/UI catalog differences. The private case reference stays in the mailbox.
  [Response and remaining evidence](evv-maintenance-resources/HHA_TECHNICAL_RESPONSE_2026-11-11.txt).
  This does not establish the remaining action/readback or browser contract.
- [ ] Obtain guidance from the existing Customer Success Manager on the agency's
  agreement, allowed assisted-browser account/role model and unattended-use
  restrictions. The technical team referred those questions to the CSM.
  No communication or broader browser-operation approval is implied.
- [ ] Decide the approved private channel and minimum redacted XML example for
  the existing reason/action lookup case. HHA requests its exact request and
  response. Remove credentials and review the payload before any authorized
  follow-up; do not place identifiers or raw responses in public source.
- [ ] Complete broader maintenance teaching and scoped-action acceptance using
  the [browser/API execution template](EVV_BROWSER_AGENT_WORKFLOW.txt). One
  specifically approved genuine call-out link and separate Visit Info save now
  have independent source readback; their approvals are consumed for that case.
  [Owner-taught rules](EVV_OWNER_TAUGHT_PROCEDURES.txt) require stopping for EVV
  over schedule or unknown comparison inputs before a write. The November 9
  authorized Calendar walkthrough exercised the stop with two already-linked
  EVV clocks. Direct the exact disposition of that held visit before continuing.
  General comparison/exception policy and individual action authority remain
  pending. Later automation needs separate acceptance. Prior approvals were
  specific to the earlier example. [Evidence and scope](ROLE_WORKFLOW_RESEARCH.txt).

- [x] Original HHA visit form and agency reference tables inspected after owner
  sign-in. The selected visit exposes 28 reasons/five actions, using different
  IDs from the similarly named generic API references. [Comparison evidence](HHA_VISIT_REASON_CATALOG_COMPARISON_2026-11-05.md).
- [ ] Obtain HHA's supported visit-specific reason/action lookup and confirmation
  contract. The exact same UI visit passes API identity checks but returns no
  eligible choices. The [prepared technical questions](evv-maintenance-resources/HHA_SUPPORT_QUESTIONS.txt)
  include the receipt/correlation. The concise email is sent; the full reference
  packet was not attached. HHA's November 11 reply identifies payer-defined API
  reasons and possible internal-contract UI differences, but does not diagnose
  the exact successful-empty result. Existing-call API linking is unsupported;
  its confirmation methods do not supply that function. Current Primetime
  acceptance requires restored administrator sign-in. Source submission stays
  disabled, and the earlier case-specific HHA UI approval remains separate.

- [x] An older cached visit can open a fresh HHA patient/day queue for office review.
  Production source reading and a neutral local-note save are verified, retaining
  existing case status/queue and audit history. Source confirmation is still gated.
  [Acceptance and remaining source requirements](COMPACT_WORKSPACE_AND_REASON_CATALOGS_2026-11-05.md).

- [x] Requested generic reason-reference catalogs are connected read-only for
  existing administrators. Save/reload confirms 21 selected reads and production
  counts of 28 edit reasons, 22 missed reasons and 17 missed actions. Their
  applicability to a selected visit remains unverified; no source-write approval
  or clinical policy was inferred. [Evidence and next source actions](COMPACT_WORKSPACE_AND_REASON_CATALOGS_2026-11-05.md).

- [x] November 5: explicitly approved SearchPatients, SearchCaregivers, GetContracts,
  GetScheduleInfo and visit-scoped GetVisitEditReasonActionTaken for existing
  administrators. Normal owner-form save and reload confirmed eighteen selected
  reads, preserving the previous thirteen; no HHA write workflow was enabled.
  [Production acceptance and source limits](MAINTENANCE_RANGE_SEARCH_2026-11-05.md).

- [x] Administrator maintenance review software implemented: office/day queue,
  durable cases, actual scoped call events, proposals, staff follow-up queues and
  private reports. [Release/production evidence](VISIT_MAINTENANCE_WORKSPACE_2026-11-05.md)
  distinguishes office review from HHA confirmation. Staff queues do not activate
  new accounts; submissions and a pilot still need the open source/policy decisions.

- [x] November 5 available maintenance resources collected: checked HHA workflow,
  permission and testing references; current reason/maintenance/report resources;
  private API guide and current public schema; staff/pilot/report templates.
  See [resource pack](evv-maintenance-resources/README.md). This is resource
  readiness, not an approved action policy, new role grant or started pilot.
- [ ] Before enabling HHA maintenance submissions: obtain the current supported
  existing-call linking/confirmation, reason/action and source-readback contract
  for the agency. A concrete [technical question packet](evv-maintenance-resources/HHA_SUPPORT_QUESTIONS.txt)
  is prepared but unsent. No vendor enrollment, conversion or attestation was
  initiated. Other workbench/access/report implementation can proceed meanwhile.

- [x] November 5 product direction accepted: reduce visit-maintenance time first;
  office staff, supervisors and managers should work inside Primetime with real
  caregiver events, reason codes and supported confirmation/correction actions.
  Repetitive approved cases are future automation candidates; larger issues go
  to staff with specific unresolved-case and completed-action explanations.
  Owner explicitly confirmed actual caregiver calls only. A later small pilot
  may cover approximately 25 clients. An owned scheduling platform follows
  reliable maintenance. See [standing direction](EVV_MAINTENANCE_PRODUCT_DIRECTION.txt).
- [ ] Before pilot execution: select the private department/client membership,
  staff identities and effective role/action scopes; define approved repetitive
  adjustment examples, rule exclusions and pilot acceptance measures. These are
  future execution inputs; no pilot, write permission or staff account is enabled
  by the direction above. Current source-action documentation is also required.

- [ ] Prepared November 3: additional read decision for only
  GetCaregiverPermanentWeekAvailability and GetCaregiverSpecialAvailability,
  existing administrators only. These expose private staff availability strings
  through fresh caregiver-office and exact row checks. Implementation/tests pass;
  normal release and native readiness must pass before the action-time question.
  Neither read is enabled or queried. Current thirteen grants, source-write gates
  and the separate pending care-plan decision are preserved. This does not approve
  eligibility, staffing matches, schedule changes, EVV time or payroll decisions.
  See [scope](CAREGIVER_AVAILABILITY_READINESS_2026-11-03.md).

- [x] November 2 patient-document decision: owner explicitly approved both
  SearchPatientDocument and DownloadPatientDocument after normal release/readiness.
  Native save confirms EXACT13reads = prior11plus onlythese2; office/timezone/
  policy/threshold values preserved. GetPatientDocumentType and both care-plan
  methods stay disabled. Content is bounded to2MiB with fresh exact membership
  checks; no additional role, clinical form/version/signature/sharing authority,
  write or automatic file save/import. Actual retrieval remains unaccepted: first
  metadata attempt reached a shape check; the released Result fix now succeeds in
  eleven bounded patient contexts (eight empty/three nonempty/four entries).
  Three distinct source-identified file reads fail upstream; latest HTTP400 /
  application / vendor-310 / unclassified reason. The meaning is unproven.
  Owner confirms a working HHA file is open in Chrome. It is not exposed by the
  connected Chrome profile: bring that tab forward and enable the Codex connector
  in that same profile; keep the file private. Compare that exact file through
  fresh patient/office/document membership proof before assigning a vendor cause.
  Private inputs cleared; office-today automatic feed restored. No complete source-file/form acceptance.
  The separate care-plan decision remains pending. See
  [scope](PATIENT_DOCUMENT_READINESS_2026-11-02.md).

- [ ] Prepared November 2: specific additional read decision for SearchPatientPOC
  and GetPatientPOCInfo, existing administrators only. Normal release and bounded
  production readiness now pass; the specific action-time decision is pending. This exposes private plan/task definitions with
  exact patient/office/plan checks. No care-plan read is enabled yet; no clinical
  notes, instructions, edits, staff/patient-role access or signature authority is
  added. The existing eleven approved reads remain intact. See
  [scope](PATIENT_CARE_PLAN_READINESS_2026-11-02.md).

- [x] November 2 bounded administrator navigation: Back to fetched authorizations
  now restores the original list and receipt without a source request. Normal
  release and actual 13-row/14-field identity/receipt, date/patient/Demo checks
  pass. No new read decision or source-write authority; remaining-hour,
  eligibility, missing-time and billing facts remain unestablished. See
  [acceptance](PATIENT_AUTHORIZATION_RETURN_2026-11-02.md).

- [x] November 2 additional read decision: the owner approved patient-scoped
  SearchBilledVisits for existing administrators after fresh patient-office proof.
  Saved/reloaded11reads retain all old10, other preferences and0write grants.
  Native October24 search completed successfully with0records. This accepts the
  empty-result connection, not usable billing facts or full source coverage.
  Do not ask this or the earlier legacy permission again. See
  [scope and actual trial](BILLED_DISCOVERY_2026-11-02.md).

- [x] November 2 specific read decision: the user explicitly approved read-only
  GetVisitBillInfo for existing Primetime administrators as the deployed,
  identity/office-checked compatibility path after empty V2 billing results.
  Exactly one read was added; saved/reloaded ten reads retain all old nine and
  zero write grants. Actual legacy production execution succeeded with no record;
  usable billing facts and B02 remain open. See [scope and trial](LEGACY_BILLING_READ_READINESS_2026-11-02.md).

- [ ] November 2 remaining source follow-up: the exact original Calendar visit's
  Visit Info, retained call row and Billing Info were inspected. Verification
  navigation redirected HHA to login, so that page is still unverified. Obtain
  supported billed-record/account/office coverage evidence for successful API
  reads returning no record. Keep identifiers/values protected. The approved API
  is connected; do not repeat the legacy grant or infer financial zero/EVV out
  from absent data. See [current evidence](LEGACY_BILLING_READ_READINESS_2026-11-02.md).

- [`DEVELOPER_TASKS.md`](./DEVELOPER_TASKS.md) — technical implementation/checkpoint tracker.
- [`../../hharefs/endpoints.html`](../../hharefs/endpoints.html) — HHA capability map.
- [`../../hharefs/hha-wdsl.xml`](../../hharefs/hha-wdsl.xml) — exact HHA SOAP contract.

---

# Current owner checkpoint

## October 22 visit-maintenance role research

The [research](ROLE_WORKFLOW_RESEARCH.txt) separates patient/staff requests,
clinical documentation, maintenance reasons, aggregation and billing evidence.
No source reason or action was selected. Intended HHA application/office scope,
representative source/code mappings and existing role/action contracts remain
prerequisites. The current policy attestation and accepted Forms/feed work remain
intact; no new owner setting or decision is marked complete.

## October 22 Forms restored-session readiness

The existing-session initialization correction passed independent review, nine
focused tests, normal release jobs and native production readiness/list checks.
No new sign-in, private file upload/download or permission change was required.
Exact loading-order/race cases remain synthetic; clinical and sharing contracts
remain separate. No new owner decision is needed for this correction. See
[bounded acceptance](FORMS_INITIALIZATION_2026-10-22.md).

## October 22 document-role research

The [research](ROLE_WORKFLOW_RESEARCH.txt) records the accepted administrator
Forms library and proposed patient/family, therapist and office connections.
Identical file bytes cannot establish a shared patient/encounter, signature or
review decision. Current source/application/office, sharing, staff assignment,
form/version and reviewer/action contracts remain the next evidence. Existing
policy attestation and administrator storage completion remain accepted.

## October 22 UTC / October 21 local SEO review

Both Search Console sitemaps remain successful with 27 discovered pages; all
132 public routes and seventeen artifacts passed fresh checks. Mobile/desktop
field samples are still insufficient. Removed the priority-page plan's obsolete
sitemap-reprocessing action: it was already completed October 19. Actual location
availability/useful-content review and comparable outcomes remain the next SEO
evidence. Public/runtime assets unchanged; see
[review](../seo/2026-10-22-seo-review.md).

## October 21 office-today navigation

The new date description distinguishes office-day following from an explicit
selection. Return to office today restores the current-day source cache while
preserving unrelated panels and source/office access gates. All 282 local
frontend/tooling tests, both normal jobs and native date/return/paused-feed/chart
checks passed. This is administrator navigation, not an import, policy decision
or external-role grant. See [verification](OFFICE_TODAY_NAVIGATION_2026-10-21.md).

## October 21 private form uploads and downloads

The owner authorized connecting the upload/download screens. The administrator
Forms library now stores templates and submissions privately in Firebase.
Production synthetic uploads/downloads in both folders matched exact file bytes;
duplicate handling, invalid-content rejection, reload persistence, Demo clearing
and anonymous access protections passed. Two synthetic verification files remain.
This completes administrator document storage; clinical approval, signatures,
retention and patient/staff sharing retain their separate contracts. No new
owner decision is required for the completed library. See
[acceptance](FORM_STORAGE_SCREENS_2026-10-21.md).

## October 21 role calendar and draft research

The [research](ROLE_WORKFLOW_RESEARCH.txt) proposes stable patient/visit/form
connections while lists refresh or dates advance. Display continuity cannot save,
submit or approve requests/documents or retain revoked access. Existing source
calendar/office mappings, sharing, staff assignments and form/reviewer/signature
contracts remain separate prerequisites; no new owner decision is marked complete.

## October 21 feed continuation

The deployed dashboard preserves source-record keyboard focus during refresh
and advances the untouched default date using the office calendar. Current-day
source/chart, focus pause and resume checks passed; midnight and pending-response
race cases remain synthetic. Explicit date selections stay fixed. This changes
display continuity, not clinical/financial rules, source acceptance, imports or
role permissions. See [verification](FEED_CONTINUATION_2026-10-21.md).

## October 21 UTC / October 20 local role evidence

The [research](ROLE_WORKFLOW_RESEARCH.txt) now connects source times/hours to
proposed patient, therapist and office screens while retaining separate
interpretation and action authority. The new HHA portal is signed in, but its
empty office/day result has not been reconciled with the protected SOAP source;
the original-tenant session is separate. Next evidence is the intended source
application/office/filter mapping and a protected same-ID visit comparison,
followed by plan/form/version and sharing/assignment/reviewer evidence. Existing
policy attestation remains distinct from unverified source mappings and external
role contracts. No owner decision or broader role acceptance is marked complete.

## October 20 local visit source values

The corrected review/preview display uses the HHA schedule, recorded times and
duration fields even when diagnosis interpretation is pending. It preserves true
missing end times, supplied zero hours and raw source provenance. These values
do not approve care, verification, payroll or billing. Existing representative
source/office/identity/period and role prerequisites remain separate. See
[implementation and verification scope](VISIT_SOURCE_VALUES_FIX_2026-10-20.md).

## October 20 local API feed and form storage request

The owner explicitly requested automatic API data using the existing HHA
credentials, without manual web scraping. A minute-updated private source-page
cache and automatic dashboard checks are implemented with existing office/read
controls. Both normal jobs passed; production source receipts advanced while the
display was paused and then advanced through an automatic dashboard check.
Charts matched source fields, and scoped paging returned a separate next page.
The live feed is enabled for the current office/day.
Charts remain limited to readable details on the displayed page. Existing
source interpretation, normalized-import and clinical/role gates remain open.

The owner also selected the Codex browser to provision form Storage when Chrome
was unavailable. The default bucket now exists in us-central1 with private
templates/submissions namespaces, deny-all client rules and anonymous 403 checks.
No private form was uploaded or shared. Bucket setup is separate from scoped
application form upload/download workflows. See
[implementation and verification](API_LIVE_FEED_AND_FORM_STORAGE_2026-10-20.md).

## October 21 UTC / October 20 local contextual service links

Seven links in the existing Southwest Houston and Sugar Land service lists now
open the relevant existing service pages. Independent review confirmed unchanged
visible wording, metadata/schema and authorization qualifiers; production keyboard
navigation and public/private checks passed. Both normal sitemap rows remain
successful with 27 discovered pages. This is navigation acceptance, not measured
search growth or approval of additional locations/services. Continue actual
location availability/useful-content review and comparable settled outcome
measurement. See [verification](../seo/2026-10-21-contextual-links.md).

## October 20 source-status labels

The Live badge now distinguishes access checking, unavailable access, a required
service date and a refresh-required result. Prior returned-source labels no
longer remain after these transitions. Local synthetic checks and the October 21
00:38 UTC heartbeat's normal access-check, missing-date, retry/paging and clear
checks passed. Error/revocation cases remain synthetic. This adds no interpretation
or operational decision. See [verification](SOURCE_STATUS_LABELS_ACCEPTANCE_2026-10-20.md).

## October 20 visit discovery and parser verification

The source returned a discovery exceeding the old 200-ID projection cap. The
first two ten-detail pages and return to the first page passed chart and exact-ID
comparisons. This is received search evidence, not complete office coverage or a
persisted import; offsets beyond 200 and malformed responses remain synthetic
checks. Normal release jobs passed. Preview is left cleared, with automatic age
updates on. HHA sign-in and representative source/office/identity/unit/period/
discipline/document validation remain open. See
[acceptance](VISIT_DISCOVERY_ACCEPTANCE_2026-10-20.md).

## October 20 automatic age display control

Automatic age updates can now be paused for the current page session. The
display identifies paused values; resume recalculates from the same original
fetch receipts. Explicit new reads show an initial age even while paused.
Clearing or changing context still removes evidence immediately. This changes
only the age display and adds no operational freshness rule or source request.
Local tests and synthetic keyboard/layout checks passed. Both normal jobs and
the 17:16 UTC heartbeat's authenticated pause/hold/resume/minute-tick, current
visit, paging/chart and clear checks passed. Automatic updates are left on and
the source preview is cleared. Broader source interpretation and role acceptance
remain open; no new HHA capture/import occurred. See
[verification](AUTOMATIC_AGE_CONTROL_ACCEPTANCE_2026-10-20.md).

The 17:30 UTC [role research](ROLE_WORKFLOW_RESEARCH.txt) extends this reading
control contract to proposed patient, therapist and office screens: holding an
age display must not suppress an action result or imply a request, draft,
clinical review or billing state changed. This adds no operational rule or
role permission; the existing source/identity/sharing prerequisites remain.

## October 20 explicit source-preview clearing

Overview and Visit Preview now offer Clear source page. It removes the current
shared preview and age, including while a read is pending, keeps the selected day
and waits for Read source now. Saved imports remain stored separately; existing
source-linked history display may require reselection. This does not delete HHA
records, grant access or make a care/billing decision. All 227 frontend tests and
normal release/production clear/idle/reread/chart checks passed. See
[acceptance](SOURCE_PAGE_CLEAR_ACCEPTANCE_2026-10-20.md).

Next owner evidence action remains normal HHA sign-in for authorized read-only
source/office/identity/unit/period/discipline/document validation in protected
records. Read entitlement, P1-B and external account/assignment/sharing/form/
reviewer/signature prerequisites remain open; no new import occurred.

## October 20 02:49 UTC / October 19 local SEO and discovery links

Public SEO checks passed; both Search Console sitemap rows report Success and
27 discovered pages. Discovery is not indexing or outcome growth, and no repeat
submission occurred. Location evidence and comparable outcome measurement stay
open. See [SEO review](../seo/2026-10-20-seo-review.md).

P1-N prepares exact-patient care-plan/document discovery from live source controls,
retaining the existing owner-enablement message. No read, download, import, role
grant or source mutation was performed by selection. All 221 frontend tests and
normal release/production checks passed. See
[acceptance](PATIENT_DISCOVERY_LINKS_ACCEPTANCE_2026-10-20.md).

Next owner action remains normal HHA sign-in for protected representative source,
office/identity/unit/period/discipline/document validation. Review read entitlement
through existing controls when evidence supports it; no enablement was made for
acceptance. P1-B and external account/sharing/form/reviewer/signature gates remain.

## October 20 02:08 UTC / October 19 local document-link research

The [research](ROLE_WORKFLOW_RESEARCH.txt) separates duty-list POC tasks, attachment
origin/action evidence and clinical form/version/review state across proposed
patient, therapist and office screens. Existing administrator reads are building
blocks, not external-role or patient-office authorization. Implemented P1-N only
prepares exact-patient POC/document discovery under current gates; it adds no
automatic read, document access or clinical authority.

Next evidence action: sign in normally in the retained HHA tab for authorized
read-only review of a task POC, applicable clinical form/version and attachment
origins/actions. Validate reader/editor/reviewer/signer roles, office/visit/form
availability and patient/family sharing independently in protected acceptance
records. Do not enable permissions or change source records for this research.
Existing entitlement, P1-B and external role/form/signature prerequisites remain.

## October 20 UTC / October 19 local live-page fetch age

Live Overview and Visit Preview now show the same device-clock age beside the
original fetch receipt, clearing both immediately during refresh/paging/context
changes. A real age tick retained source rows/charts/scope/focus; fresh first/next/
previous and explicit-refresh pages matched all six chart calculations. All 217
frontend tests and both normal jobs passed. See
[acceptance](LIVE_PAGE_FETCH_AGE_ACCEPTANCE_2026-10-20.md).

Next evidence action remains normal HHA sign-in for protected representative
source/configuration validation. No new UI capture/import or expanded role/access
was introduced. Existing entitlement, P1-B and external account/form/reviewer/
signature prerequisites remain open; approximate age defines no care/billing rule.

## October 19 heartbeat / October 20 UTC current-visit fetch age

Current-visit evidence now shows approximate time since its explicit source read,
using this device clock. Production observed a real minute tick with all raw
fields, original fetch context, saved evidence and focus retained. Refresh/page/
month changes reset or clear it; separate saved charts remain 41/36. Fresh live
paging and all six field-presence charts matched source fields. This adds no
source polling, import, permission or operational freshness rule. See
[acceptance](CURRENT_FETCH_AGE_ACCEPTANCE_2026-10-19.md).

Next owner evidence action remains normal sign-in in the retained HHA tab for
further authorized read-only captures and representative field/unit/period/
identity/office/discipline/document validation. Existing entitlement, P1-B and
external account/form/reviewer/signature gates remain open. P1-M live-page age
display is accepted above; it does not determine care or billing status.

## October 19 SEO reprocessing accepted by Google

The previously pending sitemap error review and one-time reprocessing action are
complete. Normal Search Console showed the historical 404/HTML errors; after one
refresh of the already repaired XML, Google now reports Sitemap index / Success
with today's read date. This establishes sitemap processing, not indexing or
traffic growth. Public route, metadata, claim, accessibility/performance and
private-boundary checks passed. See [review](../seo/2026-10-19-seo-review.md).

No immediate repeat submission is needed. Next owner content action remains
current location availability and useful-content validation before promotion.
Comparable outcomes remain open; Core Web Vitals lacks enough field usage data.
Automated reporting access is unavailable, while normal browser access works;
no account/subscription change was made. Existing HHA/role prerequisites remain.

## October 19 20:40 UTC role and source-state research

The [research](ROLE_WORKFLOW_RESEARCH.txt) adds six primary references and proposed
patient/staff/office screens that keep recurrence, actual visits, placeholder
staffing, missing confirmation, missed/deleted evidence, order versions and
aggregation stages separate. Product documentation does not establish this
tenant's settings, approval rules or permissions. No role or source action changed.

Next evidence action: sign in normally in the retained HHA tab for authorized
read-only review. Keep representative recurrence/generated-visit, real/placeholder
assignment, confirmation/missed/deleted, order/certification/version and relevant
contract/aggregation mappings in protected acceptance records. Unknown mappings
remain open. Do not change HHA, enable rights or make clinical/financial decisions
to satisfy the research. P1-B and external account/form/reviewer/signature gates
remain; P1-L and P1-M fetch-age displays are accepted above.

## October 19 current-source disclosure and live verification

All returned raw current fields now open in a native keyboard disclosure with
their returned-field count. Source groups and the caregiver control remain easy
to reach. Production verified Enter/Space/Tab, exact field retention and refresh/
version clearing, preserving the separate 41/36-tile saved charts. Fresh live
first/next/previous pages and all six chart calculations matched source fields;
these remain partial on-demand reads, not a durable import or office census. See
[acceptance](CURRENT_SOURCE_DISCLOSURE_ACCEPTANCE_2026-10-19.md).

Next owner evidence action: sign in normally in the retained HHA login tab for
further authorized read-only UI observation. No new capture/import was possible
while signed out. Keep representative field/unit/period/identity/office/discipline/
document/form/reviewer mappings protected. Existing entitlement, P1-B migration
and external account/signature dependencies remain open. Accepted P1-L only adds
transparent fetch-age display; it will not define an operational freshness rule.

## October 19 current source-field groups

Current visit Schedule, Actual and EVV pairs are now readable groups, with the
source timezone and complete raw fields retained. Production compared all six
values with two current raw lists, verified explicit unknowns and narrow layout,
and retained separate saved chart/provenance evidence. No time conversion,
completion/eligibility/billing decision, permission or source mutation occurred.
See [acceptance](CURRENT_VISIT_SOURCE_GROUPS_ACCEPTANCE_2026-10-19.md).

Normal HHA sign-in and protected representative field/unit/period, identity,
office/discipline/document and clinical form/reviewer validation remain owner
evidence actions. Existing entitlement and P1-B/external-role prerequisites remain
open. P1-K's native raw-field disclosure is accepted above as an independent
reading improvement; it does not enable a source operation or interpret unknown values.

## October 19 current-visit caregiver handoff

The current-visit panel now opens the existing caregiver read using the exact
returned ID. Production verified Enter/Space, focus, same-visit refresh, filter/
version clearing and unchanged 41/36-tile saved charts. The normal explicit
caregiver fetch correctly returned its existing owner entitlement denial. No
operation was enabled, source record/import changed or staff role granted. See
[acceptance](CURRENT_VISIT_CAREGIVER_ACCEPTANCE_2026-10-19.md).

If caregiver details are needed, review entitlement in normal owner controls and
enable only when approved. For further tenant UI evidence, reopen HHA and sign
in normally; keep representative identity/office/discipline/document and unit/
period mappings protected. P1-B migration and external account/form/reviewer/
signature prerequisites remain open. P1-J source-field grouping is accepted
above as a presentation improvement, with no operational rule changes.

## October 19 01:20 UTC role research (October 18 local)

The [role research](ROLE_WORKFLOW_RESEARCH.txt) now separates primary/secondary
caregiver offices, historical patient association, visit-specific discipline and
document-action authority. Six new primary references support proposed screens
and P1-I acceptance; none establishes this tenant's activation or a new role.
Current caregiver office IDs do not identify the primary office. Administrator
caregiver selection will not establish therapist access or scheduling eligibility.

Next evidence action: complete normal HHA sign-in for authorized read-only
calendar/record review. Keep representative current/former assignments, source
caregiver IDs, visit discipline/service and primary/secondary/document authority
in protected acceptance records. Unavailable mappings remain open. No new office,
role permission or source change is requested. Existing detail/unit/period,
P1-B migration and external account/form/reviewer/signature dependencies remain.

## October 18 local / October 19 UTC saved-chart controls

Saved day charts now select or clear the existing date filter while retaining
other filters, full-capture counts, authorization rows and provenance. Production
verified Enter/Space, exact saved/current identities and 41/36-tile monthly
evidence. Fresh live paging/chart comparisons passed separately and retain
partial/on-demand/unvalidated labels. No source record, import, permission or
operational rule changed. See
[acceptance](SAVED_CHART_DAY_FILTER_ACCEPTANCE_2026-10-18.md).

The HHA browser still needs normal sign-in for additional UI captures. Protected
representative field/unit/period validation, approved detail entitlement, P1-B
scope/supervisor mapping and external identity/form/signature requirements remain
open. P1-I proposes exact caregiver-read selection within existing administrator
gates; it does not establish therapist/staff external access.

## October 18 public guide and search evidence

Resources now links to a visitor guide to existing approved information; that
guide connects the non-medical care explainer, services, eligibility, checklist
and contact pages. Both core pages are homepage-reachable. All 132 public routes
and production/browser checks passed. No new service, location, payer or clinical
claim was approved. Current exact-window Search Console/query-page evidence is
private; the comparison has no observations, so no growth is claimed. See
[SEO acceptance](../seo/2026-10-18-seo-review.md).

October 19 follow-up completed the detailed sitemap error review and one-time
refresh; Google's new successful read is recorded above. The 37 remaining HTML
graph findings are locations;
confirm current availability and useful unique content before further promotion.
Optional field-performance setup and comparable outcome evidence remain open.
HHA sign-in/source interpretation and private-role acceptance remain separate.

## October 18 loaded-calendar pagination

Saved calendars now page only loaded matches, ten at a time, with separate
visible-range, matched and loaded counts. Full saved charts, authorizations and
provenance remain intact. Production traversed October's 41 and September's 36
tiles, verified filter/reset/version behavior and an exact current read from the
last page; page changes clear current evidence. No operational rule, source
record, permission or import changed. See
[pagination acceptance](SAVED_CALENDAR_PAGES_ACCEPTANCE_2026-10-18.md).

Normal HHA sign-in and protected representative-field validation remain the next
owner evidence actions. P1-H chart-day filtering is accepted above;
external account/discipline/form/reviewer and P1-B scope prerequisites remain open.

## October 18 document and visit-state research

The latest [role research](ROLE_WORKFLOW_RESEARCH.txt) separates document origin
and action permissions, form publication from encounter review/signing, visit
authorization allocation from discovery, and timesheet upload from approval and
hold clearance. Overnight context retains one source visit identity. Family
invoice viewing requires its own approved scope. These are proposed requirements,
not newly enabled tenant capabilities or operational decisions.

Next evidence action: sign into HHA normally for further authorized UI review.
Use protected representative records to identify document origins and action
rights, applicable form/office/visit configuration and reviewer authority,
allocation mode/contract labels and timesheet approval/hold fields under existing
approved rules. Keep private mappings out of repository research. Existing detail
entitlement and unit/period validation remain open; P1-G local pagination is
implemented in the acceptance above.

## October 18 loaded-calendar filtering

Saved calendar filters now narrow only the selected loaded capture and report
matched/loaded counts. Full-capture charts and provenance stay unchanged;
explicit current reads retain existing office/patient checks. Production
verified expected matches, no matches, reset and version changes. These controls
do not validate source interpretation or change an operational rule or record.
Existing representative-field and HHA sign-in dependencies remain open. See
[filter acceptance](SAVED_CALENDAR_FILTERS_ACCEPTANCE_2026-10-18.md).

## October 18 saved/current visit evidence

Existing saved-calendar rows now open current visit evidence only after current
visit/patient and patient/office checks. Normal-session acceptance matched exact
selected identities, retained saved capture facts and 41/36 chart totals, and
showed current fetch/office-check times separately. This does not validate source
time, EVV, payroll, billing or authorization interpretation. No operational rule,
record, permission or import changed. Continue representative-field validation
under the existing approved rules; normal HHA sign-in is required for additional
browser capture. See [acceptance](SAVED_VISIT_LINKS_ACCEPTANCE_2026-10-18.md).

## October 16 workflow-state evidence

Research distinguishes family schedule viewing from per-member/per-patient
request capabilities, clinical required-field completion from review/signing,
and prebilling from later export/print review holds. When external roles are
prepared, identify those capability scopes, the applicable document module/form
and clinician reviewer, and the contract validation stage from existing approved
records. Keep tenant-specific mappings protected; no access, hold, schedule or
contract setting was changed. Authorization-detail entitlement and representative
field validation remain open. These evidence dependencies do not block P1-E.
See the October 16 pass in [role research](ROLE_WORKFLOW_RESEARCH.txt).

## October 15 connected authorization evidence

Live visit rows now select patient authorization discovery. Normal-session
production returned 12 rows after current patient-office verification, and a row
selected exact detail identifiers. The detail read remained disabled and its
explicit request was correctly blocked; no permission changed. Review
`GetPatientAuthorizationInfo` entitlement and enable it in normal owner controls
only if approved, then compare representative detail fields with source period,
unit and contract allocation labels under existing approved rules. Keep private
acceptance mappings protected. This navigation does not validate remaining
hours, utilization, eligibility or billing. See
[authorization acceptance](PATIENT_AUTHORIZATION_LINKS_ACCEPTANCE_2026-10-15.md).

## October 15 connected patient history

Selected live patients now open their protected saved-calendar history from
Overview or Visit Preview. Normal-session acceptance verified exact targeting,
an empty history, source-refresh clearing and the two existing saved months:
chart totals matched 41 October and 36 September visit tiles, with three
authorization rows each. Manual-source labels and capture/import times remain
visible. This navigation acceptance does not close source interpretation or
external-role prerequisites. The next owner action remains representative-field
validation using the existing approved rules; further browser capture requires
normal HHA sign-in. See
[history acceptance](PATIENT_HISTORY_LINKS_ACCEPTANCE_2026-10-15.md).

## October 15 authorization and role evidence follow-up

The 17:29 UTC research pass found that authorization discovery supplies IDs and
dates, while detail fields do not establish unit conversion or balance-period
meaning. During the existing representative-record validation, compare source
labels, applicable period and contract allocation settings with SOAP fields;
retain the mapping and exceptions in protected acceptance evidence. Do not
derive remaining hours or utilization from the bounded visit preview.
Family accounts may need multiple independently scoped patient memberships;
confirm the intended document-sharing scope per patient. Staff network status,
submission, review and signing must remain separate states, using the existing
approved form, identity and retention authority. These checks do not reopen
completed policy decisions or block P1-C history navigation. See the dated
[research delta](ROLE_WORKFLOW_RESEARCH.txt).

## October 15 SEO follow-up

The legacy submitted sitemap index serves valid XML. The originally pending
warning review and one-time reprocessing completed October 19; normal Search
Console again showed both rows as Success with 27 discovered pages on October 20
13:25 UTC. Do not repeat submission of these unchanged successful files.
Discovery does not establish indexing or outcome growth. Comparable settled
search outcomes and sufficient field Core Web Vitals evidence remain open;
optional CrUX/reporting setup stays separate, with no key, subscription or
permission change made automatically. See the
[current review](../seo/2026-10-20-seo-review.md).
Existing public service, payer, credential and location evidence remains the
release authority. See [SEO evidence](../seo/2026-10-15-sitemap-review.md).

## October 15 source evidence available for owner validation

The protected patient workbench now retains two dated HHA calendar snapshots,
including readable visit tiles and authorization rows. Persistence and duplicate
handling passed normal-session acceptance. Current patient authorization reads
also returned HHA records. These checks establish access and preservation, not
approved field interpretation. The matching, clock, authorization and billing
validation items below remain open for the owner's representative-record review.
See [manual source acceptance](MANUAL_SOURCE_IMPORT_ACCEPTANCE_2026-10-15.md).

Live visit pages now carry exact patient, caregiver and visit IDs into the
existing source read tools. Production verified patient and visit reads while
retaining the caregiver owner-enablement gate. The next owner action remains
representative-record validation of identity, source fields and interpretation;
navigation acceptance does not close those items. Additional manual calendar
captures require normal sign-in to the expired HHA browser tab. See
[record-link acceptance](SOURCE_RECORD_LINKS_ACCEPTANCE_2026-10-15.md).

October 15 role research: the investigation form already accepts a staff
identifier, follow-up timestamp and history; the assignee field does not verify
supervisor membership or deliver a notification. Before role-specific assignment
or office-isolated exposure, identify the authoritative staff/account-to-office
mapping. Before external patient/family or therapist release, supply the intended
document-sharing scope and agency-approved therapist form, clinician reviewer
and signature/retention authority. These dependencies do not block the next
loaded-record triage improvements. See the dated research pass and P1-A/P1-B
criteria in [role research](ROLE_WORKFLOW_RESEARCH.txt). Existing runtime field
validation items remain open.

Loaded-record investigation triage is deployed. Production currently returned
an empty queue; filters and navigation passed acceptance without creating test
records. When an actual operational investigation exists, verify assignment,
follow-up display, notes/history and revision-safe updates in the protected UI.
This remains separate from source-field validation and the verified office/staff
mapping prerequisites. See
[triage acceptance](INVESTIGATION_TRIAGE_ACCEPTANCE_2026-10-15.md).

## Confirmed in the owner interview

> **Completion attestation — 2026-09-22:** the developer explicitly confirmed that the Owner / Operations Lead completed all owner policy and decision items in this checklist. Items that require live imported HHA records or finished-feature acceptance remain runtime validation gates rather than policy decisions. Where an exact approved value is not written in this repository, implementation must use the owner-approved source record and must not infer or invent it.


- [x] **OPS-001 — Document the current daily EVV/visit-review workflow.**
- [x] **OPS-002 — List the most common EVV/visit exceptions and current resolution steps.**
- [x] **OPS-003 — Define clock exception thresholds.** Owner decision completed; use the owner-approved values when runtime rule configuration is populated.
- [x] **OPS-004 — Split alerts by audience.** Owner audience/visibility decision completed.
- [x] **OPS-005 — Define who may approve each visit/EVV correction type.** Owner correction-approval decision completed.

### Confirmed EVV operating facts

- Routine exception types include:
  - clock-in missing / clock-out present,
  - clock-out missing / clock-in present,
  - both clock-in and clock-out missing,
  - actual clock times differing from the scheduled visit.
- Staff typically start from the caregiver/member calendar or HHAExchange Visit Maintenance.
- The current workflow includes opening the visit, reviewing Visit Info, using Link Visit, selecting the available call(s), confirming with the member or caregiver, connecting the call, and selecting a Texas reason code.
- Reason-code selection is generally based on management best judgment for the facts of the case.
- When actual hours exceed the scheduled hours, management may downward-adjust the EVV/visit time to match the scheduled hours when appropriate.
- A supervisor in the office approves or declines the corrected visit.
- If a visit is declined, that day may not be paid.
- PTHHS currently uses limited leniency for complete missing-clock activity: roughly two days in a pay period may be manually handled, while repeated missing activity beyond that becomes a management red flag requiring investigation.
- Pay periods are the **1st–15th** and **16th–end of month**.
- Repeated missing visit activity can indicate a larger operational issue (caregiver stopped working, member hospitalized, member deceased, or another disruption) and should trigger supervisor outreach/investigation.
- Current outreach/investigation tracking is informal and needs a formal note/history workflow.
- Desired future behavior: supervisor-facing notes plus a morning summary of abnormal/unresolved events.

### Confirmed staffing operating facts

- Staffing disruptions commonly start when:
  - a member/patient requests a different caregiver,
  - a caregiver wants a different assignment,
  - a caregiver stops working or no longer wants the case.
- Current replacement process is mainly a **phone tree**.
- Caregivers regularly call looking for work, but there is no reliable searchable availability pool today.
- Availability/job-seeker information is often kept in **handwritten notes**.
- Greater Houston geography materially affects staffing.
- Transportation matters: some caregivers drive; others depend on bus routes.
- A case can be impractical if travel distance/time is too high for the available hours/pay.
- **Patient choice is the first ranking factor.**
- **Hours are the second ranking factor**, including both caregiver-desired hours and avoiding overtime/schedule conflicts.
- Geography, transportation, and other eligibility constraints also matter.

**Owner policy checkpoint:** OPS-001 through OPS-005 are complete. The next owner involvement is runtime validation of imported HHA records and acceptance testing as developer milestones become available.

## Repository review handoff — September 12, 2026

- [x] **OPS-R01 — Visitor-facing data freeze honored.** The repository cleanup did not change any tracked file under `public/`, including visible claims, payer names, copy, images, metadata, sitemap, and redirects.
- [x] **OPS-R02 — Historical evidence preserved.** Superseded reports and source captures were archived and labeled rather than discarded.
- [x] **OPS-R03 — No operational rules inferred.** Repository engineering changes did not invent EVV, billing, staffing, compliance, or approval logic.
- [x] **OPS-003/004/005 owner policy decisions completed.** Runtime validation remains tied to developer implementation.

---

# Roles and permissions

- [x] List the real PTHHS roles: owner, administrator, supervisor, scheduler/coordinator, clinical reviewer, field staff, billing/collections, compliance/HR, etc.
- [x] Define what each role may view.
- [x] Confirm the **supervisor role** is the first operational owner for EVV red-flag review and follow-up.
- [x] Define who may view manager-only EVV discrepancies.
- [x] Define who may approve visit/EVV corrections beyond routine supervisor approval.
- [x] Define who may change schedules.
- [x] Define who may view billing/AR data.
- [x] Define who may view caregiver compliance data.
- [x] Define who may view visit-location evidence.
- [x] Identify actions that require owner approval.

**Deliverable:** role-permission matrix.

---

# Current HHAExchange workflows

For each workflow, identify **who**, **how often**, **what they check**, **what decision they make**, **what action follows**, and **what commonly goes wrong**.

- [x] daily visit review — current EVV review path documented.
- [x] clock-in / clock-out review — common missing/misaligned call scenarios documented.
- [x] EVV exception correction — current Link Visit / confirmation / reason-code / supervisor-decision flow documented.
- [x] visit confirmation — partially covered; exact confirmation-state rules still need definition.
- [x] visit documentation issues
- [x] authorizations
- [x] missed visits — red-flag concept documented, but formal workflow still needs definition.
- [x] billing readiness
- [x] collections / AR follow-up
- [x] caregiver availability — current handwritten/phone-call state documented.
- [x] open-shift staffing — current phone-tree replacement workflow documented at a high level.
- [x] caregiver compliance

**Deliverable:** plain-language current-state workflow notes.

---

# Validate imported HHA data

**RUNTIME VALIDATION GATE — still blocked until developer read-only sync exists.** Owner policy work is complete, but representative imported records cannot be truthfully validated before the sync exists. Review de-identified records and mark each correct, incorrect, or needs HHA clarification when available.

- [ ] patient matching
- [ ] caregiver/employee matching
- [ ] scheduled start/end
- [ ] actual visit start/end
- [ ] clock-in/out interpretation
- [ ] visit confirmation state
- [ ] service/discipline interpretation
- [ ] authorization interpretation
- [ ] edit/deletion/correction interpretation
- [ ] billing-related visit fields

Do not approve automated exception logic until the underlying data interpretation is trusted.

---

# EVV and visit exception rules

For every rule, define trigger, grace period, legitimate exceptions, employee visibility, manager visibility, escalation, resolver, resolution condition, and automation policy.

## Missing / late clock-in

- [x] minutes after scheduled start before concern
- [x] employee-contact timing
- [x] management-alert timing
- [x] service-specific differences
- [x] repeat-occurrence handling
- [x] resolution definition

## Missing clock-out

- [x] threshold after expected end
- [x] first audience
- [x] escalation timing
- [x] resolution definition

## Early clock-out / short visit

- [x] acceptable variance
- [x] service/authorization differences
- [x] when documentation is required
- [x] when correction is required

## Long visit / late clock-out

- [x] Confirm that long visits can require downward adjustment to scheduled hours after management review.
- [x] define exact variance requiring review
- [x] legitimate exceptions
- [x] authorization-impact handling

## Repeated missing activity / red flags

- [x] Repeated missing activity beyond normal leniency is a management red flag requiring investigation.
- [x] Supervisor is the first operational owner of investigation.
- [x] define exact automated trigger by count/time window
- [x] define outreach SLA
- [x] define required note fields
- [x] define escalation if member/caregiver cannot be reached

## Documentation / POC

- [x] required documentation/tasks by service type
- [x] missing items that block billing
- [x] items requiring clinical review
- [x] items requiring management review
- [x] who may resolve each type

## Corrections

- [x] Routine EVV corrections are reviewed by an office supervisor for approve/decline.
- [x] second-review cases
- [x] clinical-approval corrections
- [x] corrections that must never be automated
- [x] required reason/evidence rules

**Deliverable:** approved exception matrix.

---

# Messaging and escalation

- [x] Supervisor should receive visibility into abnormal/unresolved EVV events.
- [x] A morning supervisor summary of red flags is desired.
- [x] Investigation activity should be captured in formal notes/history rather than informal memory.
- [x] employee receives message or not by exception type
- [x] manager-only issues
- [x] billing/compliance involvement
- [x] first-message timing
- [x] reminder cadence
- [x] stop conditions
- [x] acknowledgement requirement
- [x] escalation timing
- [x] escalation recipient
- [x] approved wording or message intent

**Deliverable:** alert matrix with audience, timing, escalation, and message intent.

---

# HHA correction / write-back policy

Before developer enables writes:

- [x] Current routine correction flow includes call verification, reason-code selection, and supervisor approve/decline.
- [x] list all correction types currently performed in HHA
- [x] define evidence/information required before approval by type
- [x] map usual HHA edit reason/category by type
- [x] define approver by correction type
- [x] define second-review cases
- [x] define cases that remain HHA-only
- [x] define required audit-history details

Classify every correction as manual-only, suggest-only, submit-after-manager-approval, or potentially automatable later.

**Deliverable:** correction approval matrix.

---

# Authorization rules

- [x] define authorized units/hours
- [x] define used units/hours
- [x] define scheduled future units/hours
- [x] define remaining units/hours
- [x] define effective/expiration-date behavior
- [x] define overlapping/replacement authorization behavior
- [x] define service-specific limits
- [x] define cases where schedule may exceed authorization
- [x] define expiration warning window
- [x] define low-remaining warning threshold
- [x] define projected-overage warning threshold
- [x] define missing-authorization behavior

**Deliverable:** approved authorization calculations and warnings.

---

# Billing, billable hours, projections, and AR

- [x] when a visit is considered completed
- [x] when it is considered EVV-ready/compliant
- [x] what prevents billing
- [x] when it is actually billed/submitted
- [x] statuses meaning held/rejected/pending/outstanding/paid
- [x] how collections are followed up
- [x] service codes billed by PTHHS
- [x] unit/hour conversion rules
- [x] authoritative rate sources
- [x] what management considers AR
- [x] AR aging buckets
- [x] weekly/monthly billable-hour projections
- [x] desired revenue projections
- [x] forecast assumptions

**Deliverable:** approved billing-state flow and formulas.

---

# Staffing rules

## Current-state facts confirmed

- [x] Patient choice is the top assignment-ranking factor.
- [x] Hours are the second ranking factor: fit the caregiver's desired hours and avoid overtime/schedule conflicts.
- [x] Geography/travel practicality matters.
- [x] Transportation mode matters, including bus-route dependence.
- [x] Current caregiver/job-seeker availability tracking is inadequate and should become searchable/persistent.

## Hard restrictions still to define

- [x] discipline/role
- [x] training/competency
- [x] compliance/credential status
- [x] availability
- [x] schedule conflicts
- [x] patient restrictions
- [x] employee restrictions
- [x] service eligibility
- [x] hard maximum-hours/overtime rules

## Ranking preferences

- [x] existing patient relationship
- [x] travel distance / geographic practicality
- [x] continuity of care
- [x] preferred work area / transportation practicality
- [x] workload balancing
- [x] overtime avoidance / hours fit
- [x] patient preference
- [x] relevant language/skill preference

For every factor still define hard exclusion vs ranking preference, relative importance, override authority, and override-reason requirements.

## Open-shift workflow

- [x] Current state is primarily a phone tree.
- [x] who sees an open shift first in the future system
- [x] one employee vs multiple offers
- [x] offer expiration
- [x] no-acceptance fallback
- [x] final assignment authority

**Deliverable:** staffing eligibility matrix + ranking preferences.

---

# Caregiver compliance

- [x] list tracked compliance/credential items
- [x] identify items that block scheduling
- [x] identify warning-only items
- [x] define expiration warning windows
- [x] define alert recipients
- [x] define override authority
- [x] define what resolves an issue

**Deliverable:** compliance matrix.

---

# Visit-location evidence

Keep this focused on visit verification, not continuous employee tracking.

- [x] workflows that need location evidence
- [x] how location discrepancies are handled today
- [x] whether distance from expected visit location matters
- [x] approved distance/tolerance rules
- [x] legitimate alternate-location scenarios
- [x] who may view location evidence
- [x] whether employee sees discrepancy before management review

**Deliverable:** location-evidence policy.

---

# Management dashboard priority

Rank each **P0 / P1 / P2** and identify owner/action/response time for every P0 item.

- [x] active visits now
- [x] starting soon
- [x] missing clock-ins — confirmed core operational exception
- [x] missing clock-outs — confirmed core operational exception
- [x] late arrivals — confirmed relevant, exact threshold pending
- [x] unconfirmed visits
- [x] documentation/POC issues
- [x] open shifts / caregiver replacement — confirmed major operational pain point
- [x] caregiver compliance issues
- [x] authorization at-risk count
- [x] projected authorization overage
- [x] billable hours this week
- [x] billing blocked by exceptions
- [x] outstanding AR
- [x] HHA integration health

**Deliverable:** prioritized dashboard requirements.

---

# Production and outage workflow

- [x] who should have production admin access
- [x] acceptable management-layer downtime
- [x] fallback when PTHHS management layer is down but HHA works
- [x] fallback when HHAExchange is down
- [x] essential functions during outage
- [x] organizational hosting/security requirements before production PHI use

**Deliverable:** production approval + outage fallback checklist.

---

# Owner acceptance checklist for every feature

**RUNTIME ACCEPTANCE GATE:** policy decisions are complete; these checks stay open until each implemented feature exists and can be exercised.

- [ ] normal case works
- [ ] missing/late-data case works
- [ ] legitimate exceptions do not cause harmful false alarms
- [ ] employee-facing information is appropriate
- [ ] manager-only information remains manager-only
- [ ] reason for each alert/decision is understandable
- [ ] resolution matches real workflow
- [ ] message wording is approved
- [ ] audit history is sufficient
- [ ] every automatic action is explicitly approved

---

# Immediate owner sequence

- [x] **OPS-001:** document daily EVV/visit review.
- [x] **OPS-002:** list common EVV exceptions + current resolution steps.
- [x] **OPS-003 — NEXT:** define exact clock thresholds and grace periods.
- [x] **OPS-004:** define employee-visible vs manager-only vs billing/compliance-only alerts.
- [x] **OPS-005:** finish correction approver matrix beyond routine supervisor decisions.
- [x] explain authorization checks used before scheduling/billing.
- [x] explain exactly what makes a completed visit billing-ready.
- [x] list hard staffing eligibility rules.
- [x] list compliance items that block scheduling.
- [x] rank first dashboard metrics.

**Immediate handoff target:** owner policy decisions are complete. Developer may build configurable rule/messaging infrastructure, but production values must come from the owner-approved record and live-data validation must occur before automation is enabled.


## December 2 research — document output acceptance

- [ ] During the existing P2 patient/representative and PT/staff sharing review,
  include exact document-instance/version print/export authority and permitted
  local-copy handling. Reuse the existing sharing/retention review; no urgent
  new policy, grant or real print is requested. The temporary-print-copy
  software correction is merged in PR80 with fictional tests and normal CI/scope
  evidence; native acceptance remains pending after permitted publication. Printing cannot establish
  clinical review/signature, mailed status, visit acceptance, verified EVV or
  billing readiness. Approved synthetic native acceptance follows permitted
  publication/module approval. [Source and acceptance](ROLE_WORKFLOW_RESEARCH.txt).
