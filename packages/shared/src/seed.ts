import type { DemoSettings, DishCandidate, TrayItem } from "./types.js";

export const DEFAULT_TRAY_ITEMS: TrayItem[] = [
  {
    id: "rice",
    name: "Steamed rice",
    subtitle: "Plain white rice",
    includedLabel: "Included in mess",
    replaceable: false
  },
  {
    id: "rotis",
    name: "2 rotis",
    subtitle: "Whole-wheat phulkas",
    includedLabel: "Included in mess",
    replaceable: false
  },
  {
    id: "dal",
    name: "Yellow dal",
    subtitle: "Mild cumin tadka",
    includedLabel: "Included in mess",
    replaceable: false
  },
  {
    id: "lauki",
    name: "Lauki sabzi",
    subtitle: "Light bottle-gourd curry",
    includedLabel: "Included in mess",
    replaceable: true
  }
];

/**
 * Authoritative original preset for repeatable tests.
 * All DTU menu, hours, prices, walk time and demand values are illustrative & unverified.
 */
export const ORIGINAL_PRESET: DemoSettings = {
  institutionFirstMention: "Delhi Technological University",
  institutionShort: "DTU · Hostel dinner",
  dinnerLabel: "Wednesday · Hostel dinner (sample)",
  pickupLabel: "Pickup A · Proposed",
  pickupNote: "Before entering the mess · subject to outside-food permission",
  walkEstimateLabel: "Walk time unverified",
  outsideFoodPermissionNote: "Outside-food rule unverified for this counter",
  existingExtraLabel: "Existing canteen extra (unverified)",
  existingExtraPriceInr: null,
  wholeReplacementPriceInr: 149,
  menuItems: DEFAULT_TRAY_ITEMS,
  signalOpenMin: 18 * 60 + 10, // 6:10 pm IST
  cutoffMin: 18 * 60 + 45, // 6:45 pm IST
  prepDeadlineMin: 19 * 60 + 10, // 7:10 pm IST
  pickupStartMin: 19 * 60 + 20, // 7:20 pm IST
  pickupEndMin: 19 * 60 + 30, // 7:30 pm IST
  foodPriceInr: 44,
  dropFeeInr: 5,
  partnerPayoutInr: 38,
  variableCostInr: 2,
  fixedBatchCostInr: 90,
  portionGrams: 120,
  threshold: 10,
  capacity: 20,
  isIllustrative: true
};

export const QUICK_DEMO_START_MIN = 18 * 60 + 44; // 6:44 pm IST
export const EARLY_SIGNAL_START_MIN = 18 * 60 + 10; // 6:10 pm IST

export const DEFAULT_PARTNER_DISH_CANDIDATES: DishCandidate[] = [
  {
    id: "paneer-masala-katori",
    name: "Paneer Masala Katori",
    restaurantName: "Rohini Homestyle Kitchen · Fictional partner",
    samplePriceInr: 44,
    referenceNote: "Illustrative side quote incl. sealed packing. Not a real Swiggy partner agreement.",
    cravingMatch: "richer",
    dietaryLabel: "Vegetarian",
    allergens: ["Contains milk"],
    portionGrams: 120,
    description: "Slow-simmered tomato-onion gravy with soft paneer cubes, packed separately in a sealed 120 g bowl.",
    sourceType: "sample_menu",
    sourceLabel: "Sample menu · MCP disconnected"
  },
  {
    id: "crispy-aloo-jeera-katori",
    name: "Crispy Aloo Jeera Katori",
    restaurantName: "Rohini Homestyle Kitchen · Fictional partner",
    samplePriceInr: 39,
    referenceNote: "Illustrative dry-side quote incl. vented packing. Not a real Swiggy partner agreement.",
    cravingMatch: "crunchy",
    dietaryLabel: "Vegetarian",
    allergens: ["None listed (unverified)"],
    portionGrams: 110,
    description: "Pan-roasted cumin potatoes with crushed roasted peanuts optional — kept separate for crisp texture.",
    sourceType: "sample_menu",
    sourceLabel: "Sample menu · MCP disconnected"
  },
  {
    id: "dal-makhani-katori",
    name: "Creamy Dal Makhani Katori",
    restaurantName: "Campus Lane Tandoor · Fictional partner",
    samplePriceInr: 49,
    referenceNote: "Illustrative rich-side quote incl. sealed packing. Not a real Swiggy partner agreement.",
    cravingMatch: "richer",
    dietaryLabel: "Vegetarian",
    allergens: ["Contains milk"],
    portionGrams: 130,
    description: "Overnight black lentils finished lightly with cream and butter for pairing with plain mess rotis.",
    sourceType: "sample_menu",
    sourceLabel: "Sample menu · MCP disconnected"
  }
];

export const SYNTHETIC_STUDENT_NAMES = [
  "Student A (demo)",
  "Student B (demo)",
  "Student C (demo)",
  "Student D (demo)",
  "Student E (demo)",
  "Student F (demo)",
  "Student G (demo)",
  "Student H (demo)",
  "Student I (demo)",
  "Student J (demo)",
  "Student K (demo)",
  "Student L (demo)",
  "Student M (demo)",
  "Student N (demo)",
  "Student O (demo)",
  "Student P (demo)",
  "Student Q (demo)",
  "Student R (demo)",
  "Student S (demo)",
  "Student T (demo)"
];

export function formatIstMinutes(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? "pm" : "am";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatIst24(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Ensures event ordering is preserved when dinner times are edited:
 * signalOpen < cutoff < prepDeadline <= pickupStart < pickupEnd
 */
export function validateEventOrdering(timings: {
  signalOpenMin: number;
  cutoffMin: number;
  prepDeadlineMin: number;
  pickupStartMin: number;
  pickupEndMin: number;
}): { ok: true } | { ok: false; error: string } {
  if (timings.signalOpenMin >= timings.cutoffMin) {
    return { ok: false, error: "Signal window must open before the reservation cutoff." };
  }
  if (timings.cutoffMin >= timings.prepDeadlineMin) {
    return { ok: false, error: "Prep deadline must be after the reservation cutoff." };
  }
  if (timings.prepDeadlineMin > timings.pickupStartMin) {
    return { ok: false, error: "Prep deadline must be on or before pickup starts." };
  }
  if (timings.pickupStartMin >= timings.pickupEndMin) {
    return { ok: false, error: "Pickup end time must be after pickup start time." };
  }
  return { ok: true };
}

export function cloneOriginalPreset(): DemoSettings {
  return {
    ...ORIGINAL_PRESET,
    menuItems: ORIGINAL_PRESET.menuItems.map((item) => ({ ...item }))
  };
}

