# Client change report date provenance

A source change stored both service-start and discharge strings, but the client
mapper passed the service-start value as every event's effective date. A
discharged or inactive change could therefore display an old admission date in
the office report. Reports selected events by observation time while displaying
that unrelated date.

The mapper now leaves client-event effective dates unknown. It does not swap in
DischargeDate: its patient/contract meaning and date encoding still require the
existing protected source review. Status mappings, event categories, source
hashes, baseline/resume and duplicate handling keep their existing behavior.

New change-report rows display the office-local observation day and retain the
original observation timestamp. They explicitly identify the observation basis
and unknown effective date. Selection remains `[from, to)` in office time; the
report is not a patient census or an effective-date report. Mail, delivery and
birthday sections retain their separate build-time meaning.

Old source events and completed report rows remain stored unchanged. The UI
labels legacy report dates as unvalidated. A new report can safely summarize
older events by their observation timestamp, but requesting an already completed
period does not silently rebuild it. Any historical correction/rebuild needs a
separately reviewed plan preserving the original record and version history.

The exact source projection remains `GetPatientChangesV2Info/ServiceStartDate`
and `/DischargeDate`, independent optional strings. No endpoint, source record,
permission, provider setting, recipient preference or operational decision is
changed. No message or HHA request was made to test the correction. This feature
does not establish a clinical admission/discharge, source visit verification,
worked/paid/billable hours or patient/PT document access.

Validation on December 2, 2026 UTC:

- Four backend regressions fail before the correction, covering distinct,
  missing/malformed dates, inactive/ordinary/new-client observations and report
  selection/display. The fifth case preserves completed legacy records.
- Two more regressions fail against editable/generated controllers before the
  display correction; both now distinguish observations, unknown effective dates
  and legacy history. Mock view calls assert GET-only access.
- All 12 focused source/report tests and ten controller cases pass. A 25-hour
  Central daylight-saving period tests both included/excluded midnight edges;
  original events, counts and repeat-change deduplication remain intact.
- TypeScript, all 1,116 backend tests and all 792 root tests across 47 files pass.
  Generated assets and performance checks pass with existing allowances. Both
  portal entries reference communications version `4b946c435eb2`.

The previously isolated control proof
[46225743350](https://github.com/jnwokorie1957/pthhs/actions/runs/46225743350)
was checked before application edits: exact source `02015a7` verifies scope none
with all three deployment jobs skipped. This change touches no release controls.
PR77 is merged as `b64729997facbad3a90fb04e6627528b807bc823`. Both jobs in
[final quality46790397560](https://github.com/jnwokorie1957/pthhs/actions/runs/46790397560)
succeed. [Normal push46790572882](https://github.com/jnwokorie1957/pthhs/actions/runs/46790572882)
verifies full scope at that exact source; all three deployment jobs skip. The
January 1, 2027 Central publication hold and separate module/access acceptance
remain; local tests are not production or authenticated source acceptance.

At 01:51:30 UTC the public Primetime shell retains noindex/no-cache and its
anonymous session returns 401/no-store/noindex. The communications asset returns
404 and the current shell does not reference it; this staged module remains
unpublished. These public boundary checks do not accept the fix in production.

After permitted delivery, verify exact served source with approved synthetic
new/legacy report examples and the office boundary labels. Keep current source
date interpretation and any historical correction plan open until the existing
owner/vendor evidence is reviewed. Do not alter HHA dates or send a report for
acceptance testing.
