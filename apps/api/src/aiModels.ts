import mongoose, { Schema, type Document } from "mongoose";

export interface TasteProfileDoc extends Document {
  actorId: string;
  dietary: "veg" | "eggetarian" | "non_veg" | "any";
  cuisines: string[];
  spiceTolerance: number;
  textures: string[];
  favouriteDishes: string[];
  dislikedIngredients: string[];
  exclusions: string[];
  maxBudgetInr: number;
  onboardingSkipped: boolean;
  updatedAt: Date;
}

const TasteProfileSchema = new Schema<TasteProfileDoc>(
  {
    actorId: { type: String, required: true, unique: true, index: true },
    dietary: { type: String, required: true, default: "veg" },
    cuisines: { type: [String], default: ["north_indian", "home_style"] },
    spiceTolerance: { type: Number, default: 3 },
    textures: { type: [String], default: ["gravy", "creamy"] },
    favouriteDishes: { type: [String], default: [] },
    dislikedIngredients: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    maxBudgetInr: { type: Number, default: 60 },
    onboardingSkipped: { type: Boolean, default: false }
  },
  { collection: "taste_profiles", timestamps: true, versionKey: false }
);

export const TasteProfileModel =
  mongoose.models.TasteProfile || mongoose.model<TasteProfileDoc>("TasteProfile", TasteProfileSchema);

/**
 * Strictly separate collection for demand-first cravings (NEVER mixed with reservations!).
 */
export interface CravingSignalDoc extends Document {
  signalId: string;
  actorId: string;
  mealSlot: string;
  pickupLabel: string;
  category: string;
  rawText: string;
  preferredMaxPriceInr: number;
  isSeeded: boolean;
  createdAt: Date;
}

const CravingSignalSchema = new Schema<CravingSignalDoc>(
  {
    signalId: { type: String, required: true, unique: true },
    actorId: { type: String, required: true, index: true },
    mealSlot: { type: String, required: true, index: true },
    pickupLabel: { type: String, required: true },
    category: { type: String, required: true, index: true },
    rawText: { type: String, required: true },
    preferredMaxPriceInr: { type: Number, required: true },
    isSeeded: { type: Boolean, default: false }
  },
  { collection: "craving_signals", timestamps: true, versionKey: false }
);
CravingSignalSchema.index({ actorId: 1, mealSlot: 1, category: 1 }, { unique: true });

export const CravingSignalModel =
  mongoose.models.CravingSignal ||
  mongoose.model<CravingSignalDoc>("CravingSignal", CravingSignalSchema);

/**
 * Structured simulated restaurant offers published in response to aggregated demand.
 */
export interface MarketplaceOfferDoc extends Document {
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
  createdAt: Date;
}

const MarketplaceOfferSchema = new Schema<MarketplaceOfferDoc>(
  {
    offerId: { type: String, required: true, unique: true, index: true },
    partnerId: { type: String, required: true },
    partnerName: { type: String, required: true },
    dishName: { type: String, required: true },
    category: { type: String, required: true, index: true },
    portionGrams: { type: Number, required: true },
    foodPriceInr: { type: Number, required: true },
    dropFeeInr: { type: Number, required: true },
    minBatch: { type: Number, required: true },
    maxCapacity: { type: Number, required: true },
    prepMinutes: { type: Number, required: true },
    pickupWindow: { type: String, required: true },
    dietaryLabel: { type: String, required: true },
    allergens: { type: [String], default: [] },
    confirmedActors: { type: [String], default: [] },
    status: { type: String, enum: ["OPEN", "LOCKED"], default: "OPEN" },
    isSeeded: { type: Boolean, default: false }
  },
  { collection: "marketplace_offers", timestamps: true, versionKey: false }
);

export const MarketplaceOfferModel =
  mongoose.models.MarketplaceOffer ||
  mongoose.model<MarketplaceOfferDoc>("MarketplaceOffer", MarketplaceOfferSchema);

/**
 * Sanitized scan metadata only — raw uploaded images are NEVER stored permanently.
 */
export interface MenuScanAuditDoc extends Document {
  scanId: string;
  extractionMethod: "gemini_multimodal" | "local_ocr" | "sample_demo";
  modelIdentifier: string | null;
  mimeType: string;
  byteSize: number;
  dishCount: number;
  createdAt: Date;
}

const MenuScanAuditSchema = new Schema<MenuScanAuditDoc>(
  {
    scanId: { type: String, required: true, unique: true },
    extractionMethod: { type: String, required: true },
    modelIdentifier: { type: String, default: null },
    mimeType: { type: String, required: true },
    byteSize: { type: Number, required: true },
    dishCount: { type: Number, required: true }
  },
  { collection: "menu_scan_audit", timestamps: true, versionKey: false }
);

export const MenuScanAuditModel =
  mongoose.models.MenuScanAudit ||
  mongoose.model<MenuScanAuditDoc>("MenuScanAudit", MenuScanAuditSchema);

