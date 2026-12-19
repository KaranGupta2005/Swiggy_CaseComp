import { z } from "zod";

/* =====================================================================
 * 1. KATORI VISION — Mess Menu Extraction Schema
 * ===================================================================== */
export const MealCategorySchema = z.object({
  timing: z.string().nullable().default(null),
  dishes: z.array(
    z.object({
      name: z.string().min(1).max(120),
      description: z.string().max(200).nullable().default(null),
      ambiguous: z.boolean().default(false),
      note: z.string().max(160).nullable().default(null)
    })
  )
});

export const ExtractedMenuSchema = z.object({
  dayOfWeek: z.string().nullable().default(null),
  dateLabel: z.string().nullable().default(null),
  breakfast: MealCategorySchema.default({ timing: null, dishes: [] }),
  lunch: MealCategorySchema.default({ timing: null, dishes: [] }),
  eveningSnacks: MealCategorySchema.default({ timing: null, dishes: [] }),
  dinner: MealCategorySchema.default({ timing: null, dishes: [] }),
  ambiguousItems: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([])
});

export type ExtractedMenu = z.infer<typeof ExtractedMenuSchema>;

export interface MenuScanResponse {
  extractionMethod: "gemini_multimodal" | "local_ocr" | "sample_demo";
  sourceLabel: string;
  modelIdentifier: string | null;
  menu: ExtractedMenu;
  rawTextPreview?: string;
  warnings: string[];
  disclaimer: string;
}

/* =====================================================================
 * 2. TASTE DNA — User Preference Profile
 * ===================================================================== */
export const DietPreferenceSchema = z.enum(["veg", "eggetarian", "non_veg", "any"]);
export const TexturePrefSchema = z.enum(["gravy", "dry", "crunchy", "creamy", "tangy", "soft"]);
export const CuisinePrefSchema = z.enum([
  "north_indian",
  "punjabi",
  "home_style",
  "south_indian",
  "street_snacks",
  "indo_chinese"
]);

export const TasteProfileInputSchema = z.object({
  dietary: DietPreferenceSchema.default("veg"),
  cuisines: z.array(CuisinePrefSchema).max(6).default(["north_indian", "home_style"]),
  spiceTolerance: z.number().int().min(1).max(5).default(3),
  textures: z.array(TexturePrefSchema).max(6).default(["gravy", "creamy"]),
  favouriteDishes: z.array(z.string().min(1).max(60)).max(12).default([]),
  dislikedIngredients: z.array(z.string().min(1).max(60)).max(12).default([]),
  exclusions: z.array(z.string().min(1).max(60)).max(12).default([]),
  maxBudgetInr: z.number().int().min(20).max(500).default(60),
  onboardingSkipped: z.boolean().default(false)
});

export type TasteProfile = z.infer<typeof TasteProfileInputSchema> & {
  actorId?: string;
  updatedAtIso?: string;
};

/* =====================================================================
 * 3. FICTIONAL PARTNERS & STRUCTURED DISH CATALOG
 * ===================================================================== */
export interface FictionalPartner {
  partnerId: string;
  name: string;
  areaLabel: string;
  cuisineTag: string;
  avgPrepMinutes: number;
  maxBatchCapacity: number;
  isFictional: true;
}

export const FICTIONAL_PARTNERS: FictionalPartner[] = [
  {
    partnerId: "partner-rohini",
    name: "Rohini Homestyle Kitchen",
    areaLabel: "Near Sector 17 · Fictional partner",
    cuisineTag: "North Indian homestyle gravies",
    avgPrepMinutes: 20,
    maxBatchCapacity: 20,
    isFictional: true
  },
  {
    partnerId: "partner-bawana",
    name: "Bawana Tiffin & Curry Co.",
    areaLabel: "Bawana Road · Fictional partner",
    cuisineTag: "Budget tiffin sides & raitas",
    avgPrepMinutes: 16,
    maxBatchCapacity: 24,
    isFictional: true
  },
  {
    partnerId: "partner-campus-lane",
    name: "Campus Lane Tandoor",
    areaLabel: "Main gate lane · Fictional partner",
    cuisineTag: "Rich gravies & dry tandoor sides",
    avgPrepMinutes: 25,
    maxBatchCapacity: 18,
    isFictional: true
  }
];

