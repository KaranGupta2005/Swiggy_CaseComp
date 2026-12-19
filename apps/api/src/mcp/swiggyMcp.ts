import crypto from "node:crypto";
import {
  DEFAULT_PARTNER_DISH_CANDIDATES,
  type DishCandidate,
  type McpAuditEntry
} from "@katori/shared";
import { SWIGGY_MCP_ENV, SWIGGY_MCP_REDIRECT_URI, SWIGGY_MCP_URL } from "../config.js";
import { isMongoConnected } from "../db.js";
import { McpAuditModel } from "../models.js";

/**
 * Strictly allowlisted read-only Swiggy Food MCP tools.
 * Cart, checkout, payment, and ordering tools are explicitly forbidden.
 */
export const ALLOWED_READ_ONLY_TOOLS = new Set([
  "search_restaurants",
  "get_restaurant_menu",
  "search_menu"
]);

/** Public campus location context (DTU area, Rohini, New Delhi — never a home address). */
export const PUBLIC_CAMPUS_LOCATION = {
  label: "Delhi Technological University (public campus area, Rohini, New Delhi)",
  lat: 28.7501,
  lng: 77.1177
};

interface McpSessionTokens {
  accessToken: string;
  expiresAtMs: number;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
}

interface PendingPkce {
  state: string;
  codeVerifier: string;
  tokenEndpoint: string;
  clientId?: string;
  createdAtMs: number;
}

// Tokens held strictly in server memory — never written to browser storage, logs, DB or git.
let activeTokens: McpSessionTokens | null = null;
let pendingPkce: PendingPkce | null = null;
const inMemoryAudit: McpAuditEntry[] = [];

function base64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function recordAudit(entry: McpAuditEntry): Promise<void> {
  inMemoryAudit.unshift(entry);
  if (inMemoryAudit.length > 40) inMemoryAudit.length = 40;
  if (isMongoConnected()) {
    try {
      await McpAuditModel.create(entry);
    } catch {
      // non-fatal audit logging
    }
  }
}

export function isMcpConnected(): boolean {
  if (!activeTokens) return false;
  if (Date.now() >= activeTokens.expiresAtMs) {
    activeTokens = null;
    return false;
  }
  return true;
}

export function getMcpStatus() {
  const connected = isMcpConnected();
  return {
    connected,
    environment: SWIGGY_MCP_ENV,
    endpoint: SWIGGY_MCP_URL,
    label: connected ? "Swiggy Food MCP · Read-only connected" : "Sample menu · MCP disconnected",
    allowedTools: Array.from(ALLOWED_READ_ONLY_TOOLS),
    campusContext: PUBLIC_CAMPUS_LOCATION.label,
    missingStep: connected
      ? null
      : "Optional: complete user-driven browser sign-in via Swiggy Builders localhost OAuth 2.1 PKCE (no OTP in chat). Without sign-in, clearly labelled fictional sample dishes keep the workflow running."
  };
}

export function disconnectMcp(): void {
  activeTokens = null;
  pendingPkce = null;
}

/**
 * Discovers Swiggy MCP OAuth 2.1 protected-resource and authorization-server metadata
 * and prepares a PKCE browser authorization URL.
 */
