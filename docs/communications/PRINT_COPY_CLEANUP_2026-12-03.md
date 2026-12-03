# Temporary report and letter print copies

The shared print helper appended report/letter text outside the workspace
panels, registered its afterprint handler after calling print, and left the
temporary node behind when the call threw. Session/view invalidation cleared
panels without removing that copy. The December 2 research reproduced this
with fictional DOM fixtures; no production exposure or native print was observed.

The helper now registers cleanup before invoking print. Cleanup removes its own
node and event handler; an older cleanup callback cannot remove a newer copy.
A thrown print call cleans up and retains the existing error display. The
workspace's existing invalidation path also clears the print copy on session,
view, data-mode or office changes. Deferred printing retains the authorized
copy until its event or invalidation, preserving content until capture.

This changes temporary browser DOM state only. It cannot recall an already
captured preview, downloaded file or paper output. An afterprint event is not
evidence that a letter was mailed or a clinical/source task was completed.
Document-instance/version, patient-sharing, staff assignment and allowed-action
contracts remain separate. No real printer, PDF export, HHA/provider read or
message was used to produce verification evidence.

Validation on December 3:

- Twenty assertions fail against the baseline controllers using the final
  fixture model. All 48 controller tests pass after the fix: 24 new print cases
  across editable/generated controllers and both portal host branches with mocked API adapters,
  plus 24 preserved report/contact/date cases.
- New cases cover blocking/deferred/throwing print, both portal sign-outs,
  view/mode/office changes, retained report date labels and letter contents,
  listener removal and older cleanup callbacks. A Primetime switch to Demo
  issues no office-data request. All new print scenarios assert/read GET only;
  existing synthetic build tests retain their explicit narrow mock exception.
- All 830 root tests across 47 discovered files pass. The cases use the existing
  suite registration; no runner or release-control edits are required.
- Asset consistency, unchanged performance limits and repository/diff audit
  pass. Both portal entries reference communications version `79482bcba561`.
- No backend, dependency, API path, permission, stored report, source record,
  clinical/financial decision, sending control or public article changes.

The base is `3e44957be5987fa65040829c27263f2e399f1793`, retaining PR78/PR79 and
their cumulative research. Before runtime edits, isolated scope proof
[46225743350](https://github.com/jnwokorie1957/pthhs/actions/runs/46225743350)
was rechecked at source `02015a7e525004db9af8f327614415c8d3623a5f`: successful
none-scope verification with all three deployment jobs skipped.

Normal PR quality and main-push scope evidence remain required. Publication is
held until January 1, 2027 America/Chicago and communications needs its own
approval. After permitted publication, verify the exact served controller and
approved fictional print/close/failure and context-change cases in the native
browser. The preceding access attempt ended at Computer Use's browser-URL policy
stop; no retry, bypass or native acceptance is claimed by this implementation.
Existing owner print/export/local-copy sharing examples remain pending; no
immediate new policy decision or real patient print is requested.


## Staged merge and publication evidence

[PR80](https://github.com/jnwokorie1957/pthhs/pull/80) is merged as
`b38fbd66c81cb45e9f400a252d508728cd932fd4`. Both jobs in normal
[quality run47137542192](https://github.com/jnwokorie1957/pthhs/actions/runs/47137542192)
pass at reviewed head `52e2d9ebd853600a7d9f73089b81cf6d57945e02`. The normal
[main push47137844377](https://github.com/jnwokorie1957/pthhs/actions/runs/47137844377)
verifies full scope at the exact merged source. Backend, Hosting and analytics
jobs all skip under the shared publication hold. No release controls changed.

Public delivery checked after that push at15:23:43 UTC on December3: Primetime
returns200 with no-cache and page/header noindex; anonymous session returns401
with no-store/noindex. The served shell has no communications.js reference and
that asset is404. This confirms the module remains unpublished; no production
print acceptance is claimed. The observed missing asset is not referenced by
the served shell. Both entries in Git use version `79482bcba561`.

The documented P1 software correction is complete in staged source. Native
fictional print/close/failure, view/session/mode/office changes and exact served
version still need acceptance after permitted publication/module approval and
normal URL verification. Owner P2 patient/representative, PT assignment and
exact document/version/action sharing/retention examples remain pending.
No real print, file export, source record, HHA/provider call, grant, message or
clinical/financial decision was performed during implementation.
