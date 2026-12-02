# Communications setup and operations

The protected dashboard is in **Primetime → Messages & Alerts → Agency communications**.
Staff with explicit communications grants can use **Workforce → Communications**
when the communications staff module is released. Read, management, send and
recognition are separate permissions; recognition does not grant document access.
The API, dashboard and scheduled worker share the same office-scoped domain service.
Source status and provider delivery remain separate observations.

## Local walkthrough

```text
npm ci
npm ci --prefix functions
npm run build:primetime
npm run communications:demo
```

Open `http://127.0.0.1:4188`. Its complete backend uses synthetic contacts, HHA
responses, messages and receipts. It binds to loopback and calls no provider.
It is independent of production Firebase credentials and production data.

## Readiness and missing configuration

Open Setup or use the authenticated API `GET /primetime/api/communications/readiness`.
The JSON reports missing configuration, disabled releases, source coverage and
worker progress. `POST /readiness/probe` checks access to the fixed provider secret
without sending a message. It never returns secret values or proves phone delivery.

1. Retain the configured HHA office and existing approved source credentials.
2. Review/enable the source methods listed by readiness. Existing source limits
   and backoff apply; the resumable baseline must finish before claiming coverage.
3. Record verified patient status names. Unmapped statuses remain unknown.
4. An authorized personnel reviewer enables birthday recognition. The projection
   supplies month/day and eligible employment fields, without exposing birth year.
5. Review phone numbers, purpose permission, templates, office-local times, postal
   addresses and mailing responsibility. Professional birthdays are not inferred.
6. Configure the business sender and designated test recipient through Setup.
7. Store the provider JSON in Google Secret Manager secret `primetime-sms-credentials`
   in `primetimehomehealthservices`. Grant the runtime access to that specific secret.
   Expected fields: `accountSid`, `authToken`, and exactly one of `from` or
   `messagingServiceSid`. Keep the values out of source, browser files and chat.
8. Configure incoming messages to the readiness `callbacks.inbound` URL and
   delivery status through the per-message callback supplied by the backend.
   Use Twilio's default account-token webhook signature configuration. The inbound
   sender/account and configured public URL are verified. Provider opt-out/help
   configuration must agree with the office's selected messaging workflow.
   When using a Messaging Service, configure its sender pool to use the reviewed
   agency number recorded in Setup; verify the actual sending number in the
   designated-number test. A fixed `from` number is checked before submission.
9. Use `functions/communications-deployment.json` for the independently reviewed
   runtime switches. All start false: automation, SMS submission and report email.
   Test/live recipient selection remains a private office setting, independent of
   EVV reminders, matching texts and HHA write approvals.

## Designated-number acceptance

Set delivery to **Designated test number only**. The test recipient is the number
ending 0094 from the private call. Prepare one message, send it, confirm receipt,
reply and verify the thread. Check the existing delivery state. Exercise STOP
and confirm future sends are blocked. A synthetic receipt is not a real test.

An accepted send means the provider accepted it. A delivered receipt is distinct
from a person reading it. Unknown sends and expired claims require reconciliation;
never create a new send simply because a POST timed out.

## Scheduled work and reports

`primetimeCommunications` runs every five minutes with bounded resumable work.
After an eligible deployment, the existing release job verifies its Scheduler
configuration, deployed Function target and OIDC identity using read-only GETs.
That infrastructure check does not enable automation or send a test message.
It rotates source reads, recognizes due birthdays (including weekends), creates
mail tasks, handles due outbox work and advances the weekly report. It reuses
fresh cached caregiver profiles for the baseline and directly verifies due
caregivers before planning. Background work preserves operator HHA capacity.

Friday reports close their event window at office-local midnight on the selected
Friday; the configured Friday report time controls when building starts. A missed
invocation catches up to the latest due Friday. Source events cover that period;
mail/delivery/birthday sections are labeled current-at-build observations. Partial
source baselines and unavailable data remain visible in the source coverage.

For emailed report links, configure the existing `WORKFORCE_DOCUMENT_MAIL_TENANT`
and `WORKFORCE_DOCUMENT_MAIL_CLIENT` federated Microsoft Graph identity, choose the
reviewed recipient, and enable the independent report-mail switch. The backend
sends a count summary and protected workspace link, not personnel files. A lost
submission response is retained as unknown and is not automatically resent.

