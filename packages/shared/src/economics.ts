export interface EconomicsInputs {
  foodPriceInr: number; // default ₹44 (incl. packing)
  dropFeeInr: number; // default ₹5
  partnerPayoutInr: number; // default ₹38
  variableCostInr: number; // default ₹2 per bowl processing/support
  fixedBatchCostInr: number; // default ₹90 delivery & handoff
}

export interface BatchContributionResult {
  totalStudentPriceInr: number;
  platformFoodRetainInr: number;
  unitContributionBeforeFixedInr: number;
  breakEvenBowls: number | null; // null if unitContribution <= 0
  preparedBowls: number;
  collectedAndPaidBowls: number;
  grossCollectedInr: number;
  totalVariableCostInr: number;
  totalPartnerPayoutInr: number;
  fixedBatchCostInr: number;
  netContributionInr: number;
  isDispatched: boolean;
}

export function computeUnitContribution(inputs: EconomicsInputs): {
  totalStudentPriceInr: number;
  platformFoodRetainInr: number;
  unitContributionBeforeFixedInr: number;
  breakEvenBowls: number | null;
} {
  const totalStudentPriceInr = inputs.foodPriceInr + inputs.dropFeeInr;
  const platformFoodRetainInr = inputs.foodPriceInr - inputs.partnerPayoutInr;
  const unitContributionBeforeFixedInr =
    totalStudentPriceInr - inputs.variableCostInr - inputs.partnerPayoutInr;
  const breakEvenBowls =
    unitContributionBeforeFixedInr > 0
      ? Math.ceil(inputs.fixedBatchCostInr / unitContributionBeforeFixedInr)
      : null;

  return {
    totalStudentPriceInr,
    platformFoodRetainInr,
    unitContributionBeforeFixedInr,
    breakEvenBowls
  };
}

/**
 * Matches Section 09 economics model:
 * Contribution = collected*(totalPrice - variableCost) - prepared*partnerPayout - fixedBatchCost
 * For a cancelled batch (prepared === 0), contribution is ₹0 (no dispatch cost).
 */
export function computeBatchContribution(
  inputs: EconomicsInputs,
  preparedBowls: number,
  collectedAndPaidBowls: number = preparedBowls
): BatchContributionResult {
  const unit = computeUnitContribution(inputs);
  if (preparedBowls <= 0) {
    return {
      ...unit,
      preparedBowls: 0,
      collectedAndPaidBowls: 0,
      grossCollectedInr: 0,
      totalVariableCostInr: 0,
      totalPartnerPayoutInr: 0,
      fixedBatchCostInr: 0,
      netContributionInr: 0,
      isDispatched: false
    };
  }

  const grossCollectedInr = collectedAndPaidBowls * unit.totalStudentPriceInr;
  const totalVariableCostInr = collectedAndPaidBowls * inputs.variableCostInr;
  const totalPartnerPayoutInr = preparedBowls * inputs.partnerPayoutInr;
  const netContributionInr =
    grossCollectedInr - totalVariableCostInr - totalPartnerPayoutInr - inputs.fixedBatchCostInr;

  return {
    ...unit,
    preparedBowls,
    collectedAndPaidBowls,
    grossCollectedInr,
    totalVariableCostInr,
    totalPartnerPayoutInr,
    fixedBatchCostInr: inputs.fixedBatchCostInr,
    netContributionInr,
    isDispatched: true
  };
}

export function buildSensitivityTable(
  inputs: EconomicsInputs,
  volumes: number[] = [8, 9, 10, 12, 14, 15, 20]
): BatchContributionResult[] {
  return volumes.map((v) => computeBatchContribution(inputs, v, v));
}

export function formatInr(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString("en-IN");
  return rounded < 0 ? `−₹${abs}` : `₹${abs}`;
}

