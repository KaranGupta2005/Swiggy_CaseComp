import crypto from "node:crypto";
import {
  FICTIONAL_PARTNERS,
  type CravingAggregate,
  type MarketplaceOfferView
} from "@katori/shared";
import { isMongoConnected } from "../db.js";
import { CravingSignalModel, MarketplaceOfferModel } from "../aiModels.js";

const CATEGORY_LABELS: Record<string, string> = {
  paneer: "Paneer sides",
  chole_rajma: "Chole / Rajma sides",
  dry_veg: "Crispy dry veg",
  raita_curd: "Raita / Curd",
  papad_crunch: "Papad / Crunchy add-ons",
  dal: "Rich dal upgrades",
  egg_nonveg: "Egg / Non-veg sides"
};

/**
 * Semantic token grouping for free-text student cravings.
 */
export function classifyCravingCategory(text: string): string {
  const low = text.toLowerCase();
  if (/paneer|kadhai|shahi|malai/.test(low)) return "paneer";
  if (/chole|chana|rajma|chickpea/.test(low)) return "chole_rajma";
  if (/raita|curd|dahi|boondi/.test(low)) return "raita_curd";
  if (/papad|crunch|crisp|fryums/.test(low)) return "papad_crunch";
  if (/dal|makhani|tadka/.test(low)) return "dal";
  if (/egg|anda|bhurji|chicken|omelette/.test(low)) return "egg_nonveg";
  return "dry_veg";
}

// In-memory fallback stores if MongoDB is unavailable
interface MemSignal {
  signalId: string;
  actorId: string;
  mealSlot: string;
  pickupLabel: string;
  category: string;
  rawText: string;
  preferredMaxPriceInr: number;
  isSeeded: boolean;
  createdAtIso: string;
}
interface MemOffer {
  offerId: string;
  partnerId: string;
  partnerName: string;
  dishName: string;
  category: string;
  portionGrams: number;
  foodPriceInr: number;
  dropFeeInr: number;
  minBatch: number;
  maxCapacity: number;
  prepMinutes: number;
  pickupWindow: string;
  dietaryLabel: string;
  allergens: string[];
  confirmedActors: string[];
  status: "OPEN" | "LOCKED";
  isSeeded: boolean;
  createdAtIso: string;
}

const memSignals: MemSignal[] = [];
const memOffers: MemOffer[] = [];
let seededOnce = false;

/**
 * Seeds clearly labelled synthetic marketplace examples ONCE so the Reverse Marketplace
 * has realistic fictional partners and anonymous demand ready to inspect.
 */
