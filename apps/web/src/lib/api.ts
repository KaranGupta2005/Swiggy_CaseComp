import type { DishCandidate, McpAuditEntry, RunView, ScenarioKey } from "@katori/shared";

export class ClientApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        ...(init?.headers ?? {})
      }
    });
  } catch {
    throw new ClientApiError(0, "OFFLINE", "Could not reach the local server. Check your connection and retry.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errObj = (data as { error?: { code?: string; message?: string } })?.error;
    throw new ClientApiError(
      res.status,
      errObj?.code || "API_ERROR",
      errObj?.message || `Request failed (HTTP ${res.status}).`
    );
  }
  return data as T;
}

export function fetchCurrentRun(runId?: string): Promise<RunView> {
  const qs = runId ? `?runId=${encodeURIComponent(runId)}` : "";
  return apiJson<RunView>(`/api/runs/current${qs}`);
}

export function createScenarioRun(scenario: ScenarioKey, preserveSettings = false, fromRunId?: string): Promise<RunView> {
  return apiJson<RunView>("/api/runs/scenarios", {
    method: "POST",
    body: JSON.stringify({ scenario, preserveSettings, fromRunId })
  });
}

export function sendSignal(runId: string, compartment: "rice" | "rotis" | "dal" | "lauki", preference: "richer" | "crunchy"): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/signals`, {
    method: "POST",
    body: JSON.stringify({ compartment, preference })
  });
}

export function publishOfferApi(
  runId: string,
  payload: {
    dishId: string;
    title?: string;
    foodPriceInr?: number;
    portionGrams?: number;
    sourceType?: "sample_menu" | "swiggy_mcp";
    sourceLabel?: string;
    kitchenName?: string;
  }
): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/publish`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function simulateDemandApi(runId: string, count = 9): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/simulate-demand`, {
    method: "POST",
    body: JSON.stringify({ count })
  });
}

export function reserveApi(runId: string): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/reservations`, {
    method: "POST"
  });
}

export function withdrawApi(runId: string): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/withdraw`, {
    method: "POST"
  });
}

export function advanceClockApi(runId: string, targetMin: number): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/clock`, {
    method: "POST",
    body: JSON.stringify({ targetMin })
  });
}

export function packBatchApi(runId: string): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/pack`, {
    method: "POST"
  });
}

export function arriveBatchApi(runId: string): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/arrive`, {
    method: "POST"
  });
}

export function redeemCodeApi(runId: string, pickupCode: string): Promise<RunView & { redeemedLabel: string }> {
  return apiJson<RunView & { redeemedLabel: string }>(`/api/runs/${encodeURIComponent(runId)}/redeem`, {
    method: "POST",
    body: JSON.stringify({ pickupCode })
  });
}

export function submitFeedbackApi(runId: string, wouldChooseAgain: boolean): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/feedback`, {
    method: "POST",
    body: JSON.stringify({ wouldChooseAgain })
  });
}

export function updateSettingsApi(runId: string, patch: Record<string, unknown>): Promise<RunView> {
  return apiJson<RunView>(`/api/runs/${encodeURIComponent(runId)}/settings`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}

export interface McpSearchResponse {
  candidates: DishCandidate[];
  source: "swiggy_mcp" | "sample_menu";
  label: string;
  notice: string;
  audit: McpAuditEntry[];
}

export function searchMcpDishes(query: string): Promise<McpSearchResponse> {
  return apiJson<McpSearchResponse>(`/api/mcp/search?q=${encodeURIComponent(query)}`);
}

export function startMcpOAuthApi(): Promise<{ ok: boolean; authUrl?: string; error?: string; missingStep?: string }> {
  return apiJson(`/api/mcp/auth/start`, { method: "POST" });
}

