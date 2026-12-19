import { z } from "zod";

export * from "./types.js";
export * from "./seed.js";
export * from "./economics.js";
export * from "./csv.js";
export * from "./ai.js";

export const CompartmentSchema = z.enum(["rice", "rotis", "dal", "lauki"]);
export const CravingSchema = z.enum(["richer", "crunchy"]);
export const ScenarioSchema = z.enum(["quick_demo", "early_signal"]);

export const SignalInputSchema = z.object({
  compartment: CompartmentSchema,
  preference: CravingSchema
});

export const PublishOfferInputSchema = z.object({
  dishId: z.string().min(1).max(120),
  title: z.string().min(2).max(80).optional(),
  foodPriceInr: z.number().int().min(10).max(500).optional(),
  portionGrams: z.number().int().min(30).max(500).optional(),
  sourceType: z.enum(["sample_menu", "swiggy_mcp"]).optional(),
  sourceLabel: z.string().max(120).optional(),
  kitchenName: z.string().max(100).optional()
});

export const AdvanceClockInputSchema = z.object({
  targetMin: z.number().int().min(0).max(1439)
});

export const RedeemCodeInputSchema = z.object({
  pickupCode: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .transform((s) => s.toUpperCase())
});

export const FeedbackInputSchema = z.object({
  wouldChooseAgain: z.boolean(),
  note: z.string().max(240).optional()
});

export const SettingsUpdateSchema = z.object({
  dinnerLabel: z.string().min(2).max(80).optional(),
  pickupLabel: z.string().min(2).max(60).optional(),
  walkEstimateLabel: z.string().min(2).max(80).optional(),
  existingExtraLabel: z.string().min(2).max(80).optional(),
  existingExtraPriceInr: z.number().int().min(0).max(500).nullable().optional(),
  wholeReplacementPriceInr: z.number().int().min(20).max(1000).optional(),
  laukiName: z.string().min(2).max(40).optional(),
  foodPriceInr: z.number().int().min(10).max(400).optional(),
  dropFeeInr: z.number().int().min(0).max(100).optional(),
  partnerPayoutInr: z.number().int().min(0).max(400).optional(),
  fixedBatchCostInr: z.number().int().min(0).max(500).optional(),
  portionGrams: z.number().int().min(30).max(500).optional(),
  threshold: z.number().int().min(2).max(20).optional(),
  signalOpenMin: z.number().int().min(0).max(1430).optional(),
  cutoffMin: z.number().int().min(1).max(1435).optional(),
  prepDeadlineMin: z.number().int().min(2).max(1436).optional(),
  pickupStartMin: z.number().int().min(3).max(1437).optional(),
  pickupEndMin: z.number().int().min(4).max(1439).optional(),
  restorePreset: z.boolean().optional()
});

export const StudyOptionIdSchema = z.enum([
  "mess_alone",
  "existing_extra",
  "whole_replacement",
  "proposed_side",
  "other"
]);

export const StudySubmissionSchema = z.object({
  studyVersion: z.string().min(1).max(32).default("dtu-v1"),
  consentGiven: z.boolean(),
  optionOrder: z.array(StudyOptionIdSchema).min(1).max(5),
  q1LastLeft: z.string().max(160).default("don't remember"),
  q1AteInstead: z.string().max(160).default(""),
  q2Last7Attended: z.union([z.number().int().min(0).max(7), z.literal("skipped")]),
  q2TimesLeft: z.union([z.number().int().min(0).max(7), z.literal("skipped")]),
  q2ExtraSpendInr: z.number().int().min(0).max(2000).nullable().optional(),
  q2ExtraWhere: z.string().max(120).default(""),
  q3ExistingExtra: z.string().max(160).default("don't remember"),
  q3WaitTime: z.string().max(80).default("don't remember"),
  q4RequestedChange: z.string().max(160).default("nothing"),
  chosenOption: z.union([StudyOptionIdSchema, z.literal("skipped")]),
  completedDemoReservation: z.boolean().default(false),
  abandonedReview: z.boolean().default(false),
  pickupObjection: z.string().max(240).default("")
});