export async function ensureSeededMarketplace() {
  if (seededOnce) return;
  seededOnce = true;

  const sampleSignals: Array<{ actorId: string; category: string; text: string; maxPrice: number }> = [
    { actorId: "seed-crav-1", category: "paneer", text: "I wish we had paneer masala tonight", maxPrice: 55 },
    { actorId: "seed-crav-2", category: "paneer", text: "Need a small paneer gravy for rotis", maxPrice: 50 },
    { actorId: "seed-crav-3", category: "paneer", text: "Anything paneer instead of lauki", maxPrice: 60 },
    { actorId: "seed-crav-4", category: "raita_curd", text: "Chilled boondi raita would go well", maxPrice: 35 },
    { actorId: "seed-crav-5", category: "chole_rajma", text: "Dry pindi chole bowl please", maxPrice: 45 },
    { actorId: "seed-crav-6", category: "dry_veg", text: "Something crispy like aloo jeera", maxPrice: 45 }
  ];

  const sampleOffers = [
    {
      offerId: "mkt-seed-rohini-paneer",
      partnerId: "partner-rohini",
      partnerName: "Rohini Homestyle Kitchen (Fictional)",
      dishName: "Paneer Masala Katori",
      category: "paneer",
      portionGrams: 120,
      foodPriceInr: 44,
      dropFeeInr: 5,
      minBatch: 10,
      maxCapacity: 20,
      prepMinutes: 20,
      pickupWindow: "7:20 pm–7:30 pm",
      dietaryLabel: "Vegetarian",
      allergens: ["Contains milk"],
      confirmedActors: Array.from({ length: 9 }, (_, i) => `seed-mkt-r-${i + 1}`),
      status: "OPEN" as const,
      isSeeded: true
    },
    {
      offerId: "mkt-seed-campus-kadhai",
      partnerId: "partner-campus-lane",
      partnerName: "Campus Lane Tandoor (Fictional)",
      dishName: "Kadhai Paneer Katori",
      category: "paneer",
      portionGrams: 125,
      foodPriceInr: 52,
      dropFeeInr: 5,
      minBatch: 10,
      maxCapacity: 18,
      prepMinutes: 24,
      pickupWindow: "7:25 pm–7:35 pm",
      dietaryLabel: "Vegetarian",
      allergens: ["Contains milk"],
      confirmedActors: Array.from({ length: 4 }, (_, i) => `seed-mkt-c-${i + 1}`),
      status: "OPEN" as const,
      isSeeded: true
    },
    {
      offerId: "mkt-seed-bawana-chole",
      partnerId: "partner-bawana",
      partnerName: "Bawana Tiffin & Curry Co. (Fictional)",
      dishName: "Pindi Chole Katori",
      category: "chole_rajma",
      portionGrams: 130,
      foodPriceInr: 34,
      dropFeeInr: 5,
      minBatch: 10,
      maxCapacity: 24,
      prepMinutes: 16,
      pickupWindow: "7:15 pm–7:25 pm",
      dietaryLabel: "Vegetarian",
      allergens: ["Unknown — confirm with kitchen"],
      confirmedActors: Array.from({ length: 6 }, (_, i) => `seed-mkt-b-${i + 1}`),
      status: "OPEN" as const,
      isSeeded: true
    }
  ];

  if (isMongoConnected()) {
    const existingSignals = await CravingSignalModel.countDocuments({});
    if (existingSignals === 0) {
      await CravingSignalModel.insertMany(
        sampleSignals.map((s) => ({
          signalId: `sig-${crypto.randomBytes(4).toString("hex")}`,
          actorId: s.actorId,
          mealSlot: "Wednesday · Dinner",
          pickupLabel: "Pickup A · Proposed",
          category: s.category,
          rawText: s.text,
          preferredMaxPriceInr: s.maxPrice,
          isSeeded: true
        }))
      );
    }
    const existingOffers = await MarketplaceOfferModel.countDocuments({});
    if (existingOffers === 0) {
      await MarketplaceOfferModel.insertMany(sampleOffers);
    }
  } else {
    if (memSignals.length === 0) {
      for (const s of sampleSignals) {
        memSignals.push({
          signalId: `sig-${crypto.randomBytes(4).toString("hex")}`,
          actorId: s.actorId,
          mealSlot: "Wednesday · Dinner",
          pickupLabel: "Pickup A · Proposed",
          category: s.category,
          rawText: s.text,
          preferredMaxPriceInr: s.maxPrice,
          isSeeded: true,
          createdAtIso: new Date().toISOString()
        });
      }
    }
    if (memOffers.length === 0) {
      for (const o of sampleOffers) {
        memOffers.push({ ...o, createdAtIso: new Date().toISOString() });
      }
    }
  }
}

export async function addCravingSignal(
  actorId: string,
  input: { text: string; mealSlot: string; preferredMaxPriceInr: number; pickupLabel: string }
): Promise<{ category: string; deduplicated: boolean }> {
  await ensureSeededMarketplace();
  const category = classifyCravingCategory(input.text);

  if (isMongoConnected()) {
    const existing = await CravingSignalModel.findOne({
      actorId,
      mealSlot: input.mealSlot,
      category
    }).lean();
    if (existing) {
      return { category, deduplicated: true };
    }
    await CravingSignalModel.create({
      signalId: `sig-${crypto.randomBytes(4).toString("hex")}`,
      actorId,
      mealSlot: input.mealSlot,
      pickupLabel: input.pickupLabel,
      category,
      rawText: input.text.trim(),
      preferredMaxPriceInr: input.preferredMaxPriceInr,
      isSeeded: false
    });
    return { category, deduplicated: false };
  }

  const dup = memSignals.find(
    (s) => s.actorId === actorId && s.mealSlot === input.mealSlot && s.category === category
  );
  if (dup) return { category, deduplicated: true };
  memSignals.push({
    signalId: `sig-${crypto.randomBytes(4).toString("hex")}`,
    actorId,
    mealSlot: input.mealSlot,
    pickupLabel: input.pickupLabel,
    category,
    rawText: input.text.trim(),
    preferredMaxPriceInr: input.preferredMaxPriceInr,
    isSeeded: false,
    createdAtIso: new Date().toISOString()
  });
  return { category, deduplicated: false };
}

