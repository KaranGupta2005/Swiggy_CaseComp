export type Role = "student" | "partner" | "delivery";

export type ScenarioKey = "quick_demo" | "early_signal";

export type RunStatus =
  | "SIGNALING"
  | "OPEN"
  | "LOCKED"
  | "CANCELLED"
  | "PACKED"
  | "ARRIVED"
  | "COMPLETED";

export type TrayCompartmentId = "rice" | "rotis" | "dal" | "lauki";

export type CravingPreference = "richer" | "crunchy";

export type ReservationStatus = "ACTIVE" | "CANCELLED_BY_USER" | "DROPPED_BATCH_CANCELLED" | "COLLECTED";

export interface TrayItem {
  id: TrayCompartmentId;
  name: string;
  subtitle: string;
  includedLabel: string;
  replaceable: boolean;
}

export interface DemoSettings {
  institutionFirstMention: string;
  institutionShort: string;
  dinnerLabel: string;
  pickupLabel: string;
  pickupNote: string;
  walkEstimateLabel: string;
  outsideFoodPermissionNote: string;
  existingExtraLabel: string;
  existingExtraPriceInr: number | null;
  wholeReplacementPriceInr: number;
  menuItems: TrayItem[];
  /** Minutes since midnight in IST (e.g., 18:10 = 1090, 18:45 = 1125, 19:20 = 1160) */
  signalOpenMin: number;
  cutoffMin: number;
  prepDeadlineMin: number;
  pickupStartMin: number;
  pickupEndMin: number;
  foodPriceInr: number;
  dropFeeInr: number;
  partnerPayoutInr: number;
  variableCostInr: number;
  fixedBatchCostInr: number;
  portionGrams: number;
  threshold: number;
  capacity: number;
  /** Whether values are illustrative/unverified (true by default) */
  isIllustrative: boolean;
}

export interface DishOffer {
  offerId: string;
  slotId: string;
  sourceDishId: string;
  title: string;
  shortTitle: string;
  kitchenName: string;
  kitchenNote: string;
  portionGrams: number;
  dietaryLabel: string;
  allergens: string[];
  foodPriceInr: number;
  dropFeeInr: number;
  totalPriceInr: number;
  description: string;
  replacesCompartment: TrayCompartmentId;
  cravingMatch: CravingPreference;
  sourceType: "sample_menu" | "swiggy_mcp";
  sourceLabel: string;
  publishedAtMin: number;
}

export interface SignalRecord {
  actorId: string;
  slotId: string;
  compartment: TrayCompartmentId;
  preference: CravingPreference;
  createdAtIso: string;
}

export interface ReservationRecord {
  reservationId: string;
  actorId: string;
  slotId: string;
  syntheticLabel: string;
  isSeeded: boolean;
  status: ReservationStatus;
  priceInr: number;
  pickupCode: string;
  createdAtIso: string;
  updatedAtIso: string;
  collectedAtIso?: string;
}

export interface DispatchRecord {
  dispatchId: string;
  offerId: string;
  quantity: number;
  portionGrams: number;
  prepDeadlineMin: number;
  pickupLabel: string;
  pickupStartMin: number;
  pickupEndMin: number;
  lockedAtIso: string;
  packedAtIso?: string;
  arrivedAtIso?: string;
  sealedBatchCode: string;
}

export interface FeedbackRecord {
  feedbackId: string;
  runId: string;
  actorId: string;
  wouldChooseAgain: boolean;
  note?: string;
  createdAtIso: string;
}

export interface McpAuditEntry {
  toolName: string;
  environment: string;
  success: boolean;
  source: "swiggy_mcp" | "sample_menu";
  timestampIso: string;
  summary: string;
}

export interface DishCandidate {
  id: string;
  name: string;
  restaurantName: string;
  samplePriceInr: number | null;
  referenceNote: string;
  cravingMatch: CravingPreference;
  dietaryLabel: string;
  allergens: string[];
  portionGrams: number;
  description: string;
  sourceType: "sample_menu" | "swiggy_mcp";
  sourceLabel: string;
}

export interface SignalSummary {
  total: number;
  byCompartment: Record<TrayCompartmentId, number>;
  byPreference: Record<CravingPreference, number>;
}

/** Public run view returned to the client — strictly scrubbed of other actors' IDs & pickup codes */
export interface RunView {
  runId: string;
  scenario: ScenarioKey;
  status: RunStatus;
  version: number;
  simTimeMin: number;
  simTimeFormatted: string;
  settings: DemoSettings;
  activeOffer: DishOffer | null;
  activeCount: number;
  cancelledBatchCount: number;
  collectedCount: number;
  threshold: number;
  capacity: number;
  isSoldOut: boolean;
  isPastCutoff: boolean;
  isThresholdMet: boolean;
  hasSeededDemoDemand: boolean;
  signalSummary: SignalSummary;
  mySignal: {
    compartment: TrayCompartmentId;
    preference: CravingPreference;
  } | null;
  myReservation: {
    reservationId: string;
    status: ReservationStatus;
    priceInr: number;
    pickupCode: string | null; // Visible only to owner once locked/packed/arrived/collected
    collectedAtIso?: string;
  } | null;
  myFeedback: {
    wouldChooseAgain: boolean;
  } | null;
  dispatch: DispatchRecord | null;
  feedbackCount: number;
  dataSource: {
    engine: "mongodb_persistent" | "mongodb_uri" | "in_memory_fallback";
    label: string;
    mcpConnected: boolean;
    mcpLabel: string;
  };
  updatedAtIso: string;
}

export interface StudyOption {
  id: "mess_alone" | "existing_extra" | "whole_replacement" | "proposed_side" | "other";
  title: string;
  subtitle: string;
  priceLabel: string;
  meta?: string;
  available: boolean;
}

export interface StudyResponseInput {
  studyVersion: string;
  consentGiven: boolean;
  optionOrder: StudyOption["id"][];
  q1LastLeft: string;
  q1AteInstead: string;
  q2Last7Attended: number | "skipped";
  q2TimesLeft: number | "skipped";
  q2ExtraSpendInr: number | null;
  q2ExtraWhere: string;
  q3ExistingExtra: string;
  q3WaitTime: string;
  q4RequestedChange: string;
  chosenOption: StudyOption["id"] | "skipped";
  completedDemoReservation: boolean;
  abandonedReview: boolean;
  pickupObjection: string;
}

