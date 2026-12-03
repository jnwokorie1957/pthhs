# Public article delivery and release readiness

Reviewed November 26, 2026 UTC against source
`121860d2b67720c296f1b45a85ac5a08fa03821a`. This is a bounded delivery and
release-evidence review, not a fresh Search Console report or a deployment.

This unfinished receipt was preserved on December 1. Every response and workflow
observation below retains its November 26 date; current release readiness follows
the [release policy](../releases/STAFF_RELEASE_POLICY.md) and newer evidence.

## Current public responses

At **06:27:15 UTC**, homepage, About, robots.txt and the canonical sitemap match
the earlier verified marketing source. Homepage and About have their self
canonicals, one H1, descriptions, parseable JSON-LD and no noindex. The sitemap has
36 HTTPS apex URLs and excludes the private application routes.

The laundry guide at that check, and four more pages at **06:29:45 UTC**, match
the exact article files in `1df1879901ac943fe6a889d621b6e81c495aa7b6`:

| Article | Current body and metadata |
| --- | --- |
| [Laundry help](https://pthhs.net/articles/helping-with-laundry-without-losing-track-of-clothes) | Exact source; self canonical, one H1, description, parseable JSON-LD; indexable |
| [Family disagreement](https://pthhs.net/articles/family-disagreement-help-at-home) | Same checks pass |
| [Inquiry form recovery](https://pthhs.net/articles/home-care-inquiry-form-recovery) | Same checks pass |
| [Holiday schedule](https://pthhs.net/articles/planning-holiday-week-home-care-schedule) | Same checks pass |
| [Different caregiver](https://pthhs.net/articles/preparing-for-different-home-care-caregiver) | Same checks pass |

These observations establish the served files at the stated times. They do not
date publication, identify the publishing mechanism, prove Google's current
indexed copy or establish delivery of a complete Git tree, Functions or analytics.
The initial laundry comparison used an older production basis; its exact match
to the later article source resolves that comparison without a website defect.
The local URL-boundary checker was also corrected after a filesystem-predicate
argument error; that error was in the checker.

Primetime still has page/header noindex and no-cache; the anonymous session
response is 401 with no-store/noindex. The workforce alias redirects to
`/workforce`, whose noindex/no-store and strict script policy pass. Its HTML was
not compared with the staged portal bundle. No authenticated record was read.

## Release evidence and required operator review

The article's [normal push45760538574](https://github.com/jnwokorie1957/pthhs/actions/runs/45760538574)
verifies Hosting scope at `1df1879`, but all three deployment jobs skip. It is
not the deployment receipt for the observed public files. PR74's later quality
checks and full-scope push likewise establish staged validation, with deployment
jobs skipped. The generated public-content register now matches existing article
text; its four context-cell refresh preserves all 871 classifications/rationales.

The latest rehearsal inspected here is
[45764817629](https://github.com/jnwokorie1957/pthhs/actions/runs/45764817629)
at `d12de2709f22a6f77d3fa2bd16ce82e98d8a4622`. It fails in `scheduledPlan` with
the mixed article/non-marketing review assertion. This is a dated failure before
PR74; it is not a current successful rehearsal or a production deployment.
Isolated control-push proofs do not close this launch-readiness item.

Precise next operator action: reconcile independently delivered components,
the observed public article files and pending article/application deltas through
the existing reviewed release/recovery workflow. Retain exact-source, inventory,
classifier, date and module checks. Then run the no-deployment rehearsal against
the current launch candidate and record its SHA/result. The January 1, 2027
Central hold and separate later-module approvals remain. No release was
dispatched, control changed or permission granted during this review.

## Search, claims and current primary guidance

Search Console evidence remains the separately dated
[November 19 receipt](2026-11-19-laundry-indexing-and-search-evidence.md).
The guide's stored indexed result, About's discovered/not-crawled result and
November 9–15 versus November 2–8 totals are not current November 26 results.
A read-only window inventory found no Search Console-named Chrome window; this
does not establish background-tab or sign-in state. No input retry, URL test,
indexing request, sitemap submission or paid-connector retry was made.

Rechecked November 26: Google requires crawlable noindex directives, accurate
significant-change sitemap dates, and structured data representing visible,
non-misleading content. Those rules support preserving the current private
protections and actual dates; the observed metadata supplies no new rewrite or
schema defect to fix. No ranking, traffic, lead or field-performance effect is
inferred from delivery checks.

- [Google noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
- [Google sitemap dates](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google structured-data quality](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)

Approved PAS facts, payer display authorization and claim-release requirements
remain unchanged. Actual availability/useful local content, directory approvals,
normal authorized Search Console access and comparable settled query/page/device
evidence remain owner dependencies. No business claim or human decision was
added. Native accessibility, current field performance and authenticated source
acceptance were not tested here.

Local nonsensitive receipts: `primetime-seo-delivery-20261126-0623.json` and
`primetime-seo-article-delivery-20261126-0623.json` in owner outputs. No runtime
change or deployment is justified by this bounded review; documentation needs
repository/link/diff validation.