export async function startMcpOAuth(): Promise<{
  ok: boolean;
  authUrl?: string;
  error?: string;
  missingStep?: string;
}> {
  try {
    const origin = new URL(SWIGGY_MCP_URL).origin;
    const prRes = await fetch(`${origin}/.well-known/oauth-protected-resource`, {
      signal: AbortSignal.timeout(5000)
    });
    if (!prRes.ok) {
      throw new Error(`Protected resource discovery returned HTTP ${prRes.status}`);
    }
    const prMeta = (await prRes.json()) as { authorization_servers?: string[] };
    const authServer = prMeta.authorization_servers?.[0] || origin;

    const asRes = await fetch(`${authServer.replace(/\/$/, "")}/.well-known/oauth-authorization-server`, {
      signal: AbortSignal.timeout(5000)
    });
    if (!asRes.ok) {
      throw new Error(`Authorization server discovery returned HTTP ${asRes.status}`);
    }
    const asMeta = (await asRes.json()) as {
      authorization_endpoint?: string;
      token_endpoint?: string;
      registration_endpoint?: string;
    };
    if (!asMeta.authorization_endpoint || !asMeta.token_endpoint) {
      throw new Error("Missing authorization_endpoint or token_endpoint in OAuth metadata");
    }

    let clientId = process.env.SWIGGY_MCP_CLIENT_ID;
    if (!clientId && asMeta.registration_endpoint) {
      const regRes = await fetch(asMeta.registration_endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          client_name: "Katori DTU Student Prototype (Local Read-Only)",
          redirect_uris: [SWIGGY_MCP_REDIRECT_URI],
          grant_types: ["authorization_code"],
          response_types: ["code"],
          token_endpoint_auth_method: "none"
        }),
        signal: AbortSignal.timeout(5000)
      });
      if (regRes.ok) {
        const reg = (await regRes.json()) as { client_id?: string };
        clientId = reg.client_id;
      }
    }

    if (!clientId) {
      throw new Error("No OAuth client_id available (set SWIGGY_MCP_CLIENT_ID or enable dynamic registration).");
    }

    const codeVerifier = base64Url(crypto.randomBytes(32));
    const codeChallenge = base64Url(crypto.createHash("sha256").update(codeVerifier).digest());
    const state = base64Url(crypto.randomBytes(16));

    pendingPkce = {
      state,
      codeVerifier,
      tokenEndpoint: asMeta.token_endpoint,
      clientId,
      createdAtMs: Date.now()
    };

    const url = new URL(asMeta.authorization_endpoint);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", SWIGGY_MCP_REDIRECT_URI);
    url.searchParams.set("scope", "mcp:tools");
    url.searchParams.set("state", state);
    url.searchParams.set("code_challenge", codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");

    return { ok: true, authUrl: url.toString() };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await recordAudit({
      toolName: "oauth_discovery",
      environment: SWIGGY_MCP_ENV,
      success: false,
      source: "sample_menu",
      timestampIso: new Date().toISOString(),
      summary: `OAuth discovery unavailable: ${message.slice(0, 120)}`
    });
    return {
      ok: false,
      error: message,
      missingStep:
        "Swiggy Food MCP localhost OAuth could not be reached from this environment. Sign in through Swiggy Builders Club localhost OAuth or continue with the clearly labelled sample menu."
    };
  }
}

