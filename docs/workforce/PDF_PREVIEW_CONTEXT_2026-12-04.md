# PDF preview context — December 4, 2026 UTC

The existing private PDF viewer checked its record/session context before a page
read and after the whole rendering loop. A delayed import, blob read, page load,
render or image decode could continue work after that context became invalid.
In a fictional session-clear case, a completed render repopulated the cleared
preview. Obsolete rendering errors also reached the caller. A callback that
invalidated its context could still be followed by completion/export controls.

The viewer now checks the caller context and session generation before touching
the view and after each asynchronous preparation/rendering step. Invalid work
stops before the next step or DOM attachment. Each obtained page is cleaned in
finally; the tracked loading task is destroyed once, including when session
clearing already disposed it. Obsolete errors are discarded while current
errors continue to reach the caller. Context is checked again after ready/page
callbacks before completion or export controls are appended.

This is a local viewer lifecycle correction. Document endpoints, current access
checks, templates, signature fields and server completion requirements are
unchanged. Existing current-document paging, signer review and completed-document
exports remain. It does not recall an already downloaded/printed copy, authorize
patient/PT access or establish a clinical review, HHA document-family/visit link,
EVV or financial outcome. Native PDF/print and tenant acceptance remain separate.

## Verification

Ten new fictional cases cover invalid entry; context changes during import, blob,
page, render and image operations; session-clear repopulation; invalidation by
ready/page callbacks; and obsolete versus current errors with resource cleanup.
The final 28-case harness has ten failures against the exact preceding generated
viewer and passes all28 on editable and generated viewers. The existing18 cases retain
packet/form behavior, current one/multiple-page review/signatures, export locks
and the permitted large completed-packet path. No real document, network API,
source write, download, print or communication is used by these checks.

The generated viewer version is `2d5f147321fa`; the workforce entry differs only
in that reference. Deterministic workforce and Primetime asset checks, unchanged
performance checks, all864 root tests across47files, repository audit and diff
checks pass. Both normal quality jobs and exact main-push scope pass; deployment
jobs skip. The fix is merged and staged, with production/native acceptance pending. No backend, dependency, runner, release control or public
article is changed. The independent 39-versus-38 article source task is preserved.

## Release and production evidence

[PR85](https://github.com/jnwokorie1957/pthhs/pull/85) reviewed head
`3ed09cf49f7f7ad03b33cfe2cd5dd9f7e4268e9c` merged as
`b03fc8251a47c7bd88a61fe16f8d62df963d1863`; reviewed and merged trees agree.
[Quality run47353089094](https://github.com/jnwokorie1957/pthhs/actions/runs/47353089094)
passed static/repository job145110377505 and backend job145110379543.
[Normal main push47353290915](https://github.com/jnwokorie1957/pthhs/actions/runs/47353290915)
scope job145111081778 verified full scope and that exact merged source.
Hosting145111252386, backend145111253153 and analytics145111253244 all skipped.
Before runtime edits, isolated control proof02015a7/run46225743350 was rechecked:
exact none and all three deployments skipped. No control, manual dispatch or
publication date was changed and no blind workflow retry was used.

At14:23:19UTC December4 after the main push, anonymous Primetime200/no-cache,
workforce alias200 resolving to/workforce/no-store, and session401/no-store pass;
private pages retain page/header noindex and the denied session retains header
noindex. The referenced PDF asset returned200 and matched neither the source
basis nor the fix. This establishes the checked public boundary, not delivery or
native acceptance of PR85. No authenticated source, real document or response
body was saved. Publication remains subject to the existing hold and approvals.

## Publication and remaining acceptance

The January1,2027 America/Chicago shared publication hold and later module
approvals remain. After permitted publication and restored normal URL-verifiable
authorized browser access, verify exact served viewer bytes and approved
fictional close/session/context changes during PDF preparation, plus current
paging, signature-field review, locked export and completed-packet behavior.
No real source/renewal/signature/document/print action is needed for this software
check. The earlier browser URL-policy stop was not retried or bypassed.

Patient/representative release rules, verified PT assignment, clinical templates,
document-family/version/reviewer/action contracts and original-time/unit/readback
work remain independent owner/source dependencies. No urgent new policy choice
is needed. Original October24 remains resolved by the independent October31
reread; this viewer correction recovers no new source times.
