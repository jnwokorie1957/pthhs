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
- [ ] 8. Deployment verification, full regression checks and release evidence.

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
