import { SAMPLE_OPPORTUNITIES } from "./domain/opportunity.js";

/** Behavioural adapter inspired by the Finder pattern, backed by fixtures only. */
export function createSyntheticFinderAdapter(fixtures = SAMPLE_OPPORTUNITIES) {
  return {
    discover: () => fixtures.map((item) => structuredClone(item)),
    enrich: (item) => ({
      id: item.id,
      market: { value: item.market, source: "synthetic brief", verified: false },
      need: { value: item.challenge, source: "synthetic brief", verified: false },
      identity: "unverified",
      contact: "not-collected",
      budget: "unknown",
      authority: "unknown",
      timing: "unknown",
      completeness: "brief-validated; commercial facts still require human discovery",
    }),
  };
}

/** BRÚJULA-inspired review pattern. There is intentionally no send/backend method. */
export function createDraftOnlyOutreachAdapter() {
  return {
    prepare({ opportunity, body }) {
      return { opportunityId: opportunity.id, body, status: "draft-only", externalSendAvailable: false };
    },
    review(draft) {
      if (!draft || draft.status !== "draft-only" || !draft.body.trim()) return { ...draft, reviewed: false };
      return { ...draft, reviewed: true, status: "human-reviewed-draft-only" };
    },
  };
}
