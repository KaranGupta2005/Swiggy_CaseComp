import {
  INDIAN_PAIRING_RULES,
  KATORI_DISH_CATALOG,
  type CatalogDish,
  type ScoredRecommendation,
  type TasteProfile
} from "@katori/shared";

const CUISINE_LIST = [
  "north_indian",
  "punjabi",
  "home_style",
  "south_indian",
  "street_snacks",
  "indo_chinese"
] as const;

const TEXTURE_LIST = ["gravy", "dry", "crunchy", "creamy", "tangy", "soft"] as const;

const FLAVOR_LIST = [
  "rich_tomato",
  "spiced_tangy",
  "earthy_mild",
  "cool_savory",
  "roasted_crisp",
  "smoky_spicy"
] as const;

/**
 * Deterministic cosine similarity between two numeric feature vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function buildDishVector(dish: CatalogDish, compatibleCategories: Set<string>, hasPairingHit: boolean): number[] {
  const vec: number[] = [];
  // Cuisine one-hot
  for (const c of CUISINE_LIST) vec.push(dish.cuisine === c ? 1.2 : 0);
  // Texture one-hot
  for (const t of TEXTURE_LIST) vec.push(dish.texture === t ? 1.1 : 0);
  // Spice normalized 0..1
  vec.push(dish.spiceLevel / 5);
  // Flavor presence (boosts complementary contrast)
  for (const f of FLAVOR_LIST) vec.push(dish.flavorProfile === f ? 0.8 : 0);
  // Price affinity (lower price gets slightly higher vector weight for hostel students)
  const total = dish.foodPriceInr + dish.dropFeeInr;
  vec.push(Math.max(0, 1 - total / 160));
  // Meal compatibility features
  vec.push(hasPairingHit ? 1.4 : 0);
  vec.push(compatibleCategories.has(dish.category) ? 1.3 : 0);
  return vec;
}

function buildUserVector(profile: TasteProfile, budgetInr: number): number[] {
  const vec: number[] = [];
  const cuisineSet = new Set(profile.cuisines);
  const textureSet = new Set(profile.textures);
  // Cuisine weights
  for (const c of CUISINE_LIST) {
    vec.push(cuisineSet.has(c) ? 1.2 : 0.15);
  }
  // Texture weights
  for (const t of TEXTURE_LIST) {
    vec.push(textureSet.has(t) ? 1.1 : 0.15);
  }
  // Spice preference normalized 0..1
  vec.push(profile.spiceTolerance / 5);
  // Neutral flavor baseline
  for (let i = 0; i < FLAVOR_LIST.length; i++) vec.push(0.5);
  // Price sensitivity
  vec.push(Math.max(0.25, 1 - budgetInr / 200));
  // Meal compatibility priority (always high in Plate Intelligence)
  vec.push(1.4);
  vec.push(1.3);
  return vec;
}

/**
 * Checks hard dietary & exclusion eligibility BEFORE scoring.
 * Never violates vegetarian restrictions, exclusions, disliked ingredients, or hard budget!
 */
export function passesHardFilters(
  dish: CatalogDish,
  profile: TasteProfile,
  hardBudgetInr: number,
  excludeFullMealDuplicates = true
): boolean {
  const total = dish.foodPriceInr + dish.dropFeeInr;
  if (total > hardBudgetInr) return false;
  if (excludeFullMealDuplicates && dish.isFullMealDuplicate) return false;

  if (profile.dietary === "veg" && !dish.isVeg) return false;
  if (profile.dietary === "eggetarian" && !dish.isVeg && !dish.containsEgg) return false;

  const lowerTokens = [
    dish.name.toLowerCase(),
    ...dish.ingredients.map((i) => i.toLowerCase()),
    ...dish.allergens.map((a) => a.toLowerCase())
  ];

  // Hard exclusions (allergens / strict avoids)
  for (const ex of profile.exclusions) {
    const clean = ex.trim().toLowerCase();
    if (!clean) continue;
    if (lowerTokens.some((t) => t.includes(clean))) return false;
  }

  // Disliked ingredients
  for (const d of profile.dislikedIngredients) {
    const clean = d.trim().toLowerCase();
    if (!clean) continue;
    if (lowerTokens.some((t) => t.includes(clean))) return false;
  }

  return true;
}

/**
 * Plate Intelligence + Taste DNA recommendation engine.
 * Combines cosine similarity over culinary attributes with Indian meal-pairing rules.
 * Never outputs arbitrary confidence percentages — only real matching attribute explanations.
 */
