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
checks pass. Normal quality/merge/scope and after-push production receipts remain
pending; they are not inferred from the local tests. No backend, dependency, runner, release control or public
article is changed. The independent 39-versus-38 article source task is preserved.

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
