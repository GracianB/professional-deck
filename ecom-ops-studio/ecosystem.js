import { SAMPLE_OPPORTUNITIES, scoreOpportunity } from "./domain/opportunity.js";
import { calculateUnitEconomics, compareSpendScenarios } from "./domain/economics.js";
import { INCIDENT_PLANS, detectIncident } from "./domain/incidents.js";
import { buildExecutiveReport } from "./domain/report.js";
import { createSyntheticFinderAdapter, createDraftOnlyOutreachAdapter } from "./adapters.js";

const MODULES = [
  ["discovery", "Prospect Discovery"], ["enrichment", "Lead Enrichment"], ["scoring", "Lead Scoring"],
  ["outreach", "Outreach Studio"], ["pipeline", "Sales Pipeline"], ["conversion", "Client Conversion"],
  ["onboarding", "Smart Onboarding"], ["intelligence", "Customer Intelligence"], ["operations", "Agency Operations"],
  ["growth", "Growth Intelligence"], ["reporting", "Executive Reporting"], ["nexus", "NEXUS Control Center"],
];
const DAY = [
  ["discovery", "09:00", "Find and prioritize an opportunity", "Rank a synthetic lead using fit, intent, evidence and access."],
  ["intelligence", "09:45", "Prioritize the client book", "Pick the account that needs a person first, using visible health signals."],
  ["incidents", "10:30", "Resolve a measurement incident", "Review evidence, assign an owner and record a simulated resolution."],
  ["operations", "11:30", "Approve a safe automation", "Review the trigger and action; approval records a local proposal only."],
  ["growth", "13:30", "Analyze contribution", "Compare spend choices against the same revenue and margin assumptions."],
  ["outreach", "14:30", "Prepare a personal note", "Draft a fact-led message for review. It cannot be sent here."],
  ["pipeline", "15:15", "Make the next-step decision", "Advance the qualified lead to a simulated discovery meeting."],
  ["reporting", "16:30", "Close the day with a brief", "Generate an executive summary from today's shared state."],
];
const money = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const finderAdapter = createSyntheticFinderAdapter();
const outreachAdapter = createDraftOnlyOutreachAdapter();
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const defaults = () => ({
  activeModule: "discovery", dayMode: false, dayIndex: 0, dayDone: [],
  dayChoices: { leadId: SAMPLE_OPPORTUNITIES[0].id, accountName: "Forma Studio", incident: "resolve", incidentEvidence: 65, automation: "approve", growth: "hold", pipeline: "meeting", draft: "" },
  dayNotice: "",
  leads: finderAdapter.discover().map((x, i) => ({ ...x, signals: [{ fit: 4, intent: 4, evidence: 3, access: 3 }, { fit: 4, intent: 3, evidence: 4, access: 3 }, { fit: 3, intent: 4, evidence: 3, access: 4 }][i], enriched: false, enrichment: null, score: null, draft: "", draftStatus: "", draftReviewed: false, pipeline: "New", onboarding: "" })),
  leadId: SAMPLE_OPPORTUNITIES[0].id,
  accounts: [], selectedAccount: "Forma Studio", incidentReviewed: [], workflow: { proposed: false, approved: false },
  incidentEvidence: 65,
  economics: { spend: 25000, revenue: 85500, grossMargin: .54, agencyFee: 3500 }, growthChoice: "hold", report: "", decisions: [],
});

/** Host adapter boundary: pure controller + injected host-owned accounts/callbacks.
 * NEXUS host adapters can call getSnapshot/subscribe without assuming a host API.
 */