export async function completeMcpOAuth(code: string, state: string): Promise<{ ok: boolean; error?: string }> {
  if (!pendingPkce || pendingPkce.state !== state || Date.now() - pendingPkce.createdAtMs > 10 * 60 * 1000) {
    pendingPkce = null;
    return { ok: false, error: "Invalid or expired OAuth state." };
  }
  const { codeVerifier, tokenEndpoint, clientId } = pendingPkce;
  pendingPkce = null;

  try {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: SWIGGY_MCP_REDIRECT_URI,
      code_verifier: codeVerifier
    });
    if (clientId) body.set("client_id", clientId);

    const tokenRes = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(7000)
    });
    if (!tokenRes.ok) {
      return { ok: false, error: `Token exchange failed with HTTP ${tokenRes.status}` };
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
    if (!tokenJson.access_token) {
      return { ok: false, error: "Token response missing access_token." };
    }
    activeTokens = {
      accessToken: tokenJson.access_token,
      expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000
    };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Invokes a strictly allowlisted read-only tool on Swiggy Food MCP (JSON-RPC over Streamable HTTP).
 */
async function callReadOnlyMcpTool(
  toolName: string,
  args: Record<string, unknown>
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  if (!ALLOWED_READ_ONLY_TOOLS.has(toolName)) {
    return { ok: false, error: `Blocked tool "${toolName}": only read-only menu discovery tools are permitted.` };
  }
  if (!isMcpConnected() || !activeTokens) {
    return { ok: false, error: "MCP disconnected (no active localhost OAuth session)." };
  }
  try {
    const res = await fetch(SWIGGY_MCP_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${activeTokens.accessToken}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: crypto.randomUUID(),
        method: "tools/call",
        params: { name: toolName, arguments: args }
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (res.status === 401) {
      activeTokens = null;
      return { ok: false, error: "OAuth session expired; please sign in again." };
    }
    if (res.status === 429) {
      return { ok: false, error: "Rate limited by Swiggy MCP; retry shortly." };
    }
    if (!res.ok) {
      return { ok: false, error: `Swiggy MCP HTTP ${res.status}` };
    }
    const payload = await res.json();
    await recordAudit({
      toolName,
      environment: SWIGGY_MCP_ENV,
      success: true,
      source: "swiggy_mcp",
      timestampIso: new Date().toISOString(),
      summary: "Read-only menu lookup succeeded"
    });
    return { ok: true, data: payload };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await recordAudit({
      toolName,
      environment: SWIGGY_MCP_ENV,
      success: false,
      source: "sample_menu",
      timestampIso: new Date().toISOString(),
      summary: `Live MCP call failed, falling back to sample menu: ${message.slice(0, 80)}`
    });
    return { ok: false, error: message };
  }
}

export async function findMatchingDishes(query: string): Promise<{
  candidates: DishCandidate[];
  source: "swiggy_mcp" | "sample_menu";
  label: string;
  notice: string;
  audit: McpAuditEntry[];
}> {
  const cleanQuery = query.trim().slice(0, 80) || "paneer masala";

  if (isMcpConnected()) {
    const liveResult = await callReadOnlyMcpTool("search_menu", {
      query: cleanQuery,
      lat: PUBLIC_CAMPUS_LOCATION.lat,
      lng: PUBLIC_CAMPUS_LOCATION.lng
    });

    if (liveResult.ok) {
      // Parse conservatively without assuming negotiated portions, dietary safety, or consent
      const raw = liveResult.data as { result?: { content?: Array<{ text?: string }> } };
      const textChunk = raw.result?.content?.find((c) => typeof c.text === "string")?.text;
      if (textChunk) {
        try {
          const parsed = JSON.parse(textChunk) as { items?: Array<Record<string, unknown>> };
          const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 6) : [];
          if (items.length > 0) {
            const liveCandidates: DishCandidate[] = items.map((item, idx) => ({
              id: String(item.id || `mcp-dish-${idx}`),
              name: String(item.name || cleanQuery),
              restaurantName: String(item.restaurantName || "Listed restaurant (Swiggy Food MCP)"),
              samplePriceInr: typeof item.price === "number" ? Math.round(item.price) : null,
              referenceNote:
                "Live read-only menu reference only. Small portion, ₹44/₹49 price, 10-student pool and pickup logistics are proposed features — partner consent & allergens unverified.",
              cravingMatch: /crispy|crunch|aloo|tikka|fry/i.test(String(item.name || "")) ? "crunchy" : "richer",
              dietaryLabel: "Unverified (check restaurant menu)",
              allergens: ["Unverified — confirm with kitchen before any trial"],
              portionGrams: 120,
              description: "Reference match from Swiggy Food MCP search_menu. Proposed small katori packaging is unconfirmed.",
              sourceType: "swiggy_mcp",
              sourceLabel: "Swiggy Food MCP · read-only reference"
            }));
            return {
              candidates: liveCandidates,
              source: "swiggy_mcp",
              label: "Swiggy Food MCP · Read-only connected",
              notice: "Menu matches come from Swiggy Food MCP. Portion size, price, pool threshold, allergen safety and partner consent remain unverified proposals.",
              audit: inMemoryAudit.slice(0, 5)
            };
          }
        } catch {
          // Fall through cleanly to sample menu
        }
      }
    }
  }

  // Fallback: fictional sample menu (never represented as a live Swiggy call)
  const lower = cleanQuery.toLowerCase();
  const matched = DEFAULT_PARTNER_DISH_CANDIDATES.filter(
    (d) =>
      d.name.toLowerCase().includes(lower) ||
      d.description.toLowerCase().includes(lower) ||
      d.cravingMatch.toLowerCase().includes(lower)
  );
  const candidates = matched.length > 0 ? matched : DEFAULT_PARTNER_DISH_CANDIDATES;

  await recordAudit({
    toolName: "search_menu",
    environment: SWIGGY_MCP_ENV,
    success: false,
    source: "sample_menu",
    timestampIso: new Date().toISOString(),
    summary: `Served ${candidates.length} fictional sample menu candidates for "${cleanQuery}" (MCP disconnected)`
  });

  return {
    candidates,
    source: "sample_menu",
    label: "Sample menu · MCP disconnected",
    notice:
      "Swiggy Food MCP is disconnected. Showing clearly labelled fictional sample dishes for rehearsal only — not live Swiggy data or partner agreements.",
    audit: inMemoryAudit.slice(0, 5)
  };
}

export async function getMcpAuditTrail(): Promise<McpAuditEntry[]> {
  return inMemoryAudit.slice(0, 10);
}

