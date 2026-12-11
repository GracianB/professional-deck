const currency = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function buildExecutiveReport({ opportunity, qualification, outreachStatus, onboarding, economics, incident, automation, generatedAt }) {
  const lines = [
    "EXECUTIVE OPPORTUNITY BRIEF · SYNTHETIC DEMONSTRATION",
    `Generated: ${generatedAt || "Not generated"}`,
    "Data boundary: fictional sample scenario; no connected platforms or external actions.",
    "",
    `OPPORTUNITY: ${opportunity?.name || "Not selected"} · ${opportunity?.vertical || ""}`,
    `Source: ${opportunity?.source || "Not recorded"}`,
    `Qualification: ${qualification ? `${qualification.score}/100 · ${qualification.band}` : "Not assessed"}`,
    `Outreach: ${outreachStatus || "Draft not reviewed"} · external message sent: No`,
    "",
    `ONBOARDING: ${onboarding?.status || "Not started"}`,
    `Business outcome: ${onboarding?.goal || "Not defined"}`,
    `Measure and owner: ${onboarding?.measurement || "Not agreed"}`,
    "",
    "PERFORMANCE ASSUMPTIONS",
    economics
      ? `Spend ${currency.format(economics.spend)} · attributed revenue ${currency.format(economics.revenue)} · ROAS ${economics.roas.toFixed(2)}× · contribution before fixed costs ${currency.format(economics.contributionBeforeFixedCosts)}`
      : "No performance scenario calculated.",
    "Interpretation: attributed revenue is not profit; the model excludes returns, fulfilment, taxes, payment fees, fixed overhead and incrementality.",
    "",
    `INCIDENT REVIEW: ${incident || "No incident simulated"}`,
    `AUTOMATION REVIEW: ${automation || "No workflow proposal reviewed"}`,
    "",
    "RECOMMENDED NEXT STEP",
    "Confirm source definitions, ownership and the customer's agreed outcome before changing delivery or making a forecast.",
  ];
  return lines.join("\n");
}
