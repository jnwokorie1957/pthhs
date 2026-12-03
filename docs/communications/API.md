# Communications API for staff tools and AI callers

Base URL: `https://pthhs.net/primetime/api/communications`.
Use a current agency-approved Firebase ID token as `Authorization: Bearer …` and
`X-Primetime-Data-Mode: live`. JSON writes require `Content-Type: application/json`.
The server selects the office; clients cannot choose an arbitrary tenant/project.
Workforce adapters, when available to a granted staff identity, use the staff API
boundary rather than inheriting clinical/admin permissions.

The CLI caller reads `PTHHS_ID_TOKEN` only from environment memory:

```text
node scripts/communications-api.mjs --path /readiness
node scripts/communications-api.mjs --demo --path /contacts
node scripts/communications-api.mjs --demo --method POST --path /messages --body-file synthetic-message.json
```

Use the full JSON readiness response for setup handoff. No language-model API key
is required for calendar matching, source changes, report counts or API operation.

| Method/path | Action |
| --- | --- |
| `GET /connection` | Current sanitized provider inspection and designated test evidence |
| `POST /connection/probe` | Read-only provider configuration inspection |
| `POST /connection/acceptance` | Record confirmed handset receipt for an existing delivered test message |
| `GET /settings` | Office communications settings and available permissions |
| `POST /settings` | Reviewed configuration with expected `revision` |
| `GET /readiness` | Redacted setup/source/worker status |
| `POST /readiness/probe` | Check credential access/shape without sending |
| `GET /contacts?q=…&cursor=…` | Indexed name-prefix/phone-digit search; optional kind, status, purpose, eligible filters; preserve parameters with each cursor |
| `GET /contacts/:id` | Fetch a current contact directly |
| `POST /contacts/:id/conversation` | Open/create the phone conversation without sending |
| `GET /contact-index` / `POST /contact-index/advance` | Inspect or advance resumable legacy contact indexing |
| `POST /recipients/preview` | Review up to 100 ids for a purpose; checks current permission, STOP, duplicates and identity |
| `POST /threads/:id/associate` | Review phone/contact identity with thread revision, contactId, contactRevision and reference |
| `POST /contacts` | Review/create a contact; optional nested `preferences` commits phone and purpose reviews atomically |
| `GET /contacts/:id/preferences?cursor=…&optOutCursor=…` | Current language/purpose checks, immutable reviews and agency opt-out evidence |
| `POST /contacts/:id/preferences` | Save revision plus language and/or explicit purpose reviews |
| `POST /contacts/:id/opt-out` | Record an agency-wide sender/recipient opt-out with reference; never clears one |
| `GET /preference-reviews?cursor=…` | Contact pages requiring review or expiring within seven days |
| `GET /threads?cursor=…&view=…&q=…` | Conversations ordered by latest activity; bounded view/search pages |
| `GET /workflows?cursor=…` / `POST /workflows` | Reviewed one-time schedules, source-event welcomes and unanswered follow-ups |
| `GET /workflows/:id` / `POST /workflows/:id/preview` | Current schedule and exact personalized recipient preview |
| `POST /workflows/:id/approve` | revision plus previewHash; requires manage and send authority |
| `POST /workflows/:id/pause`, `resume`, `cancel` | Revision-checked operational controls |
| `POST /workflows/:id/queue` | Queue up to three approved jobs for this schedule, idempotently |
| `POST /workflows/advance` | Worker continuation across schedules; preserve returned cursor |
| `GET /workflow-calendar?cursor=…` | Due-time ordered scheduled and authorized birthday job records |
| `GET /workflow-triggers?kind=messages|events&cursor=…` | Page accepted outbound messages or verified new-contact events |
| `GET /workflow-policy` / `POST /workflow-policy` | Automatic recipient daily cap and minimum interval |
| `GET /templates?cursor=…` | Office template library |
| `POST /templates` | Create/revise a draft: key or id, revision, name, language, purpose, body |
| `GET /templates/:id?cursor=…` | Current template and immutable version history |
| `POST /templates/:id/approve` / `archive` | Review the current revision; withdrawal blocks earlier versions |
| `POST /templates/:id/preview` | Render an explicit version for contactId or an example |
| `POST /templates/:id/prepare` | Prepare a reviewed version: revision, contactId, contactRevision, key |
| `GET /delivery?view=attention&cursor=…` | Outgoing delivery diagnostics over bounded pages |
| `GET /delivery/:id?cursor=…` | Recorded transition/check history and current contact |
| `POST /delivery/:id/replacement` | Prepare a separate reviewed draft: contactRevision, key, reason |
| `POST /delivery/:id/expire` | Hold an expired claimed attempt as unknown; expected revision required |
| `GET /operations` / `POST /operations` | Read or revise office-hour reply policy with expected revision |
| `GET /alerts?cursor=…` | Current reply alert page |
| `POST /alerts/:id/acknowledge` | Acknowledge the current alert revision |
| `GET /team` | Eligible office communications staff |
| `GET /threads/:id` | Current conversation workflow, associated contact and private notes |
| `POST /threads/:id` | Revise assignment/status/tags with expected revision |
| `POST /threads/:id/notes` | Add immutable internal note with unique key |
| `POST /threads/:id/read` | Advance personal read marker through seenAt |
| `POST /threads/:id/claim` | Claim a reply for two minutes; release:true releases it |
| `GET /threads/:id/messages?cursor=…` | Messages in chronological order |
| `POST /messages` | Prepare draft: `contactId`, contact `revision`, `body`, unique `key`, optional `purpose` |
| `POST /messages/:id/send` | Submit existing draft/job with expected message `revision` |
| `POST /messages/:id/cancel` | Suppress an unsent draft/job with expected revision |
| `POST /messages/:id/reconcile` | Check the existing provider receipt; creates no message |
| `GET /sync` | Redacted baseline/checkpoint progress |
| `POST /sync` | Advance one bounded `kind`: caregivers, clients or referrals |
| `GET /birthdays?cursor=…` | Authorized upcoming birthday projection |
| `POST /birthdays/plan` | Plan bounded due jobs; pass returned `next` as `cursor` |
| `GET /mail?cursor=…` | Mailing tasks |
| `POST /mail` | Create task: `contactId`, unique `key`, optional source `eventId` |
| `POST /mail/:id` | Revise state/content/assignee/note with expected `revision` |
| `GET /reports?cursor=…` | Persisted report metadata |
| `POST /reports` | Start closed period: ISO `from` included, `to` excluded |
| `POST /reports/:id/advance` | Continue building; repeat until `state=complete` |
| `GET /reports/:id/rows?cursor=…` | Scoped report rows; birthday rows need recognition authority |
| `POST /reports/:id/notify` | Attempt configured report email once; uncertain attempts stay held |

