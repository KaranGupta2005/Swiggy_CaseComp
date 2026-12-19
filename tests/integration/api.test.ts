import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import mongoose from "mongoose";
import { createApp } from "../../apps/api/src/app.js";
import { connectDatabase, disconnectDatabase } from "../../apps/api/src/db.js";
import { RunModel, StudyResponseModel, FeedbackModel } from "../../apps/api/src/models.js";

let server: http.Server;
let baseUrl: string;
let testMongod: ChildProcess | null = null;
const testDataDir = path.join(os.tmpdir(), `katori-test-mongo-${Date.now()}`);
const TEST_MONGO_PORT = 27029;
const TEST_URI = `mongodb://127.0.0.1:${TEST_MONGO_PORT}/katori_dtu_test`;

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
  throw new Error(`Timed out waiting for test mongod on port ${port}`);
}

async function reqJson(
  route: string,
  options?: { method?: string; body?: unknown; cookie?: string }
): Promise<{ status: number; data: Record<string, unknown>; cookie: string }> {
  const res = await fetch(`${baseUrl}${route}`, {
    method: options?.method || "GET",
    headers: {
      "content-type": "application/json",
      ...(options?.cookie ? { cookie: options.cookie } : {})
    },
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const cookiePair = setCookie.split(";")[0] || options?.cookie || "";
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data, cookie: cookiePair };
}

beforeAll(async () => {
  fs.mkdirSync(testDataDir, { recursive: true });
  testMongod = spawn(
    "mongod",
    [
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(TEST_MONGO_PORT),
      "--dbpath",
      testDataDir,
      "--storageEngine",
      "wiredTiger"
    ],
    { stdio: "ignore", windowsHide: true }
  );
  await waitPort(TEST_MONGO_PORT);
  const status = await connectDatabase(TEST_URI);
  if (status.engine === "in_memory_fallback") {
    throw new Error(`Expected isolated MongoDB for integration tests, got fallback: ${status.blocker}`);
  }
  const app = createApp();
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

beforeEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await RunModel.deleteMany({});
    await FeedbackModel.deleteMany({});
    await StudyResponseModel.deleteMany({});
  }
});

afterAll(async () => {
  server?.close();
  await disconnectDatabase(false);
  if (testMongod && !testMongod.killed) {
    testMongod.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 400));
  }
  try {
    fs.rmSync(testDataDir, { recursive: true, force: true });
  } catch {
    // ignore Windows file lock cleanup delay
  }
});

