# Weekly report navigation context

Delayed report reads could replace a newer selection, append an old row page
after Back to reports, or append a report-list page inside the selected report.
An older failure could also replace the current status. A report build already
in progress could continue requesting pages after the user selected another
report. These cases were reproduced with synthetic responses in both controllers.

Report list, row and build requests now share a versioned view context. A newer
selection supersedes earlier results and errors. Session/view invalidation also
clears that context. Current errors remain visible. Build continuations check
the context before and after each request, retaining the existing twelve-page
bound. Leaving a build stops additional page requests; an already submitted
server request can still finish and save its existing progress. This does not
cancel, delete, rebuild or rewrite stored reports.

Validation on December 2, 2026:

- Ten regressions fail before the fix across editable and generated controllers.
- All 24 controller cases pass after the fix, including current pagination,
  uninterrupted build completion, date labels, contact guards and session clear.
  Reads are GET-only except two explicitly enabled synthetic build scenarios;
  those permit only an empty-body advance for one fictional report.
- All 806 root tests across 47 discovered files pass. The existing asset suite
  imports these cases; no runner or release-control changes are needed.
- Asset consistency, performance limits and repository audit pass. Both portal
  entries reference communications version `4558192a3b18`.
- No backend, dependency, API path, permission, source mapping or sending control
  changes. No real report build, private API read, provider action or message.

The base is `37448eb786f163a565488eff6ceee85316ce0953`. Before edits, isolated
control [push 46225743350](https://github.com/jnwokorie1957/pthhs/actions/runs/46225743350)
was rechecked: exact source `02015a7e525004db9af8f327614415c8d3623a5f`, scope
`none`, successful scope step, all three deployment jobs skipped.

This is staged software subject to the January 1, 2027 America/Chicago shared
publication hold and separate communications approval. After permitted
publication, verify the exact served controller and repeat newest-selection,
Back/paging, current versus superseded error and sign-out cases with approved
test reports. Build continuation is covered synthetically; this work does not
authorize a real report build. Patient/PT/source-record connections, HHA time
recovery and clinical/financial interpretation remain separate dependencies.

Normal PR quality and main-push scope evidence will be appended after review.
No production acceptance is claimed by local tests or skipped deployment jobs.