export async function createPartnerOffer(input: {
  partnerId: string;
  dishName: string;
  category: string;
  portionGrams: number;
  foodPriceInr: number;
  dropFeeInr: number;
  minBatch: number;
  maxCapacity: number;
  prepMinutes: number;
  pickupWindow: string;
  dietaryLabel: string;
  allergens: string[];
}): Promise<MarketplaceOfferView> {
  await ensureSeededMarketplace();
  const partner = FICTIONAL_PARTNERS.find((p) => p.partnerId === input.partnerId) ?? FICTIONAL_PARTNERS[0];
  const doc = {
    offerId: `mkt-${crypto.randomBytes(4).toString("hex")}`,
    partnerId: partner.partnerId,
    partnerName: `${partner.name} (Fictional)`,
    dishName: input.dishName.trim(),
    category: input.category,
    portionGrams: input.portionGrams,
    foodPriceInr: input.foodPriceInr,
    dropFeeInr: input.dropFeeInr,
    minBatch: input.minBatch,
    maxCapacity: Math.max(input.maxCapacity, input.minBatch),
    prepMinutes: input.prepMinutes,
    pickupWindow: input.pickupWindow,
    dietaryLabel: input.dietaryLabel,
    allergens: input.allergens.length > 0 ? input.allergens : ["Unverified — confirm with kitchen"],
    confirmedActors: [] as string[],
    status: "OPEN" as const,
    isSeeded: false
  };

  if (isMongoConnected()) {
    await MarketplaceOfferModel.create(doc);
  } else {
    memOffers.unshift({ ...doc, createdAtIso: new Date().toISOString() });
  }

  return {
    ...doc,
    totalPriceInr: doc.foodPriceInr + doc.dropFeeInr,
    confirmedCount: 0,
    myReserved: false,
    isRecommended: false,
    recommendationReason: null,
    createdAtIso: new Date().toISOString(),
    isSimulated: true
  };
}

export async function reserveMarketplaceOffer(offerId: string, actorId: string): Promise<{
  ok: boolean;
  offer?: MarketplaceOfferView;
  error?: string;
}> {
  await ensureSeededMarketplace();

  if (isMongoConnected()) {
    const doc = await MarketplaceOfferModel.findOne({ offerId });
    if (!doc) return { ok: false, error: "Offer not found." };
    if (!doc.confirmedActors.includes(actorId)) {
      if (doc.confirmedActors.length >= doc.maxCapacity) {
        return { ok: false, error: `Offer is sold out (max ${doc.maxCapacity}).` };
      }
      doc.confirmedActors.push(actorId);
    }
    if (doc.confirmedActors.length >= doc.minBatch) {
      doc.status = "LOCKED";
    }
    await doc.save();
    return {
      ok: true,
      offer: {
        offerId: doc.offerId,
        partnerId: doc.partnerId,
        partnerName: doc.partnerName,
        dishName: doc.dishName,
        category: doc.category,
        portionGrams: doc.portionGrams,
        foodPriceInr: doc.foodPriceInr,
        dropFeeInr: doc.dropFeeInr,
        totalPriceInr: doc.foodPriceInr + doc.dropFeeInr,
        minBatch: doc.minBatch,
        maxCapacity: doc.maxCapacity,
        prepMinutes: doc.prepMinutes,
        pickupWindow: doc.pickupWindow,
        dietaryLabel: doc.dietaryLabel,
        allergens: doc.allergens,
        confirmedCount: doc.confirmedActors.length,
        myReserved: true,
        status: doc.status,
        isRecommended: false,
        recommendationReason: null,
        createdAtIso: doc.createdAt?.toISOString?.() || new Date().toISOString(),
        isSimulated: true
      }
    };
  }

  const found = memOffers.find((o) => o.offerId === offerId);
  if (!found) return { ok: false, error: "Offer not found." };
  if (!found.confirmedActors.includes(actorId)) {
    if (found.confirmedActors.length >= found.maxCapacity) {
      return { ok: false, error: `Offer is sold out (max ${found.maxCapacity}).` };
    }
    found.confirmedActors.push(actorId);
  }
  if (found.confirmedActors.length >= found.minBatch) found.status = "LOCKED";
  return {
    ok: true,
    offer: {
      ...found,
      totalPriceInr: found.foodPriceInr + found.dropFeeInr,
      confirmedCount: found.confirmedActors.length,
      myReserved: true,
      isRecommended: false,
      recommendationReason: null,
      isSimulated: true
    }
  };
}

