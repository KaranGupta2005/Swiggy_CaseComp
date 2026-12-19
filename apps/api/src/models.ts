import mongoose, { Schema, type Document } from "mongoose";
import type {
  DemoSettings,
  DishOffer,
  DispatchRecord,
  ReservationRecord,
  RunStatus,
  ScenarioKey,
  SignalRecord
} from "@katori/shared";

export interface RunDoc extends Document {
  runId: string;
  scenario: ScenarioKey;
  status: RunStatus;
  version: number;
  simTimeMin: number;
  settings: DemoSettings;
  activeOffer: DishOffer | null;
  signals: SignalRecord[];
  reservations: ReservationRecord[];
  dispatch: DispatchRecord | null;
  hasSeededDemoDemand: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TrayItemSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    subtitle: { type: String, required: true },
    includedLabel: { type: String, required: true },
    replaceable: { type: Boolean, required: true }
  },
  { _id: false }
);

const SettingsSchema = new Schema<DemoSettings>(
  {
    institutionFirstMention: { type: String, required: true },
    institutionShort: { type: String, required: true },
    dinnerLabel: { type: String, required: true },
    pickupLabel: { type: String, required: true },
    pickupNote: { type: String, required: true },
    walkEstimateLabel: { type: String, required: true },
    outsideFoodPermissionNote: { type: String, required: true },
    existingExtraLabel: { type: String, required: true },
    existingExtraPriceInr: { type: Number, default: null },
    wholeReplacementPriceInr: { type: Number, required: true },
    menuItems: { type: [TrayItemSchema], required: true },
    signalOpenMin: { type: Number, required: true },
    cutoffMin: { type: Number, required: true },
    prepDeadlineMin: { type: Number, required: true },
    pickupStartMin: { type: Number, required: true },
    pickupEndMin: { type: Number, required: true },
    foodPriceInr: { type: Number, required: true },
    dropFeeInr: { type: Number, required: true },
    partnerPayoutInr: { type: Number, required: true },
    variableCostInr: { type: Number, required: true },
    fixedBatchCostInr: { type: Number, required: true },
    portionGrams: { type: Number, required: true },
    threshold: { type: Number, required: true },
    capacity: { type: Number, required: true },
    isIllustrative: { type: Boolean, required: true }
  },
  { _id: false }
);

const OfferSchema = new Schema<DishOffer>(
  {
    offerId: { type: String, required: true },
    slotId: { type: String, required: true },
    sourceDishId: { type: String, required: true },
    title: { type: String, required: true },
    shortTitle: { type: String, required: true },
    kitchenName: { type: String, required: true },
    kitchenNote: { type: String, required: true },
    portionGrams: { type: Number, required: true },
    dietaryLabel: { type: String, required: true },
    allergens: { type: [String], required: true },
    foodPriceInr: { type: Number, required: true },
    dropFeeInr: { type: Number, required: true },
    totalPriceInr: { type: Number, required: true },
    description: { type: String, required: true },
    replacesCompartment: { type: String, required: true },
    cravingMatch: { type: String, required: true },
    sourceType: { type: String, required: true },
    sourceLabel: { type: String, required: true },
    publishedAtMin: { type: Number, required: true }
  },
  { _id: false }
);

const SignalSchema = new Schema<SignalRecord>(
  {
    actorId: { type: String, required: true },
    slotId: { type: String, required: true },
    compartment: { type: String, required: true },
    preference: { type: String, required: true },
    createdAtIso: { type: String, required: true }
  },
  { _id: false }
);

const ReservationSchema = new Schema<ReservationRecord>(
  {
    reservationId: { type: String, required: true },
    actorId: { type: String, required: true },
    slotId: { type: String, required: true },
    syntheticLabel: { type: String, required: true },
    isSeeded: { type: Boolean, required: true },
    status: { type: String, required: true },
    priceInr: { type: Number, required: true },
    pickupCode: { type: String, required: true },
    createdAtIso: { type: String, required: true },
    updatedAtIso: { type: String, required: true },
    collectedAtIso: { type: String }
  },
  { _id: false }
);

const DispatchSchema = new Schema<DispatchRecord>(
  {
    dispatchId: { type: String, required: true },
    offerId: { type: String, required: true },
    quantity: { type: Number, required: true },
    portionGrams: { type: Number, required: true },
    prepDeadlineMin: { type: Number, required: true },
    pickupLabel: { type: String, required: true },
    pickupStartMin: { type: Number, required: true },
    pickupEndMin: { type: Number, required: true },
    lockedAtIso: { type: String, required: true },
    packedAtIso: { type: String },
    arrivedAtIso: { type: String },
    sealedBatchCode: { type: String, required: true }
  },
  { _id: false }
);

