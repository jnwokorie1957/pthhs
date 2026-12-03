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
