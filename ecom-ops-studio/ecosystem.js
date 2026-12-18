import { SAMPLE_OPPORTUNITIES, scoreOpportunity } from "./domain/opportunity.js";
import { calculateUnitEconomics, compareSpendScenarios } from "./domain/economics.js";
import { INCIDENT_PLANS, detectIncident } from "./domain/incidents.js";
import { buildExecutiveReport } from "./domain/report.js";
import { createSyntheticFinderAdapter, createDraftOnlyOutreachAdapter } from "./adapters.js";

const MODULES = [
  ["discovery", "Prospect Discovery"], ["enrichment", "Lead Enrichment"], ["scoring", "Lead Scoring"],
  ["decisions", "Decision Center"],
  ["outreach", "Outreach Studio"], ["pipeline", "Sales Pipeline"], ["conversion", "Client Conversion"],
  ["onboarding", "Smart Onboarding"], ["intelligence", "Customer Intelligence"], ["operations", "Agency Operations"],
  ["pricing", "Pricing Intelligence"], ["creative", "Creative Intelligence"], ["copilot", "Account Manager Copilot"],
  ["conversation", "Knowledge Assistant"], ["growth", "Growth Intelligence"], ["reporting", "Executive Reporting"], ["nexus", "Process Orchestration"],
  ["fit", "What I Could Bring"],
];
const DAY = [
  ["discovery", "09:00", "Find and prioritize an opportunity", "Rank a synthetic lead using fit, intent, evidence and access."],
  ["intelligence", "09:45", "A client is worried", "Choose how to respond when a client's campaign starts losing efficiency."],
  ["incidents", "10:30", "Find the signal before acting", "Separate a real campaign issue from a measurement change."],
  ["operations", "11:15", "The team is at capacity", "Decide whether a small, reviewed automation helps the queue."],
  ["growth", "13:00", "Protect contribution", "Choose a spend scenario and see the margin trade-off."],
  ["outreach", "14:00", "Prepare a useful first conversation", "Write a specific, editable note and keep it unsent."],
  ["pipeline", "15:00", "Advance with evidence", "Decide whether the lead is ready for discovery or needs nurturing."],
  ["onboarding", "15:45", "Scope a careful client start", "Only a confirmed opportunity can enter a synthetic onboarding queue."],
  ["onboarding", "16:00", "Check readiness before delivery", "Finish the hand-off only when the measure and owner are agreed."],
  ["reporting", "16:30", "Leave the team a clear brief", "See how the day's decisions affected client trust, capacity and contribution."],
];
const money = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const pricingSamples = [
  { product: "Everyday Tote", own: 48, market: "€42–€55", signal: "Comparable set is mixed; verify shipping and material before a price move." },
  { product: "Weekend Bottle", own: 32, market: "€29–€36", signal: "Current position sits within the fictional comparable range." },
  { product: "Travel Set", own: 74, market: "€68–€89", signal: "Bundle value may be clearer than a blanket promotion." },
];
const creativeSamples = [
  { id: "proof", name: "Proof before promise", format: "Short-form video", hypothesis: "A specific product proof point may help shoppers understand value sooner.", guardrail: "Use a claim only if the product page and source data support it." },
  { id: "use", name: "Show it in use", format: "Creator-style demonstration", hypothesis: "A real-use sequence may answer a practical purchase question.", guardrail: "Keep the scenario representative; do not imply unverified results." },
  { id: "offer", name: "Make the offer legible", format: "Static + motion variants", hypothesis: "Clear offer framing may reduce ambiguity at the decision point.", guardrail: "Compare against contribution after discount, not click-through alone." },
];
const conversationAnswers = {
  onboarding: "Start by agreeing the business outcome, source definitions, named owners and first review date. Keep unknown data gaps visible until the client confirms them.",
  performance: "Check the comparison window, tracking coverage, spend pacing and contribution assumptions before attributing a change to campaign performance.",
  escalation: "Acknowledge the issue, name an owner and next update time, then share confirmed facts separately from the working hypothesis.",
};
const finderAdapter = createSyntheticFinderAdapter();
const outreachAdapter = createDraftOnlyOutreachAdapter();
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const boostLaunch = new URLSearchParams(window.location.search).get("experience") === "boost";
const defaults = () => ({
  activeModule: "discovery", intro: boostLaunch, introMode: "welcome", introStep: 0, bangkokNote: false, quickSteps: [], quickChoices: { accountName: "Forma Studio", response: "factNote", growth: "hold", automation: "approve" }, dayMode: false, dayIndex: 0, dayDone: [],
  dayMetrics: { trust: 64, trustDelta: 0, operationalLoad: 8, loadDelta: 0, contributionDelta: 0 },
  dayChoices: { leadId: SAMPLE_OPPORTUNITIES[0].id, accountName: "Forma Studio", clientResponse: "call", incident: "resolve", incidentEvidence: 65, automation: "approve", growth: "hold", pipeline: "meeting", conversion: "convert", onboardingReady: "complete", onboardingPace: "structured", onboardingGoal: "Make contribution visible", onboardingMeasure: "Measurement-source completeness", onboardingOwner: "Analytics owner", draft: "", draftReviewed: false },
  dayNotice: "",
  chatMessages: [{ role: "guide", text: "สวัสดีค่ะ Chloe — welcome to your Bangkok build. Ask me how the customer health, operations and security layers fit together." }], chatDraft: "",
  pricingChoice: "validate-comparables", creativeChoice: "proof", copilotBrief: "", conversationReply: "", conversationTopic: "onboarding",
  leads: finderAdapter.discover().map((x, i) => ({ ...x, signals: [{ fit: 4, intent: 4, evidence: 3, access: 3 }, { fit: 4, intent: 3, evidence: 4, access: 3 }, { fit: 3, intent: 4, evidence: 3, access: 4 }][i], enriched: false, enrichment: null, score: null, draft: "", draftStatus: "", draftReviewed: false, pipeline: "New", onboarding: "" })),
  leadId: SAMPLE_OPPORTUNITIES[0].id,
  accounts: [], pendingAccount: null, selectedAccount: "Forma Studio", incidentReviewed: [], workflow: { proposed: false, approved: false },
  incidentEvidence: 65,
  economics: { spend: 25000, revenue: 85500, grossMargin: .54, agencyFee: 3500 }, growthChoice: "hold", report: "", decisions: [],
});

/** Host adapter boundary: pure controller + injected host-owned accounts/callbacks.
 * Optional host adapters can call getSnapshot/subscribe without assuming a host API.
 */
