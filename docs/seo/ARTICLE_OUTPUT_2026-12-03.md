# December 3 article output repair

The two articles introduced by `535ada9`, `dd94bf6` and `d09823b` retained
intermediate HTML. At merged source `20a7aad`, the performance check reports
eight missing/incorrect logo dimension, decoding and eager-loading attributes.
Their new text occurrences were also absent from the generated register.

Run the existing marketing generation sequence with UTF-8 and commit its two
final article files plus the generated sensitive-term register. The normal
pipeline also adds the existing map link to the unchanged footer address and
minifies/version-tags the output. Approved visible text, bylines, publication
dates, canonicals and JSON-LD remain unchanged. No article source, author/date
decision, business claim, payer evidence or release control changes.

Validation:

- The original performance check fails with eight findings; regenerated output
  passes across 143 pages, including 310 image-dimension checks.
- All 28 existing article tests pass. Canonical metadata, sitemap, navigation,
  accessibility, insurance, Batch A/B and frontend-control checks pass.
- All 871 existing register occurrences retain classification, rationale and
  context; nine occurrences from the two new pages use the unchanged generator
  rules. Existing index text-node offsets are refreshed. No review rule changes.
- Hash checks retain all 22 private portal/retired-entry files byte for byte.
- The merged baseline's 806 root tests pass. No backend or executable source
  changes are introduced by this output-only repair.

The first local standalone performance invocation lacked the temporary manifest
created by an earlier pipeline step. An initial Windows generation attempt also
used the platform text encoding. Neither is claimed as a successful full build;
those local outputs were discarded, then the canonical generator sequence was
completed with UTF-8 and the normal output verifiers passed.

Normal PR quality and main-push scope evidence remain required. The January 1,
2027 America/Chicago publication hold and separate private-module acceptance
remain intact. Regenerated files and green checks do not establish production
delivery. This repair makes no patient/PT/source-record or HHA-time connection.


## Staged release evidence

[PR79](https://github.com/jnwokorie1957/pthhs/pull/79) is merged as
`16ebb91e0db6862a4f26ffe83ad013a377d1ac46`. Both
[quality jobs47133985552](https://github.com/jnwokorie1957/pthhs/actions/runs/47133985552)
pass at head `72613a8b66e9caacc52e515616a222e9dcde4b6e`. The normal
[main push47134353864](https://github.com/jnwokorie1957/pthhs/actions/runs/47134353864)
verifies full scope at the exact merge and skips backend, Hosting and analytics.
No publication was performed by this repair.

At15:04 UTC both public article URLs return200 with their expected titles and
canonicals. The license page exactly matches the intermediate prior source;
the grocery page matches neither that prior nor this repaired candidate's bytes.
Neither matches this repair. These are bounded delivery observations, not an
assumption that every route is frozen or a new publication/whole-site receipt.
Use the permitted release workflow before claiming delivery of this output.