## Stop and recovery

Set office delivery to Disabled to stop new sends. Close `COMMUNICATIONS_SMS_ENABLED`
to stop provider submission independently. Valid signed incoming opt-outs and
receipts remain processable. Close `COMMUNICATIONS_AUTOMATION_ENABLED` to stop
scheduled communications work. These changes do not erase existing attempts.

The mailing queue records review, preparation and actual mailing separately.
Review changed addresses/statuses before preparing a pending letter. Printing
does not mark a letter mailed. No postal-fulfillment vendor is configured.
Changing a prepared letter's content requires saving/preparing that content
before recording it as mailed.

Every request rechecks current identity and office. Workforce and Primetime
authorities remain separate. Do not grant broader personnel access to fix a
missing birthday permission. Consult the source-specific readiness action.


Reply alerts use configured office days and hours. Setup controls the response
and escalation deadlines, escalation staff member and optional notice recipient.
The queue works without email. COMMUNICATIONS_REPLY_EMAIL_ENABLED is a separate,
closed-by-default deployment switch; email contains only the protected-workspace
link. Acknowledgement stops repeat notices at the same stage; a later escalation
needs a new acknowledgement. Browser notifications require the staff member to
click Enable and keep the workspace open. STOP/START/HELP messages do not create
reply-handling alerts. The worker closes alerts after a reply or resolution.


Templates have explicit language, purpose and owner fields. Save creates a draft;
approval records a new immutable version. Preview the selected version against
an actual recipient before preparing a message. Missing names and unsupported
variables hold preparation. Editing an approved template creates a new draft;
existing prepared messages keep their approved version. Archiving withdraws all
versions through that revision, including after later edits or reapproval.
No translation is generated or assumed by the template library.

Contacts → Texting preferences records separate permissions for office messages, recognition, welcome and follow-up. Recognition review requires the recognition grant. Use the permission review queue for missing/expired reviews and reviews due within seven days; continue all pages for coverage. The first purpose review requires explicit approval for the remaining purposes. Existing contacts use their previous 30-day phone review until migrated. Phone changes invalidate existing purpose reviews. A language-only edit never renews permission. Default purpose review expiry is 30 days; an explicit office date or no automatic expiry can be recorded with evidence. Staff may record a requested agency texting opt-out, but cannot clear provider STOP by editing permission. Signed STOP/REVOKE/OPTOUT and verified START/UNSTOP events preserve immutable evidence. YES alone cannot unblock a number. No HHA source is modified by these reviews.

Contact search supports accent-insensitive name prefixes and phone fragments of at least three digits. Contacts displays index completeness and a Continue contact indexing control; the communications worker also advances the legacy backfill in bounded 40-record pages. New contact/source edits update the private index atomically. Finish backfill before treating filtered results as office-wide. Recipient checks explain current permission, STOP, inactive status, designated-test-number and shared-phone holds. Open a contact conversation to resolve shared-phone identity with evidence. The exact contact and number are checked again before sending; no shared number is guessed. The query uses the [Firestore automatic array-contains index and default document-name ordering](https://firebase.google.com/docs/firestore/query-data/index-overview).

Schedules supports a reviewed one-time message, a welcome linked to a verified new-contact source event, or a follow-up linked to an accepted message. Each welcome/follow-up is enrolled explicitly for one person. Approve the wording in Templates first, choose the office date/time and recipients, then inspect and approve the exact preview in Schedules. Queuing is idempotent and bounded to three new jobs per request; the existing communications worker continues approved schedules. The calendar includes the existing birthday jobs without a second birthday planner. Pause holds unsent work; Cancel withdraws it. A reply cancels the follow-up before submission. Source names/numbers or preferred-language changes require review; template archive still blocks sending.

Automatic frequency controls default to three texts per number per office day and a 60-minute gap, including the previous day at midnight. They cover scheduled jobs and birthday recognition; staff replies remain available. Unknown provider outcomes retain reserved slots. Requests known not submitted release them. Scheduled messages honor configured office hours; birthdays keep their existing birthday-day/time behavior, including weekends. Delivery and automation release switches and the January publication hold remain unchanged.
