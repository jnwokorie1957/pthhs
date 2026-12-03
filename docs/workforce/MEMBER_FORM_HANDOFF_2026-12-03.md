# Current member-to-form handoff — December 3, 2026 UTC

The member profile's existing **Prepare forms for this member** action opens the
local client-form workspace. Its `prepareClient` method awaited setup without
remembering which preparation was newest. If setup was delayed, an earlier
member could replace a later member selected from a profile, a direct workflow
selection or a newly started manual draft. An initialization failure could also
escape the unawaited profile action instead of staying in its current context.

The field-visits controller now tracks a preparation counter. A newer profile
handoff, editor close/open, office/session change or workflow client change
invalidates the prior preparation. Only the current same-office request can
select its member or display a setup failure. A stale failure is discarded;
current failures remain visible. The latest valid handoff still opens normally
after delayed setup. The workflow sends its containing controller an optional
client-change callback, carrying no patient values.

This is a local form-navigation correction. The profile still supplies the same
verified office/member reference; lookup, API routes, backend authorization,
templates, source records, stored documents, signatures and permissions are
unchanged. It neither cancels nor reverses a server operation. No clinical visit,
therapist assignment, document review, EVV, authorization or billing state is
inferred. The document-family/source contracts from the
[role research](../management-layer/ROLE_WORKFLOW_RESEARCH.txt) remain open.

## Validation

The final 52-case focused harness has nine failures against the original
controller. All 52 cases pass against both editable and generated scripts after
the fix. Eleven new cases cover newer profile selections, direct workflow/manual
choices, retained valid delayed handoffs, old/current failures and the real
workflow's client-selection/clearing callback. Fixtures use fictional in-memory
records and mocked APIs. Profile-handoff cases make no write request. The
callback case permits only two existing read-only admission-packet search POSTs;
the first post-fix test run exposed that fixture's incorrect blanket no-body
assertion, which was corrected to check the exact read-only route and subjects.

The generated workforce entry references field-visits version `6fd71ee09e43` and
form-workflow version `8748d5dd0e41`. All 844 root tests in 47 files, deterministic
workforce/Primetime assets, unchanged performance limits and repository audit pass.
Both normal PR quality jobs and exact main-push scope remain required. No runner,
release workflow, classifier, dependency or backend change is part of this fix.

## Publication and remaining acceptance

The shared January 1, 2027 America/Chicago hold and later forms-module approval
remain. Green quality or skipped deployment jobs establish staging, not delivery.
After permitted publication and restored normal URL-verifiable authorized browser
access, verify exact served scripts and the delayed earlier/later member,
direct-choice/manual draft and current/obsolete failure cases using approved
fictional test data. Confirm that no stale member replaces the current form.
Do not save/sign a real patient record for this software check.

The existing private patient/representative/PT assignment, document-family,
version/action sharing and clinical source examples remain separate owner/source
dependencies. No urgent new operational policy decision is needed. No source
mutation, provider call, message, real signature, print/export or new source-time
comparison is performed. Original October 24 remains resolved by October 31.
