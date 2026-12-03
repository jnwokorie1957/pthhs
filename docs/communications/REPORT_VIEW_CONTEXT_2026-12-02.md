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
- TypeScript and all 1,116 backend tests also pass locally. Backend source is
  unchanged; local results do not replace the normal two-job CI requirement.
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

## December 2 review and external CI blocker (historical)

[PR78](https://github.com/jnwokorie1957/pthhs/pull/78) contains the implementation
at `d73064272203cd2fb318c9fd54908ffc03926251` plus this evidence update. At that checkpoint the PR was
unmerged. At 16:38 UTC no pull-request or manual quality run had registered for
that application source. A single normal `quality.yml` dispatch was accepted
with HTTP 204 at 16:37 UTC for the verified branch; no release workflow was
requested and no run or successful check is inferred from that response.

GitHub's [December 2 Actions/Webhooks incident](https://www.githubstatus.com/incidents/121bhnw0ptrb)
started at 16:26 UTC. Its 16:34 update reports Actions partial outage and Webhooks
degraded performance, including workflow delays. This overlaps the absent PR
runs; the exact repository-specific cause is not independently established.
The workflow itself is active. The connector has no dispatch operation, so the
single quality-only dispatch used the existing noninteractive Git credential;
no credential, raw response or private record was logged or committed. Normal
browser navigation to the workflow was not verified and no UI workflow control
was activated.

Next developer action after GitHub recovery: inspect queued PR/manual runs and
their exact source SHAs, require both Repository quality jobs to pass for the
current PR head, and inspect any failure before retrying. Do not repeatedly
dispatch, merge based on local results, or bypass the quality gate. Then use the
normal merge/main-push scope verification and verify all publication jobs remain
held. Main-push scope and authenticated production acceptance are still pending;
no new owner policy or immediate operational decision is needed.

Public delivery at 16:33 UTC: /primetime is 200 with page/header noindex and
no-cache; the unauthenticated session endpoint is 401 with no-store/noindex.
The served shell has no communications.js reference and that asset is 404.
This is an unpublished module, not a broken referenced production asset or
production acceptance. The January hold remains unchanged.


## December 3 staged merge evidence

[PR78](https://github.com/jnwokorie1957/pthhs/pull/78) is merged as
`20a7aadf3207679ac6702419edd6fc46e747cfd9`. Both jobs in the delayed normal
[quality run46929514256](https://github.com/jnwokorie1957/pthhs/actions/runs/46929514256)
pass at final head `c09c32d01ae0a5ae9316cb1a2a3e102635ab05d6`. No further
manual dispatch was needed. The [main push47132557323](https://github.com/jnwokorie1957/pthhs/actions/runs/47132557323)
verifies full scope at the exact merge; all three deployments skip under the
publication hold. The earlier absent-CI blocker is cleared for this PR.

All806 root tests pass after integrating newer public article/source work, with
all ten concurrent changed files and the print study preserved. Direct output
verification then found a separate eight-attribute performance gap in the new
articles; [PR79](https://github.com/jnwokorie1957/pthhs/pull/79) repairs their
canonical output and register. It passes normal CI/scope with all deploys skipped.
The report guard and 22 private artifacts remain unchanged by that repair.

December3 15:04 UTC public checks retain Primetime noindex/cache/session
protections; its shell does not reference communications.js and the asset is404.
This confirms the module remains unpublished, not authenticated acceptance.
The separate temporary-print-copy defect remains open. After permitted
publication/module approval, verify exact served source and approved synthetic
role/read cases. No HHA/provider action, real build/send, source record or stored
report history changed during this reconciliation.