export function createBoostWorkspace({ root, portfolio, onPortfolioChange = () => {}, emit = () => {} }) {
  const state = defaults();
  const initialPortfolio = portfolio.map((x) => structuredClone(x));
  const notify = (event, detail = {}) => emit(event, detail);
  const lead = () => state.leads.find((x) => x.id === state.leadId);
  const account = () => state.accounts.find((x) => x.id === state.selectedAccount || x.name === state.selectedAccount)
    || portfolio.find((x) => x.id === state.selectedAccount || x.name === state.selectedAccount)
    || state.accounts[0]
    || portfolio[0];
  const economics = () => calculateUnitEconomics(state.economics);
  const review = (leadItem) => { leadItem.enriched = true; leadItem.score = scoreOpportunity(leadItem.signals); };
  const activeIncident = () => {
    const c = account();
    return c ? detectIncident({ trackingCoverage: c.tracking ?? (c.health < 50 ? 88 : 95), freshness: c.freshness || "current", contribution: c.contribution ?? 0 }) : null;
  };
  const change = () => { onPortfolioChange(); render(); };
  const event = (name, detail) => notify(name, detail);
  const open = (id) => { state.activeModule = id; state.dayMode = false; render(); };
  const completeDayTask = (index) => {
    if (state.dayDone.includes(index)) return;
    state.dayNotice = "";
    state.leadId = state.dayChoices.leadId;
    const leadItem = lead();
    if (index === 0) {
      review(leadItem);
      leadItem.pipeline = "Qualified";
      const status = `${leadItem.name} · ${leadItem.score.score}/100 · ${leadItem.score.band}`;
      state.decisions.push({ event: "day-opportunity-prioritized", status });
      event("day-opportunity-prioritized", { id: leadItem.id, scoreBand: leadItem.score.band });
    }
    if (index === 1) {
      const chosen = portfolio.find((x) => x.name === state.dayChoices.accountName) || portfolio.slice().sort((a,b)=>a.health-b.health)[0];
      if (chosen) {
        state.selectedAccount = chosen.name;
        const status = `${chosen.name} · health ${chosen.health}/100`;
        state.decisions.push({ event: "day-client-prioritized", status });
        event("day-client-prioritized", { status: chosen.health < 50 ? "risk" : chosen.health < 70 ? "watch" : "healthy" });
      }
    }
    if (index === 2) {
      const c = account();
      if (c && state.dayChoices.incident === "resolve" && state.dayChoices.incidentEvidence >= 50) {
        c.health = Math.min(100, c.health + 12);
        c.items = Math.max(0, c.items - 1);
        c.tracking = 92;
        state.incidentReviewed.push(c.name);
        const status = `${c.name} · resolution recorded · health ${c.health}/100`;
        state.decisions.push({ event: "incident-plan-reviewed", status });
        event("incident-plan-reviewed", { status: "resolved-simulation" });
      } else {
        const status = `${c?.name || "Selected client"} · hold and gather more evidence`;
        state.decisions.push({ event: "incident-held", status });
        event("incident-plan-reviewed", { status: "held-for-evidence" });
      }
    }
    if (index === 3) {
      state.workflow.proposed = true;
      state.workflow.approved = state.dayChoices.automation === "approve";
      state.workflow.action = "Create a measurement triage task with evidence attached";
      const status = state.workflow.approved ? "Approved in simulation · no external action" : "Rejected in simulation · no external action";
      state.decisions.push({ event: "workflow-proposal-reviewed", status });
      event("workflow-proposal-reviewed", { status: state.workflow.approved ? "approved-simulation" : "rejected-simulation" });
    }
    if (index === 4) {
      state.growthChoice = ({ defend: "Defend margin · −15% spend scenario", hold: "Hold current spend", test: "Test growth · +20% spend scenario" })[state.dayChoices.growth];
      state.decisions.push({ event: "growth-scenario-reviewed", status: state.growthChoice });
      event("growth-scenario-reviewed", { action: state.dayChoices.growth });
    }
    if (index === 5) {
      const editor = root.querySelector("[data-day-draft]");
      const reviewed = root.querySelector("[data-day-draft-reviewed]")?.checked;
      if (!reviewed) { state.dayNotice = "Review the editable draft before recording this step. It will remain unsent."; render(); return; }
      const body = editor?.value.trim() || buildDraft(leadItem);
      const prepared = outreachAdapter.prepare({ opportunity: leadItem, body });
      leadItem.draft = prepared.body;
      leadItem.draftStatus = prepared.status;
      leadItem.draftReviewed = outreachAdapter.review(prepared).reviewed;
      state.decisions.push({ event: "outreach-draft-reviewed", status: `${leadItem.name} · human-reviewed draft · not sent` });
      event("outreach-draft-reviewed", { id: leadItem.id, status: "draft-only" });
    }
    if (index === 6) {
      if (!leadItem.score) review(leadItem);
      leadItem.pipeline = state.dayChoices.pipeline === "meeting" ? "Discovery meeting proposed" : "Qualified";
      const status = `${leadItem.name} · ${leadItem.pipeline}`;
      state.decisions.push({ event: "pipeline-decision-recorded", status });
      event("pipeline-decision-recorded", { id: leadItem.id, status: state.dayChoices.pipeline });
    }
    if (index === 7) {
      state.report = makeReport();
      event("executive-report-generated", { status: "ready" });
    }
    state.dayDone.push(index);
    state.dayIndex = Math.min(DAY.length - 1, index + 1);
    change();
  };
  function buildDraft(x) {
    const n = x.name;
    return `Hi ${n} team,\n\nI noticed your brief is focused on ${x.challenge.toLowerCase()} I would start by aligning the outcome you want to improve with the source data and decision owner, then agree a practical review cadence.\n\nA useful first question: ${x.suggestedQuestion}\n\nIf helpful, I can share a short working session outline for your review.\n\nBest,\nGracián\n\n— Draft for human review. Nothing has been sent.`;
  }
  function makeReport() {
    const x = lead(); const c = account();
    const incidentDecision = state.decisions.find((item) => item.event === "incident-held" || item.event === "incident-plan-reviewed");
    const incidentStatus = incidentDecision?.event === "incident-held"
      ? incidentDecision.status
      : c && state.incidentReviewed.includes(c.name)
        ? `${c.name} response recorded in simulation`
        : activeIncident()?.reason;
    const report = buildExecutiveReport({ opportunity: x, qualification: x.score, outreachStatus: x.draftReviewed ? "Reviewed draft; not sent" : "Draft not reviewed", onboarding: x.onboarding ? { status: x.onboarding, goal: x.goal || "Make contribution visible", measurement: x.metric || "Measurement-source completeness · Analytics owner" } : null, economics: economics(), incident: incidentStatus, automation: state.workflow.proposed ? state.workflow.approved ? "Approved in simulation; no external action" : "Rejected in simulation; no external action" : "No workflow proposal reviewed", generatedAt: "A Day at Boost · reproducible synthetic scenario" });
    const dayDecisions = state.decisions.filter((item) => ["day-opportunity-prioritized", "day-client-prioritized", "incident-plan-reviewed", "incident-held", "workflow-proposal-reviewed", "growth-scenario-reviewed", "outreach-draft-reviewed", "pipeline-decision-recorded"].includes(item.event));
    return `${report}\n\nDAY DECISIONS\n${dayDecisions.map((item) => `- ${item.event}: ${item.status}`).join("\n") || "- No decisions recorded"}\n- Growth direction: ${state.growthChoice || "Not recorded"}`;
  }
  function moduleContent() {
    const x = lead(); const c = account(); const eq = economics(); const scored = x.score || scoreOpportunity(x.signals);
    if (state.dayMode) return dayView();
    const pages = {
      discovery: `<h2>Prospect Discovery</h2><p>Find a fit from a fictional, clearly labelled opportunity set.</p><div class="ecosystem-grid">${state.leads.map(o=>`<button class="lead-choice" data-act="select-lead" data-id="${esc(o.id)}" aria-pressed="${o.id===x.id}"><strong>${esc(o.name)}</strong><small>${esc(o.vertical)} · ${esc(o.market)} · ${esc(o.source)}</small><small>${esc(o.signal)}</small></button>`).join("")}</div><div class="journey-guard">Synthetic scenarios only. No LinkedIn search, profile lookup or scraping is connected.</div><button class="primary-btn" data-act="next" data-target="enrichment">Enrich selected lead →</button>`,
      enrichment: `<h2>Lead Enrichment</h2><p>Validate the synthetic brief and mark what still needs human discovery.</p><div class="panel panel-pad"><strong>${esc(x.name)}</strong><div class="ecosystem-list"><div><b>Market</b><span>${esc(x.market)} · stated in sample brief</span></div><div><b>Need</b><span>${esc(x.challenge)}</span></div><div><b>Source</b><span>${esc(x.source)} · synthetic, not a real contact source</span></div><div><b>Verification</b><span>Company identity, budget, contact, authority and timing remain unverified.</span></div></div></div><button class="primary-btn" data-act="enrich">Run local validation</button> ${x.enriched?'<span class="badge watch">Brief validated · unknowns retained</span>':''} <button class="secondary-btn" data-act="next" data-target="scoring">Continue to scoring →</button>`,
      scoring: `<h2>Lead Scoring</h2><p>Each dimension contributes visibly to a 100-point sample score.</p><div class="ecosystem-grid">${Object.entries(x.signals).map(([k,v])=>`<label class="field"><span>${({fit:"Business fit",intent:"Intent",evidence:"Evidence",access:"Access"})[k]} · ${v}/5 (${({fit:30,intent:30,evidence:25,access:15})[k]}% weight)</span><input type="range" min="0" max="5" value="${v}" data-signal="${k}"></label>`).join("")}</div><div class="journey-score"><span class="score-ring">${scored.score}</span><div><b>${scored.band.toUpperCase()}</b><div class="hint">Rule-based prioritization; not a predictive model.</div></div></div><button class="primary-btn" data-act="score">Save qualification</button> <button class="secondary-btn" data-act="next" data-target="outreach">Open Outreach Studio →</button>`,
      outreach: `<h2>Outreach Studio</h2><p>Personalize around the stated business question. A human must review; sending is unavailable.</p><div class="journey-guard">Draft only · no Gmail, BRÚJULA or external outreach backend connected.</div><button class="primary-btn" data-act="draft">Generate editable draft</button><button class="secondary-btn" data-act="review-draft" ${x.draft?"":"disabled"}>Mark reviewed</button><textarea class="field ecosystem-draft" id="ecosystemDraft" aria-label="Editable outreach draft">${esc(x.draft)}</textarea><span class="badge ${x.draftReviewed?"":"watch"}">${x.draftReviewed?"Human review recorded":"Not reviewed"}</span>`,
      pipeline: `<h2>Sales Pipeline</h2><p>Move the same lead through a transparent state sequence.</p><div class="pipeline-row">${["New","Enriched","Qualified","Discovery meeting proposed","Converted"].map(s=>`<span class="pipeline-chip ${x.pipeline===s?"selected":""} ${["New","Enriched","Qualified","Discovery meeting proposed","Converted"].indexOf(s)<["New","Enriched","Qualified","Discovery meeting proposed","Converted"].indexOf(x.pipeline)?"done":""}">${esc(s)}</span>`).join("")}</div><p><strong>${esc(x.name)}</strong> · ${esc(x.pipeline)}${x.score?` · ${x.score.score}/100 ${esc(x.score.band)}`:" · not yet scored"}</p><button class="secondary-btn" data-act="pipeline-advance" ${x.pipeline==="Converted"?"disabled":""}>Record next step</button> <button class="primary-btn" data-act="convert" ${x.pipeline!=="Discovery meeting proposed"?"disabled":""}>Convert to onboarding</button>`,
      conversion: `<h2>Client Conversion</h2><p>Conversion transfers the selected opportunity into the same shared onboarding queue.</p><div class="panel panel-pad"><strong>${esc(x.name)}</strong><div class="hint">Pipeline: ${esc(x.pipeline)} · score: ${x.score?.score ?? "not assessed"}</div><p>${x.onboarding?`Conversion recorded · onboarding ${esc(x.onboarding)}.`:"Conversion is enabled after a discovery meeting is proposed. It creates a fictional onboarding record, not a real CRM account."}</p><button class="primary-btn" data-act="convert" ${x.pipeline!=="Discovery meeting proposed"?"disabled":""}>Create simulated client</button> <button class="secondary-btn" data-act="next" data-target="onboarding">Go to onboarding queue →</button></div>`,
      onboarding: `<h2>Smart Onboarding</h2><p>Set an outcome, metric, owner and first review before the account enters the portfolio.</p>${state.leads.filter(o=>o.onboarding&&o.onboarding!=="Complete").map(o=>`<div class="panel panel-pad"><strong>${esc(o.name)}</strong><div class="ecosystem-grid"><label class="field">Business outcome<select data-onboard="goal"><option>Make contribution visible</option><option>Improve measurement confidence</option><option>Build a consistent review cadence</option></select></label><label class="field">Success measure<select data-onboard="metric"><option>Measurement-source completeness</option><option>Contribution after media and fee</option><option>Client review actions completed</option></select></label><label class="field">Owner<select data-onboard="owner"><option>Analytics owner</option><option>Account owner</option><option>Paid media lead</option></select></label><label class="field">First review (days)<input data-onboard="days" type="number" min="7" max="90" value="30"></label></div><button class="primary-btn" data-act="finish-onboarding" data-id="${esc(o.id)}">Complete onboarding</button></div>`).join("") || `<div class="callout">No converted prospects waiting. Convert a qualified opportunity to create the onboarding record.</div>`}<div class="hint">${state.accounts.length} completed fictional onboarding record(s) now in the shared book.</div>`,
      intelligence: `<h2>Customer Intelligence</h2><p>Prioritize accounts with visible operating signals, then record a response.</p><div class="ecosystem-list">${portfolio.map(a=>`<button class="account-card" data-act="select-account" data-id="${esc(a.name)}"><strong>${esc(a.name)}</strong><span>Health ${a.health}/100 · ${a.health<50?"At risk":a.health<70?"Watch":"Healthy"}</span><small>${esc(a.signals?.[0]||"No active signal")}</small></button>`).join("")}</div>${c?`<div class="callout"><strong>Selected: ${esc(c.name)}</strong><br>${esc(c.next||"Review the client outcome and confirm the next owner.")}</div><button class="primary-btn" data-act="go" data-target="incidents">Review alert →</button>`:""}`,
      incidents: `<h2>Incident Desk</h2><p>Use a shared portfolio signal, evidence and owner to produce a safe response plan.</p>${c?`<div class="journey-guard"><strong>${esc(c.name)}:</strong> ${esc(activeIncident()?.reason||"No threshold currently crossed; manual review is still available.")}</div><label class="field">Evidence completeness <input type="range" min="0" max="100" value="65" data-evidence><span data-evidence-label>65%</span></label><div class="callout"><strong>${esc(INCIDENT_PLANS[activeIncident()?.type||"tracking"].title)}</strong><br>${esc(INCIDENT_PLANS[activeIncident()?.type||"tracking"].hold)}</div><button class="primary-btn" data-act="resolve-incident">Record reviewed response</button><p class="hint">${state.incidentReviewed.includes(c.name)?"Response reviewed and resolved in simulation.":"No live ticket or customer message is created."}</p>`:"<p>Select a client first.</p>"}`,
      operations: `<h2>Agency Operations</h2><p>Shared task queue, approval gate and local audit trail.</p><div class="ecosystem-list">${portfolio.flatMap(a=>(a.items||0)>0?[`<div class="account-card"><strong>${esc(a.name)}</strong><span>${a.items} open operating item(s)</span><small>Owner: ${esc(a.owner)}</small></div>`]:[]).join("")||'<div class="callout">No open client tasks.</div>'}</div><div class="panel panel-pad"><strong>Suggested automation</strong><p>When tracking coverage is below 90%, create a triage task with the source and owner attached.</p><label><input type="checkbox" data-approval checked> Require human approval</label><p><button class="secondary-btn" data-act="propose-workflow">Preview proposal</button> <button class="primary-btn" data-act="approve-workflow" ${state.workflow.proposed?"":"disabled"}>Approve simulation</button></p><div class="hint">${state.workflow.approved?"Approved locally; no task system was changed.":state.workflow.proposed?"Awaiting review.":"No proposal yet."}</div></div>`,
      growth: `<h2>Growth Intelligence</h2><p>Compare the same revenue and margin assumptions across three spend scenarios.</p><div class="ecosystem-grid">${Object.entries({spend:"Monthly media spend (€)",revenue:"Attributed revenue (€)",grossMargin:"Gross margin (0–1)",agencyFee:"Agency fee (€)"}).map(([k,label])=>`<label class="field">${label}<input type="number" step="${k==="grossMargin"?"0.01":"500"}" min="0" data-econ="${k}" value="${state.economics[k]}"></label>`).join("")}</div><div class="journey-guard">ROAS is not profit. The model excludes returns, fulfilment, taxes, payment fees, fixed costs and incrementality.</div><div class="table-wrap"><table><thead><tr><th>SPEND SCENARIO</th><th>ROAS</th><th>CONTRIBUTION BEFORE FIXED COSTS</th><th>READ</th></tr></thead><tbody>${compareSpendScenarios(state.economics).map(r=>`<tr><td>${r.adjustment<0?"−15%":r.adjustment>0?"+20%":"Hold"} · ${money.format(r.spend)}</td><td>${r.roas.toFixed(2)}×</td><td>${money.format(r.contributionBeforeFixedCosts)}</td><td>${r.status==="below-model-floor"?"Below model floor":"Positive before fixed costs"}</td></tr>`).join("")}</tbody></table></div><button class="primary-btn" data-act="growth-decision">Record recommendation</button><p class="hint">Current recorded direction: ${esc(state.growthChoice)}</p>`,
      reporting: `<h2>Executive Reporting</h2><p>Build a compact readout from the same prospect, account, incident, automation and economics state.</p><button class="primary-btn" data-act="report">Generate executive report</button><button class="secondary-btn" data-act="copy-report" ${state.report?"":"disabled"}>Copy report</button><pre class="journey-output" id="boostReport">${esc(state.report||"Your synthetic executive summary will appear here.")}</pre>`,
      nexus: `<h2>NEXUS Control Center</h2><p>Observe the simulated work queue and specialist hand-offs. No agent or external task runner is invoked.</p><div class="ecosystem-grid">${["Discovery Analyst","Customer Success Lead","Performance Analyst","Operations Coordinator"].map((n,i)=>`<div class="panel panel-pad"><span class="badge ${i===state.dayIndex%4?"watch":""}">${i===state.dayIndex%4?"Active simulation":"Standby"}</span><h3>${n}</h3><div class="hint">${["Qualify stated business fit","Prioritize account health","Compare contribution scenarios","Record approval and audit events"][i]}</div></div>`).join("")}</div><h3>Process queue</h3><ol>${["Discover → enrich → score","Outreach draft → pipeline decision","Conversion → onboarding → portfolio","Monitor → respond → recommend → report"].map((x,i)=>`<li>${x} · <strong>${i===0?"Synthetic lead selected":i===1?(lead().draftReviewed?"Draft reviewed · not sent":"Awaiting human draft review"):i===2?(lead().onboarding||"Awaiting conversion"):state.report?"Executive brief ready":"In progress"}</strong></li>`).join("")}</ol><div class="journey-guard">NEXUS DEMO ENGINE interface: this module exposes a versioned host-neutral snapshot and event adapter contract in demo-manifest.json. No undocumented engine API is assumed.</div>`,
    };
    return pages[state.activeModule] || pages.discovery;
  }
  function dayView() {
    const i = Math.min(state.dayIndex, DAY.length - 1);
    const d = DAY[i];
    const leadOptions = state.leads.map((x) => `<option value="${esc(x.id)}" ${state.dayChoices.leadId === x.id ? "selected" : ""}>${esc(x.name)} · ${x.score?.score ?? "unscored"}/100</option>`).join("");
    const accountOptions = portfolio.map((x) => `<option value="${esc(x.name)}" ${state.dayChoices.accountName === x.name ? "selected" : ""}>${esc(x.name)} · health ${x.health}/100</option>`).join("");
    let choices = "";
    if (i === 0) choices = `<label class="field">Opportunity to qualify<select data-day-choice="leadId">${leadOptions}</select></label><p class="hint">The selected lead will be scored with visible fit, intent, evidence and access weights.</p>`;
    if (i === 1) choices = `<label class="field">Client to prioritize<select data-day-choice="accountName">${accountOptions}</select></label><p class="hint">Compare the health score and the account's latest signal before deciding who gets attention first.</p>`;
    if (i === 2) choices = `<label class="field">Evidence completeness <span data-day-evidence-label>${state.dayChoices.incidentEvidence}%</span><input type="range" min="0" max="100" value="${state.dayChoices.incidentEvidence}" data-day-evidence></label><label class="field">Response decision<select data-day-choice="incident"><option value="resolve" ${state.dayChoices.incident === "resolve" ? "selected" : ""}>Resolve after verified checks</option><option value="hold" ${state.dayChoices.incident === "hold" ? "selected" : ""}>Hold and gather more evidence</option></select></label><div class="journey-guard">Resolution requires at least 50% evidence in this illustrative simulation. Below that, the safe outcome is to hold.</div>`;
    if (i === 3) choices = `<label class="field">Automation proposal<select data-day-choice="automation"><option value="approve" ${state.dayChoices.automation === "approve" ? "selected" : ""}>Approve the triage-task proposal</option><option value="reject" ${state.dayChoices.automation === "reject" ? "selected" : ""}>Reject and request a different proposal</option></select></label><div class="callout">Either decision is recorded locally. No task, message or campaign action is executed.</div>`;
    if (i === 4) choices = `<div class="table-wrap"><table><thead><tr><th>SCENARIO</th><th>ROAS</th><th>CONTRIBUTION BEFORE FIXED COSTS</th></tr></thead><tbody>${compareSpendScenarios(state.economics).map((x,n)=>`<tr><td>${["Defend · −15% spend","Hold · current spend","Test · +20% spend"][n]}</td><td>${x.roas.toFixed(2)}×</td><td>${money.format(x.contributionBeforeFixedCosts)}</td></tr>`).join("")}</tbody></table></div><label class="field">Recommendation<select data-day-choice="growth"><option value="defend" ${state.dayChoices.growth === "defend" ? "selected" : ""}>Defend margin · −15%</option><option value="hold" ${state.dayChoices.growth === "hold" ? "selected" : ""}>Hold current spend</option><option value="test" ${state.dayChoices.growth === "test" ? "selected" : ""}>Test growth · +20% with a guardrail</option></select></label><p class="hint">Same revenue and margin assumptions across options. This is a scenario comparison, not a forecast or campaign change.</p>`;
    if (i === 5) choices = `<label class="field">Editable draft<textarea class="field ecosystem-draft" data-day-draft aria-label="A Day at Boost outreach draft">${esc(state.dayChoices.draft || buildDraft(lead()))}</textarea></label><label class="draft-guard"><input type="checkbox" data-day-draft-reviewed ${state.dayChoices.draftReviewed ? "checked" : ""}> I reviewed this draft. Keep it unsent.</label><div class="journey-guard">There is no send control or outreach backend in this demo.</div>`;
    if (i === 6) choices = `<label class="field">Pipeline next step<select data-day-choice="pipeline"><option value="meeting" ${state.dayChoices.pipeline === "meeting" ? "selected" : ""}>Propose a discovery meeting</option><option value="nurture" ${state.dayChoices.pipeline === "nurture" ? "selected" : ""}>Keep qualified and nurture</option></select></label><p class="hint">Your decision updates the same lead shown in Sales Pipeline.</p>`;
    const descriptions = [
      `Selected lead: ${esc(lead().name)}.`,
      `Portfolio: ${portfolio.length} accounts · selected: ${esc(state.dayChoices.accountName)}.`,
      `Selected client: ${esc(account()?.name || "none")} · ${esc(activeIncident()?.reason || "review the current signal")}.`,
      state.workflow.proposed ? "The triage-task proposal is ready for your approval decision." : "Inspect the trigger, action and approval boundary before deciding.",
      `Contribution at current assumptions: ${money.format(economics().contributionBeforeFixedCosts)} before fixed costs.`,
      "Prepare a fact-led message that stays editable and unsent.",
      `Lead: ${esc(lead().name)} · ${esc(lead().pipeline)}.`,
      "The final brief will list your choices and calculated consequences.",
    ];
    return `<div class="day-banner"><div><div class="eyebrow">A Day at Boost · reproducible scenario</div><h2>${esc(d[2])}</h2><p>${esc(d[3])}</p></div><div><span class="demo-tag">${d[1]} · Local simulation</span><button class="secondary-btn" data-act="reset-day">Reset day</button></div></div><div class="day-timeline">${DAY.map((t,n)=>`<div class="day-task ${state.dayDone.includes(n)?"done":""} ${i===n?"current":""}"><span>${t[1]}</span><strong>${esc(t[2])}</strong><small>${state.dayDone.includes(n)?"Completed":i===n?"Decision needed":"Queued"}</small></div>`).join("")}</div><div class="journey-guard">${esc(d[3])}</div><div class="panel panel-pad"><div class="eyebrow">Decision ${i+1} of ${DAY.length}</div><h3>${esc(d[2])}</h3><p>${descriptions[i]}</p>${choices}${state.dayNotice?`<div class="journey-guard" role="alert">${esc(state.dayNotice)}</div>`:""}<button class="primary-btn" data-act="complete-day" data-index="${i}">${i===7?"Generate day report":"Record my decision and continue"} →</button> ${i>0?`<button class="secondary-btn" data-act="day-module" data-target="${esc(d[0])}">Open ${esc(MODULES.find(m=>m[0]===d[0])?.[1]||d[0])}</button>`:""}</div>${state.report?`<details open><summary>End-of-day executive brief</summary><pre class="journey-output">${esc(state.report)}</pre></details>`:""}<p class="hint">Reset restores the same fictional starting point. Your selections determine the calculated consequences.</p>`;
  }
  function render() {
    if (!root) return;
    const leadItem = lead();
    root.innerHTML = `<div class="boost-workspace"><div class="boost-head"><div><div class="eyebrow">BOOST ECOM ADS · OPERATING SIMULATION</div><h1>One connected customer growth system.</h1><p>Move a fictional opportunity through acquisition, delivery, customer intelligence and commercial decisions.</p></div><div class="boost-controls"><span class="demo-tag">Synthetic data · no connected systems</span><button class="primary-btn" data-act="toggle-day">${state.dayMode?"Exit A Day at Boost":"Start A Day at Boost"}</button></div></div>${state.dayMode?"":`<aside class="boost-context"><strong>Gracián’s operating lens</strong><span>Customer Success leadership · international clients · SaaS pricing</span><span>E-commerce · Power BI analytics · Zendesk service operations</span><span>Automation and AI prototypes shaped around human review</span><small>This demonstration shows how those experiences could combine in Boost’s day-to-day work. Sample outcomes are fictional.</small></aside><div class="ecosystem-summary"><span><b>${state.leads.length}</b> synthetic opportunities</span><span><b>${state.leads.filter(o=>o.onboarding==="Complete").length}</b> new portfolio accounts</span><span><b>${portfolio.length}</b> accounts in book</span><span><b>${portfolio.filter(a=>a.health<70).length}</b> account alerts</span><span class="hint">Selected: ${esc(leadItem.name)} · ${esc(leadItem.pipeline)}</span></div><nav class="ecosystem-tabs" aria-label="Boost operating modules">${MODULES.map(([id,label],i)=>`<button data-act="tab" data-target="${id}" aria-current="${state.activeModule===id?"page":"false"}"><small>${String(i+1).padStart(2,"0")}</small>${label}</button>`).join("")}</nav>`}<section class="panel panel-pad ecosystem-content" aria-live="polite">${moduleContent()}</section><details class="journey-events"><summary>NEXUS host adapter and event trace</summary><p class="hint">Versioned, host-neutral events carry only synthetic identifiers and state metadata. The host can subscribe to this module and request a snapshot; no NEXUS DEMO ENGINE API is assumed.</p><ul>${state.decisions.slice(-8).reverse().map(d=>`<li><code>boost:${esc(d.event)}</code> · ${esc(d.status)}</li>`).join("")||"<li>No events yet.</li>"}</ul></details></div>`;
    root.dispatchEvent(new CustomEvent("boost:state-change", { detail: getSnapshot() }));
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return; const act = b.dataset.act; const x = lead();
    if (act === "tab") { state.activeModule=b.dataset.target; render(); }
    if (act === "next" || act === "go" || act === "day-module") { state.activeModule=b.dataset.target; if(act==="day-module")state.dayMode=false; render(); }
    if (act === "toggle-day") { state.dayMode=!state.dayMode; render(); }
    if (act === "select-lead") { state.leadId=b.dataset.id; render(); }
    if (act === "enrich") { x.enrichment=finderAdapter.enrich(x); x.enriched=true; x.pipeline="Enriched"; event("lead-enriched",{id:x.id,status:"validated-synthetic-brief"}); state.decisions.push({event:"lead-enriched",status:"Brief validated"}); change(); }
    if (act === "score") { review(x); x.pipeline="Qualified"; event("opportunity-qualified",{id:x.id,scoreBand:x.score.band}); state.decisions.push({event:"lead-scored",status:`${x.score.score}/100 · ${x.score.band}`}); change(); }
    if (act === "draft") { const body=document.querySelector("#ecosystemDraft")?.value || buildDraft(x); const prepared=outreachAdapter.prepare({opportunity:x,body}); x.draft=prepared.body; x.draftStatus=prepared.status; render(); }
    if (act === "review-draft") { x.draft=document.querySelector("#ecosystemDraft")?.value||x.draft; x.draftReviewed=outreachAdapter.review({opportunityId:x.id,body:x.draft,status:x.draftStatus}).reviewed; event("outreach-draft-reviewed",{id:x.id,status:"draft-only"}); state.decisions.push({event:"draft-reviewed",status:"Not sent"}); change(); }
    if (act === "pipeline-advance") { if(x.pipeline==="New"){x.enrichment=finderAdapter.enrich(x);x.enriched=true;x.pipeline="Enriched";}else if(x.pipeline==="Enriched"){review(x);x.pipeline="Qualified";}else if(x.pipeline==="Qualified"){x.pipeline="Discovery meeting proposed";} event("pipeline-stage-changed",{id:x.id,status:x.pipeline.toLowerCase().replaceAll(" ","-")}); change(); }
    if (act === "convert") { if(x.pipeline!=="Discovery meeting proposed") return; if(!x.score)review(x); x.pipeline="Converted"; x.onboarding="In progress"; x.goal="Make contribution visible"; x.metric="Measurement-source completeness"; event("client-conversion-simulated",{id:x.id,status:"onboarding-created"}); state.decisions.push({event:"converted",status:"Onboarding created"}); change(); }
    if (act === "finish-onboarding") { const o=state.leads.find(v=>v.id===b.dataset.id); if(!o||o.onboarding!=="In progress")return; const fields=[...root.querySelectorAll("[data-onboard]")]; o.goal=fields.find(f=>f.dataset.onboard==="goal")?.value||"Make contribution visible"; o.metric=fields.find(f=>f.dataset.onboard==="metric")?.value||"Measurement-source completeness"; o.owner=fields.find(f=>f.dataset.onboard==="owner")?.value||"Account owner"; o.onboarding="Complete"; const c={name:o.name,vertical:o.vertical.split("·")[0].trim(),owner:o.owner,health:72,roas:2.8,adoption:62,items:1,spend:25000,renewal:"90 days",tracking:88,freshness:"current",contribution:economics().contributionBeforeFixedCosts,signals:["New synthetic account · onboarding completed",`Goal: ${o.goal}`,`Measure owner: ${o.owner}`],next:"Confirm source definitions and the first agreed review with the client."}; state.accounts.push(c); state.selectedAccount=c.name; portfolio.push(c); event("onboarding-completed",{id:o.id,status:"portfolio-account-created"}); state.decisions.push({event:"onboarding-completed",status:"Added to client portfolio"}); change(); }
    if (act === "select-account") { state.selectedAccount=b.dataset.id; render(); }
    if (act === "resolve-incident") { const a=account(); if(a){if(state.incidentEvidence<50){state.decisions.push({event:"incident-held",status:"More evidence required before resolution"});render();return;}a.health=Math.min(100,a.health+12);a.items=Math.max(0,a.items-1);a.tracking=92;state.incidentReviewed.push(a.name);event("incident-plan-reviewed",{status:"resolved-simulation"});state.decisions.push({event:"incident-reviewed",status:`${a.name} · owner action recorded`});change();} }
    if (act === "propose-workflow") { state.workflow.proposed=true; state.workflow.approved=false; state.workflow.action="Create a measurement triage task with evidence attached"; event("workflow-proposed",{status:"awaiting-human-review"}); render(); }
    if (act === "approve-workflow") { if(state.workflow.proposed){state.workflow.approved=true;event("workflow-proposal-reviewed",{status:"approved-simulation"});state.decisions.push({event:"workflow-approved",status:"No external action"});render();} }
    if (act === "growth-decision") { const best=compareSpendScenarios(state.economics).reduce((a,b)=>b.contributionBeforeFixedCosts>a.contributionBeforeFixedCosts?b:a); state.growthChoice=best.adjustment<0?"defend margin":best.adjustment>0?"test growth with a guardrail":"hold current spend"; state.decisions.push({event:"growth-decision",status:state.growthChoice}); event("growth-decision-recorded",{action:state.growthChoice}); render(); }
    if (act === "report") { state.report=makeReport(); event("executive-report-generated",{status:"ready"}); render(); }
    if (act === "copy-report") navigator.clipboard?.writeText(state.report).then(()=>{}).catch(()=>{});
    if (act === "complete-day") completeDayTask(Number(b.dataset.index));
    if (act === "reset-day") { Object.assign(state,defaults()); portfolio.splice(0,portfolio.length,...initialPortfolio.map((x)=>structuredClone(x))); onPortfolioChange(); state.dayMode=true; render(); }
  });
  root.addEventListener("input", (e) => {
    if (e.target.dataset.signal) { lead().signals[e.target.dataset.signal]=Number(e.target.value); const p=root.querySelector(".score-ring");const score=scoreOpportunity(lead().signals); if(p)p.textContent=score.score; }
    if (e.target.dataset.evidence) {state.incidentEvidence=Number(e.target.value);const l=root.querySelector("[data-evidence-label]");if(l)l.textContent=e.target.value+"%";}
    if (e.target.hasAttribute("data-day-evidence")) {state.dayChoices.incidentEvidence=Number(e.target.value);const l=root.querySelector("[data-day-evidence-label]");if(l)l.textContent=e.target.value+"%";}
    if (e.target.hasAttribute("data-day-draft")) state.dayChoices.draft=e.target.value;
    if (e.target.dataset.econ) state.economics[e.target.dataset.econ]=Number(e.target.value);
  });
  root.addEventListener("change", (e) => {
    if (e.target.dataset.onboard==="goal") lead().goal=e.target.value;
    if (e.target.dataset.dayChoice) {
      const key = e.target.dataset.dayChoice;
      if (["leadId", "accountName", "incident", "automation", "growth", "pipeline"].includes(key)) state.dayChoices[key]=e.target.value;
      render();
    }
    if (e.target.hasAttribute("data-day-draft-reviewed")) state.dayChoices.draftReviewed=e.target.checked;
    if(e.target.dataset.econ){state.economics[e.target.dataset.econ]=Number(e.target.value);render();}
  });
  render();
  function getSnapshot() { return structuredClone({ contractVersion:"boost-workspace/1.0.0", leads:state.leads, accounts:state.accounts, dayDone:state.dayDone, activeModule:state.activeModule, reportReady:Boolean(state.report) }); }
  return { render, open, getSnapshot, subscribe: (listener) => { const handler=(e)=>listener(e.detail); root.addEventListener("boost:state-change",handler); return ()=>root.removeEventListener("boost:state-change",handler); } };
}