const RunSchema = new Schema<RunDoc>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    scenario: { type: String, required: true, enum: ["quick_demo", "early_signal"] },
    status: {
      type: String,
      required: true,
      enum: ["SIGNALING", "OPEN", "LOCKED", "CANCELLED", "PACKED", "ARRIVED", "COMPLETED"]
    },
    version: { type: Number, required: true, default: 1 },
    simTimeMin: { type: Number, required: true },
    settings: { type: SettingsSchema, required: true },
    activeOffer: { type: OfferSchema, default: null },
    signals: { type: [SignalSchema], default: [] },
    reservations: { type: [ReservationSchema], default: [] },
    dispatch: { type: DispatchSchema, default: null },
    hasSeededDemoDemand: { type: Boolean, default: false }
  },
  {
    collection: "runs",
    timestamps: true,
    versionKey: false
  }
);

export const RunModel = mongoose.models.Run || mongoose.model<RunDoc>("Run", RunSchema);

export interface FeedbackDoc extends Document {
  feedbackId: string;
  runId: string;
  actorId: string;
  wouldChooseAgain: boolean;
  note?: string;
  createdAt: Date;
}

const FeedbackSchema = new Schema<FeedbackDoc>(
  {
    feedbackId: { type: String, required: true, unique: true },
    runId: { type: String, required: true, index: true },
    actorId: { type: String, required: true },
    wouldChooseAgain: { type: Boolean, required: true },
    note: { type: String }
  },
  { collection: "feedback", timestamps: true, versionKey: false }
);
FeedbackSchema.index({ runId: 1, actorId: 1 }, { unique: true });

export const FeedbackModel =
  mongoose.models.Feedback || mongoose.model<FeedbackDoc>("Feedback", FeedbackSchema);

export interface StudyResponseDoc extends Document {
  responseId: string;
  sessionToken: string;
  studyVersion: string;
  consentGiven: boolean;
  optionOrder: string[];
  q1LastLeft: string;
  q1AteInstead: string;
  q2Last7Attended: number | "skipped";
  q2TimesLeft: number | "skipped";
  q2ExtraSpendInr: number | null;
  q2ExtraWhere: string;
  q3ExistingExtra: string;
  q3WaitTime: string;
  q4RequestedChange: string;
  chosenOption: string;
  completedDemoReservation: boolean;
  abandonedReview: boolean;
  pickupObjection: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Strictly isolated study collection. Never cleared by demo resets.
 * Never requests name, roll number, phone, room, exact location, or login.
 */
const StudyResponseSchema = new Schema<StudyResponseDoc>(
  {
    responseId: { type: String, required: true, unique: true, index: true },
    sessionToken: { type: String, required: true, unique: true, index: true },
    studyVersion: { type: String, required: true, index: true },
    consentGiven: { type: Boolean, required: true },
    optionOrder: { type: [String], required: true },
    q1LastLeft: { type: String, default: "skipped" },
    q1AteInstead: { type: String, default: "" },
    q2Last7Attended: { type: Schema.Types.Mixed, default: "skipped" },
    q2TimesLeft: { type: Schema.Types.Mixed, default: "skipped" },
    q2ExtraSpendInr: { type: Number, default: null },
    q2ExtraWhere: { type: String, default: "" },
    q3ExistingExtra: { type: String, default: "skipped" },
    q3WaitTime: { type: String, default: "skipped" },
    q4RequestedChange: { type: String, default: "skipped" },
    chosenOption: { type: String, default: "skipped" },
    completedDemoReservation: { type: Boolean, default: false },
    abandonedReview: { type: Boolean, default: false },
    pickupObjection: { type: String, default: "" }
  },
  {
    collection: "study_responses",
    timestamps: true,
    versionKey: false
  }
);

export const StudyResponseModel =
  mongoose.models.StudyResponse ||
  mongoose.model<StudyResponseDoc>("StudyResponse", StudyResponseSchema);

export interface McpAuditDoc extends Document {
  toolName: string;
  environment: string;
  success: boolean;
  source: "swiggy_mcp" | "sample_menu";
  summary: string;
  timestampIso: string;
}

const McpAuditSchema = new Schema<McpAuditDoc>(
  {
    toolName: { type: String, required: true },
    environment: { type: String, required: true },
    success: { type: Boolean, required: true },
    source: { type: String, required: true, enum: ["swiggy_mcp", "sample_menu"] },
    summary: { type: String, required: true },
    timestampIso: { type: String, required: true }
  },
  { collection: "mcp_audit", versionKey: false }
);

export const McpAuditModel =
  mongoose.models.McpAudit || mongoose.model<McpAuditDoc>("McpAudit", McpAuditSchema);

