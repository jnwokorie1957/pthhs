# Raw actual-hour field labels — December 3, 2026 UTC

The shared formatter appended `h` to numeric-looking `ActualHours` and
`ActualHoursRounded` strings. Non-numeric strings did not receive that suffix.
That display inferred an hour unit from the spelling even though the existing
vendor/source interpretation gate remains open. An anonymous public asset read
matches the current generated formatter at source `e41aea6`; no patient record
or authenticated source response was needed to reproduce this display defect.

The formatter now preserves every supplied string and labels its units
unverified. For example, synthetic `04.50` remains `04.50`, followed by
`HHA (units unverified)`. It does not become a duration, rounded value or clock
calculation. Explicit zero, source-empty, absent and unread states stay distinct.
Preview and Review use the same formatter for both independent source fields.

## Exact source and interpretation boundary

The approved operational read is `GetVisitInfoV3`; the captured schema result
path is `GetVisitInfoV3Result/VisitInfo`. Its independently optional `s:string`
fields `ActualHours` and `ActualHoursRounded` map to `actualHours` and
`actualHoursRounded` in the visit preview, and to the identically named keys in
Review's `rawDurations`. No parser, DTO, projection, read setting or stored value
changes. Source strings are neither parsed nor converted by this correction.

The latest public schema receipt remains December 2, byte-identical to
November 25. It is not a new protected read or an accepted unit/format contract.
See the [public WSDL](https://cloud.hhaexchange.com/Integration/ENT/V1.8/ws.asmx?WSDL)
and the cumulative [live-data checklist](PRIMETIME_LIVE_DATA_CHECKLIST.txt).
The schema's separate `ScheduleDuration/ScheduleDurationHours` and
`ScheduleDuration/ScheduleDurationMinutes` integer components retain their
schedule-only hour/minute labels. The independently labelled written-clock span
also retains its existing bounds and offset checks. Neither fills an actual-hour
field or establishes worked, paid, payable, billable or verified status.

## Validation and remaining acceptance

Eight focused assertions fail against the prior source/generated formatter.
All 317 focused formatter, Preview and Review tests pass after correction.
Synthetic coverage includes zero/leading zeroes, decimal, clock-like, signed,
exponent, comma and whitespace strings; independent rounded values; missing and
empty fields; unchanged schedule labels; separate clock spans and no source write.
The generated Primetime entry references the regenerated formatter shared by
Preview and Review. The workforce entry does not load this helper and is unchanged.

All 833 root tests across 47 files, deterministic assets, unchanged performance
checks and the repository audit pass. Generated HTML changes only the formatter
version to `3c46855e4fa3`. Backend and release-control source are unchanged;
the normal PR quality and exact main-push receipts are recorded below.
The January 1, 2027 America/Chicago shared publication hold and separate module
approvals remain in force. Green checks with skipped deployment jobs establish
staging only. After permitted publication, verify exact served formatter bytes
and synthetic Preview/Review labels before claiming production acceptance.

No October 23/24/current-office-day protected comparison or new record-level
failure/empty/pending/scope/quota classification is claimed. The original October
24 screenshot visit remains resolved by the independent October 31 reread.
The normal URL-verifiable authorized browser/session prerequisite remains; its
policy stop was not retried or bypassed. Vendor/owner work still requires the
supported actual-hour format, units, rounding/adjustments and readback contract,
plus separate original-event/visit/history evidence, CSM/private XML and held-visit
decisions. No communication, source change or broader permission is authorized.

## Staged release evidence

[PR81](https://github.com/jnwokorie1957/pthhs/pull/81) is merged as
`6aa2f519c39e4836093dd436557eacc1aadebb80`. Both normal
[quality jobs47167831741](https://github.com/jnwokorie1957/pthhs/actions/runs/47167831741)
pass at reviewed head `140d4debd9b058e312b3c072e0a59b82afa1b6ea`.
The normal [main push47168149865](https://github.com/jnwokorie1957/pthhs/actions/runs/47168149865)
verifies full scope at that exact merge in job144473838361; backend, Hosting and
analytics deployment jobs all skip. No release control, classifier, date, runner,
permission or backend source changed, and no deployment was dispatched.

After the push, at17:57:44 UTC, the public Primetime shell and its referenced
formatter return200. The formatter still matches the preceding source, rather
than this staged fix. Page/header noindex and no-cache, and anonymous session
401/no-store/noindex, pass. A local probe initially assumed quoted attributes;
an HTMLParser recheck confirms the existing unquoted robots declaration. That
checker correction is not a website defect. No authenticated/source/native
acceptance or new time recovery is inferred. Production label acceptance remains
pending after permitted publication and restored normal authorized browser access.
