export const SAMPLE_OPPORTUNITIES = Object.freeze([
  Object.freeze({
    id: "juniper-home",
    name: "Juniper Home",
    vertical: "Home & living · fictional DTC brand",
    market: "UK + EU",
    source: "Synthetic referral scenario",
    signal: "The sample brief asks for clearer measurement and a repeatable account review.",
    challenge: "Attribution definitions and operating ownership are not yet documented.",
    suggestedQuestion: "Which business outcome matters most this quarter, and how is it measured today?",
  }),
  Object.freeze({
    id: "harbor-goods",
    name: "Harbor Goods",
    vertical: "Outdoor apparel · fictional DTC brand",
    market: "Spain + Italy",
    source: "Synthetic inbound scenario",
    signal: "The sample brief asks to understand rising acquisition costs before the next planning cycle.",
    challenge: "Spend, returns and gross margin have not yet been reconciled to the same period.",
    suggestedQuestion: "How do you currently connect campaign performance to contribution after returns?",
  }),
  Object.freeze({
    id: "solstice-care",
    name: "Solstice Care",
    vertical: "Personal care · fictional DTC brand",
    market: "US",
    source: "Synthetic event scenario",
    signal: "The sample brief asks for a more consistent onboarding and reporting cadence.",
    challenge: "Stakeholders, source systems and decision rights still need discovery.",
    suggestedQuestion: "Who owns the source data and who needs to approve changes to campaign delivery?",
  }),
]);

const WEIGHTS = Object.freeze({ fit: 30, intent: 30, evidence: 25, access: 15 });

export function scoreOpportunity(signals = {}) {
  const dimensions = Object.keys(WEIGHTS).map((key) => {
    const value = Math.max(0, Math.min(5, Number(signals[key]) || 0));
    const points = Math.round((value / 5) * WEIGHTS[key]);
    return { key, value, points, max: WEIGHTS[key] };
  });
  const score = dimensions.reduce((total, item) => total + item.points, 0);
  const band = score >= 70 ? "prioritise" : score >= 50 ? "review" : "nurture";
  return { score, band, dimensions };
}