describe("Katori Express + MongoDB Integration Suite (Section 08)", () => {
  it("starts quick_demo at 6:44 pm with 9 seeded reservations and hides other students' pickup codes", async () => {
    const res = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    expect(res.status).toBe(201);
    expect(res.data.activeCount).toBe(9);
    expect(res.data.simTimeMin).toBe(18 * 60 + 44);
    expect(res.data.status).toBe("OPEN");
    expect(res.data.myReservation).toBeNull();
    // Ensure raw seeded reservation records or pickup codes are never leaked
    expect(JSON.stringify(res.data)).not.toContain("KTR-");
    expect(res.data.reservations).toBeUndefined();
  });

  it("cancels cleanly at cutoff with 9 reservations (₹0 charged, no dispatch)", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    const closed = await reqJson(`/api/runs/${runId}/clock`, {
      method: "POST",
      body: { targetMin: 18 * 60 + 45 },
      cookie: created.cookie
    });
    expect(closed.status).toBe(200);
    expect(closed.data.status).toBe("CANCELLED");
    expect(closed.data.dispatch).toBeNull();

    // Joining after cutoff must fail
    const lateJoin = await reqJson(`/api/runs/${runId}/reservations`, {
      method: "POST",
      cookie: created.cookie
    });
    expect(lateJoin.status).toBe(409);
  });

  it("runs full 9 → 10 → Lock → Pack → Arrive → Redeem (once) → Feedback flow", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    const actorCookie = created.cookie;

    // Duplicate taps must be idempotent (count stays 10)
    const [r1, r2] = await Promise.all([
      reqJson(`/api/runs/${runId}/reservations`, { method: "POST", cookie: actorCookie }),
      reqJson(`/api/runs/${runId}/reservations`, { method: "POST", cookie: actorCookie })
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(Math.max(Number(r1.data.activeCount), Number(r2.data.activeCount))).toBe(10);

    // Unauthorized pack before lock rejected
    const earlyPack = await reqJson(`/api/runs/${runId}/pack`, { method: "POST", cookie: actorCookie });
    expect(earlyPack.status).toBe(409);

    // Advance to exactly 18:45 cutoff → locks once with 1 dispatch
    const locked = await reqJson(`/api/runs/${runId}/clock`, {
      method: "POST",
      body: { targetMin: 18 * 60 + 45 },
      cookie: actorCookie
    });
    expect(locked.status).toBe(200);
    expect(locked.data.status).toBe("LOCKED");
    expect((locked.data.dispatch as { quantity: number }).quantity).toBe(10);
    const myRes = locked.data.myReservation as { pickupCode: string };
    expect(myRes.pickupCode).toMatch(/^KTR-/);

    // Withdraw after cutoff rejected
    const lateWithdraw = await reqJson(`/api/runs/${runId}/withdraw`, {
      method: "POST",
      cookie: actorCookie
    });
    expect(lateWithdraw.status).toBe(409);

    // Arrive before pack rejected
    const earlyArrive = await reqJson(`/api/runs/${runId}/arrive`, { method: "POST", cookie: actorCookie });
    expect(earlyArrive.status).toBe(409);

    // Early redemption rejected
    const earlyRedeem = await reqJson(`/api/runs/${runId}/redeem`, {
      method: "POST",
      body: { pickupCode: myRes.pickupCode },
      cookie: actorCookie
    });
    expect(earlyRedeem.status).toBe(409);

    // Pack → Arrive
    const packed = await reqJson(`/api/runs/${runId}/pack`, { method: "POST", cookie: actorCookie });
    expect(packed.data.status).toBe("PACKED");
    const arrived = await reqJson(`/api/runs/${runId}/arrive`, { method: "POST", cookie: actorCookie });
    expect(arrived.data.status).toBe("ARRIVED");

    // Invalid code rejected
    const badCode = await reqJson(`/api/runs/${runId}/redeem`, {
      method: "POST",
      body: { pickupCode: "KTR-ZZZZ" },
      cookie: actorCookie
    });
    expect(badCode.status).toBe(404);

    // Valid code redeemed once
    const redeemed = await reqJson(`/api/runs/${runId}/redeem`, {
      method: "POST",
      body: { pickupCode: myRes.pickupCode },
      cookie: actorCookie
    });
    expect(redeemed.status).toBe(200);
    expect(redeemed.data.collectedCount).toBe(1);

    // Repeated code rejected
    const repeatRedeem = await reqJson(`/api/runs/${runId}/redeem`, {
      method: "POST",
      body: { pickupCode: myRes.pickupCode },
      cookie: actorCookie
    });
    expect(repeatRedeem.status).toBe(409);

    // Feedback saved separately
    const fb = await reqJson(`/api/runs/${runId}/feedback`, {
      method: "POST",
      body: { wouldChooseAgain: true },
      cookie: actorCookie
    });
    expect(fb.status).toBe(200);
    expect(fb.data.feedbackCount).toBe(1);
    expect((fb.data.myFeedback as { wouldChooseAgain: boolean }).wouldChooseAgain).toBe(true);
  });

  it("cancels if 10th student withdraws before cutoff", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    const cookie = created.cookie;

    const joined = await reqJson(`/api/runs/${runId}/reservations`, { method: "POST", cookie });
    expect(joined.data.activeCount).toBe(10);

    const withdrawn = await reqJson(`/api/runs/${runId}/withdraw`, { method: "POST", cookie });
    expect(withdrawn.data.activeCount).toBe(9);

    const closed = await reqJson(`/api/runs/${runId}/clock`, {
      method: "POST",
      body: { targetMin: 18 * 60 + 45 },
      cookie
    });
    expect(closed.data.status).toBe("CANCELLED");
  });

  it("enforces hard capacity of 20 under competing concurrent requests", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    // Already 9 seeded reservations; fire 18 unique actors concurrently (only 11 can win!)
    const attempts = await Promise.all(
      Array.from({ length: 18 }).map((_, i) =>
        reqJson(`/api/runs/${runId}/reservations`, {
          method: "POST",
          cookie: `katori_sid=${(1000000000000000 + i).toString(16).padStart(32, "a")}`
        })
      )
    );
    const successes = attempts.filter((a) => a.status === 200);
    const soldOuts = attempts.filter((a) => a.status === 409);
    expect(successes.length).toBe(11);
    expect(soldOuts.length).toBe(7);

    const finalView = await reqJson(`/api/runs/${runId}`);
    expect(finalView.data.activeCount).toBe(20);
    expect(finalView.data.isSoldOut).toBe(true);
  });

  it("keeps 6:10 pm signal separate from commitment; publishing starts at 0 reservations", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "early_signal" }
    });
    const runId = String(created.data.runId);
    expect(created.data.status).toBe("SIGNALING");
    expect(created.data.activeCount).toBe(0);

    // Submitting signal twice deduplicates cleanly
    await reqJson(`/api/runs/${runId}/signals`, {
      method: "POST",
      body: { compartment: "lauki", preference: "richer" },
      cookie: created.cookie
    });
    const sig2 = await reqJson(`/api/runs/${runId}/signals`, {
      method: "POST",
      body: { compartment: "lauki", preference: "richer" },
      cookie: created.cookie
    });
    expect((sig2.data.signalSummary as { total: number }).total).toBe(1);
    expect(sig2.data.activeCount).toBe(0);

    // Publish starts at 0 reservations
    const published = await reqJson(`/api/runs/${runId}/publish`, {
      method: "POST",
      body: { dishId: "paneer-masala-katori" },
      cookie: created.cookie
    });
    expect(published.data.status).toBe("OPEN");
    expect(published.data.activeCount).toBe(0);

    // Rehearsal demand helper fills up to 9 idempotently
    const sim1 = await reqJson(`/api/runs/${runId}/simulate-demand`, {
      method: "POST",
      body: { count: 9 },
      cookie: created.cookie
    });
    const sim2 = await reqJson(`/api/runs/${runId}/simulate-demand`, {
      method: "POST",
      body: { count: 9 },
      cookie: created.cookie
    });
    expect(sim1.data.activeCount).toBe(9);
    expect(sim2.data.activeCount).toBe(9);
  });

  it("handles simultaneous cutoff close and join safely without double-closing", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    await Promise.all([
      reqJson(`/api/runs/${runId}/clock`, {
        method: "POST",
        body: { targetMin: 18 * 60 + 45 },
        cookie: created.cookie
      }),
      reqJson(`/api/runs/${runId}/reservations`, {
        method: "POST",
        cookie: created.cookie
      })
    ]);
    const after = await reqJson(`/api/runs/${runId}`);
    if (after.data.status === "LOCKED") {
      expect(after.data.activeCount).toBe(10);
      expect((after.data.dispatch as { quantity: number }).quantity).toBe(10);
    } else {
      expect(after.data.status).toBe("CANCELLED");
      expect(after.data.dispatch).toBeNull();
    }
  });

  it("isolates study_responses from demo resets, saves 0 on consent refusal, and counts 2 choices / 1 confirmation", async () => {
    // 1. Consent refusal saves NOTHING
    const declined = await reqJson("/api/study/responses", {
      method: "POST",
      body: {
        studyVersion: "dtu-v1",
        consentGiven: false,
        optionOrder: ["mess_alone", "proposed_side", "whole_replacement", "other"],
        q2Last7Attended: "skipped",
        q2TimesLeft: "skipped",
        chosenOption: "skipped"
      }
    });
    expect(declined.data.saved).toBe(false);
    expect(await StudyResponseModel.countDocuments({})).toBe(0);

    // 2. Session 1: chooses side, abandons review (no confirmation)
    const s1 = await reqJson("/api/study/responses", {
      method: "POST",
      cookie: "katori_study_sid=11111111111111111111111111111111",
      body: {
        studyVersion: "dtu-v1",
        consentGiven: true,
        optionOrder: ["mess_alone", "proposed_side", "whole_replacement", "other"],
        q1LastLeft: "Sabzi / curry",
        q2Last7Attended: 6,
        q2TimesLeft: 3,
        chosenOption: "proposed_side",
        completedDemoReservation: false,
        abandonedReview: true
      }
    });
    expect(s1.status).toBe(201);

    // Double-tap dedupe for session 1
    const s1Dup = await reqJson("/api/study/responses", {
      method: "POST",
      cookie: "katori_study_sid=11111111111111111111111111111111",
      body: {
        studyVersion: "dtu-v1",
        consentGiven: true,
        optionOrder: ["mess_alone", "proposed_side", "whole_replacement", "other"],
        q2Last7Attended: 6,
        q2TimesLeft: 3,
        chosenOption: "proposed_side",
        completedDemoReservation: true
      }
    });
    expect(s1Dup.data.deduplicated).toBe(true);

    // 3. Session 2: chooses side AND confirms demo reservation
    const s2 = await reqJson("/api/study/responses", {
      method: "POST",
      cookie: "katori_study_sid=22222222222222222222222222222222",
      body: {
        studyVersion: "dtu-v1",
        consentGiven: true,
        optionOrder: ["proposed_side", "mess_alone", "whole_replacement", "other"],
        q1LastLeft: "Sabzi / curry",
        q2Last7Attended: 5,
        q2TimesLeft: 2,
        chosenOption: "proposed_side",
        completedDemoReservation: true,
        abandonedReview: false
      }
    });
    expect(s2.status).toBe(201);

    // Resetting demo scenario MUST leave study_responses completely untouched
    await reqJson("/api/runs/scenarios", { method: "POST", body: { scenario: "quick_demo" } });

    const allStudy = await StudyResponseModel.find().lean();
    expect(allStudy.length).toBe(2);
    expect(allStudy.filter((d) => d.chosenOption === "proposed_side").length).toBe(2);
    expect(allStudy.filter((d) => d.completedDemoReservation === true).length).toBe(1);
  });

  it("updates settings consistently across API and preserves original preset on restore", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    const updated = await reqJson(`/api/runs/${runId}/settings`, {
      method: "PATCH",
      body: { foodPriceInr: 55, dropFeeInr: 10, portionGrams: 150, threshold: 12 }
    });
    expect(updated.status).toBe(200);
    expect((updated.data.activeOffer as { totalPriceInr: number }).totalPriceInr).toBe(65);
    expect((updated.data.activeOffer as { portionGrams: number }).portionGrams).toBe(150);
    expect(updated.data.threshold).toBe(12);

    // Reject inverted timing
    const badTiming = await reqJson(`/api/runs/${runId}/settings`, {
      method: "PATCH",
      body: { cutoffMin: 19 * 60 + 40, pickupStartMin: 19 * 60 + 20 }
    });
    expect(badTiming.status).toBe(400);

    // Restore original preset
    const restored = await reqJson(`/api/runs/${runId}/settings`, {
      method: "PATCH",
      body: { restorePreset: true }
    });
    expect((restored.data.activeOffer as { totalPriceInr: number }).totalPriceInr).toBe(49);
    expect(restored.data.threshold).toBe(10);
  });

  it("persists saved run across mongoose disconnect/reconnect (API restart simulation)", async () => {
    const created = await reqJson("/api/runs/scenarios", {
      method: "POST",
      body: { scenario: "quick_demo" }
    });
    const runId = String(created.data.runId);
    await reqJson(`/api/runs/${runId}/reservations`, {
      method: "POST",
      cookie: created.cookie
    });

    await mongoose.disconnect();
    await mongoose.connect(TEST_URI);

    const reloaded = await reqJson(`/api/runs/${runId}`, { cookie: created.cookie });
    expect(reloaded.status).toBe(200);
    expect(reloaded.data.activeCount).toBe(10);
  });

  it("returns explicit Sample menu · MCP disconnected fallback when Swiggy MCP is offline", async () => {
    const res = await reqJson("/api/mcp/search?q=paneer+masala");
    expect(res.status).toBe(200);
    expect(res.data.source).toBe("sample_menu");
    expect(String(res.data.label)).toContain("Sample menu · MCP disconnected");
    expect(Array.isArray(res.data.candidates)).toBe(true);
    expect((res.data.candidates as unknown[]).length).toBeGreaterThan(0);
  });
});
