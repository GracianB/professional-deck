# NEXUS DEMO ENGINE — V1 MEWTWO

Independent, static, dependency-free runtime for synthetic professional demos. English UI; Italian demo title metadata only, not a fully localized UI. Existing VICTINI Italian page and CHARIZARD files are untouched.

## Run locally
From the repository root: `python -m http.server 8765 --bind 127.0.0.1` then open http://127.0.0.1:8765/demo-engine/. No external requests or service credentials. The example is not deployed.

## Codex CHARIZARD integration contract
Import `createDemoEngine` from `demo-engine/core.mjs` and `createDemoDefinitions` from `demo-engine/demos.mjs`. No global state, DOM dependency, or framework in these two modules.

```js
const engine = createDemoEngine(createDemoDefinitions());
const agency = engine.create('agency');
const unsubscribe = agency.subscribe(snapshot => render(snapshot));
agency.dispatch({type:'allocate',id:'atlas',hours:12});
console.log(agency.snapshot().metrics.weeklyServiceCost); // 504 EUR
unsubscribe();
```

API: engine.list() returns metadata; engine.create(id) creates an isolated session. session.snapshot(), dispatch(action), reset(), exportState(), importState(json), subscribe(fn) -> unsubscribe. Invalid transitions throw and do not commit. Imports replay a versioned action log transactionally, never trust imported metric values. Limit: 1,000 actions and 250 KB import. Caller must supply trusted demo definitions; these are code, not user data. Subscribers should be render-only.

### Action contracts
- agency: {type:"allocate", id:"atlas"|"lumen"|"nova", hours: integer}; {type:"capacity",value: integer}; {type:"resolve",id: account id}.
- health: {type:"set-signal",signal:"adoption"|"satisfaction"|"support"|"engagement",value:number}; {type:"set-weight",weights:{adoption:number,satisfaction:number,support:number,engagement:number}}; weights sum to 100.
- marketing: {type:"set-input",field: one of spend,cpa,aov,marginPct,incrementalPct,otherRevenue,otherSpend,newCustomerPct,value:number}. All bounds in demos.mjs.

Each model supplies initial(), validate(), reduce(), metrics(), metadata, assumptions and action names. All results and fixture entities are synthetic. New definitions can be registered without changing the engine. Demo 01–03 implemented; demos 04–12 not yet implemented. No Omar-specific requirements assumed.

## Models
Agency: weekly capacity and costs versus monthly recurring revenue, no mixing of periods. Incident closure reduces required hours by four (synthetic assumption).
Health: weighted score, bands and weighted gap recommendations; not a churn probability or generative AI.
Marketing: linear scenario, expected orders, ROAS, paid channel CAC, MER, incremental contribution and break-even ROAS. Other revenue must exclude the modeled attributed revenue; other spend excludes modeled channel spend. Margin and incrementality are explicit assumptions; no causal claim. Null means metric not applicable.

## Verification
- `node demo-engine/test.mjs` (38 deterministic checks; exact core and demo blobs executed together in a JS isolate, 38/38 PASS on 2026-12-10; see EVIDENCE.md).
- With repository dependencies and Chromium installed: `npx playwright test --config=demo-engine/playwright.config.mjs`. Three browser cases authored, NOT RUN in this session. Existing repository quality scripts unchanged.
- Manual: keyboard navigation, focus, mobile overflow, color contrast, local save/import/export, theme, invalid input and reset. Browser/assistive technology verification pending.

## Rollback
CHARIZARD may copy only core.mjs and demos.mjs at a reviewed commit into an adapter branch, or link the isolated page. Do not copy the demo over automation-playground.html. Remove the added adapter import and demo link to revert; independent namespace mewtwo-demo-v1: for localStorage. No migration of existing state, no production data, no deployments. Keep PR in draft until review and browser validation.