export function createBoostWorkspace({ root, portfolio, onPortfolioChange = () => {}, emit = () => {} }) {
  const state = defaults();
  const storageKey = "boost-experience-state-v1";
  const initialPortfolio = portfolio.map((x) => structuredClone(x));
  const initialEconomics = structuredClone(state.economics);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved?.version === 1 && saved.state && Array.isArray(saved.portfolio)) {
      for (const key of ["activeModule", "intro", "introMode", "introStep", "bangkokNote", "dayMode", "dayIndex", "dayDone", "dayChoices", "dayMetrics", "leads", "accounts", "pendingAccount", "selectedAccount", "incidentReviewed", "workflow", "incidentEvidence", "economics", "growthChoice", "report", "decisions", "quickSteps", "quickChoices"]) {
        if (saved.state[key] !== undefined) state[key] = saved.state[key];
      }
      state.dayChoices = { ...defaults().dayChoices, ...state.dayChoices };
      state.dayMetrics = { ...defaults().dayMetrics, ...state.dayMetrics };
      state.quickChoices = { ...defaults().quickChoices, ...state.quickChoices };
      state.dayChoices.draft = "";
      state.dayChoices.draftReviewed = false;
      for (const item of state.leads) { item.draft = ""; item.draftReviewed = false; }
      portfolio.splice(0, portfolio.length, ...saved.portfolio.map((x) => structuredClone(x)));
    }
  } catch { localStorage.removeItem(storageKey); }
  state.quickSteps = state.quickSteps || [];
  state.quickChoices = state.quickChoices || { accountName: "Forma Studio", response: "factNote", growth: "hold", automation: "approve" };
  const persist = () => {
    try {
      const savedState = structuredClone(state);
      savedState.dayChoices.draft = "";
      savedState.dayChoices.draftReviewed = false;
      savedState.chatMessages = defaults().chatMessages;
      savedState.chatDraft = "";
      savedState.copilotBrief = "";
      savedState.copilotFocus = "";
      savedState.creativeMeasure = "";
      savedState.conversationReply = "";
      for (const item of savedState.leads) { item.draft = ""; item.draftReviewed = false; }
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, state: savedState, portfolio }));
    } catch { /* Storage can be disabled; the in-memory simulation remains usable. */ }
  };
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
  const open = (id) => { state.activeModule = id; state.intro = false; state.dayMode = false; render(); };
  function introView() {
    if (state.introMode === "quick") {
      const step = state.introStep;
      const accounts = portfolio.map((x) => `<option value="${esc(x.name)}" ${state.quickChoices.accountName === x.name ? "selected" : ""}>${esc(x.name)} · health ${x.health}</option>`).join("");
      const panels = [
        `<label class="field">A client needs a response<select data-quick-choice="accountName">${accounts}</select></label><div class="choice-row">${[["call","Call now","+9 trust · +2 team items"],["factNote","Send a fact-led note","+5 trust · +1 team item"],["wait","Wait for certainty","−7 trust · no immediate work"]].map(([value,label,cost])=>`<label class="choice-tile"><input type="radio" name="quickResponse" value="${value}" data-quick-choice="response" ${state.quickChoices.response===value?"checked":""}><span><strong>${label}</strong><small>${cost}</small></span></label>`).join("")}</div>`,
        `<p class="hint">The same demand and margin assumptions feed every option. No sales lift is assumed.</p><div class="scenario-cards">${compareSpendScenarios(initialEconomics).map((x,n)=>`<label class="scenario-card ${state.quickChoices.growth===["defend","hold","test"][n]?"selected":""}"><input type="radio" name="quickGrowth" data-quick-choice="growth" value="${["defend","hold","test"][n]}" ${state.quickChoices.growth===["defend","hold","test"][n]?"checked":""}><span>${["Defend · −15%","Hold · current","Test · +20%"][n]}</span><strong>${money.format(x.contributionBeforeFixedCosts)}</strong><small>${x.roas.toFixed(2)}× ROAS · before fixed costs</small></label>`).join("")}</div>`,
        `<p>A team is handling a crowded queue. This proposal creates a triage task when measurement coverage falls below the sample threshold.</p><div class="choice-row">${[["approve","Approve a small pilot","Free 2 illustrative work items; risk: false positives"],["reject","Hold for redesign","No automation risk; team keeps the manual queue"]].map(([value,label,cost])=>`<label class="choice-tile"><input type="radio" name="quickAutomation" data-quick-choice="automation" value="${value}" ${state.quickChoices.automation===value?"checked":""}><span><strong>${label}</strong><small>${cost}</small></span></label>`).join("")}</div>`,
      ];
      return `<section class="intro-scene quick-scene" aria-labelledby="quickTitle"><div class="intro-topline"><button class="text-link" data-act="intro-back">← Back to welcome</button><span class="demo-tag">90-second interactive introduction · synthetic scenario</span></div><div class="intro-grid"><div class="intro-copy"><div class="eyebrow">A SHORT WORKING SESSION · ${String(Math.min(step+1,3)).padStart(2,"0")} / 03</div><h1 id="quickTitle">${["Start with the client.","Keep growth commercially honest.","Automate the repeatable work."][Math.min(step,2)]}</h1><p>${["A client is worried that results are slipping. I would first decide how to respond, then make the cost of that response visible.","A stronger ROAS can still leave less contribution. These options hold attributed revenue flat so the assumption stays visible.","Automation should return useful capacity without hiding errors. The review gate remains with a person."][Math.min(step,2)]}</p>${step<3?panels[Math.min(step,2)]:`<div class="intro-proof"><strong>${esc(state.quickSteps[0]?.status||"Client priority not recorded")}</strong><strong>${esc(state.quickSteps[1]?.status||"Margin direction not recorded")}</strong><strong>${esc(state.quickSteps[2]?.status||"Automation choice not recorded")}</strong></div>`}<div class="intro-actions">${step<3?`<button class="primary-btn" data-act="quick-next">${step===2?"Finish the introduction":"Record choice and continue"} →</button>`:`<button class="primary-btn" data-act="intro-explore">Explore the full workspace →</button><button class="secondary-btn" data-act="intro-day">Try the five-minute workday</button>`}</div></div><aside class="intro-aside"><span class="eyebrow">HOW I WORK</span><p>Customer context first. Data with its assumptions. Tools with a human owner.</p><span class="intro-aside-note">Built from my experience in international Customer Success, SaaS pricing, support leadership, analytics and workflow design.</span><button class="text-link" data-act="bangkok-note">An optional note from Bangkok ↗</button>${state.bangkokNote?`<blockquote>“A month in Thailand reminded me to observe before assuming: the smallest service signals often tell you where a process is failing. A separate fictional night-market vignette explores that idea through hospitality. It stays an independent companion, so this agency experience remains focused.”</blockquote>`:""}</aside></div></section>`;
    }
    return `<section class="intro-scene" aria-labelledby="welcomeTitle"><div class="intro-orbit" aria-hidden="true"><span>LISTEN</span><i></i><span>UNDERSTAND</span><i></i><span>BUILD</span></div><div class="intro-grid"><div class="intro-copy"><div class="eyebrow">AN INDEPENDENT WORKING DEMONSTRATION · BOOST ECOM ADS</div><h1 id="welcomeTitle">Good operations feel personal.</h1><p class="intro-lede">Hi Chloe. I’m Gracián. I’ve built this small agency simulation to show how I think across client care, commercial decisions, data and the systems that connect them.</p><p>I’ve led Customer Success and support work with international clients, worked in SaaS pricing intelligence and built with Zendesk, Power BI and automation. Here, you can test the judgement behind that work instead of taking a skills list on trust.</p><p class="intro-signoff">Fictional clients. Deterministic scenarios. Your choices shape the day.</p><div class="intro-paths"><button class="primary-btn" data-act="intro-quick">Meet me in 90 seconds →</button><button class="secondary-btn" data-act="intro-day">Step into a five-minute workday →</button><button class="text-link" data-act="intro-explore">Explore freely</button></div><small class="intro-boundary">Independent prototype · not a Boost product · no connected accounts or external actions.</small></div><aside class="intro-aside"><span class="eyebrow">THE IDEA</span><p>One business. Interdependent decisions. No perfect-answer button.</p><p>A client needs reassurance. A campaign's efficiency is slipping. The team is busy. A new opportunity needs care before it becomes a good client.</p><button class="text-link" data-act="bangkok-note">A small note from Bangkok, if you like ↗</button>${state.bangkokNote?`<blockquote>One month in Thailand made me more attentive to how people express a need, how a promise lands and what thoughtful service looks like across cultures. The separate fictional night-market companion explores the same care through hospitality; its code and experience remain independent.</blockquote>`:""}</aside></div></section>`;
  }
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
        state.dayMetrics.accountName = chosen.name;
        const response = state.dayChoices.clientResponse;
        const effects = { call: { trust: 9, load: 2, label: "Call now · faster reassurance, more team load" }, factNote: { trust: 5, load: 1, label: "Send a fact-led update · balanced effort" }, wait: { trust: -7, load: 0, label: "Wait for certainty · less work now, slower reassurance" } }[response];
        state.dayMetrics.trust = Math.max(0, Math.min(100, state.dayMetrics.trust + effects.trust));
        state.dayMetrics.trustDelta += effects.trust;
        state.dayMetrics.operationalLoad = Math.max(0, Math.min(12, state.dayMetrics.operationalLoad + effects.load));
        state.dayMetrics.loadDelta += effects.load;
        const status = `${chosen.name} · health ${chosen.health}/100 · ${effects.label}`;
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
        state.dayMetrics.trust = Math.min(100, state.dayMetrics.trust + 5);
        state.dayMetrics.trustDelta += 5;
        state.dayMetrics.operationalLoad = Math.max(0, state.dayMetrics.operationalLoad - 1);
        state.dayMetrics.loadDelta -= 1;
        state.incidentReviewed.push(c.name);
        const status = `${c.name} · verified resolution recorded · health ${c.health}/100 · +5 trust, −1 work item`;
        state.decisions.push({ event: "incident-plan-reviewed", status });
        event("incident-plan-reviewed", { status: "resolved-simulation" });
      } else {
        const status = `${c?.name || "Selected client"} · held for more evidence · no campaign change`;
        state.decisions.push({ event: "incident-held", status });
        state.dayNotice = `${status}. Safe path: hold and gather more evidence before any resolution.`;
        event("incident-plan-reviewed", { status: "held-for-evidence" });
      }
    }
    if (index === 3) {
      state.workflow.proposed = true;
      state.workflow.approved = state.dayChoices.automation === "approve";
      state.workflow.action = "Create a measurement triage task with evidence attached";
      if (state.workflow.approved) {
        state.dayMetrics.operationalLoad = Math.max(0, state.dayMetrics.operationalLoad - 2);
        state.dayMetrics.loadDelta -= 2;
      }
      const status = state.workflow.approved ? "Approved in simulation · no external action" : "Rejected in simulation · no external action";
      state.decisions.push({ event: "workflow-proposal-reviewed", status });
      event("workflow-proposal-reviewed", { status: state.workflow.approved ? "approved-simulation" : "rejected-simulation" });
    }
    if (index === 4) {
      state.growthChoice = ({ defend: "Defend margin · −15% spend scenario", hold: "Hold current spend", test: "Test growth · +20% spend scenario" })[state.dayChoices.growth];
      const adjustment = ({ defend: -0.15, hold: 0, test: 0.2 })[state.dayChoices.growth];
      state.economics.spend = initialEconomics.spend * (1 + adjustment);
      const baseContribution = calculateUnitEconomics(initialEconomics).contributionBeforeFixedCosts;
      const newContribution = economics().contributionBeforeFixedCosts;
      state.dayMetrics.contributionDelta = newContribution - baseContribution;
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
      if (state.dayChoices.pipeline === "meeting" && state.dayChoices.conversion === "convert") {
        leadItem.pipeline = "Converted";
        leadItem.onboarding = "In progress";
        leadItem.goal = state.dayChoices.onboardingGoal;
        leadItem.metric = state.dayChoices.onboardingMeasure;
        leadItem.owner = state.dayChoices.onboardingOwner;
        const newClient = { name: leadItem.name, vertical: leadItem.vertical.split("·")[0].trim(), owner: leadItem.owner, health: 68, roas: 2.8, adoption: state.dayChoices.onboardingPace === "structured" ? 70 : 56, items: state.dayChoices.onboardingPace === "structured" ? 2 : 1, spend: state.economics.spend, renewal: "90 days", tracking: 88, freshness: "current", contribution: economics().contributionBeforeFixedCosts, signals: ["Synthetic account created from a qualified opportunity", `Onboarding outcome: ${leadItem.goal}`, `Measure owner: ${leadItem.owner}`], next: "Confirm source definitions and the first agreed review with the client." };
        state.pendingAccount = newClient;
        state.dayMetrics.operationalLoad = Math.min(12, state.dayMetrics.operationalLoad + 1);
        state.dayMetrics.loadDelta += 1;
        const status = `${newClient.name} · converted · onboarding in progress · ${newClient.goal} · owner ${newClient.owner}`;
        state.decisions.push({ event: "client-conversion-simulated", status });
        event("client-conversion-simulated", { id: leadItem.id, status: "onboarding-created" });
      } else {
        const status = `${leadItem.name} · nurture · onboarding held until intent is confirmed`;
        state.decisions.push({ event: "onboarding-held", status });
        event("onboarding-held", { id: leadItem.id, status: "intent-not-confirmed" });
      }
    }
    if (index === 8 && state.pendingAccount) {
      if (state.dayChoices.onboardingReady === "complete") {
        leadItem.onboarding = "Complete";
        state.accounts.push(state.pendingAccount);
        portfolio.push(state.pendingAccount);
        state.selectedAccount = state.pendingAccount.name;
        const trustChange = state.dayChoices.onboardingPace === "structured" ? 5 : -3;
        const workChange = state.dayChoices.onboardingPace === "structured" ? 2 : 1;
        state.dayMetrics.trust = Math.max(0, Math.min(100, state.dayMetrics.trust + trustChange));
        state.dayMetrics.trustDelta += trustChange;
        state.dayMetrics.operationalLoad = Math.min(12, state.dayMetrics.operationalLoad + workChange);
        state.dayMetrics.loadDelta += workChange;
        const status = `${state.pendingAccount.name} · onboarding completed · ${leadItem.goal} · ${leadItem.metric} · owner ${leadItem.owner}`;
        state.decisions.push({ event: "onboarding-completed", status });
        event("onboarding-completed", { id: leadItem.id, status: "portfolio-account-created" });
      } else {
        state.dayMetrics.operationalLoad = Math.min(12, state.dayMetrics.operationalLoad + 1);
        state.dayMetrics.loadDelta += 1;
        state.decisions.push({ event: "onboarding-held", status: `${state.pendingAccount.name} · held until source definitions and owners are confirmed` });
        event("onboarding-held", { id: leadItem.id, status: "readiness-held" });
      }
    }
    if (index === 9) {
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
    const priorityName = state.dayMetrics.accountName || c?.name;
    const baseline = initialPortfolio.find((item) => item.name === priorityName);
    const priorityClient = portfolio.find((item) => item.name === priorityName) || c;
    const healthDelta = baseline && priorityClient ? priorityClient.health - baseline.health : 0;
    const incidentDecision = state.decisions.find((item) => item.event === "incident-held" || item.event === "incident-plan-reviewed");
    const incidentStatus = incidentDecision?.event === "incident-held"
      ? incidentDecision.status
      : priorityClient && state.incidentReviewed.includes(priorityClient.name)
        ? `${priorityClient.name} response recorded in simulation`
        : activeIncident()?.reason;
    const report = buildExecutiveReport({ opportunity: x, qualification: x.score, outreachStatus: x.draftReviewed ? "Reviewed draft; not sent" : "Draft not reviewed", onboarding: x.onboarding ? { status: x.onboarding, goal: x.goal || "Make contribution visible", measurement: x.metric || "Measurement-source completeness · Analytics owner" } : null, economics: economics(), incident: incidentStatus, automation: state.workflow.proposed ? state.workflow.approved ? "Approved in simulation; no external action" : "Rejected in simulation; no external action" : "No workflow proposal reviewed", generatedAt: "A Day at Boost · reproducible synthetic scenario" });
    const dayDecisions = state.decisions.filter((item) => ["day-opportunity-prioritized", "day-client-prioritized", "incident-plan-reviewed", "incident-held", "workflow-proposal-reviewed", "growth-scenario-reviewed", "outreach-draft-reviewed", "pipeline-decision-recorded", "client-conversion-simulated", "onboarding-completed", "onboarding-held"].includes(item.event));
    const followUps = [];
    if (incidentDecision?.event === "incident-held") followUps.push("Validate event coverage and source freshness with the measurement owner before resolving the incident.");
    else if (incidentDecision?.event === "incident-plan-reviewed") followUps.push(`Confirm ${priorityName || "the client"} data recovery and provide the next update at the agreed cadence.`);
    if (state.workflow.proposed && !state.workflow.approved) followUps.push("Rework the automation proposal with its owner; keep the approval gate in place.");
    if (state.workflow.approved) followUps.push("Assign an operational owner and test the approved workflow on a small sample before rollout.");
    if (x.pipeline === "Discovery meeting proposed") followUps.push(`Confirm the discovery meeting and validate budget, authority and timing for ${x.name}.`);
    if (x.onboarding === "Complete") followUps.push(`Review the first onboarding measure (${x.metric}) with ${x.owner} at the first client check-in.`);
    else if (x.onboarding === "In progress") followUps.push(`Confirm ${x.metric}, source definitions and the first review owner before delivery begins.`);
    else followUps.push("Agree onboarding outcome, measure and named owner before starting client delivery.");
    const capacity = portfolio.reduce((sum, item) => sum + (item.items || 0), 0);
    const deltaText = healthDelta > 0 ? `+${healthDelta}` : String(healthDelta);
    const trustDelta = state.dayMetrics.trustDelta >= 0 ? `+${state.dayMetrics.trustDelta}` : String(state.dayMetrics.trustDelta);
    const loadDelta = state.dayMetrics.loadDelta >= 0 ? `+${state.dayMetrics.loadDelta}` : String(state.dayMetrics.loadDelta);
    const onboardingSummary = x.onboarding === "Complete" ? `${x.goal} · ${x.metric} · owner ${x.owner} · in client portfolio` : x.onboarding === "In progress" ? `${x.goal} · ${x.metric} · owner ${x.owner} · readiness held; not in client portfolio` : "No simulated onboarding start recorded";
    return `${report}\n\nEXECUTIVE DAY SUMMARY\nPriority client: ${priorityName || "Not selected"} · health ${baseline?.health ?? priorityClient?.health ?? "n/a"} → ${priorityClient?.health ?? "n/a"} (${deltaText} simulated points) · relationship signal ${state.dayMetrics.trust - state.dayMetrics.trustDelta} → ${state.dayMetrics.trust}/100 (${trustDelta})\nOpportunity: ${x.name} · ${x.score?.score ?? "unscored"}/100 · ${x.pipeline}\nTeam workload: 8 starting scenario items → ${state.dayMetrics.operationalLoad}/10 illustrative slots (${loadDelta}); this is a fixed scenario, not measured staff capacity.\nSimulated impact: ${healthDelta ? `${deltaText} health points after a reviewed incident decision. ` : "No client health change recorded. "}Contribution before fixed costs: ${money.format(economics().contributionBeforeFixedCosts)} (${state.dayMetrics.contributionDelta>=0?"+":""}${money.format(state.dayMetrics.contributionDelta)} vs starting model).\nOnboarding: ${onboardingSummary}.\n\nACTIONS PENDING\n${followUps.map((item) => `- ${item}`).join("\n")}\n\nDAY DECISIONS\n${dayDecisions.map((item) => `- ${item.event}: ${item.status}`).join("\n") || "- No decisions recorded"}\n- Growth direction: ${state.growthChoice || "Not recorded"}\n\nLIMITS\nIllustrative, deterministic scenario only. No campaign, client account or external workflow was changed. Contribution excludes fulfilment, returns, taxes, payment fees, fixed overhead and incrementality.`;
  }
  function downloadReport() {
    if (!state.report) return;
    const blob = new Blob([state.report], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "boost-executive-day-brief.md";
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }
  function moduleContent() {
    if (state.intro) return introView();
    const x = lead(); const c = account(); const eq = economics(); const scored = x.score || scoreOpportunity(x.signals);
    if (state.dayMode) return dayView();
    const riskAccount=portfolio.slice().sort((a,b)=>a.health-b.health)[0];
    const queueItems=portfolio.reduce((sum,a)=>sum+(a.items||0),0);
    const decisionCards=[
      {eyebrow:`CUSTOMER HEALTH · ${esc(riskAccount.name)}`,title:'Stabilise the account before changing delivery.',what:`Health ${riskAccount.health}/100 · ${riskAccount.signals?.[0]||'Review the account signals'}`,why:'Low confidence and unresolved work can increase churn risk and create avoidable client friction.',inputs:'Account health, open items and last recorded signal. No message content or predictive churn model.',alternatives:'Call now for speed; send a fact-led note for balance; wait for evidence and accept a slower response.',risk:'A fast response consumes capacity; waiting can weaken confidence.',action:riskAccount.next||'Assign an owner and agree the next update.',outcome:'Restore shared visibility and agree the next evidence-based decision.',approval:'Client-facing response and any media change require the account and media owners.',target:'intelligence',button:'Review customer intelligence'},
      {eyebrow:'CONTRIBUTION · SYNTHETIC MODEL',title:'Check contribution before scaling spend.',what:`Selected assumptions imply ${money.format(eq.contributionBeforeFixedCosts)} before fixed costs.`,why:'ROAS alone omits product margin, agency fees and fulfilment costs.',inputs:'Spend, attributed revenue, gross margin and agency fee entered locally; scenario revenue is held flat.',alternatives:'Defend margin, hold spend, or test growth against the same revenue assumption.',risk:'Lower spend can sacrifice unmodelled incremental demand; growth can spend more without added sales.',action:'Compare spend scenarios and validate gross margin, returns and fee definitions.',outcome:'Protect contribution while testing sustainable growth.',approval:'Budget and pricing decisions remain with the business owner.',target:'growth',button:'Compare growth scenarios'},
      {eyebrow:'OPERATIONS · ILLUSTRATIVE CAPACITY',title:'Make queue pressure visible.',what:`${queueItems} open work items across ${portfolio.length} fictional accounts · scenario capacity 10 item slots today.`,why:'Unowned work delays client answers and can hide delivery risks.',inputs:'Open synthetic tasks and a ten-slot capacity assumption; no team timesheets or live workload data.',alternatives:'Approve a scoped triage pilot; reject it and keep manual review; redesign the trigger first.',risk:'A loose rule can create false positives. A manual queue keeps control but costs team time.',action:'Rank by client impact, assign owners and rescope lower-priority work if the queue exceeds the scenario capacity.',outcome:'Give the team a realistic, agreed work-in-progress limit.',approval:'Team lead confirms capacity, priority and ownership; the ten-slot limit is a demo assumption.',target:'operations',button:'Review agency operations'},
      {eyebrow:`COMMERCIAL OPPORTUNITY · ${x.score?.score??scored.score}/100`,title:'Move a promising lead forward with evidence.',what:`${x.name} is ${x.pipeline.toLowerCase()}; score weights fit, intent, evidence and access.`,why:'Commercial fit is promising, while company identity, budget, authority and timing remain unverified.',inputs:'Synthetic brief fields only: fit, intent, evidence and access. Identity, budget, authority and timing are unknown.',alternatives:'Propose discovery with explicit validation questions, or nurture until intent is clearer.',risk:'Overconfident outreach can damage trust; waiting can let a timely opportunity cool.',action:'Confirm the business question and decision owner before drafting a tailored response.',outcome:'Build a qualified pipeline without overstating evidence.',approval:'Review every outreach draft; sending is not available in this demo.',target:'discovery',button:'Review prospect'}
    ];
    const renderDecisionCard=item=>`<article class="decision-card"><span class="eyebrow">${esc(item.eyebrow)}</span><h3>${esc(item.title)}</h3><dl><dt>What is happening</dt><dd>${esc(item.what)}</dd><dt>Why it matters</dt><dd>${esc(item.why)}</dd><dt>Evidence used</dt><dd>${esc(item.inputs)}</dd><dt>Alternatives</dt><dd>${esc(item.alternatives)}</dd><dt>Trade-off / risk</dt><dd>${esc(item.risk)}</dd><dt>Recommended action</dt><dd>${esc(item.action)}</dd><dt>Intended outcome</dt><dd>${esc(item.outcome)}</dd><dt>Human approval</dt><dd>${esc(item.approval)}</dd></dl><button class="secondary-btn" data-act="go" data-target="${esc(item.target)}">${esc(item.button)} →</button></article>`;
    const decisionsPage=`<h2>Decision Center</h2><p>One operating view of client health, contribution, opportunity and team workload. Each suggestion shows evidence and its approval boundary.</p><div class="decision-center">${decisionCards.map(renderDecisionCard).join('')}</div><div class="journey-guard">Rule-based recommendations from shared synthetic state; no predictive churn score, live data or autonomous action.</div>`;
    const pages = {
      discovery: `<h2>Prospect Discovery</h2><p>Find a fit from a fictional, clearly labelled opportunity set.</p><div class="ecosystem-grid">${state.leads.map(o=>`<button class="lead-choice" data-act="select-lead" data-id="${esc(o.id)}" aria-pressed="${o.id===x.id}"><strong>${esc(o.name)}</strong><small>${esc(o.vertical)} · ${esc(o.market)} · ${esc(o.source)}</small><small>${esc(o.signal)}</small></button>`).join("")}</div><div class="journey-guard">Synthetic scenarios only. No LinkedIn search, profile lookup or scraping is connected.</div><button class="primary-btn" data-act="next" data-target="enrichment">Enrich selected lead →</button>`,
      decisions: decisionsPage,
      fit: `<h2>What I could bring to Boost</h2><p>Experience is most useful when it solves a real operating problem. These examples connect Gracián’s professional background to the work shown in this prototype.</p><div class="ecosystem-grid"><article class="decision-card"><span class="eyebrow">PROFESSIONAL EXPERIENCE</span><h3>Customer Success & client operations</h3><p>More than three years in SaaS pricing intelligence, international customer management, Customer Success leadership and support operations.</p><p><strong>Applied here:</strong> visible client health, clear incident ownership, measured onboarding and review briefs.</p><button class="secondary-btn" data-act="go" data-target="copilot">Explore account review →</button></article><article class="decision-card"><span class="eyebrow">PROFESSIONAL EXPERIENCE</span><h3>Pricing, data & e-commerce</h3><p>Pricing intelligence, Power BI analysis, commercial reasoning, Zendesk workflows and customer training.</p><p><strong>Applied here:</strong> explainable product comparisons, contribution scenarios and source-quality guardrails.</p><button class="secondary-btn" data-act="go" data-target="pricing">Explore pricing questions →</button></article><article class="decision-card"><span class="eyebrow">PROTOTYPE CAPABILITY</span><h3>Automation, applications & AI systems</h3><p>Working prototypes demonstrate workflow design, synthetic data handling, review gates and host-neutral multi-agent integration patterns.</p><p><strong>Applied here:</strong> a shared pipeline and local automation approval; no live account, campaign or AI system is connected.</p><button class="secondary-btn" data-act="go" data-target="nexus">Explore process coordination →</button></article><article class="decision-card"><span class="eyebrow">WORKING STYLE</span><h3>International communication</h3><p>Customer work across markets, with Spanish, English and Italian communication.</p><p><strong>Applied here:</strong> an English-first workspace adapted to Bangkok local time. Any localization can be reviewed with Boost’s team.</p><button class="primary-btn" data-act="first90">Explore a practical 30 · 60 · 90 day plan →</button></article></div><div class="journey-guard"><strong>Evidence boundary:</strong> work history above reflects Gracián’s supplied professional background. The Boost workflows, sample clients, scores and impacts are fictional prototypes, not Boost results.</div>`,
      enrichment: `<h2>Lead Enrichment</h2><p>Validate the synthetic brief and mark what still needs human discovery.</p><div class="panel panel-pad"><strong>${esc(x.name)}</strong><div class="ecosystem-list"><div><b>Market</b><span>${esc(x.market)} · stated in sample brief</span></div><div><b>Need</b><span>${esc(x.challenge)}</span></div><div><b>Source</b><span>${esc(x.source)} · synthetic, not a real contact source</span></div><div><b>Verification</b><span>Company identity, budget, contact, authority and timing remain unverified.</span></div></div></div><button class="primary-btn" data-act="enrich">Run local validation</button> ${x.enriched?'<span class="badge watch">Brief validated · unknowns retained</span>':''} <button class="secondary-btn" data-act="next" data-target="scoring">Continue to scoring →</button>`,
      scoring: `<h2>Lead Scoring</h2><p>Each dimension contributes visibly to a 100-point sample score.</p><div class="ecosystem-grid">${Object.entries(x.signals).map(([k,v])=>`<label class="field"><span>${({fit:"Business fit",intent:"Intent",evidence:"Evidence",access:"Access"})[k]} · ${v}/5 (${({fit:30,intent:30,evidence:25,access:15})[k]}% weight)</span><input type="range" min="0" max="5" value="${v}" data-signal="${k}"></label>`).join("")}</div><div class="journey-score"><span class="score-ring">${scored.score}</span><div><b>${scored.band.toUpperCase()}</b><div class="hint">Rule-based prioritization; not a predictive model.</div></div></div><button class="primary-btn" data-act="score">Save qualification</button> <button class="secondary-btn" data-act="next" data-target="outreach">Open Outreach Studio →</button>`,
      outreach: `<h2>Outreach Studio</h2><p>Personalize around the stated business question. A human must review; sending is unavailable.</p><div class="journey-guard">Draft only · no email or external outreach backend connected.</div><button class="primary-btn" data-act="draft">Generate editable draft</button><button class="secondary-btn" data-act="review-draft" ${x.draft?"":"disabled"}>Mark reviewed</button><textarea class="field ecosystem-draft" id="ecosystemDraft" aria-label="Editable outreach draft">${esc(x.draft)}</textarea><span class="badge ${x.draftReviewed?"":"watch"}">${x.draftReviewed?"Human review recorded":"Not reviewed"}</span>`,
      pipeline: `<h2>Sales Pipeline</h2><p>Move the same lead through a transparent state sequence.</p><div class="pipeline-row">${["New","Enriched","Qualified","Discovery meeting proposed","Converted"].map(s=>`<span class="pipeline-chip ${x.pipeline===s?"selected":""} ${["New","Enriched","Qualified","Discovery meeting proposed","Converted"].indexOf(s)<["New","Enriched","Qualified","Discovery meeting proposed","Converted"].indexOf(x.pipeline)?"done":""}">${esc(s)}</span>`).join("")}</div><p><strong>${esc(x.name)}</strong> · ${esc(x.pipeline)}${x.score?` · ${x.score.score}/100 ${esc(x.score.band)}`:" · not yet scored"}</p><button class="secondary-btn" data-act="pipeline-advance" ${x.pipeline==="Converted"?"disabled":""}>Record next step</button> <button class="primary-btn" data-act="convert" ${x.pipeline!=="Discovery meeting proposed"?"disabled":""}>Convert to onboarding</button>`,
      conversion: `<h2>Client Conversion</h2><p>Conversion transfers the selected opportunity into the same shared onboarding queue.</p><div class="panel panel-pad"><strong>${esc(x.name)}</strong><div class="hint">Pipeline: ${esc(x.pipeline)} · score: ${x.score?.score ?? "not assessed"}</div><p>${x.onboarding?`Conversion recorded · onboarding ${esc(x.onboarding)}.`:"Conversion is enabled after a discovery meeting is proposed. It creates a fictional onboarding record, not a real CRM account."}</p><button class="primary-btn" data-act="convert" ${x.pipeline!=="Discovery meeting proposed"?"disabled":""}>Create simulated client</button> <button class="secondary-btn" data-act="next" data-target="onboarding">Go to onboarding queue →</button></div>`,
      onboarding: `<h2>Smart Onboarding</h2><p>Set an outcome, metric, owner and first review before the account enters the portfolio.</p>${state.leads.filter(o=>o.onboarding&&o.onboarding!=="Complete").map(o=>`<div class="panel panel-pad"><strong>${esc(o.name)}</strong><div class="ecosystem-grid"><label class="field">Business outcome<select data-onboard="goal"><option ${state.dayChoices.onboardingGoal==="Make contribution visible"?"selected":""}>Make contribution visible</option><option ${state.dayChoices.onboardingGoal==="Improve measurement confidence"?"selected":""}>Improve measurement confidence</option><option ${state.dayChoices.onboardingGoal==="Build a consistent review cadence"?"selected":""}>Build a consistent review cadence</option></select></label><label class="field">Success measure<select data-onboard="metric"><option ${state.dayChoices.onboardingMeasure==="Measurement-source completeness"?"selected":""}>Measurement-source completeness</option><option ${state.dayChoices.onboardingMeasure==="Contribution after media and fee"?"selected":""}>Contribution after media and fee</option><option ${state.dayChoices.onboardingMeasure==="Client review actions completed"?"selected":""}>Client review actions completed</option></select></label><label class="field">Owner<select data-onboard="owner"><option ${state.dayChoices.onboardingOwner==="Analytics owner"?"selected":""}>Analytics owner</option><option ${state.dayChoices.onboardingOwner==="Account owner"?"selected":""}>Account owner</option><option ${state.dayChoices.onboardingOwner==="Paid media lead"?"selected":""}>Paid media lead</option></select></label><label class="field">First review (days)<input data-onboard="days" type="number" min="7" max="90" value="30"></label></div><button class="primary-btn" data-act="finish-onboarding" data-id="${esc(o.id)}">Complete onboarding</button></div>`).join("") || `<div class="callout">No converted prospects waiting. Convert a qualified opportunity to create the onboarding record.</div>`}<div class="hint">${state.accounts.length} completed fictional onboarding record(s) now in the shared book.</div>`,
      intelligence: `<h2>Customer Intelligence</h2><p>Prioritize accounts with visible operating signals, then record a response.</p><div class="ecosystem-list">${portfolio.map(a=>`<button class="account-card" data-act="select-account" data-id="${esc(a.name)}"><strong>${esc(a.name)}</strong><span>Health ${a.health}/100 · ${a.health<50?"At risk":a.health<70?"Watch":"Healthy"}</span><small>${esc(a.signals?.[0]||"No active signal")}</small></button>`).join("")}</div>${c?`<div class="callout"><strong>Selected: ${esc(c.name)}</strong><br>${esc(c.next||"Review the client outcome and confirm the next owner.")}</div><button class="primary-btn" data-act="go" data-target="incidents">Review alert →</button>`:""}`,
      incidents: `<h2>Incident Desk</h2><p>Use a shared portfolio signal, evidence and owner to produce a safe response plan.</p>${c?`<div class="journey-guard"><strong>${esc(c.name)}:</strong> ${esc(activeIncident()?.reason||"No threshold currently crossed; manual review is still available.")}</div><label class="field">Evidence completeness <input type="range" min="0" max="100" value="65" data-evidence><span data-evidence-label>65%</span></label><div class="callout"><strong>${esc(INCIDENT_PLANS[activeIncident()?.type||"tracking"].title)}</strong><br>${esc(INCIDENT_PLANS[activeIncident()?.type||"tracking"].hold)}</div><button class="primary-btn" data-act="resolve-incident">Record reviewed response</button><p class="hint">${state.incidentReviewed.includes(c.name)?"Response reviewed and resolved in simulation.":"No live ticket or customer message is created."}</p>`:"<p>Select a client first.</p>"}`,
      operations: `<h2>Agency Operations</h2><p>Shared task queue, approval gate and local audit trail.</p><div class="ecosystem-list">${portfolio.flatMap(a=>(a.items||0)>0?[`<div class="account-card"><strong>${esc(a.name)}</strong><span>${a.items} open operating item(s)</span><small>Owner: ${esc(a.owner)}</small></div>`]:[]).join("")||'<div class="callout">No open client tasks.</div>'}</div><div class="panel panel-pad"><strong>Suggested automation</strong><p>When tracking coverage is below 90%, create a triage task with the source and owner attached.</p><label><input type="checkbox" data-approval checked> Require human approval</label><p><button class="secondary-btn" data-act="propose-workflow">Preview proposal</button> <button class="primary-btn" data-act="approve-workflow" ${state.workflow.proposed?"":"disabled"}>Approve simulation</button></p><div class="hint">${state.workflow.approved?"Approved locally; no task system was changed.":state.workflow.proposed?"Awaiting review.":"No proposal yet."}</div></div>`,
      pricing: `<h2>E-commerce & Pricing Intelligence</h2><p>Translate competitive research into a cautious commercial question. Every row below is fictional; no live crawling or market feed is connected.</p><div class="table-wrap"><table><thead><tr><th>SAMPLE PRODUCT</th><th>CLIENT PRICE</th><th>SYNTHETIC COMPARABLE RANGE</th><th>READ</th></tr></thead><tbody>${pricingSamples.map((p)=>`<tr><td>${p.product}</td><td>${money.format(p.own)}</td><td>${p.market}</td><td>${p.signal}</td></tr>`).join("")}</tbody></table></div><label class="field">Next commercial question<select data-day-choice="pricingChoice"><option value="validate-comparables" ${state.pricingChoice==="validate-comparables"?"selected":""}>Validate comparable products and shipping</option><option value="model-promo" ${state.pricingChoice==="model-promo"?"selected":""}>Model promotion against contribution</option><option value="review-bundle" ${state.pricingChoice==="review-bundle"?"selected":""}>Review bundle value before discounting</option></select></label><div class="journey-guard">Price is not margin. Confirm product cost, fulfilment, discounts, returns and market comparability before recommending a change.</div><button class="primary-btn" data-act="pricing-decision">Record research question</button><p class="hint">${esc(state.pricingStatus||"No pricing recommendation recorded.")} · Synthetic EUR display; no FX conversion.</p>`,
      creative: `<h2>Creative Intelligence</h2><p>Turn a client question into a testable creative brief without pretending to have ad-platform data.</p><div class="ecosystem-grid">${creativeSamples.map((item)=>`<button class="lead-choice" data-act="select-creative" data-id="${item.id}" aria-pressed="${state.creativeChoice===item.id}"><strong>${item.name}</strong><small>${item.format}</small><small>${item.hypothesis}</small></button>`).join("")}</div>${(()=>{const item=creativeSamples.find((s)=>s.id===state.creativeChoice)||creativeSamples[0];return `<div class="callout"><strong>Hypothesis:</strong> ${item.hypothesis}<br><strong>Guardrail:</strong> ${item.guardrail}</div>`})()}<label class="field">Measurement plan<input data-creative-measure placeholder="e.g. qualified product views, add-to-cart, contribution" value="${esc(state.creativeMeasure||"")}"></label><button class="primary-btn" data-act="creative-decision">Save experiment brief</button><p class="hint">${esc(state.creativeStatus||"Brief not saved")} · Planning simulation only; nothing is launched.</p>`,
      copilot: `<h2>Account Manager Copilot</h2><p>Prepare for a client review from the same portfolio signals used by Customer Intelligence.</p>${c?`<div class="callout"><strong>${esc(c.name)} · health ${c.health}/100 · ${c.items||0} open item(s)</strong><br>${esc((c.signals||[]).slice(0,2).join(" · "))}</div><label class="field">Meeting focus<textarea data-copilot-focus placeholder="What should the client leave the meeting knowing?">${esc(state.copilotFocus||c.next||"")}</textarea></label><button class="primary-btn" data-act="copilot-brief">Prepare review brief</button>${state.copilotBrief?`<pre class="journey-output">${esc(state.copilotBrief)}</pre>`:""}<p class="hint">Rule-based template using visible synthetic account data. No model or CRM is connected.</p>`:"<p>Select a client in Customer Intelligence first.</p>"}`,
      conversation: `<h2>Knowledge Assistant</h2><p>A small, local retrieval example for consistent customer operations guidance.</p><label class="field">Ask about<select data-day-choice="conversationTopic"><option value="onboarding" ${state.conversationTopic==="onboarding"?"selected":""}>Client onboarding</option><option value="performance" ${state.conversationTopic==="performance"?"selected":""}>Performance questions</option><option value="escalation" ${state.conversationTopic==="escalation"?"selected":""}>Escalation and updates</option></select></label><button class="primary-btn" data-act="ask-knowledge">Ask the local guide</button>${state.conversationReply?`<div class="callout" role="status">${esc(state.conversationReply)}</div>`:""}<div class="journey-guard">Rule-based sample answers only. No chat model, company knowledge base or external service is connected.</div>`,
      growth: `<h2>Growth Intelligence</h2><p>Compare the same revenue and margin assumptions across three spend scenarios.</p><div class="ecosystem-grid">${Object.entries({spend:"Monthly media spend (€)",revenue:"Attributed revenue (€)",grossMargin:"Gross margin (0–1)",agencyFee:"Agency fee (€)"}).map(([k,label])=>`<label class="field">${label}<input type="number" step="${k==="grossMargin"?"0.01":"500"}" min="0" data-econ="${k}" value="${state.economics[k]}"></label>`).join("")}</div><div class="journey-guard">ROAS is not profit. The model excludes returns, fulfilment, taxes, payment fees, fixed costs and incrementality.</div><div class="table-wrap"><table><thead><tr><th>SPEND SCENARIO</th><th>ROAS</th><th>CONTRIBUTION BEFORE FIXED COSTS</th><th>READ</th></tr></thead><tbody>${compareSpendScenarios(state.economics).map(r=>`<tr><td>${r.adjustment<0?"−15%":r.adjustment>0?"+20%":"Hold"} · ${money.format(r.spend)}</td><td>${r.roas.toFixed(2)}×</td><td>${money.format(r.contributionBeforeFixedCosts)}</td><td>${r.status==="below-model-floor"?"Below model floor":"Positive before fixed costs"}</td></tr>`).join("")}</tbody></table></div><button class="primary-btn" data-act="growth-decision">Record recommendation</button><p class="hint">Current recorded direction: ${esc(state.growthChoice)}</p>`,
      reporting: `<h2>Executive Reporting</h2><p>Build a compact readout from the same prospect, account, incident, automation and economics state.</p><button class="primary-btn" data-act="report">Generate executive report</button><button class="secondary-btn" data-act="copy-report" ${state.report?"":"disabled"}>Copy report</button><button class="secondary-btn" data-act="download-report" ${state.report?"":"disabled"}>Download Markdown brief</button><pre class="journey-output" id="boostReport">${esc(state.report||"Your synthetic executive summary will appear here.")}</pre>`,
      nexus: `<h2>Process Orchestration</h2><p>Observe the simulated work queue and specialist hand-offs. No agent or external task runner is invoked.</p><div class="ecosystem-grid">${["Discovery Analyst","Customer Success Lead","Performance Analyst","Operations Coordinator"].map((n,i)=>`<div class="panel panel-pad"><span class="badge ${i===state.dayIndex%4?"watch":""}">${i===state.dayIndex%4?"Active simulation":"Standby"}</span><h3>${n}</h3><div class="hint">${["Qualify stated business fit","Prioritize account health","Compare contribution scenarios","Record approval and audit events"][i]}</div></div>`).join("")}</div><h3>Process queue</h3><ol>${["Discover → enrich → score","Outreach draft → pipeline decision","Conversion → onboarding → portfolio","Monitor → respond → recommend → report"].map((x,i)=>`<li>${x} · <strong>${i===0?"Synthetic lead selected":i===1?(lead().draftReviewed?"Draft reviewed · not sent":"Awaiting human draft review"):i===2?(lead().onboarding||"Awaiting conversion"):state.report?"Executive brief ready":"In progress"}</strong></li>`).join("")}</ol><div class="journey-guard">This module exposes a versioned, host-neutral snapshot and event adapter contract in demo-manifest.json. No external task runner or undocumented API is assumed.</div>`,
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
    if (i === 2) choices = `<label class="field">Evidence completeness <span data-day-evidence-label>${state.dayChoices.incidentEvidence}%</span><input type="range" min="0" max="100" value="${state.dayChoices.incidentEvidence}" data-day-evidence></label><label class="field">Response decision<select data-day-choice="incident"><option value="resolve" ${state.dayChoices.incident === "resolve" ? "selected" : ""}>Resolve after verified checks</option><option value="hold" ${state.dayChoices.incident === "hold" ? "selected" : ""}>Hold and gather more evidence</option></select></label><div class="journey-guard">Resolution requires at least 50% evidence in this illustrative simulation. Below that, the safe outcome is to hold.</div>`;
    if (i === 3) choices = `<div class="callout">Trigger: tracking evidence below the sample threshold. Proposed action: open a triage task with source and owner attached. A person still confirms any client-facing update.</div><fieldset class="choice-fieldset"><legend>What should the team do?</legend>${[["approve","Approve a two-item pilot","Frees two illustrative work slots; false positives are still possible."],["reject","Hold for redesign","Keeps the manual queue; avoids noise from a weak trigger."]].map(([value,label,cost])=>`<label class="choice-tile"><input type="radio" name="dayAutomation" data-day-choice="automation" value="${value}" ${state.dayChoices.automation===value?"checked":""}><span><strong>${label}</strong><small>${cost}</small></span></label>`).join("")}</fieldset><div class="journey-guard">Approval changes scenario capacity only. Nothing is written to a task system or executed.</div>`;
    if (i === 4) choices = `<div class="table-wrap"><table><thead><tr><th>SCENARIO</th><th>ROAS</th><th>CONTRIBUTION BEFORE FIXED COSTS</th><th>TRADE-OFF</th></tr></thead><tbody>${compareSpendScenarios(initialEconomics).map((x,n)=>`<tr><td>${["Defend · −15% spend","Hold · current spend","Test · +20% spend"][n]}</td><td>${x.roas.toFixed(2)}×</td><td>${money.format(x.contributionBeforeFixedCosts)}</td><td>${["Less media risk; may miss demand","Keeps current pace","More spend; sales uplift is not assumed"][n]}</td></tr>`).join("")}</tbody></table></div><label class="field">Recommendation<select data-day-choice="growth"><option value="defend" ${state.dayChoices.growth === "defend" ? "selected" : ""}>Defend margin · −15%</option><option value="hold" ${state.dayChoices.growth === "hold" ? "selected" : ""}>Hold current spend</option><option value="test" ${state.dayChoices.growth === "test" ? "selected" : ""}>Test growth · +20% with a guardrail</option></select></label><p class="hint">Revenue and product margin stay flat across these scenarios. Contribution excludes fulfilment, refunds, taxes and fixed costs; this is a sensitivity check, not a forecast.</p>`;
    if (i === 5) choices = `<label class="field">Editable draft<textarea class="field ecosystem-draft" data-day-draft aria-label="A Day at Boost outreach draft">${esc(state.dayChoices.draft || buildDraft(lead()))}</textarea></label><label class="draft-guard"><input type="checkbox" data-day-draft-reviewed ${state.dayChoices.draftReviewed ? "checked" : ""}> I reviewed this draft. Keep it unsent.</label><div class="journey-guard">There is no send control or outreach backend in this demo.</div>`;
    if (i === 1) choices = `<label class="field">Client to prioritize<select data-day-choice="accountName">${accountOptions}</select></label><fieldset class="choice-fieldset"><legend>What does the client hear first?</legend>${[["call","Call now","Reassures quickly, costs more team time."],["factNote","Send a fact-led update","Balances reassurance with a smaller time cost."],["wait","Wait for certainty","Preserves focus now, risks leaving the client waiting."]].map(([value,label,cost])=>`<label class="choice-tile"><input type="radio" name="dayClientResponse" data-day-choice="clientResponse" value="${value}" ${state.dayChoices.clientResponse===value?"checked":""}><span><strong>${label}</strong><small>${cost}</small></span></label>`).join("")}</fieldset><p class="hint">The selected response will change simulated trust and the team's open work.</p>`;
    if (i === 6) choices = `<label class="field">Pipeline next step<select data-day-choice="pipeline"><option value="meeting" ${state.dayChoices.pipeline === "meeting" ? "selected" : ""}>Propose discovery; identity, budget and authority still need confirmation</option><option value="nurture" ${state.dayChoices.pipeline === "nurture" ? "selected" : ""}>Keep qualified and nurture while evidence develops</option></select></label><p class="hint">Your decision updates the same lead shown in Sales Pipeline. The next step separately decides whether a client is created.</p>`;
    if (i === 7) choices = state.dayChoices.pipeline === "meeting" ? `<label class="field">Discovery outcome<select data-day-choice="conversion"><option value="convert" ${state.dayChoices.conversion==="convert"?"selected":""}>Simulate a validated start; create an onboarding record</option><option value="hold" ${state.dayChoices.conversion==="hold"?"selected":""}>Keep qualified until scope and ownership are clear</option></select></label>${state.dayChoices.conversion==="convert"?`<div class="ecosystem-grid"><label class="field">First business outcome<select data-day-choice="onboardingGoal"><option ${state.dayChoices.onboardingGoal==="Make contribution visible"?"selected":""}>Make contribution visible</option><option ${state.dayChoices.onboardingGoal==="Improve measurement confidence"?"selected":""}>Improve measurement confidence</option><option ${state.dayChoices.onboardingGoal==="Build a consistent review cadence"?"selected":""}>Build a consistent review cadence</option></select></label><label class="field">First measure<select data-day-choice="onboardingMeasure"><option ${state.dayChoices.onboardingMeasure==="Measurement-source completeness"?"selected":""}>Measurement-source completeness</option><option ${state.dayChoices.onboardingMeasure==="Contribution after media and fee"?"selected":""}>Contribution after media and fee</option><option ${state.dayChoices.onboardingMeasure==="Client review actions completed"?"selected":""}>Client review actions completed</option></select></label><label class="field">Named owner<select data-day-choice="onboardingOwner"><option ${state.dayChoices.onboardingOwner==="Analytics owner"?"selected":""}>Analytics owner</option><option ${state.dayChoices.onboardingOwner==="Account owner"?"selected":""}>Account owner</option><option ${state.dayChoices.onboardingOwner==="Paid media lead"?"selected":""}>Paid media lead</option></select></label><label class="field">Onboarding pace<select data-day-choice="onboardingPace"><option value="structured" ${state.dayChoices.onboardingPace==="structured"?"selected":""}>Structured · more clarity, more setup time</option><option value="expedited" ${state.dayChoices.onboardingPace==="expedited"?"selected":""}>Expedited · faster start, more open work</option></select></label></div>`:""}<p class="hint">A synthetic onboarding record starts as “In progress”. It enters the client book only after readiness is confirmed.</p>`:`<div class="callout">The lead remains in nurture. No client or onboarding record is created until intent is confirmed.</div>`;
    if (i === 8) choices = state.pendingAccount ? `<div class="callout"><strong>${esc(state.pendingAccount.name)} · onboarding in progress</strong><br>Outcome: ${esc(lead().goal)} · measure: ${esc(lead().metric)} · owner: ${esc(lead().owner)}</div><fieldset class="choice-fieldset"><legend>Are the hand-off basics confirmed?</legend><label class="choice-tile"><input type="radio" name="dayOnboardingReadiness" data-day-choice="onboardingReady" value="complete" ${state.dayChoices.onboardingReady==="complete"?"checked":""}><span><strong>Confirm the source definitions and first review owner</strong><small>Complete the simulated onboarding and add the account to the portfolio. More setup work is carried into the team queue.</small></span></label><label class="choice-tile"><input type="radio" name="dayOnboardingReadiness" data-day-choice="hold" value="hold" ${state.dayChoices.onboardingReady==="hold"?"checked":""}><span><strong>Hold delivery until one item is confirmed</strong><small>Keep the client in onboarding; accept one more team follow-up before delivery starts.</small></span></label></fieldset>`:`<div class="callout">No client start is ready for onboarding. The opportunity remains in its recorded pipeline stage.</div>`;
    const descriptions = [
      `Selected lead: ${esc(lead().name)}.`,
      `Portfolio: ${portfolio.length} accounts · selected: ${esc(state.dayChoices.accountName)} · simulated trust ${state.dayMetrics.trust}/100 · ${state.dayMetrics.operationalLoad} team items.`,
      `Selected client: ${esc(account()?.name || "none")} · ${esc(activeIncident()?.reason || "review the current signal")}.`,
      state.workflow.proposed ? "The triage-task proposal is ready for your approval decision." : "Inspect the trigger, action and approval boundary before deciding.",
      `Contribution at current assumptions: ${money.format(economics().contributionBeforeFixedCosts)} before fixed costs.`,
      "Prepare a fact-led message that stays editable and unsent.",
      `Lead: ${esc(lead().name)} · ${esc(lead().pipeline)}.`,
      `${state.pendingAccount?"Onboarding in progress · "+state.pendingAccount.name:state.accounts.length?"Onboarding complete":"No conversion recorded"} · ${state.dayMetrics.operationalLoad} open team items · contribution ${money.format(economics().contributionBeforeFixedCosts)}.`,
      `${state.pendingAccount?"Ready to complete the hand-off or hold for one more confirmation.":"No onboarding hand-off requires action."}`,
      "The final brief connects your client, team, margin, onboarding and pipeline decisions.",
    ];
    return `<div class="day-banner"><div><div class="eyebrow">A Day at Boost · reproducible simulation</div><h2>${esc(d[2])}</h2><p>${esc(d[3])}</p></div><div><span class="demo-tag">${d[1]} ICT · Bangkok scenario</span><button class="secondary-btn" data-act="reset-day">Restart scenario</button></div></div><div class="day-timezone">Bangkok time · ICT (UTC+7) · fictional operating day</div><section class="day-scoreboard" aria-label="Live simulated business signals"><div><span>Client relationship</span><strong>${state.dayMetrics.trust}<small>/100</small></strong><em>${state.dayMetrics.trustDelta>=0?"+":""}${state.dayMetrics.trustDelta} today</em></div><div><span>Team open work</span><strong>${state.dayMetrics.operationalLoad}<small>/10 slots</small></strong><em>${state.dayMetrics.loadDelta>0?"+":""}${state.dayMetrics.loadDelta} items</em></div><div><span>Contribution</span><strong>${money.format(economics().contributionBeforeFixedCosts)}</strong><em>${state.dayMetrics.contributionDelta>=0?"+":""}${money.format(state.dayMetrics.contributionDelta)} vs starting model</em></div><div><span>Pipeline</span><strong>${esc(lead().pipeline)}</strong><em>${esc(lead().name)}</em></div></section><div class="day-progress"><span style="width:${Math.round(state.dayDone.length/DAY.length*100)}%"></span></div><div class="day-timeline">${DAY.map((t,n)=>`<div class="day-task ${state.dayDone.includes(n)?"done":""} ${i===n?"current":""}"><span>${String(n+1).padStart(2,"0")} · ${t[1]} ICT</span><strong>${esc(t[2])}</strong><small>${state.dayDone.includes(n)?"Recorded":i===n?"Your decision":"Ahead"}</small></div>`).join("")}</div><div class="panel panel-pad day-decision"><div class="eyebrow">Decision ${i+1} of ${DAY.length} · ${esc(d[0])}</div><h3>${esc(d[2])}</h3><p>${descriptions[i]}</p>${choices}${state.dayNotice?`<div class="journey-guard" role="alert">${esc(state.dayNotice)}</div>`:""}<button class="primary-btn" data-act="complete-day" data-index="${i}">${i===9?"Generate the executive brief":"Record the decision and continue"} →</button> ${i>0?`<button class="secondary-btn" data-act="day-module" data-target="${esc(d[0])}">Open ${esc(MODULES.find(m=>m[0]===d[0])?.[1]||d[0])}</button>`:""}</div>${state.report?`<details open><summary>End-of-day executive brief</summary><pre class="journey-output">${esc(state.report)}</pre><button class="secondary-btn" data-act="download-report">Download executive brief</button></details>`:""}<p class="hint">Your decisions carry forward. Restart restores the same synthetic opening and choices.</p>`;
  }
  function chatAnswer(prompt) {
    const answers = {
      health: "Customer Health turns visible signals into a calm prioritisation loop: health score, open items, renewal horizon, evidence and a named human next step. Nothing is hidden behind a churn claim. เรายึดข้อมูลที่อธิบายได้ก่อนเสมอ — evidence first.",
      security: "The security layer is deliberately boring: synthetic fixtures, local browser state, no live credentials, no external sends, human approval before simulated automation and an audit trail for each decision. It demonstrates the control boundary, not a production security certification.",
      behind: "Behind the pretty surface is a host-neutral operating system: discovery → enrichment → scoring → outreach draft → pipeline → onboarding → customer intelligence → operations → pricing → creative → copilot → knowledge → growth → reporting. Each module shares one local state so a decision has consequences elsewhere.",
      flow: "Try this: start A Day at Boost, prioritise an account, choose resolve or hold, review the automation proposal, then compare growth scenarios. The final executive brief records your choices. Bangkok time is shown as ICT (UTC+7), while money stays synthetic EUR so we do not invent a reporting currency.",
      hello: "ยินดีต้อนรับนะคะ — this is a small, warm operating room for good decisions. I kept it practical: customer context, commercial thinking, creative questions and safe automation, all with a person in the loop."
    };
    const normalized = String(prompt || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const key = /health|customer|client|salud|cuenta/.test(normalized) ? "health"
      : /security|secure|privacy|seguridad|credential|credential|access|control/.test(normalized) ? "security"
        : /behind|under the hood|what is this|bodytone|bodytone|stack|built/.test(normalized) ? "behind"
          : /flow|journey|day at boost|how do i|como funciona|paso|process/.test(normalized) ? "flow"
            : "hello";
    return answers[key];
  }
  function chatView() {
    return `<section class="boost-guide-panel" aria-label="Interactive Boost guide"><div class="chat-heading"><div><div class="eyebrow">BOOST GUIDE · BANGKOK / ICT</div><h2>Ask the operating system</h2><p>สวัสดีค่ะ Chloe · a local, interactive walkthrough of what sits behind the interface.</p></div><span class="demo-tag">No live model · synthetic context</span></div><div class="chat-thread" role="log" aria-live="polite">${state.chatMessages.slice(-6).map(m=>`<div class="chat-bubble ${m.role}"><span>${m.role === "guide" ? "Boost guide" : "You"}</span><p>${esc(m.text)}</p></div>`).join("")}</div><div class="chat-prompts"><button class="secondary-btn" data-act="chat-prompt" data-prompt="customer health">Customer Health</button><button class="secondary-btn" data-act="chat-prompt" data-prompt="security">Security layer</button><button class="secondary-btn" data-act="chat-prompt" data-prompt="what is behind this?">What's behind this?</button><button class="secondary-btn" data-act="chat-prompt" data-prompt="show me the flow">Show me the flow</button></div><form class="chat-form" data-chat-form><label class="sr-only" for="boostChatInput">Ask the Boost guide</label><input id="boostChatInput" name="message" value="${esc(state.chatDraft)}" placeholder="Ask in English… or say สวัสดีค่ะ" autocomplete="off"><button class="primary-btn" type="submit">Ask</button></form><p class="hint">Interactive explanation only: no external knowledge base, account access or message sending is connected.</p></section>`;
  }
  function render() {
    if (!root) return;
    const leadItem = lead();
    if (state.intro) {
      root.innerHTML = introView();
      persist();
      root.dispatchEvent(new CustomEvent("boost:state-change", { detail: getSnapshot() }));
      return;
    }
    root.innerHTML = `<div class="boost-workspace"><div class="boost-head"><div><div class="eyebrow">BOOST ECOM ADS · WORKING PRODUCT DEMO</div><h1>One connected customer growth system.</h1><p>Move a fictional opportunity through acquisition, delivery, customer intelligence and commercial decisions.</p></div><div class="boost-controls"><span class="demo-tag">Synthetic data · no connected systems</span><button class="secondary-btn" data-act="intro-home">Welcome</button><button class="secondary-btn" data-act="open-portfolio">Client book</button><a class="boost-portfolio-link" href="automation-showcase.html">Portfolio</a><button class="primary-btn" data-act="toggle-day">${state.dayMode?"Exit A Day at Boost":"Start A Day at Boost"}</button></div></div>${boostLaunch&&!state.dayMode?`<aside class="boost-welcome"><div><span class="eyebrow">สวัสดีค่ะ CHLOE · BANGKOK / ICT</span><p>Customer context, commercial thinking and safe automation — brought together with a little Bangkok warmth.</p><small>ยินดีต้อนรับ · Explore the system in English; the Thai touches are here to make it feel like yours.</small></div></aside>`:""}${state.dayMode?"":`<aside class="boost-context"><strong>Gracián’s operating lens</strong><span>Customer Success leadership · international clients · SaaS pricing</span><span>E-commerce · Power BI analytics · Zendesk service operations</span><span>Automation and AI prototypes shaped around human review</span><small>This demonstration shows how those experiences could combine in Boost’s day-to-day work. Sample outcomes are fictional.</small></aside><div class="ecosystem-summary"><span><b>${state.leads.length}</b> synthetic opportunities</span><span><b>${state.leads.filter(o=>o.onboarding==="Complete").length}</b> new portfolio accounts</span><span><b>${portfolio.length}</b> accounts in book</span><span><b>${portfolio.filter(a=>a.health<70).length}</b> account alerts</span><span class="hint">Selected: ${esc(leadItem.name)} · ${esc(leadItem.pipeline)}</span></div><nav class="ecosystem-tabs" aria-label="Boost operating modules">${MODULES.map(([id,label],i)=>`<button data-act="tab" data-target="${id}" aria-current="${state.activeModule===id?"page":"false"}"><small>${String(i+1).padStart(2,"0")}</small>${label}</button>`).join("")}</nav>`}<section class="panel panel-pad ecosystem-content" aria-live="polite">${moduleContent()}</section>${boostLaunch&&!state.dayMode?chatView():""}<details class="journey-events"><summary>Process activity and integration notes</summary><p class="hint">Versioned, host-neutral events carry only synthetic identifiers and state metadata. A host can subscribe to this module and request a snapshot; no external integration API is assumed.</p><ul>${state.decisions.slice(-8).reverse().map(d=>`<li><code>boost:${esc(d.event)}</code> · ${esc(d.status)}</li>`).join("")||"<li>No events yet.</li>"}</ul></details></div>`;
    persist();
    root.dispatchEvent(new CustomEvent("boost:state-change", { detail: getSnapshot() }));
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return; const act = b.dataset.act; const x = lead(); const c = account();
    if (act === "tab") { state.activeModule=b.dataset.target; render(); }
    if (act === "next" || act === "go" || act === "day-module") { state.intro=false; state.activeModule=b.dataset.target; if(act==="day-module")state.dayMode=false; render(); }
    if (act === "toggle-day") { state.dayMode=!state.dayMode; render(); }
    if (act === "intro-quick") { state.introMode="quick"; state.introStep=0; state.quickSteps=[]; render(); }
    if (act === "intro-back") { state.introMode="welcome"; state.bangkokNote=false; render(); }
    if (act === "bangkok-note") { state.bangkokNote=!state.bangkokNote; render(); }
    if (act === "intro-home") { state.intro=true; state.introMode="welcome"; state.bangkokNote=false; state.dayMode=false; render(); }
    if (act === "open-portfolio") root.dispatchEvent(new CustomEvent("boost:open-portfolio", { bubbles: true }));
    if (act === "intro-explore") { state.intro=false; state.dayMode=false; render(); }
    if (act === "intro-day") { state.intro=false; state.introMode="welcome"; state.dayMode=true; state.dayIndex=0; state.dayDone=[]; state.report=""; render(); }
    if (act === "quick-next") {
      const step=state.introStep;
      if(step===0){const chosen=portfolio.find((p)=>p.name===state.quickChoices.accountName)||portfolio[0];state.selectedAccount=chosen.name;const effects={call:[9,2],factNote:[5,1],wait:[-7,0]}[state.quickChoices.response];state.dayMetrics.trust=Math.max(0,Math.min(100,64+effects[0]));state.dayMetrics.trustDelta=effects[0];state.dayMetrics.operationalLoad=8+effects[1];state.dayMetrics.loadDelta=effects[1];state.quickSteps[0]={event:"client-priority",status:`${chosen.name} · ${state.quickChoices.response} · ${effects[0]>=0?"+":""}${effects[0]} trust · ${effects[1]===0?"no":"+"+effects[1]} work items`};state.decisions.push({event:"day-client-prioritized",status:state.quickSteps[0].status});event("day-client-prioritized",{status:chosen.health<50?"risk":chosen.health<70?"watch":"healthy"});}
      if(step===1){const adjustment=({defend:-.15,hold:0,test:.2})[state.quickChoices.growth];state.economics.spend=initialEconomics.spend*(1+adjustment);state.growthChoice=({defend:"Defend margin · −15% spend scenario",hold:"Hold current spend",test:"Test growth · +20% spend scenario"})[state.quickChoices.growth];state.dayMetrics.contributionDelta=economics().contributionBeforeFixedCosts-calculateUnitEconomics(initialEconomics).contributionBeforeFixedCosts;state.quickSteps[1]={event:"contribution-scenario",status:`${state.growthChoice} · ${money.format(economics().contributionBeforeFixedCosts)} contribution before fixed costs`};state.decisions.push({event:"growth-scenario-reviewed",status:state.quickSteps[1].status});event("growth-scenario-reviewed",{action:state.quickChoices.growth});}
      if(step===2){state.workflow.proposed=true;state.workflow.approved=state.quickChoices.automation==="approve";if(state.workflow.approved){state.dayMetrics.operationalLoad=Math.max(0,state.dayMetrics.operationalLoad-2);state.dayMetrics.loadDelta-=2;}state.quickSteps[2]={event:"automation-review",status:`${state.workflow.approved?"Approved":"Held for redesign"} · ${state.dayMetrics.operationalLoad} team items · simulated only`};state.decisions.push({event:"workflow-proposal-reviewed",status:state.quickSteps[2].status});event("workflow-proposal-reviewed",{status:state.workflow.approved?"approved-simulation":"rejected-simulation"});}
      state.introStep=Math.min(3,step+1);render();
    }
    if (act === "select-lead") { state.leadId=b.dataset.id; render(); }
    if (act === "enrich") { x.enrichment=finderAdapter.enrich(x); x.enriched=true; x.pipeline="Enriched"; event("lead-enriched",{id:x.id,status:"validated-synthetic-brief"}); state.decisions.push({event:"lead-enriched",status:"Brief validated"}); change(); }
    if (act === "score") { review(x); x.pipeline="Qualified"; event("opportunity-qualified",{id:x.id,scoreBand:x.score.band}); state.decisions.push({event:"lead-scored",status:`${x.score.score}/100 · ${x.score.band}`}); change(); }
    if (act === "draft") { const body=document.querySelector("#ecosystemDraft")?.value || buildDraft(x); const prepared=outreachAdapter.prepare({opportunity:x,body}); x.draft=prepared.body; x.draftStatus=prepared.status; render(); }
    if (act === "review-draft") { x.draft=document.querySelector("#ecosystemDraft")?.value||x.draft; x.draftReviewed=outreachAdapter.review({opportunityId:x.id,body:x.draft,status:x.draftStatus}).reviewed; event("outreach-draft-reviewed",{id:x.id,status:"draft-only"}); state.decisions.push({event:"draft-reviewed",status:"Not sent"}); change(); }
    if (act === "pipeline-advance") { if(x.pipeline==="New"){x.enrichment=finderAdapter.enrich(x);x.enriched=true;x.pipeline="Enriched";}else if(x.pipeline==="Enriched"){review(x);x.pipeline="Qualified";}else if(x.pipeline==="Qualified"){x.pipeline="Discovery meeting proposed";} event("pipeline-stage-changed",{id:x.id,status:x.pipeline.toLowerCase().replaceAll(" ","-")}); change(); }
    if (act === "convert") { if(x.pipeline!=="Discovery meeting proposed") return; if(!x.score)review(x); x.pipeline="Converted"; x.onboarding="In progress"; x.goal="Make contribution visible"; x.metric="Measurement-source completeness"; event("client-conversion-simulated",{id:x.id,status:"onboarding-created"}); state.decisions.push({event:"converted",status:"Onboarding created"}); change(); }
    if (act === "finish-onboarding") { const o=state.leads.find(v=>v.id===b.dataset.id); if(!o||o.onboarding!=="In progress")return; const fields=[...root.querySelectorAll("[data-onboard]")]; o.goal=fields.find(f=>f.dataset.onboard==="goal")?.value||"Make contribution visible"; o.metric=fields.find(f=>f.dataset.onboard==="metric")?.value||"Measurement-source completeness"; o.owner=fields.find(f=>f.dataset.onboard==="owner")?.value||"Account owner"; o.onboarding="Complete"; const c={name:o.name,vertical:o.vertical.split("·")[0].trim(),owner:o.owner,health:72,roas:2.8,adoption:62,items:1,spend:25000,renewal:"90 days",tracking:88,freshness:"current",contribution:economics().contributionBeforeFixedCosts,signals:["New synthetic account · onboarding completed",`Goal: ${o.goal}`,`Measure owner: ${o.owner}`],next:"Confirm source definitions and the first agreed review with the client."}; state.accounts.push(c); state.selectedAccount=c.name; portfolio.push(c); event("onboarding-completed",{id:o.id,status:"portfolio-account-created"}); state.decisions.push({event:"onboarding-completed",status:"Added to client portfolio"}); change(); }
    if (act === "select-account") { state.selectedAccount=b.dataset.id; render(); }
    if (act === "select-creative") { state.creativeChoice=b.dataset.id; render(); }
    if (act === "resolve-incident") { const a=account(); if(a){if(state.incidentEvidence<50){state.decisions.push({event:"incident-held",status:"More evidence required before resolution"});render();return;}a.health=Math.min(100,a.health+12);a.items=Math.max(0,a.items-1);a.tracking=92;state.incidentReviewed.push(a.name);event("incident-plan-reviewed",{status:"resolved-simulation"});state.decisions.push({event:"incident-reviewed",status:`${a.name} · owner action recorded`});change();} }
    if (act === "propose-workflow") { state.workflow.proposed=true; state.workflow.approved=false; state.workflow.action="Create a measurement triage task with evidence attached"; event("workflow-proposed",{status:"awaiting-human-review"}); render(); }
    if (act === "approve-workflow") { if(state.workflow.proposed){state.workflow.approved=true;event("workflow-proposal-reviewed",{status:"approved-simulation"});state.decisions.push({event:"workflow-approved",status:"No external action"});render();} }
    if (act === "growth-decision") { const best=compareSpendScenarios(state.economics).reduce((a,b)=>b.contributionBeforeFixedCosts>a.contributionBeforeFixedCosts?b:a); state.growthChoice=best.adjustment<0?"defend margin":best.adjustment>0?"test growth with a guardrail":"hold current spend"; state.decisions.push({event:"growth-decision",status:state.growthChoice}); event("growth-decision-recorded",{action:state.growthChoice}); render(); }
    if (act === "pricing-decision") { const labels={"validate-comparables":"Validate comparable products, shipping and period","model-promo":"Model the promotion against contribution","review-bundle":"Review bundle value before discounting"}; state.pricingStatus=labels[state.pricingChoice]; state.decisions.push({event:"pricing-research-question-recorded",status:state.pricingStatus}); event("pricing-research-question-recorded",{status:state.pricingChoice}); render(); }
    if (act === "creative-decision") { state.creativeMeasure=root.querySelector("[data-creative-measure]")?.value.trim()||"Measurement plan to be agreed"; const item=creativeSamples.find((s)=>s.id===state.creativeChoice)||creativeSamples[0]; state.creativeStatus=`${item.name} · measure: ${state.creativeMeasure}`; state.decisions.push({event:"creative-experiment-brief-saved",status:state.creativeStatus}); event("creative-experiment-brief-saved",{status:item.id}); render(); }
    if (act === "copilot-brief") { const focus=root.querySelector("[data-copilot-focus]")?.value.trim()||"Agree the customer outcome and open decisions"; state.copilotFocus=focus; state.copilotBrief=[`CLIENT REVIEW · ${c?.name||"No account selected"}`,`Account signal: ${(c?.signals||[]).slice(0,2).join(" · ")||"No signal recorded"}`,`Open items: ${c?.items??0}`,`Meeting focus: ${focus}`,"Suggested close: confirm owners, next update and the measure used to review progress."].join("\n"); state.decisions.push({event:"account-review-brief-prepared",status:`${c?.name||"Account"} · local template`}); event("account-review-brief-prepared",{status:"synthetic-template"}); render(); }
    if (act === "ask-knowledge") { state.conversationReply=conversationAnswers[state.conversationTopic]||conversationAnswers.onboarding; state.decisions.push({event:"knowledge-answer-retrieved",status:`${state.conversationTopic} · local sample`}); event("knowledge-answer-retrieved",{status:state.conversationTopic}); render(); }
    if (act === "report") { state.report=makeReport(); event("executive-report-generated",{status:"ready"}); render(); }
    if (act === "copy-report") navigator.clipboard?.writeText(state.report).then(()=>{}).catch(()=>{});
    if (act === "download-report") downloadReport();
    if (act === "first90") root.dispatchEvent(new CustomEvent("boost:open-first90", { bubbles: true }));
    if (act === "complete-day") completeDayTask(Number(b.dataset.index));
    if (act === "reset-day") { Object.assign(state,defaults()); portfolio.splice(0,portfolio.length,...initialPortfolio.map((x)=>structuredClone(x))); onPortfolioChange(); state.intro=false; state.dayMode=true; render(); }
    if (act === "chat-prompt") { state.chatMessages.push({role:"user",text:b.dataset.prompt}); state.chatMessages.push({role:"guide",text:chatAnswer(b.dataset.prompt)}); render(); root.querySelector("#boostChatInput")?.focus(); }
  });
  root.addEventListener("submit", (e) => { if (!e.target.matches("[data-chat-form]")) return; e.preventDefault(); const input=e.target.querySelector("input[name=message]"); const message=input?.value.trim(); if(!message)return; state.chatDraft=""; state.chatMessages.push({role:"user",text:message}); state.chatMessages.push({role:"guide",text:chatAnswer(message.toLowerCase())}); render(); root.querySelector("#boostChatInput")?.focus(); });
  root.addEventListener("input", (e) => {
    if (e.target.dataset.signal) { lead().signals[e.target.dataset.signal]=Number(e.target.value); const p=root.querySelector(".score-ring");const score=scoreOpportunity(lead().signals); if(p)p.textContent=score.score; }
    if (e.target.dataset.evidence) {state.incidentEvidence=Number(e.target.value);const l=root.querySelector("[data-evidence-label]");if(l)l.textContent=e.target.value+"%";}
    if (e.target.hasAttribute("data-day-evidence")) {state.dayChoices.incidentEvidence=Number(e.target.value);const l=root.querySelector("[data-day-evidence-label]");if(l)l.textContent=e.target.value+"%";}
    if (e.target.hasAttribute("data-day-draft")) state.dayChoices.draft=e.target.value;
    if (e.target.hasAttribute("data-creative-measure")) state.creativeMeasure=e.target.value;
    if (e.target.hasAttribute("data-copilot-focus")) state.copilotFocus=e.target.value;
    if (e.target.dataset.econ) state.economics[e.target.dataset.econ]=Number(e.target.value);
  });
  root.addEventListener("change", (e) => {
    if (e.target.dataset.quickChoice) { state.quickChoices[e.target.dataset.quickChoice]=e.target.value; render(); }
    if (e.target.dataset.onboard==="goal") lead().goal=e.target.value;
    if (e.target.dataset.dayChoice) {
      const key = e.target.dataset.dayChoice;
      if (["leadId", "accountName", "incident", "automation", "growth", "pipeline", "clientResponse", "conversion", "onboardingReady", "onboardingPace", "onboardingGoal", "onboardingMeasure", "onboardingOwner"].includes(key)) state.dayChoices[key]=e.target.value;
      if (["pricingChoice", "conversationTopic"].includes(key)) state[key]=e.target.value;
      render();
    }
    if (e.target.hasAttribute("data-day-draft-reviewed")) state.dayChoices.draftReviewed=e.target.checked;
    if(e.target.dataset.econ){state.economics[e.target.dataset.econ]=Number(e.target.value);render();}
  });
  render();
  function getSnapshot() { return structuredClone({ contractVersion:"boost-workspace/1.0.0", leads:state.leads, accounts:state.accounts, dayDone:state.dayDone, activeModule:state.activeModule, reportReady:Boolean(state.report) }); }
  return { render, open, getSnapshot, subscribe: (listener) => { const handler=(e)=>listener(e.detail); root.addEventListener("boost:state-change",handler); return ()=>root.removeEventListener("boost:state-change",handler); } };
}