export async function getMarketplaceSnapshot(actorId: string): Promise<{
  partners: typeof FICTIONAL_PARTNERS;
  aggregates: CravingAggregate[];
  offers: MarketplaceOfferView[];
  totalRealSignals: number;
  totalSeededSignals: number;
}> {
  await ensureSeededMarketplace();

  const rawSignals = isMongoConnected()
    ? await CravingSignalModel.find().lean()
    : memSignals;
  const rawOffers = isMongoConnected()
    ? await MarketplaceOfferModel.find().sort({ createdAt: -1 }).lean()
    : memOffers;

  const grouped = new Map<
    string,
    {
      category: string;
      prices: number[];
      phrases: string[];
      mealSlot: string;
      pickupLabel: string;
      mySignalExists: boolean;
    }
  >();

  let totalRealSignals = 0;
  let totalSeededSignals = 0;

  for (const s of rawSignals as unknown as Array<Record<string, unknown>>) {
    const cat = String(s.category);
    if (s.isSeeded) totalSeededSignals++;
    else totalRealSignals++;

    let bucket = grouped.get(cat);
    if (!bucket) {
      bucket = {
        category: cat,
        prices: [],
        phrases: [],
        mealSlot: String(s.mealSlot || "Wednesday · Dinner"),
        pickupLabel: String(s.pickupLabel || "Pickup A · Proposed"),
        mySignalExists: false
      };
      grouped.set(cat, bucket);
    }
    bucket.prices.push(Number(s.preferredMaxPriceInr || 50));
    if (bucket.phrases.length < 3) bucket.phrases.push(String(s.rawText || ""));
    if (String(s.actorId) === actorId) bucket.mySignalExists = true;
  }

  const aggregates: CravingAggregate[] = Array.from(grouped.values())
    .map((b) => ({
      category: b.category,
      label: CATEGORY_LABELS[b.category] || b.category,
      interestedCount: b.prices.length,
      avgMaxPriceInr: Math.round(b.prices.reduce((sum, v) => sum + v, 0) / b.prices.length),
      minMaxPriceInr: Math.min(...b.prices),
      maxMaxPriceInr: Math.max(...b.prices),
      mealSlot: b.mealSlot,
      pickupLabel: b.pickupLabel,
      samplePhrases: b.phrases,
      mySignalExists: b.mySignalExists,
      timeRemainingMin: 28
    }))
    .sort((a, b) => b.interestedCount - a.interestedCount);

  // Score offers deterministically for comparison (total cost + batch feasibility + prep speed + capacity)
  const offerViews: MarketplaceOfferView[] = (rawOffers as unknown as Array<Record<string, unknown>>).map((o) => {
    const confirmedActors = Array.isArray(o.confirmedActors) ? o.confirmedActors.map(String) : [];
    const food = Number(o.foodPriceInr);
    const drop = Number(o.dropFeeInr);
    return {
      offerId: String(o.offerId),
      partnerId: String(o.partnerId),
      partnerName: String(o.partnerName),
      dishName: String(o.dishName),
      category: String(o.category),
      portionGrams: Number(o.portionGrams),
      foodPriceInr: food,
      dropFeeInr: drop,
      totalPriceInr: food + drop,
      minBatch: Number(o.minBatch),
      maxCapacity: Number(o.maxCapacity),
      prepMinutes: Number(o.prepMinutes),
      pickupWindow: String(o.pickupWindow),
      dietaryLabel: String(o.dietaryLabel),
      allergens: Array.isArray(o.allergens) ? o.allergens.map(String) : [],
      confirmedCount: confirmedActors.length,
      myReserved: confirmedActors.includes(actorId),
      status: o.status === "LOCKED" ? "LOCKED" : "OPEN",
      isRecommended: false,
      recommendationReason: null,
      createdAtIso: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAtIso || new Date().toISOString()),
      isSimulated: true
    };
  });

  // Mark one recommended offer based on lowest remaining-to-lock ratio, cost, and prep speed
  if (offerViews.length > 0) {
    let bestIdx = 0;
    let bestUtility = -Infinity;
    offerViews.forEach((o, idx) => {
      const progressRatio = Math.min(1, o.confirmedCount / Math.max(1, o.minBatch));
      const costScore = Math.max(0, 1 - o.totalPriceInr / 120);
      const speedScore = Math.max(0, 1 - o.prepMinutes / 45);
      const utility = progressRatio * 0.45 + costScore * 0.35 + speedScore * 0.2;
      if (utility > bestUtility) {
        bestUtility = utility;
        bestIdx = idx;
      }
    });
    const best = offerViews[bestIdx];
    best.isRecommended = true;
    const rem = Math.max(0, best.minBatch - best.confirmedCount);
    best.recommendationReason =
      rem === 0
        ? `Already meets minimum batch (${best.confirmedCount}/${best.minBatch}) at ₹${best.totalPriceInr} total.`
        : `Closest to unlocking (${best.confirmedCount}/${best.minBatch}, ${rem} away) with competitive ₹${best.totalPriceInr} all-in price and ${best.prepMinutes} min prep.`;
    // Surface recommended offer first for effortless comparison
    offerViews.sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended));
  }

  return {
    partners: FICTIONAL_PARTNERS,
    aggregates,
    offers: offerViews,
    totalRealSignals,
    totalSeededSignals
  };
}

