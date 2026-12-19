import type {
  BatchPredictionInput,
  BatchPredictionResult,
  DemandForecastInput,
  DemandForecastResult
} from "@katori/shared";

const ML_BASE_URL = process.env.KATORI_ML_URL || "http://127.0.0.1:8000";

export async function getMlServiceHealth(): Promise<{
  online: boolean;
  url: string;
  demandModel?: string;
  batchModel?: string;
  metrics?: Record<string, unknown>;
}> {
  try {
    const res = await fetch(`${ML_BASE_URL}/health`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return { online: false, url: ML_BASE_URL };
    const data = (await res.json()) as {
      demand_model?: string;
      batch_model?: string;
      metrics?: Record<string, unknown>;
    };
    return {
      online: true,
      url: ML_BASE_URL,
      demandModel: data.demand_model,
      batchModel: data.batch_model,
      metrics: data.metrics
    };
  } catch {
    return { online: false, url: ML_BASE_URL };
  }
}

export async function predictDemand(input: DemandForecastInput): Promise<DemandForecastResult> {
  try {
    const res = await fetch(`${ML_BASE_URL}/predict/demand`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(2500)
    });
    if (res.ok) {
      const data = (await res.json()) as DemandForecastResult;
      return { ...data, source: "python_ml_service" };
    }
  } catch {
    // Fall through cleanly to honest Node baseline
  }

  // Deterministic transparent fallback baseline when Python FastAPI ML service is offline
  const menuLift = Math.max(0, (3 - input.menuQualityScore) * 2.4);
  const priceDrag = Math.max(-3, (49 - input.priceInr) * 0.08);
  const examBump = input.isExamPeriod ? 1.8 : 0;
  const est = Math.max(2, Math.round(input.prevComparableDemand * 0.72 + menuLift + priceDrag + examBump + 2.5));

  return {
    source: "node_fallback_baseline",
    modelName: "Transparent heuristic baseline (Python ML offline)",
    estimatedDemand: est,
    suggestedPrepLow: Math.max(0, est - 2),
    suggestedPrepHigh: est + 3,
    historicalComparable: input.prevComparableDemand,
    drivers: [
      input.menuQualityScore <= 2 ? "Low mess-menu satisfaction increases side swaps" : "Moderate mess-menu appeal",
      input.priceInr <= 50 ? "Student-friendly ₹" + input.priceInr + " price point" : "Higher price slightly reduces demand",
      ...(input.isExamPeriod ? ["Exam-period dinner convenience lift"] : [])
    ],
    metrics: null,
    disclosure: "Experimental forecast — simulated baseline (Python FastAPI ML service not reachable)."
  };
}

export async function predictBatchLikelihood(input: BatchPredictionInput): Promise<BatchPredictionResult> {
  try {
    const res = await fetch(`${ML_BASE_URL}/predict/batch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(2500)
    });
    if (res.ok) {
      const data = (await res.json()) as BatchPredictionResult;
      return { ...data, source: "python_ml_service" };
    }
  } catch {
    // Fall through cleanly to honest Node heuristic
  }

  const remaining = Math.max(0, input.requiredReservations - input.currentReservations);
  const expectedExtra = (input.minutesRemaining / 5) * input.recentVelocityPer5Min;
  const ratio = remaining === 0 ? 1.5 : expectedExtra / remaining;
  const label: BatchPredictionResult["likelyToFillLabel"] =
    remaining === 0 || ratio >= 1.0
      ? "On track (experimental)"
      : ratio >= 0.55
        ? "Uncertain (experimental)"
        : "Needs more joins (experimental)";

  return {
    source: "node_fallback_heuristic",
    modelName: "Pace heuristic fallback (Python ML offline)",
    likelyToFillLabel: label,
    rawProbabilityExperimental: null,
    keyFactors: [
      `${remaining} more confirmed reservation(s) needed`,
      `${input.minutesRemaining} min remaining before cutoff`,
      `Recent pace: ${input.recentVelocityPer5Min.toFixed(1)} joins / 5 min`
    ],
    metrics: null,
    disclosure: "Experimental estimate only — synthetic/heuristic logic. Operational lock strictly requires actual confirmed reservations.",
    note: "Never shown to real /study participants. Never overrides the batch threshold."
  };
}