export interface CatalogDish {
  dishId: string;
  name: string;
  category: "paneer" | "chole_rajma" | "dal" | "dry_veg" | "raita_curd" | "papad_crunch" | "egg_nonveg" | "combo";
  partnerId: string;
  partnerName: string;
  cuisine: z.infer<typeof CuisinePrefSchema>;
  flavorProfile: "rich_tomato" | "spiced_tangy" | "earthy_mild" | "cool_savory" | "roasted_crisp" | "smoky_spicy";
  texture: z.infer<typeof TexturePrefSchema>;
  spiceLevel: number; // 1..5
  isVeg: boolean;
  containsEgg?: boolean;
  foodPriceInr: number;
  dropFeeInr: number;
  portionGrams: number;
  prepMinutes: number;
  minBatch: number;
  maxCapacity: number;
  ingredients: string[];
  allergens: string[];
  allergenStatus: "declared_unverified" | "unknown";
  pairsWellWith: string[]; // lowercase tokens matching existing thali dishes
  replacesTags: string[]; // lowercase tokens for unwanted dishes
  isFullMealDuplicate: boolean;
  description: string;
  sourceLabel: string;
}

export const KATORI_DISH_CATALOG: CatalogDish[] = [
  {
    dishId: "paneer-masala-katori",
    name: "Paneer Masala Katori",
    category: "paneer",
    partnerId: "partner-rohini",
    partnerName: "Rohini Homestyle Kitchen (Fictional)",
    cuisine: "north_indian",
    flavorProfile: "rich_tomato",
    texture: "gravy",
    spiceLevel: 3,
    isVeg: true,
    foodPriceInr: 44,
    dropFeeInr: 5,
    portionGrams: 120,
    prepMinutes: 20,
    minBatch: 10,
    maxCapacity: 20,
    ingredients: ["paneer", "tomato", "onion", "butter", "cream", "spices"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["roti", "rotis", "chapati", "phulka", "paratha", "rice"],
    replacesTags: ["lauki", "tinda", "tori", "gourd", "cabbage", "sabzi"],
    isFullMealDuplicate: false,
    description: "Slow-simmered tomato-onion gravy with soft paneer cubes, sealed in a 120 g bowl.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "kadhai-paneer-katori",
    name: "Kadhai Paneer Katori",
    category: "paneer",
    partnerId: "partner-campus-lane",
    partnerName: "Campus Lane Tandoor (Fictional)",
    cuisine: "punjabi",
    flavorProfile: "smoky_spicy",
    texture: "gravy",
    spiceLevel: 4,
    isVeg: true,
    foodPriceInr: 52,
    dropFeeInr: 5,
    portionGrams: 125,
    prepMinutes: 24,
    minBatch: 10,
    maxCapacity: 18,
    ingredients: ["paneer", "capsicum", "onion", "tomato", "coriander seeds"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["roti", "rotis", "phulka", "naan", "paratha"],
    replacesTags: ["lauki", "gourd", "sabzi", "tinda"],
    isFullMealDuplicate: false,
    description: "Crushed coriander-spice paneer tossed with charred capsicum and thick onion-tomato masala.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "pindi-chole-katori",
    name: "Pindi Chole Katori",
    category: "chole_rajma",
    partnerId: "partner-bawana",
    partnerName: "Bawana Tiffin & Curry Co. (Fictional)",
    cuisine: "punjabi",
    flavorProfile: "spiced_tangy",
    texture: "gravy",
    spiceLevel: 4,
    isVeg: true,
    foodPriceInr: 34,
    dropFeeInr: 5,
    portionGrams: 130,
    prepMinutes: 16,
    minBatch: 10,
    maxCapacity: 24,
    ingredients: ["chickpeas", "onion", "ginger", "amchur", "cumin"],
    allergens: [],
    allergenStatus: "unknown",
    pairsWellWith: ["roti", "rotis", "rice", "jeera rice", "kulcha", "bhature"],
    replacesTags: ["lauki", "dal", "sabzi", "cabbage", "tinda"],
    isFullMealDuplicate: false,
    description: "Hearty dry-spiced Punjabi chickpeas without dairy. Allergen cross-contact unverified.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "boondi-raita-cup",
    name: "Roasted Jeera Boondi Raita",
    category: "raita_curd",
    partnerId: "partner-bawana",
    partnerName: "Bawana Tiffin & Curry Co. (Fictional)",
    cuisine: "home_style",
    flavorProfile: "cool_savory",
    texture: "creamy",
    spiceLevel: 1,
    isVeg: true,
    foodPriceInr: 22,
    dropFeeInr: 5,
    portionGrams: 110,
    prepMinutes: 10,
    minBatch: 10,
    maxCapacity: 24,
    ingredients: ["curd", "boondi", "cumin", "black salt", "mint"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["rajma", "chawal", "rice", "pulao", "paratha", "khichdi", "biryani", "dal"],
    replacesTags: ["dry", "spicy"],
    isFullMealDuplicate: false,
    description: "Chilled whisked curd topped with crunchy gram-flour boondi and roasted cumin.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "dahi-tadka-cup",
    name: "Fresh Curd Bowl (Dahi)",
    category: "raita_curd",
    partnerId: "partner-rohini",
    partnerName: "Rohini Homestyle Kitchen (Fictional)",
    cuisine: "home_style",
    flavorProfile: "cool_savory",
    texture: "creamy",
    spiceLevel: 1,
    isVeg: true,
    foodPriceInr: 20,
    dropFeeInr: 5,
    portionGrams: 100,
    prepMinutes: 8,
    minBatch: 10,
    maxCapacity: 20,
    ingredients: ["curd"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["paratha", "aloo paratha", "khichdi", "pulao", "rajma"],
    replacesTags: [],
    isFullMealDuplicate: false,
    description: "Thick set homestyle curd in a sealed 100 g cup — simple pairing for parathas or pulao.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "masala-papad-pack",
    name: "Crisp Masala Papad (2 pcs)",
    category: "papad_crunch",
    partnerId: "partner-bawana",
    partnerName: "Bawana Tiffin & Curry Co. (Fictional)",
    cuisine: "home_style",
    flavorProfile: "roasted_crisp",
    texture: "crunchy",
    spiceLevel: 2,
    isVeg: true,
    foodPriceInr: 19,
    dropFeeInr: 5,
    portionGrams: 50,
    prepMinutes: 10,
    minBatch: 10,
    maxCapacity: 24,
    ingredients: ["urad dal papad", "onion", "tomato", "chaat masala"],
    allergens: [],
    allergenStatus: "unknown",
    pairsWellWith: ["khichdi", "dal", "rice", "dal rice", "rajma", "kadhi"],
    replacesTags: ["soggy", "bland"],
    isFullMealDuplicate: false,
    description: "Roasted urad papad packed crisp with tangy onion-tomato topping on the side.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "crispy-aloo-jeera",
    name: "Crispy Aloo Jeera Katori",
    category: "dry_veg",
    partnerId: "partner-rohini",
    partnerName: "Rohini Homestyle Kitchen (Fictional)",
    cuisine: "home_style",
    flavorProfile: "roasted_crisp",
    texture: "crunchy",
    spiceLevel: 2,
    isVeg: true,
    foodPriceInr: 39,
    dropFeeInr: 5,
    portionGrams: 110,
    prepMinutes: 18,
    minBatch: 10,
    maxCapacity: 20,
    ingredients: ["potato", "cumin", "turmeric", "green chilli", "coriander"],
    allergens: [],
    allergenStatus: "unknown",
    pairsWellWith: ["dal", "rice", "dal rice", "roti", "rotis", "khichdi"],
    replacesTags: ["lauki", "tinda", "sabzi", "gourd"],
    isFullMealDuplicate: false,
    description: "Pan-roasted cumin potatoes in a vented pack to keep their crisp edges.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "dal-makhani-katori",
    name: "Creamy Dal Makhani Katori",
    category: "dal",
    partnerId: "partner-campus-lane",
    partnerName: "Campus Lane Tandoor (Fictional)",
    cuisine: "punjabi",
    flavorProfile: "rich_tomato",
    texture: "creamy",
    spiceLevel: 2,
    isVeg: true,
    foodPriceInr: 49,
    dropFeeInr: 5,
    portionGrams: 130,
    prepMinutes: 20,
    minBatch: 10,
    maxCapacity: 18,
    ingredients: ["black urad dal", "rajma", "butter", "cream", "tomato"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["roti", "rotis", "phulka", "paratha", "jeera rice", "rice"],
    replacesTags: ["dal", "lauki", "yellow dal"],
    isFullMealDuplicate: false,
    description: "Slow-cooked black lentils finished lightly with butter for pairing with plain mess rotis.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "chilli-paneer-dry",
    name: "Crispy Chilli Paneer (Mini)",
    category: "dry_veg",
    partnerId: "partner-campus-lane",
    partnerName: "Campus Lane Tandoor (Fictional)",
    cuisine: "indo_chinese",
    flavorProfile: "smoky_spicy",
    texture: "crunchy",
    spiceLevel: 4,
    isVeg: true,
    foodPriceInr: 68,
    dropFeeInr: 5,
    portionGrams: 120,
    prepMinutes: 22,
    minBatch: 10,
    maxCapacity: 18,
    ingredients: ["paneer", "soy sauce", "capsicum", "garlic", "chilli"],
    allergens: ["Contains milk", "Contains soy"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["rice", "fried rice", "roti", "rotis"],
    replacesTags: ["lauki", "sabzi", "tinda"],
    isFullMealDuplicate: false,
    description: "Wok-tossed crispy paneer cubes in savoury garlic-chilli glaze.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "egg-bhurji-katori",
    name: "Spiced Egg Bhurji Katori",
    category: "egg_nonveg",
    partnerId: "partner-bawana",
    partnerName: "Bawana Tiffin & Curry Co. (Fictional)",
    cuisine: "street_snacks",
    flavorProfile: "spiced_tangy",
    texture: "dry",
    spiceLevel: 3,
    isVeg: false,
    containsEgg: true,
    foodPriceInr: 39,
    dropFeeInr: 5,
    portionGrams: 115,
    prepMinutes: 14,
    minBatch: 10,
    maxCapacity: 24,
    ingredients: ["egg", "onion", "tomato", "green chilli", "coriander"],
    allergens: ["Contains egg"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["roti", "rotis", "paratha", "bread", "rice"],
    replacesTags: ["lauki", "sabzi", "dal"],
    isFullMealDuplicate: false,
    description: "Two-egg homestyle scrambled bhurji with onion, tomato and green chilli.",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "butter-chicken-mini",
    name: "Butter Chicken Mini Bowl",
    category: "egg_nonveg",
    partnerId: "partner-campus-lane",
    partnerName: "Campus Lane Tandoor (Fictional)",
    cuisine: "punjabi",
    flavorProfile: "rich_tomato",
    texture: "gravy",
    spiceLevel: 3,
    isVeg: false,
    containsEgg: false,
    foodPriceInr: 82,
    dropFeeInr: 5,
    portionGrams: 130,
    prepMinutes: 25,
    minBatch: 10,
    maxCapacity: 18,
    ingredients: ["chicken", "tomato", "butter", "cream", "cashew", "spices"],
    allergens: ["Contains milk", "Contains tree nuts"],
    allergenStatus: "declared_unverified",
    pairsWellWith: ["roti", "rotis", "naan", "rice", "paratha"],
    replacesTags: ["lauki", "dal", "sabzi"],
    isFullMealDuplicate: false,
    description: "Boneless tandoori chicken in velvet tomato-butter gravy (sealed 130 g side).",
    sourceLabel: "Sample menu · Fictional partner"
  },
  {
    dishId: "full-deluxe-thali-dup",
    name: "Full Replacement Deluxe Thali",
    category: "combo",
    partnerId: "partner-campus-lane",
    partnerName: "Campus Lane Tandoor (Fictional)",
    cuisine: "north_indian",
    flavorProfile: "rich_tomato",
    texture: "gravy",
    spiceLevel: 3,
    isVeg: true,
    foodPriceInr: 149,
    dropFeeInr: 10,
    portionGrams: 420,
    prepMinutes: 28,
    minBatch: 5,
    maxCapacity: 20,
    ingredients: ["rice", "rotis", "dal", "paneer", "raita"],
    allergens: ["Contains milk"],
    allergenStatus: "declared_unverified",
    pairsWellWith: [],
    replacesTags: ["all"],
    isFullMealDuplicate: true,
    description: "Complete thali including rice and 3 rotis — usually duplicates what your mess already serves.",
    sourceLabel: "Sample menu · Comparison reference"
  }
];

/* =====================================================================
 * 4. PLATE INTELLIGENCE — Complementary Indian Pairing Rules
 * ===================================================================== */
export interface PairingRule {
  matchTokens: string[];
  suggestCategories: CatalogDish["category"][];
  keepNote: string;
  pairReason: string;
}

export const INDIAN_PAIRING_RULES: PairingRule[] = [
  {
    matchTokens: ["rajma"],
    suggestCategories: ["raita_curd", "papad_crunch"],
    keepNote: "Keep your rajma chawal",
    pairReason: "Cool raita or crisp papad balances rich rajma chawal without duplicating carbs."
  },
  {
    matchTokens: ["khichdi"],
    suggestCategories: ["papad_crunch", "raita_curd", "dry_veg"],
    keepNote: "Keep your khichdi",
    pairReason: "Khichdi shines with crunchy masala papad, curd, or crisp aloo jeera."
  },
  {
    matchTokens: ["paratha"],
    suggestCategories: ["raita_curd", "chole_rajma"],
    keepNote: "Keep your paratha",
    pairReason: "Thick curd or spiced chole pairs naturally with stuffed or plain paratha."
  },
  {
    matchTokens: ["lauki", "tinda", "tori", "cabbage", "gourd"],
    suggestCategories: ["paneer", "chole_rajma", "dry_veg", "egg_nonveg", "dal"],
    keepNote: "Keep your rice and rotis",
    pairReason: "Replaces only the light sabzi with a protein- or flavour-rich side."
  },
  {
    matchTokens: ["dal", "rice"],
    suggestCategories: ["papad_crunch", "dry_veg", "raita_curd", "paneer"],
    keepNote: "Keep your dal and rice",
    pairReason: "Adds crisp texture or richer gravy alongside your existing dal-rice plate."
  },
  {
    matchTokens: ["roti", "rotis", "chapati", "phulka"],
    suggestCategories: ["paneer", "chole_rajma", "dal", "egg_nonveg"],
    keepNote: "Keep your rotis",
    pairReason: "Scoopable masala gravy pairs directly with the rotis already on your tray."
  }
];

/* =====================================================================
 * 5. RECOMMENDATION & BUDGET BRAIN TYPES
 * ===================================================================== */
export interface ScoredRecommendation {
  dish: CatalogDish;
  totalPriceInr: number;
  similarityScore: number; // cosine similarity (internal ranking, NOT shown as arbitrary AI %)
  matchTier: "Strong match" | "Good match" | "Worth trying";
  whyThis: string[];
  keepSummary: string;
  addSummary: string;
  allergenWarning: string;
  withinBudget: boolean;
  fitsBatchRules: boolean;
}

export const RecommendationRequestSchema = z.object({
  existingDishes: z.array(z.string().min(1).max(60)).min(1).max(12),
  dislikedDish: z.string().max(60).optional(),
  budgetInr: z.number().int().min(15).max(500).optional(),
  mealSlot: z.string().max(40).optional()
});

/* =====================================================================
 * 6. REVERSE MARKETPLACE — Demand-first Cravings & Partner Offers
 * ===================================================================== */
export const CRAVING_CATEGORIES = [
  "paneer",
  "chole_rajma",
  "dry_veg",
  "raita_curd",
  "papad_crunch",
  "dal",
  "egg_nonveg"
] as const;

export const CravingSignalInputSchema = z.object({
  text: z.string().min(2).max(160),
  mealSlot: z.string().min(2).max(40).default("Wednesday · Dinner"),
  preferredMaxPriceInr: z.number().int().min(20).max(300).default(55),
  pickupLabel: z.string().min(2).max(60).default("Pickup A · Proposed")
});

export const PartnerOfferCreateSchema = z.object({
  partnerId: z.string().min(2).max(60),
  dishName: z.string().min(2).max(80),
  category: z.enum(CRAVING_CATEGORIES),
  portionGrams: z.number().int().min(40).max(400),
  foodPriceInr: z.number().int().min(15).max(300),
  dropFeeInr: z.number().int().min(0).max(60).default(5),
  minBatch: z.number().int().min(2).max(20).default(10),
  maxCapacity: z.number().int().min(5).max(30).default(20),
  prepMinutes: z.number().int().min(5).max(60).default(20),
  pickupWindow: z.string().min(3).max(40).default("7:20 pm–7:30 pm"),
  dietaryLabel: z.enum(["Vegetarian", "Contains egg", "Non-vegetarian"]).default("Vegetarian"),
  allergens: z.array(z.string().max(60)).max(6).default(["Unverified — confirm with kitchen"])
});

export interface CravingAggregate {
  category: string;
  label: string;
  interestedCount: number;
  avgMaxPriceInr: number;
  minMaxPriceInr: number;
  maxMaxPriceInr: number;
  mealSlot: string;
  pickupLabel: string;
  samplePhrases: string[];
  mySignalExists: boolean;
  timeRemainingMin: number;
}

export interface MarketplaceOfferView {
  offerId: string;
  partnerId: string;
  partnerName: string;
  dishName: string;
  category: string;
  portionGrams: number;
  foodPriceInr: number;
  dropFeeInr: number;
  totalPriceInr: number;
  minBatch: number;
  maxCapacity: number;
  prepMinutes: number;
  pickupWindow: string;
  dietaryLabel: string;
  allergens: string[];
  confirmedCount: number;
  myReserved: boolean;
  status: "OPEN" | "LOCKED";
  isRecommended: boolean;
  recommendationReason: string | null;
  createdAtIso: string;
  isSimulated: true;
}

/* =====================================================================
 * 7. ML FORECASTING & ANALYTICS TYPES
 * ===================================================================== */
export interface DemandForecastInput {
  dayOfWeek: number; // 0=Mon..6=Sun
  mealType: "dinner" | "lunch";
  menuQualityScore: number; // 1=disliked sabzi (e.g. lauki), 5=loved menu (e.g. paneer)
  dishCategory: string;
  priceInr: number;
  minutesBeforeCutoff: number;
  hostelActiveStudents: number;
  isExamPeriod: boolean;
  prevComparableDemand: number;
}

export interface DemandForecastResult {
  source: "python_ml_service" | "node_fallback_baseline";
  modelName: string;
  estimatedDemand: number;
  suggestedPrepLow: number;
  suggestedPrepHigh: number;
  historicalComparable: number;
  drivers: string[];
  metrics: {
    mae?: number;
    rmse?: number;
    baselineMae?: number;
  } | null;
  disclosure: string;
}

export interface BatchPredictionInput {
  currentReservations: number;
  requiredReservations: number;
  minutesRemaining: number;
  recentVelocityPer5Min: number;
  dishCategory: string;
  priceInr: number;
  prevComparableSuccessRate: number;
}

export interface BatchPredictionResult {
  source: "python_ml_service" | "node_fallback_heuristic";
  modelName: string;
  likelyToFillLabel: "On track (experimental)" | "Uncertain (experimental)" | "Needs more joins (experimental)";
  rawProbabilityExperimental: number | null; // NEVER used to override real threshold or shown on /study
  keyFactors: string[];
  metrics: {
    precision?: number;
    recall?: number;
    f1?: number;
    brier?: number;
  } | null;
  disclosure: string;
  note: string;
}

