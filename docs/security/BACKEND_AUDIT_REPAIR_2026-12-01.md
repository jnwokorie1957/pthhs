# Backend audit gate repair

PR75's site check passed, but its backend job stopped at the existing
`npm audit --audit-level=high` step before type checking. The locked cross-spawn
and websocket-driver dependency chains had critical advisories. This repair is
separate from the contact-view change and preserves the audit threshold.

Only these transitive lock entries change:

| Package | Before | After |
| --- | --- | --- |
| cross-spawn | 7.0.6 | 7.1.2 |
| websocket-driver | 0.7.5 | 0.8.3 |
| websocket-extensions | 0.1.4 | 0.3.0 |

The update targets cross-spawn and websocket-driver within the existing declared
ranges; the driver requires the newer extension library. Direct dependencies,
the XML parser, application source, overrides and release controls do not change.
No force update is used. The cross-spawn project continues security fixes on its
7.x line; this does not adopt its 8.x API changes.
[Maintainer release notes](https://github.com/moxystudio/node-cross-spawn/releases).

Current primary advisory references, checked December 1:

- [Windows process-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
- [WebSocket handshake advisory](https://github.com/advisories/GHSA-c4gv-fww2-jp3r)
- [WebSocket message parsing advisory](https://github.com/advisories/GHSA-v36f-rjg3-3v46)
- [WebSocket frame buffering advisory](https://github.com/advisories/GHSA-7487-9gcw-9w8w)

A clean install in an independent worktree, TypeScript and all 1,088 backend tests
pass. The audit reports zero high/critical findings; one low and four moderate
findings remain, so this is not a zero-findings claim. Existing parser/glob-chain
maintenance remains separate. No new tests merely pin dependency versions.

The isolated worktree has its own installed backend dependencies; the shared
node_modules junction used by other checkouts is untouched. npm 11.6.4 was run
from an owner-output tooling directory after verifying the official registry
tarball integrity; no global tool or system setting was changed.

No HHA/source record, credential, IAM grant, clinical/financial interpretation,
provider configuration or communication is changed. This remains staged under
the January 1, 2027 Central publication hold. A successful CI audit is not proof
of what is installed in production. The normal release/component verification
and applicable authenticated acceptance remain required after permitted delivery.

[PR76](https://github.com/jnwokorie1957/pthhs/pull/76) is merged as
`771f9d4f46e1a15c6c448076640a396becd2bdc4`. Both
[quality jobs](https://github.com/jnwokorie1957/pthhs/actions/runs/46745942538)
pass. The normal [main push](https://github.com/jnwokorie1957/pthhs/actions/runs/46746188954)
verifies full scope at that source, with all three deploy jobs skipped under the
date hold. This is staged dependency evidence, not a production audit receipt.
