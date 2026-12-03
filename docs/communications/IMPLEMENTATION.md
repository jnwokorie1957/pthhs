# Communications implementation

Owner request: caregiver birthday texts, client/referral physical outreach,
client-change monitoring and a Friday report. Keith's implementation direction:
Twilio conversations, an authenticated AI API, synthetic testing and setup diagnostics.

Each completed implementation step is committed and pushed directly to `main`
as requested. Runtime changes retain disabled outgoing delivery until provider
setup and the designated-number test are ready.

- [x] 1. Correct the client-address SOAP request and verify its real adapter contract.
- [x] 2. Office-scoped communications domain, transactions and authenticated API.
- [x] 3. Conversations, Twilio delivery, inbound replies and shared opt-outs.
- [x] 4. HHA contact projections, resumable source changes and recognition permissions.
- [x] 5. Birthday jobs, physical-mail tasks and weekly reports.
- [x] 6. Protected communications dashboard and complete synthetic walkthrough.
- [x] 7. Scheduled execution, setup diagnostics and AI/API handoff.
  - Scheduled worker, source-cache reuse, delivery recovery, report notices and
    independently closed deployment controls are implemented and tested.
- [x] 7b. Workforce entry uses explicit read/manage/send/recognition grants and separate staff release controls.
- [x] 8. Deployment-verification tooling, full local regression checks and release evidence.

The live provider test requires the fixed agency sender/credentials and the
designated test recipient from the private call. Do not commit recipient rosters,
source payloads, full birth dates, provider credentials or transcript attachments.

The local walkthrough runs with `npm run communications:demo` at
`http://127.0.0.1:4188`. It uses the actual communications API/domain with a
memory store, synthetic HHA source and simulated provider. Browser review
verified preparing/sending a draft, accepted versus delivered state, an incoming
reply in its thread, report generation and preparing a mailing task without
marking it mailed. No real message or source mutation was submitted.

The communications UI adds approximately 25 KB of generated assets/markup.
The reviewed internal allowance is 535 KB raw / 140 KB gzip; the 110 KB per-file
cap and marketing allowances remain unchanged.

Editorial reference for these project notes: [StoryScope](https://arxiv.org/html/2604.03136v6),
adapted to preserve specific evidence and unresolved choices; it is not an engineering standard.

The existing January 1, 2027 publication hold is preserved. Main pushes currently
run release-scope checks and skip deployment; workflow success is not a deployment
receipt. Full backend regression runs reported during development are local.

Staff navigation and purpose-grant controls add less than 1 KB of markup. The
workforce management/raw allowance is 84 KB (21 KB gzip) and the shared workforce
allowance is 393 KB (134 KB gzip). Both remain bounded; no gzip allowance grew.

Signed STOP/START preferences use a private sender/recipient registry shared
across offices. Communications, visit reminders and opening alerts check that
registry before provider submission. A preference lookup failure holds the
attempt without posting; existing delivery receipts remain reconcilable.

Final local verification on November 28, 2026: all 1,088 backend tests passed in
21.6 seconds. The complete site/repository verification passed using Git Bash
with Python UTF-8 mode; generator output matches the committed files. Focused
checks were used between steps, with a full regression run at integration.
Browser review of the final build verified formatted-phone search, draft,
accepted and delivered states, and a reply in the same conversation, with no
browser errors or horizontal overflow at the tested viewport. The API caller
read those same synthetic records. The owned local demo server was stopped.

[The isolated release-control receipt](https://github.com/jnwokorie1957/pthhs/actions/runs/46225743350)
passed scope verification and skipped all three deployment jobs. The earlier
mixed verifier rollout is pinned in the existing exact-incident reconciliation
policy; unknown failures still stop selection. The publication hold, live
inventory verification and all delivery switches remain in effect. No live
provider acceptance, HHA coverage or production deployment is claimed here.


Phase 2 — requested December 1, 2026. Each completed task is pushed to main.
Usage is checked between tasks; stop if its used percentage drops or the reset
window changes. Account limits are not altered by this work.

- [x] 1. Read-only provider connection inspection and fingerprinted designated-number test evidence; real acceptance still requires configured provider access and a handset test.
- [x] 2. Team inbox ownership, status, notes and reply coordination. Synthetic browser review verified assignment, a private note, a reply claim, and accepted-send transition to waiting.
- [x] 3. Reply notifications, acknowledgement and office-hour escalation. Link-only email is separately gated; uncertain notice submissions are held.
- [x] 4. Delivery timeline, actionable diagnostics and recovery. Replacements preserve the original failed attempt and require a review; uncertain attempts cannot be replaced.
- [x] 5. Scheduled workflows, approvals, calendar and frequency controls. Exact recipient previews pin approved wording; reviewed welcomes/follow-ups, immediate queued follow-up cancellation on replies, pause/cancel and automatic frequency reservations reuse the existing delivery and birthday engines.
- [x] 6. Versioned templates, personalization, language and previews. Draft/approval/archive history is immutable; archive barriers prevent old wording from being revived.
- [x] 7. Indexed office contact search, recipient filters and identity review. Atomic index maintenance and resumable backfill expose incomplete coverage; shared-phone sends require reviewed identity.
- [x] 8. Purpose preferences, review history and shared opt-out evidence. Phone-bound reviews, language-only edits, review queue and signed opt-in handling preserve the shared STOP gate.
- [ ] 9. Grounded inbox assistant with reviewed drafts and follow-up tasks.
- [ ] 10. SMS segment estimates, spending controls and operational results.

The expanded communications controller uses Terser compression to retain the existing internal asset budget; public properties stay stable and only its closure-private helper names are shortened.

Phase 2 operator workflows use a bounded 565 KB raw / 150 KB gzip internal-app allowance. The 110 KB per-file cap and marketing allowances remain unchanged; no external runtime is added.

Paused at the user’s December 1 request after pushing the schedule checkpoint. Eight improvements are implemented; 9 (reviewed grounded inbox assistant) and 10 (SMS estimates, spending controls and operational results) remain. Latest usage check was 99% consumed with no reset detected. Validation: all 42 communications tests passed at integration, followed by 9 focused messaging/worker/workflow tests after immediate cancellation was added; 13 asset checks and performance checks passed. Synthetic browser review verified approved wording, exact recipient preview, approval, queue and calendar. No live provider send, deployment or account-limit change was performed.
