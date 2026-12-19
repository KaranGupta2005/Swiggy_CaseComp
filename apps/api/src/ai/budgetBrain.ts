import {
  KATORI_DISH_CATALOG,
  type CatalogDish,
  type TasteProfile
} from "@katori/shared";
import { passesHardFilters, recommendSides } from "./tasteEngine.js";

export interface BudgetBundle {
  bundleId: string;
  items: CatalogDish[];
  foodTotalInr: number;
  sharedDropFeeInr: number; // charged once per batch drop!
  totalPayableInr: number;
  remainingInBudgetInr: number;
  portionTotalGrams: number;
  label: string;
  whyItFits: string;
}

/**
 * Constrained Budget Brain optimiser.
 * Never exceeds the hard user budget (all simulated fees included).
 * Never pressures users to increase their budget.
 */
export function optimizeForBudget(params: {
  hardBudgetInr: number;
  existingDishes: string[];
  dislikedDish?: string;
  profile: TasteProfile;
}): {
  budgetInr: number;
  singleOptions: BudgetBundle[];
  comboOptions: BudgetBundle[];
  cheapestEligibleInr: number | null;
  noQualifyingMessage: string | null;
  keepOriginalNote: string;
} {
  const budget = Math.max(0, Math.round(params.hardBudgetInr));
  const ranked = recommendSides({
    existingDishes: params.existingDishes,
    dislikedDish: params.dislikedDish,
    profile: params.profile,
    budgetInr: 500 // get scores for all diet-compatible items, then strictly enforce budget here
  });

  const dietEligible = KATORI_DISH_CATALOG.filter((d) =>
    passesHardFilters(d, params.profile, 999, true)
  );
  const cheapestEligibleInr =
    dietEligible.length > 0
      ? Math.min(...dietEligible.map((d) => d.foodPriceInr + d.dropFeeInr))
      : null;

  const singleOptions: BudgetBundle[] = [];
  for (const rec of ranked.recommendations) {
    const total = rec.dish.foodPriceInr + rec.dish.dropFeeInr;
    if (total > budget) continue;
    singleOptions.push({
      bundleId: `single-${rec.dish.dishId}`,
      items: [rec.dish],
      foodTotalInr: rec.dish.foodPriceInr,
      sharedDropFeeInr: rec.dish.dropFeeInr,
      totalPayableInr: total,
      remainingInBudgetInr: budget - total,
      portionTotalGrams: rec.dish.portionGrams,
      label: rec.dish.name,
      whyItFits: rec.whyThis[0] || `Single sealed ${rec.dish.portionGrams} g side within ₹${budget}.`
    });
  }

  // Affordable 2-item combinations from the same fictional partner (one shared ₹5 drop fee!)
  const comboOptions: BudgetBundle[] = [];
  const scoreMap = new Map(ranked.recommendations.map((r) => [r.dish.dishId, r.similarityScore]));
  const eligibleWithinBudget = dietEligible.filter((d) => d.foodPriceInr + d.dropFeeInr <= budget);

  for (let i = 0; i < eligibleWithinBudget.length; i++) {
    for (let j = i + 1; j < eligibleWithinBudget.length; j++) {
      const a = eligibleWithinBudget[i];
      const b = eligibleWithinBudget[j];
      if (a.partnerId !== b.partnerId) continue; // single drop requires same kitchen
      if (a.category === b.category) continue; // complementary, not redundant
      const dropFee = Math.max(a.dropFeeInr, b.dropFeeInr);
      const foodSum = a.foodPriceInr + b.foodPriceInr;
      const total = foodSum + dropFee;
      if (total > budget) continue;
      comboOptions.push({
        bundleId: `combo-${a.dishId}-${b.dishId}`,
        items: [a, b],
        foodTotalInr: foodSum,
        sharedDropFeeInr: dropFee,
        totalPayableInr: total,
        remainingInBudgetInr: budget - total,
        portionTotalGrams: a.portionGrams + b.portionGrams,
        label: `${a.name} + ${b.name}`,
        whyItFits: `Same kitchen (${a.partnerName.replace(" (Fictional)", "")}), so you share one ₹${dropFee} drop fee.`
      });
    }
  }

  comboOptions.sort((a, b) => {
    const scoreA = (scoreMap.get(a.items[0].dishId) ?? 0.4) + (scoreMap.get(a.items[1].dishId) ?? 0.4);
    const scoreB = (scoreMap.get(b.items[0].dishId) ?? 0.4) + (scoreMap.get(b.items[1].dishId) ?? 0.4);
    return scoreB - scoreA || a.totalPayableInr - b.totalPayableInr;
  });

  const noQualifyingMessage =
    singleOptions.length === 0 && comboOptions.length === 0
      ? cheapestEligibleInr !== null
        ? `No qualifying side fits within ₹${budget} (including the shared drop fee). The lowest eligible sample side currently starts at ₹${cheapestEligibleInr}. You can keep tonight’s mess meal at ₹0 extra.`
        : `No dishes match both your dietary/exclusion filters and ₹${budget} budget. You can keep tonight’s mess meal at ₹0 extra.`
      : null;

  return {
    budgetInr: budget,
    singleOptions: singleOptions.slice(0, 5),
    comboOptions: comboOptions.slice(0, 3),
    cheapestEligibleInr,
    noQualifyingMessage,
    keepOriginalNote: "Keep tonight’s prepaid mess meal for ₹0 extra."
  };
}

