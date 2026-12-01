# Contact search response context

Older contact reads could replace a newer search, append an old page to a
different query, or overwrite current status with an old read error. The global
session/view guard already handled sign-out and navigation, but consecutive
searches within the same Contacts view shared that context. This was reproduced
with synthetic read responses; no real contact or sending action was used.

The contact-list reader now versions each request and checks that version before
accepting a result or reporting a read error. Starting a newer read supersedes
earlier results and failures. Existing view/session invalidation also invalidates
contact reads. Current errors still reach the status display. The same reader
is used by contact and recipient-list pagination; its API paths and permissions
are unchanged.

Validation:

- Six regressions fail before the fix across editable and generated controllers:
  old search replacement, old-page append and old-error status replacement.
- All eight focused cases pass after the fix, including the two preserved
  sign-out cases and current-error assertions. Every mocked API call is GET-only.
- All 790 root tests across 47 discovered test files pass. The cases are imported
  by the existing asset test suite; no CI runner or release-control file changes.
- Primetime/workforce asset consistency and existing performance limits pass.
  The generated communications version is `63c3c405bc05` in both portal entries.
  No allowance is increased. The contact-view diff changes no backend files or
  dependency manifests; the separate audit repair is recorded below.

The source base is `bbfa5ccc6b1f7386fd916324ecda494d988fd425`, preserving the
communications implementation and dated SEO receipt. Before application edits,
the isolated control push [46225743350](https://github.com/jnwokorie1957/pthhs/actions/runs/46225743350)
was verified at `02015a7`: scope step success with mode `none`, and all three
deployment jobs skipped. This proves rollout isolation, not launch readiness.

Existing recent-login, office scope, purpose grants, live-mode, staff release,
outgoing-delivery and opt-out controls remain. No provider call, source record,
draft, delivery setting, clinical/financial decision or communication is changed.
No real private source read or patient/PT/clinical linkage is established.

This is staged software under the January 1, 2027 Central publication hold.
After permitted publication and communications access approval, verify the exact
served controller and repeat synthetic old/new search, pagination, current-error
and session-clear cases in an approved test context. Authenticated production
acceptance remains pending; no malformed or delayed real source record is needed.

## Staged merge evidence

[PR75](https://github.com/jnwokorie1957/pthhs/pull/75) is merged as
`305964ff852bf06e9b72d76a51ece18f7d50a0a5`. The initial backend check stopped on
existing lockfile advisories; [PR76](https://github.com/jnwokorie1957/pthhs/pull/76)
repairs those separately. After updating the branch to that baseline, both
[final quality jobs](https://github.com/jnwokorie1957/pthhs/actions/runs/46746368798)
pass. The normal [main push](https://github.com/jnwokorie1957/pthhs/actions/runs/46746725544)
verifies full scope at the merged source; backend, Hosting and analytics deploy
jobs all skip under the publication hold. No deployed or authenticated role
acceptance is claimed. Current source/read/interpretation and sending controls
remain separate from this UI correction.
