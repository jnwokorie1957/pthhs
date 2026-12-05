# Portal navigation during saves — December 5, 2026 UTC

The caregiver portal awaited application-review and form saves before recording
the requested navigation context. An earlier destination could finish waiting
after a newer destination and replace it. A previous session's completion/error
could also affect a replacement session; a review save completed after sign-out
could start another forms flush. An old history error could roll back a newer URL.

Each navigation now records an intent counter before awaiting either existing
flush. A newer navigation or session clear invalidates it. Only the current
intent may start the next flush, report a save error, restore a history URL or
open its destination. Accepted-view generation stays separate: when a current
save fails, the current screen and its pending read remain valid. Saves already
issued may finish; this change neither cancels nor rewrites their server results.

The existing saves still run in order. Current errors retain the existing
message and prevent navigation; valid delayed navigation still opens normally.
Application/caregiver separation, schedule/module gates, API routes, permissions,
autosave contents and source records are unchanged. This improves the existing
caregiver application/profile/documents navigation; it does not implement a
patient/PT clinical portal, source appointment or document-family/visit bridge.

## Verification and transfer budget

Eleven new fictional cases cover both flush stages, latest versus old choices,
history errors, session replacement/clearing, no new save after sign-out, current
failures, valid delayed navigation and preserving a current pending read after
a failed navigation. The exact preceding generated viewer has eight failures
in the final22-case harness. All22 cases pass on editable/generated controllers,
including the existing navigation and own-schedule regressions. No real API,
record/save, export, print or message is used by the new cases.

An initial implementation exceeded the existing raw portal budget by82bytes.
The final code uses a smaller intent token and local references to the same
window/document objects. It passes the original budget with the existing
deterministic generator; no budget, compression setting or runner changed.
Navigation asset version is `7d832de64d89`. The caregiver entry changes only that
reference. Deterministic workforce/Primetime assets, unchanged performance and
diff checks, all875 root tests across47files and repository audit pass. Normal
quality/merge/scope/after-push production receipts remain pending. No backend, dependency, public article or release
control changes are included; the independent article-provenance task remains.

## Publication and remaining acceptance

The January1,2027 America/Chicago shared publication hold and applicable module
approvals remain. After permitted publication and restored normal URL-verifiable
authorized browser access, verify exact served navigation bytes and approved
fictional delayed-save/newer-destination, current/old failures, history and
session-replacement cases. Verify current failed saves keep the screen and valid
delayed navigation still works. Do not create real records or send communications
for software acceptance. Native/session/source acceptance remains separate.

Existing patient/representative document-release, effective PT assignment and
clinical document-family/version/reviewer/action contracts remain independent
owner/source work. No urgent new policy choice, expanded grant, clinical/financial
decision or recovered HHA time is established. The existing browser URL-policy
stop was not retried/bypassed. Original October24 remains resolved October31.