All list `next` values are opaque cursors. Continue until null before claiming
coverage. An empty page with a continuation is not a whole-office empty result.
Source sync and birthday planning may need several requests; keep their returned
progress. Never substitute a partial visit-page cache for the client baseline.

New change-report rows use the office-local day of `observedAt` as `date`, with
`dateBasis: "observed"`, the original `observedAt`, and `effectiveDate: null`.
The report's `[from, to)` window selects observations; it is not an effective-date
census. Neither `GetPatientChangesV2Info/ServiceStartDate` nor `/DischargeDate`
is automatically interpreted as an event's effective date. Current source event
categories and configured status mappings are unchanged by this date correction.
Legacy rows without `dateBasis` retain their stored date and display it as
unvalidated. Existing events and completed reports are not rewritten or rebuilt;
starting the same closed report period still returns its existing stored report.
See [date provenance and acceptance](CLIENT_EVENT_DATES_2026-12-02.md).

Draft keys are idempotent for the authenticated actor and office. Reusing a key
with changed content is rejected. A send consumes the message revision and claims
one attempt. Returned states include draft, queued, claimed, accepted, delivered,
failed, unknown, suppressed and received. Retry reads and known deferred work;
reconcile uncertain attempts rather than preparing another send.

Contact review fields are `id` (omit for new office contacts), `revision`, `name`,
`firstName`, `kind`, `phone`, `smsAllowed`, `reviewReference`, `address`, and `status`
(only for office-owned records). Source identities/statuses are not overwritten.
Source candidate phone/address fields remain distinct from reviewed values.

Provider-only `/provider/inbound` and `/provider/status` use signed Twilio form
requests, not user bearer authentication. They are not general agent write APIs.
The local walkthrough alone adds `/demo/reply` to simulate an incoming message.

Purpose reviews use general, recognition, welcome or followup. Each entry has allowed, reference and optional expiresOn (office date, or explicit null for no automatic expiry). Server records the reviewer/time and current-number hash. A first purpose review makes other purposes require their own approval. Language-only edits leave reviews unchanged. Existing contacts retain the prior 30-day phone-review rule until purpose reviews exist. STOP overrides every purpose; signed START/UNSTOP or provider OptOutType START may remove that block, without granting a purpose. YES alone never clears it.

Contact search uses normalized word prefixes and contiguous phone fragments of at least three digits. Its bounded index pages return indexComplete; continue indexing before claiming office-wide coverage. Filters can yield empty pages with continuation. Contact/source edits update tokens atomically; unchanged tokens avoid extra writes. No birthday or address is indexed. Recipient previews are a current snapshot, and dispatch rechecks permission and shared-phone identity. A reviewed association requires the exact current phone and sender and remains attached to subsequent replies while that number/link still matches.

A workflow draft supplies key (or id), revision, name, kind (scheduled/welcome/followup), templateId, templateVersion, contactIds (1–40), office date and time. Welcome/followup require exactly one recipient plus sourceEventId/triggerMessageId respectively. Approval recomputes and matches previewHash, freezes each rendered body/number, and pins the approved template version. Welcome events must identify the same new client/professional; follow-ups require an accepted/delivered message and stop after a reply. These are explicitly reviewed individual enrollments, not automatic enrollment of every new contact. Each workflow/contact has one stable job key across retries or revisions. Changed approved previews hold planning. Editing an API draft requires renewed approval; an existing attempted job is never replaced automatically.

Scheduled jobs honor office hours and current language/permission/identity checks at claim and immediately before submission. Pausing holds queued work and cancelling withdraws it; accepted/unknown attempts remain reconcilable. The existing birthday planner retains its birthday-day/time and yearly idempotency, including weekend recognition, and is not duplicated. Frequency defaults are three automatic texts per number per office day, at least 60 minutes apart; allowed policy ranges are 1–10 per day and 0–1440 minutes. Claims reserve the slot atomically. Unknown/expired claims retain it, known not-submitted attempts release it, and the minimum interval also checks the prior office day. Explicit staff replies are outside the automatic limit.
