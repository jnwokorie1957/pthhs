# Authorization read context — December 4, 2026 UTC

The office authorization loader serialized office changes behind an earlier
request and checked only the final session/office name after paging and summary
reads. Returning to the same office could accept an older request. Obsolete
errors could clear a newer context's counts; session replacement could retain
prior rows/counts or remain blocked by the old loading flag. A member-profile
handoff also retained the preceding office's count until its read completed.

Each authorization read now owns a counter and checks session, permission and
office before applying rows/errors, continuing a page or loading summaries.
Office/member/session changes invalidate that ownership and let the new context
start immediately. Old completion cannot release a newer read's loading state.
Session replacement clears authorization rows, member-filter/coverage state and
counts. Current failures clear visible authorization rows/counts and show the
existing unavailable error. A new/failed context says records are not loaded;
successful zero and complete/partial page receipts retain their distinct labels.

Server full-summary totals, pagination retention, expiration buckets, local
renewal workflow, document access, backend roles and API routes are unchanged.
No authorization, eligibility, clinical, service-hold, EVV or billing decision is
made. This is an office read/freshness correction and does not establish patient
self-service, PT assignment or a clinical document-family/source bridge.

## Validation

The final 13-case focused harness has nine failures against the original
generated controller and includes ten new fictional read-only cases.
It covers immediate office changes, return to the same office, old/current errors,
loading ownership, stopping stale paging/summaries, replacement sessions,
member-profile count reset and successful empty results. The three existing
recruiting-print, full-expiration/paging and applicant-search cases remain.
All 13 cases pass against editable and generated controllers. No real API,
document, renewal write, print or message is used by the new cases.

An initial fixture required an empty DOM after session change; the real view
contains an empty-state placeholder. The fixture now checks that prior records
and unsupported complete labels are absent. The final baseline is independently
verified. All 854 root tests in 47 files, deterministic workforce/Primetime
assets, unchanged performance checks and repository audit pass. Normal PR
quality, merge and exact main-push scope receipts remain required.

The workforce entry references office-tools version `1a687407ee99`. No runner,
dependency, backend, release control or public article changes are included.
The separately recorded39-versus38 public article source-reconciliation task
remains pending and was preserved.

## Publication and next acceptance

The January1,2027 America/Chicago shared publication hold and later office-module
approval remain. After permitted publication and restored normal URL-verifiable
authorized browser access, verify exact served bytes and approved fictional
office/member/session changes, old/current errors, paging stops, loading ownership
and zero-versus-unavailable states. Do not save a real renewal, view a real
document or make an operational decision for this software verification.

Existing patient/representative/PT identity, assignment, document-family/version/
action sharing and HHA source contracts remain independent owner/source work.
No urgent new policy decision is needed. The existing browser URL-policy stop was
not retried. No new protected source comparison, time recovery or original-EVV
history/actual-hour interpretation is claimed; original October24 remains
resolved by the independent October31 reread.
