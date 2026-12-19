import { describe, expect, it } from "vitest";
import { KATORI_DISH_CATALOG, type TasteProfile } from "@katori/shared";
import { cosineSimilarity, passesHardFilters, recommendSides } from "../../apps/api/src/ai/tasteEngine.js";
import { optimizeForBudget } from "../../apps/api/src/ai/budgetBrain.js";
import { classifyCravingCategory } from "../../apps/api/src/ai/reverseMarketplace.js";

const vegProfile: TasteProfile = {
  dietary: "veg",
  cuisines: ["north_indian", "punjabi"],
  spiceTolerance: 3,
  textures: ["gravy", "creamy"],
  favouriteDishes: ["paneer"],
  dislikedIngredients: [],
  exclusions: [],
  maxBudgetInr: 60,
  onboardingSkipped: false
};

describe("Taste DNA & Plate Intelligence engine", () => {
  it("computes valid cosine similarity bounds", () => {
    expect(cosineSimilarity([1, 0, 1], [1, 0, 1])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it("enforces hard vegetarian filter, exclusions, and budget cap BEFORE scoring", () => {
    const chicken = KATORI_DISH_CATALOG.find((d) => d.dishId === "butter-chicken-mini")!;
    const egg = KATORI_DISH_CATALOG.find((d) => d.dishId === "egg-bhurji-katori")!;
    const fullDup = KATORI_DISH_CATALOG.find((d) => d.dishId === "full-deluxe-thali-dup")!;
    const paneer = KATORI_DISH_CATALOG.find((d) => d.dishId === "paneer-masala-katori")!;

    expect(passesHardFilters(chicken, vegProfile, 200)).toBe(false);
    expect(passesHardFilters(egg, vegProfile, 200)).toBe(false);
    expect(passesHardFilters(fullDup, vegProfile, 300)).toBe(false);
    expect(passesHardFilters(paneer, vegProfile, 48)).toBe(false); // 44 + 5 = 49 > 48
    expect(passesHardFilters(paneer, vegProfile, 49)).toBe(true);

    const dairyFree: TasteProfile = { ...vegProfile, exclusions: ["milk"] };
    expect(passesHardFilters(paneer, dairyFree, 200)).toBe(false);
  });

  it("pairs Rajma Chawal with Raita/Papad and avoids duplicating full thali", () => {
    const res = recommendSides({
      existingDishes: ["Rajma masala", "Steamed rice", "Salad"],
      profile: { ...vegProfile, textures: ["creamy", "crunchy"], spiceTolerance: 2 },
      budgetInr: 50
    });
    expect(res.recommendations.length).toBeGreaterThan(0);
    expect(res.recommendations.some((r) => r.dish.category === "raita_curd" || r.dish.category === "papad_crunch")).toBe(true);
    expect(res.recommendations.every((r) => !r.dish.isFullMealDuplicate)).toBe(true);
    expect(res.recommendations.every((r) => r.totalPriceInr <= 50)).toBe(true);
    // Allergen uncertainty must always be explicit
    const unknownAllergen = res.recommendations.find((r) => r.dish.allergenStatus === "unknown");
    if (unknownAllergen) {
      expect(unknownAllergen.allergenWarning.toLowerCase()).toContain("unknown");
    }
  });

  it("pairs Rice, Roti, Dal, Lauki with Paneer/Chole within ₹60 and explains real attributes", () => {
    const res = recommendSides({
      existingDishes: ["Steamed rice", "2 rotis", "Yellow dal", "Lauki sabzi"],
      dislikedDish: "Lauki sabzi",
      profile: vegProfile,
      budgetInr: 60
    });
    expect(res.recommendations[0].dish.dishId).toBe("paneer-masala-katori");
    expect(res.recommendations[0].whyThis.join(" ")).toContain("₹60");
    expect(res.recommendations[0].whyThis.join(" ")).toContain("Lauki sabzi");
  });
});

describe("Budget Brain constrained optimiser", () => {
  it("never exceeds the hard ₹30 cap and explains when ₹15 yields no eligible option", () => {
    const b30 = optimizeForBudget({
      hardBudgetInr: 30,
      existingDishes: ["Rajma", "Rice"],
      profile: vegProfile
    });
    expect(b30.singleOptions.every((o) => o.totalPayableInr <= 30)).toBe(true);
    expect(b30.comboOptions.every((o) => o.totalPayableInr <= 30)).toBe(true);

    const b15 = optimizeForBudget({
      hardBudgetInr: 15,
      existingDishes: ["Rice", "Dal", "Lauki"],
      profile: vegProfile
    });
    expect(b15.singleOptions.length).toBe(0);
    expect(b15.noQualifyingMessage).toContain("₹15");
    expect(b15.noQualifyingMessage).toContain("₹0 extra");
  });

  it("builds same-kitchen shared-drop combos within ₹100", () => {
    const b100 = optimizeForBudget({
      hardBudgetInr: 100,
      existingDishes: ["Rice", "2 rotis", "Dal", "Lauki"],
      profile: vegProfile
    });
    expect(b100.comboOptions.length).toBeGreaterThan(0);
    for (const c of b100.comboOptions) {
      expect(c.totalPayableInr).toBeLessThanOrEqual(100);
      expect(c.items[0].partnerId).toBe(c.items[1].partnerId);
    }
  });
});

describe("Reverse Marketplace craving semantic grouping", () => {
  it("groups natural-language student cravings into standardised categories", () => {
    expect(classifyCravingCategory("I wish we had paneer tonight")).toBe("paneer");
    expect(classifyCravingCategory("Need chilled boondi raita")).toBe("raita_curd");
    expect(classifyCravingCategory("Dry pindi chole with rotis")).toBe("chole_rajma");
    expect(classifyCravingCategory("Crunchy masala papad please")).toBe("papad_crunch");
    expect(classifyCravingCategory("Egg bhurji side bowl")).toBe("egg_nonveg");
  });
});

