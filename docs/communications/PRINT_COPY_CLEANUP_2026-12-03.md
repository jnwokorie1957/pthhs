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
  across editable/generated controllers and both actual portal API adapters,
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
