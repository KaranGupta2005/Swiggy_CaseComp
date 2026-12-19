import type {
  BatchPredictionInput,
  BatchPredictionResult,
  CravingAggregate,
  DemandForecastInput,
  DemandForecastResult,
  FictionalPartner,
  MarketplaceOfferView,
  MenuScanResponse,
  ScoredRecommendation,
  TasteProfile
} from "@katori/shared";

async function aiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: { message?: string } })?.error?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export interface VisionStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  localOcrAvailable: boolean;
  acceptedTypes: string[];
  maxUploadMb: number;
}

export interface AiStatusResponse {
  vision: VisionStatus;
  ml: { online: boolean; url: string; demandModel?: string; batchModel?: string; metrics?: Record<string, unknown> };
}

export function fetchAiStatus(): Promise<AiStatusResponse> {
  return aiJson("/api/ai/status");
}

export function fetchSampleMenu(): Promise<MenuScanResponse> {
  return aiJson("/api/ai/vision/sample");
}

export async function uploadMenuFile(file: File): Promise<MenuScanResponse> {
  const form = new FormData();
  form.append("menuFile", file);
  const res = await fetch("/api/ai/vision/scan", {
    method: "POST",
    credentials: "same-origin",
    body: form
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: { message?: string } })?.error?.message || `Upload failed (HTTP ${res.status})`;
    throw new Error(msg);
  }
  return data as MenuScanResponse;
}

export function fetchTasteProfile(): Promise<TasteProfile> {
  return aiJson("/api/ai/taste-profile");
}

export function saveTasteProfile(profile: Partial<TasteProfile>): Promise<TasteProfile> {
  return aiJson("/api/ai/taste-profile", {
    method: "PUT",
    body: JSON.stringify(profile)
  });
}

export interface RecommendationResponse {
  recommendations: ScoredRecommendation[];
  keepSummary: string;
  pairingRuleApplied: string | null;
  filteredOutCount: number;
  profileUsed: { dietary: string; spiceTolerance: number; maxBudgetInr: number };
}

export function fetchRecommendations(params: {
  existingDishes: string[];
  dislikedDish?: string;
  budgetInr?: number;
}): Promise<RecommendationResponse> {
  return aiJson("/api/ai/recommendations", {
    method: "POST",
    body: JSON.stringify(params)
  });
}

export interface BudgetBundleView {
  bundleId: string;
  items: Array<{
    dishId: string;
    name: string;
    partnerName: string;
    portionGrams: number;
    foodPriceInr: number;
    dropFeeInr: number;
    allergens: string[];
    allergenStatus: string;
  }>;
  foodTotalInr: number;
  sharedDropFeeInr: number;
  totalPayableInr: number;
  remainingInBudgetInr: number;
  portionTotalGrams: number;
  label: string;
  whyItFits: string;
}

export interface BudgetOptimizeResponse {
  budgetInr: number;
  singleOptions: BudgetBundleView[];
  comboOptions: BudgetBundleView[];
  cheapestEligibleInr: number | null;
  noQualifyingMessage: string | null;
  keepOriginalNote: string;
}

export function fetchBudgetOptimization(params: {
  budgetInr: number;
  existingDishes: string[];
  dislikedDish?: string;
}): Promise<BudgetOptimizeResponse> {
  return aiJson("/api/ai/budget-optimize", {
    method: "POST",
    body: JSON.stringify(params)
  });
}

export interface MarketplaceSnapshot {
  partners: FictionalPartner[];
  aggregates: CravingAggregate[];
  offers: MarketplaceOfferView[];
  totalRealSignals: number;
  totalSeededSignals: number;
}

export function fetchMarketplace(): Promise<MarketplaceSnapshot> {
  return aiJson("/api/ai/marketplace");
}

export function postCraving(input: {
  text: string;
  mealSlot: string;
  preferredMaxPriceInr: number;
  pickupLabel: string;
}): Promise<{ category: string; deduplicated: boolean; snapshot: MarketplaceSnapshot }> {
  return aiJson("/api/ai/marketplace/cravings", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function postPartnerOffer(input: {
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
  dietaryLabel: "Vegetarian" | "Contains egg" | "Non-vegetarian";
  allergens: string[];
}): Promise<{ offer: MarketplaceOfferView; snapshot: MarketplaceSnapshot }> {
  return aiJson("/api/ai/marketplace/offers", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function postReserveOffer(offerId: string): Promise<{ offer: MarketplaceOfferView; snapshot: MarketplaceSnapshot }> {
  return aiJson(`/api/ai/marketplace/offers/${encodeURIComponent(offerId)}/reserve`, {
    method: "POST"
  });
}

export function postDemandForecast(input: DemandForecastInput): Promise<DemandForecastResult> {
  return aiJson("/api/ai/ml/demand", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function postBatchPrediction(input: BatchPredictionInput): Promise<BatchPredictionResult> {
  return aiJson("/api/ai/ml/batch", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export interface CampusPulseSnapshot {
  generatedAtIso: string;
  categories: {
    actualAppEvents: { label: string; menuScansCompleted: number; realMarketplaceSignals: number };
    simulatedDemoEvents: {
      label: string;
      totalScenarioRuns: number;
      lockedBatches: number;
      cancelledBatches: number;
      seededCravingSignals: number;
      activeMarketplaceOffers: number;
      confirmedDemoParticipants: number;
    };
    experimentalForecast: {
      label: string;
      mlServiceOnline: boolean;
      demandForecast: DemandForecastResult;
      modelMetrics: Record<string, unknown> | null;
    };
    campusResearch: { label: string; consentingResponses: number; note: string };
  };
  topRequestedDishes: CravingAggregate[];
  activeBatches: Array<{
    offerId: string;
    dishName: string;
    partnerName: string;
    confirmed: number;
    minBatch: number;
    pickupWindow: string;
    status: string;
    isSimulated: true;
  }>;
  demandByMealSlot: Array<{ slot: string; requests: number; source: string }>;
}

export function fetchCampusPulse(): Promise<CampusPulseSnapshot> {
  return aiJson("/api/ai/campus-pulse");
}