export function recommendSides(params: {
  existingDishes: string[];
  dislikedDish?: string;
  profile: TasteProfile;
  budgetInr?: number;
  likedDishIds?: string[];
}): {
  recommendations: ScoredRecommendation[];
  keepSummary: string;
  pairingRuleApplied: string | null;
  filteredOutCount: number;
} {
  const budgetInr = params.budgetInr ?? params.profile.maxBudgetInr;
  const existingLow = params.existingDishes.map((d) => d.toLowerCase());
  const dislikedLow = (params.dislikedDish || "").trim().toLowerCase();

  // Match Indian complementary pairing rules against what is ALREADY on the plate
  const compatibleCategories = new Set<string>();
  let keepSummary = "Keep your prepaid mess meal";
  let pairingRuleApplied: string | null = null;

  for (const rule of INDIAN_PAIRING_RULES) {
    const hit =
      (dislikedLow && rule.matchTokens.some((t) => dislikedLow.includes(t))) ||
      existingLow.some((dish) => rule.matchTokens.some((t) => dish.includes(t)));
    if (hit) {
      for (const cat of rule.suggestCategories) compatibleCategories.add(cat);
      if (!pairingRuleApplied) {
        keepSummary = rule.keepNote;
        pairingRuleApplied = rule.pairReason;
      }
    }
  }

  if (compatibleCategories.size === 0) {
    compatibleCategories.add("paneer");
    compatibleCategories.add("raita_curd");
    compatibleCategories.add("dry_veg");
  }

  const userVec = buildUserVector(params.profile, budgetInr);
  const favLower = params.profile.favouriteDishes.map((f) => f.toLowerCase());
  const likedSet = new Set(params.likedDishIds || []);

  let filteredOutCount = 0;
  const candidates: ScoredRecommendation[] = [];

  for (const dish of KATORI_DISH_CATALOG) {
    if (!passesHardFilters(dish, params.profile, budgetInr, true)) {
      filteredOutCount += 1;
      continue;
    }

    const total = dish.foodPriceInr + dish.dropFeeInr;
    const pairingMatches = existingLow.filter((ed) =>
      dish.pairsWellWith.some((pw) => ed.includes(pw))
    );
    const dishVec = buildDishVector(dish, compatibleCategories, pairingMatches.length > 0);
    let score = cosineSimilarity(userVec, dishVec);

    const reasons: string[] = [];

    if (pairingMatches.length > 0) {
      const displayMatch = params.existingDishes.find((ed) =>
        dish.pairsWellWith.some((pw) => ed.toLowerCase().includes(pw))
      );
      reasons.push(`Pairs well with your ${displayMatch?.toLowerCase() || "mess meal"}`);
      score += 0.08;
    }

    if (dislikedLow && dish.replacesTags.some((t) => dislikedLow.includes(t))) {
      reasons.push(`Replaces ${params.dislikedDish} without buying rice or rotis twice`);
      score += 0.1;
    }

    if (params.profile.textures.includes(dish.texture)) {
      reasons.push(`Matches your ${dish.texture} texture preference`);
    }

    if (Math.abs(dish.spiceLevel - params.profile.spiceTolerance) <= 1) {
      reasons.push(`Fits your spice level (${dish.spiceLevel}/5)`);
    }

    if (favLower.some((f) => dish.name.toLowerCase().includes(f) || f.includes(dish.category))) {
      reasons.push("Matches a favourite dish in your Taste DNA");
      score += 0.12;
    }

    if (likedSet.has(dish.dishId)) {
      reasons.push("Boosted from your previous demo selection");
      score += 0.08;
    }

    const budgetLine = `Fits your ₹${budgetInr} cap (₹${total} all-in incl. ₹${dish.dropFeeInr} drop)`;
    // Keep top 3 matching attribute reasons plus the explicit budget confirmation
    const topReasons = [...reasons.slice(0, 3), budgetLine];

    const allergenWarning =
      dish.allergenStatus === "unknown"
        ? "Allergen details unknown — confirm with kitchen before any real food trial."
        : `Declared (unverified): ${dish.allergens.join(", ") || "None listed"}. Never guaranteed allergen-safe.`;

    const matchTier: ScoredRecommendation["matchTier"] =
      score >= 0.78 ? "Strong match" : score >= 0.64 ? "Good match" : "Worth trying";

    candidates.push({
      dish,
      totalPriceInr: total,
      similarityScore: Math.round(score * 1000) / 1000,
      matchTier,
      whyThis: topReasons,
      keepSummary,
      addSummary: `Add ${dish.portionGrams} g ${dish.name} (₹${total})`,
      allergenWarning,
      withinBudget: total <= budgetInr,
      fitsBatchRules: dish.minBatch <= dish.maxCapacity
    });
  }

  candidates.sort((a, b) => b.similarityScore - a.similarityScore);

  return {
    recommendations: candidates.slice(0, 6),
    keepSummary,
    pairingRuleApplied,
    filteredOutCount
  };
}

