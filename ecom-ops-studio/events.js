const ALLOWED_EVENTS = new Set([
  "lead-enriched",
  "opportunity-qualified",
  "outreach-draft-reviewed",
  "pipeline-stage-changed",
  "pipeline-decision-recorded",
  "client-conversion-simulated",
  "onboarding-completed",
  "incident-plan-reviewed",
  "workflow-proposed",
  "workflow-proposal-reviewed",
  "growth-scenario-reviewed",
  "growth-decision-recorded",
  "executive-report-generated",
  "day-opportunity-prioritized",
  "day-client-prioritized",
  "pricing-research-question-recorded",
  "creative-experiment-brief-saved",
  "account-review-brief-prepared",
  "knowledge-answer-retrieved",
]);

const ALLOWED_FIELDS = new Set(["id", "module", "step", "status", "scoreBand", "scenario", "action"]);

/**
 * Small host boundary for a future demo orchestrator. It emits only stable IDs
 * and status metadata; contact text, names, email addresses and source rows are
 * never included in integration events. The adapter is host-neutral; it does
 * not claim to implement an undocumented external engine API.
 */
export function emitDemoEvent(name, detail = {}) {
  if (!ALLOWED_EVENTS.has(name) || typeof window === "undefined") return false;
  const safeDetail = Object.fromEntries(
    Object.entries(detail).filter(([key, value]) => ALLOWED_FIELDS.has(key) && ["string", "number", "boolean"].includes(typeof value)),
  );
  window.dispatchEvent(new CustomEvent(`boost:${name}`, {
    detail: Object.freeze({ contractVersion: "boost-workspace/1.0.0", demo: true, ...safeDetail }),
  }));
  return true;
}
