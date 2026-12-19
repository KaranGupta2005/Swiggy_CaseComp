import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import net from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import { createApp } from "../../apps/api/src/app.js";
import { connectDatabase, disconnectDatabase } from "../../apps/api/src/db.js";

let server: http.Server;
let baseUrl: string;
let testMongod: ChildProcess | null = null;
const testDataDir = path.join(os.tmpdir(), `katori-ai-test-mongo-${Date.now()}`);
const TEST_MONGO_PORT = 27031;
const TEST_URI = `mongodb://127.0.0.1:${TEST_MONGO_PORT}/katori_ai_test`;

async function waitPort(port: number, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const open = await new Promise<boolean>((resolve) => {
      const sock = net.createConnection({ port, host: "127.0.0.1" });
      sock.setTimeout(400);
      sock.once("connect", () => { sock.destroy(); resolve(true); });
      sock.once("timeout", () => { sock.destroy(); resolve(false); });
      sock.once("error", () => { sock.destroy(); resolve(false); });
    });
    if (open) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for mongod on ${port}`);
}

async function reqJson(route: string, opts?: { method?: string; body?: unknown; cookie?: string }) {
  const res = await fetch(`${baseUrl}${route}`, {
    method: opts?.method || "GET",
    headers: {
      "content-type": "application/json",
      ...(opts?.cookie ? { cookie: opts.cookie } : {})
    },
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0] || opts?.cookie || "";
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data, cookie };
}

beforeAll(async () => {
  fs.mkdirSync(testDataDir, { recursive: true });
  testMongod = spawn(
    "mongod",
    ["--bind_ip", "127.0.0.1", "--port", String(TEST_MONGO_PORT), "--dbpath", testDataDir, "--storageEngine", "wiredTiger"],
    { stdio: "ignore", windowsHide: true }
  );
  await waitPort(TEST_MONGO_PORT);
  await connectDatabase(TEST_URI);
  const app = createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", () => r()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server?.close();
  await disconnectDatabase(false);
  if (testMongod && !testMongod.killed) {
    testMongod.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 350));
  }
  try { fs.rmSync(testDataDir, { recursive: true, force: true }); } catch {}
});

describe("Katori AI API Integration Tests (Phase 12)", () => {
  it("returns labelled sample menu and rejects unsupported upload file types cleanly", async () => {
    const sample = await reqJson("/api/ai/vision/sample");
    expect(sample.status).toBe(200);
    expect(sample.data.extractionMethod).toBe("sample_demo");
    expect((sample.data.menu as { dinner: { dishes: unknown[] } }).dinner.dishes.length).toBeGreaterThanOrEqual(3);

    const form = new FormData();
    form.append("menuFile", new Blob(["not an image"], { type: "text/plain" }), "bad.txt");
    const badRes = await fetch(`${baseUrl}/api/ai/vision/scan`, { method: "POST", body: form });
    expect(badRes.status).toBe(400);
  });

  it("persists Taste DNA profile in MongoDB and strictly filters recommendations", async () => {
    const saved = await reqJson("/api/ai/taste-profile", {
      method: "PUT",
      body: {
        dietary: "veg",
        cuisines: ["punjabi", "north_indian"],
        spiceTolerance: 4,
        textures: ["gravy"],
        favouriteDishes: ["paneer"],
        dislikedIngredients: [],
        exclusions: [],
        maxBudgetInr: 60,
        onboardingSkipped: false
      }
    });
    expect(saved.status).toBe(200);

    const recs = await reqJson("/api/ai/recommendations", {
      method: "POST",
      cookie: saved.cookie,
      body: {
        existingDishes: ["Steamed rice", "2 rotis", "Yellow dal", "Lauki sabzi"],
        dislikedDish: "Lauki sabzi",
        budgetInr: 60
      }
    });
    expect(recs.status).toBe(200);
    const items = recs.data.recommendations as Array<{ dish: { isVeg: boolean }; totalPriceInr: number }>;
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((r) => r.dish.isVeg && r.totalPriceInr <= 60)).toBe(true);
  });

  it("enforces Budget Brain hard caps via Express API", async () => {
    const res = await reqJson("/api/ai/budget-optimize", {
      method: "POST",
      body: { budgetInr: 15, existingDishes: ["Rice", "Dal", "Lauki"] }
    });
    expect(res.status).toBe(200);
    expect((res.data.singleOptions as unknown[]).length).toBe(0);
    expect(String(res.data.noQualifyingMessage)).toContain("₹0 extra");
  });

  it("deduplicates cravings, creates partner offer at 0 reservations, and locks on threshold", async () => {
    const c1 = await reqJson("/api/ai/marketplace/cravings", {
      method: "POST",
      body: { text: "I wish we had paneer tikka masala", mealSlot: "Wednesday · Dinner", preferredMaxPriceInr: 55, pickupLabel: "Pickup A · Proposed" }
    });
    expect(c1.status).toBe(201);
    expect(c1.data.deduplicated).toBe(false);

    const c2 = await reqJson("/api/ai/marketplace/cravings", {
      method: "POST",
      cookie: c1.cookie,
      body: { text: "Another paneer craving", mealSlot: "Wednesday · Dinner", preferredMaxPriceInr: 55, pickupLabel: "Pickup A · Proposed" }
    });
    expect(c2.status).toBe(200);
    expect(c2.data.deduplicated).toBe(true);

    const offerRes = await reqJson("/api/ai/marketplace/offers", {
      method: "POST",
      body: {
        partnerId: "partner-rohini",
        dishName: "Test Paneer Bowl",
        category: "paneer",
        portionGrams: 120,
        foodPriceInr: 45,
        dropFeeInr: 5,
        minBatch: 2,
        maxCapacity: 10,
        prepMinutes: 15,
        pickupWindow: "7:20 pm–7:30 pm",
        dietaryLabel: "Vegetarian",
        allergens: ["Contains milk"]
      }
    });
    expect(offerRes.status).toBe(201);
    const offerId = String((offerRes.data.offer as { offerId: string }).offerId);
    expect((offerRes.data.offer as { confirmedCount: number }).confirmedCount).toBe(0);

    const r1 = await reqJson(`/api/ai/marketplace/offers/${offerId}/reserve`, {
      method: "POST",
      cookie: "katori_sid=aaaaaaaaaaaaaaaa1111111111111111"
    });
    expect((r1.data.offer as { status: string }).status).toBe("OPEN");

    const r2 = await reqJson(`/api/ai/marketplace/offers/${offerId}/reserve`, {
      method: "POST",
      cookie: "katori_sid=bbbbbbbbbbbbbbbb2222222222222222"
    });
    expect((r2.data.offer as { status: string; confirmedCount: number }).status).toBe("LOCKED");
    expect((r2.data.offer as { confirmedCount: number }).confirmedCount).toBe(2);
  });

  it("falls back gracefully when Python ML service is unreachable and separates Campus Pulse provenance", async () => {
    const d = await reqJson("/api/ai/ml/demand", {
      method: "POST",
      body: { dishCategory: "paneer", priceInr: 49, menuQualityScore: 2 }
    });
    expect(d.status).toBe(200);
    expect(Number(d.data.estimatedDemand)).toBeGreaterThan(0);
    expect(String(d.data.disclosure)).toContain("Experimental");

    const b = await reqJson("/api/ai/ml/batch", {
      method: "POST",
      body: { currentReservations: 9, requiredReservations: 10, minutesRemaining: 1, recentVelocityPer5Min: 1.5 }
    });
    expect(b.status).toBe(200);
    expect(String(b.data.disclosure)).toContain("Experimental");

    const pulse = await reqJson("/api/ai/campus-pulse");
    expect(pulse.status).toBe(200);
    const cats = pulse.data.categories as Record<string, unknown>;
    expect(cats.actualAppEvents).toBeDefined();
    expect(cats.simulatedDemoEvents).toBeDefined();
    expect(cats.experimentalForecast).toBeDefined();
    expect(cats.campusResearch).toBeDefined();
  });
});

