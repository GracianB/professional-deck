const finiteNonNegative = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

export function calculateUnitEconomics({ spend = 0, revenue = 0, grossMargin = 0, agencyFee = 0 } = {}) {
  const mediaSpend = finiteNonNegative(spend);
  const attributedRevenue = finiteNonNegative(revenue);
  const margin = Math.max(0, Math.min(1, Number(grossMargin) || 0));
  const fee = finiteNonNegative(agencyFee);
  const grossProfit = attributedRevenue * margin;
  const contributionBeforeFixedCosts = grossProfit - mediaSpend - fee;
  return {
    spend: mediaSpend,
    revenue: attributedRevenue,
    grossMargin: margin,
    agencyFee: fee,
    roas: mediaSpend > 0 ? attributedRevenue / mediaSpend : 0,
    breakEvenRoas: margin > 0 ? 1 / margin : null,
    grossProfit,
    contributionBeforeFixedCosts,
    status: contributionBeforeFixedCosts < 0 ? "below-model-floor" : "positive-before-fixed-costs",
  };
}

export function compareSpendScenarios(inputs = {}, adjustments = [-0.15, 0, 0.2]) {
  return adjustments.map((adjustment) => {
    const spend = finiteNonNegative(inputs.spend) * (1 + adjustment);
    const result = calculateUnitEconomics({ ...inputs, spend });
    return { adjustment, ...result };
  });
}
