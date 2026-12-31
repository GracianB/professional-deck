# V1 MEWTWO evidence — 2026-12-10

Read-back source blobs:
- core.mjs: 8bf01f9dcfc884fe10881f2a960bf34432ae1fe1
- demos.mjs: b9c0022414693b5620f892a3596fc76ec5ea7609

The exact module function bodies were retrieved via GitHub and executed with the 38 test assertions in a JS isolate. Result: 38 PASS, 0 FAIL. Native Node module loading and browser tests were not run in this session; the local container has Node v22 but cannot resolve GitHub's raw host. Browser acceptance suite authored separately, not marked PASS.

| Scenario | Initial | Action | Observed |
|---|---|---|---|
| Agency | 39 weekly demand, 32 capacity | allocate Atlas 12 | 12 allocated, 20 available, 27 uncovered, EUR 504 weekly cost |
| Health | 52.75 | adoption 45 -> 95 | 72.75 |
| Marketing | EUR 6000 spend, CPA 30 | spend 3000 | 100 expected orders, EUR 11000 attributed revenue, EUR 465 incremental contribution |

Negative tests: oversubscription, invalid weights, zero CPA, unknown and prototype signals, incompatible import, transactional replay, oversized input, observer failure, session isolation. See test.mjs.

Not tested: browser behavior, responsive rendering, accessibility conformance, performance budgets, repository-wide CI, live deployment, integration with CHARIZARD. No screenshots claimed. No external API or personal data used.
