import crypto from "node:crypto";
import type { Response } from "express";
import {
  DEFAULT_PARTNER_DISH_CANDIDATES,
  EARLY_SIGNAL_START_MIN,
  QUICK_DEMO_START_MIN,
  SYNTHETIC_STUDENT_NAMES,
  cloneOriginalPreset,
  formatIstMinutes,
  validateEventOrdering,
  type CravingPreference,
  type DemoSettings,
  type DishOffer,
  type DispatchRecord,
  type FeedbackRecord,
  type ReservationRecord,
  type RunStatus,
  type RunView,
  type ScenarioKey,
  type SignalRecord,
  type SignalSummary,
  type TrayCompartmentId
} from "@katori/shared";
import { getDbStatus, isMongoConnected } from "../db.js";
import { getMcpStatus } from "../mcp/swiggyMcp.js";
import { FeedbackModel, RunModel } from "../models.js";

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

export interface PlainRun {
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

// In-memory fallback store (activated visibly ONLY if MongoDB cannot connect)
const memoryRuns = new Map<string, PlainRun>();
const memoryFeedback = new Map<string, FeedbackRecord>(); // key: `${runId}:${actorId}`
let memoryLatestRunId: string | null = null;

// SSE subscribers keyed by runId
const sseSubscribers = new Map<string, Set<Response>>();

export function subscribeToRun(runId: string, res: Response): () => void {
  let set = sseSubscribers.get(runId);
  if (!set) {
    set = new Set();
    sseSubscribers.set(runId, set);
  }
  set.add(res);
  return () => {
    set?.delete(res);
    if (set && set.size === 0) {
      sseSubscribers.delete(runId);
    }
  };
}

function broadcastRunUpdated(runId: string, version: number, status: RunStatus): void {
  const set = sseSubscribers.get(runId);
  if (!set || set.size === 0) return;
  const payload = JSON.stringify({ runId, version, status, ts: Date.now() });
  for (const res of set) {
    try {
      res.write(`event: run_updated\ndata: ${payload}\n\n`);
    } catch {
      // client disconnected
    }
  }
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // unambiguous chars
function generatePickupCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    let suffix = "";
    const bytes = crypto.randomBytes(4);
    for (let j = 0; j < 4; j++) {
      suffix += CODE_ALPHABET[bytes[j] % CODE_ALPHABET.length];
    }
    const candidate = `KTR-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `KTR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

function buildOfferFromSettings(
  settings: DemoSettings,
  overrides?: {
    dishId?: string;
    title?: string;
    foodPriceInr?: number;
    portionGrams?: number;
    sourceType?: "sample_menu" | "swiggy_mcp";
    sourceLabel?: string;
    kitchenName?: string;
  }
): DishOffer {
  const candidate =
    DEFAULT_PARTNER_DISH_CANDIDATES.find((c) => c.id === overrides?.dishId) ??
    DEFAULT_PARTNER_DISH_CANDIDATES[0];

  const foodPrice = overrides?.foodPriceInr ?? settings.foodPriceInr;
  const dropFee = settings.dropFeeInr;
  const portion = overrides?.portionGrams ?? settings.portionGrams;
  const title = overrides?.title ?? candidate.name;
  const sourceType = overrides?.sourceType ?? candidate.sourceType;

  return {
    offerId: `offer-${crypto.randomBytes(4).toString("hex")}`,
    slotId: "wed-dinner-lauki",
    sourceDishId: candidate.id,
    title,
    shortTitle: title.replace(/\s*katori$/i, ""),
    kitchenName: overrides?.kitchenName ?? candidate.restaurantName,
    kitchenNote:
      sourceType === "swiggy_mcp"
        ? "Menu match via Swiggy Food MCP (read-only). Portion, price, threshold and pickup remain unverified proposals."
        : "Fictional local kitchen for student rehearsal. No partner agreement claimed.",
    portionGrams: portion,
    dietaryLabel: candidate.dietaryLabel,
    allergens: [...candidate.allergens],
    foodPriceInr: foodPrice,
    dropFeeInr: dropFee,
    totalPriceInr: foodPrice + dropFee,
    description: candidate.description,
    replacesCompartment: "lauki",
    cravingMatch: candidate.cravingMatch,
    sourceType,
    sourceLabel:
      overrides?.sourceLabel ??
      (sourceType === "swiggy_mcp"
        ? "Swiggy Food MCP · read-only reference"
        : "Sample menu · MCP disconnected"),
    publishedAtMin: settings.signalOpenMin + 10
  };
}

function buildSeededReservations(count: number, priceInr: number, slotId: string): ReservationRecord[] {
  const now = new Date().toISOString();
  const usedCodes = new Set<string>();
  const list: ReservationRecord[] = [];
  for (let i = 0; i < count; i++) {
    const code = generatePickupCode(usedCodes);
    usedCodes.add(code);
    list.push({
      reservationId: `seed-res-${i + 1}-${crypto.randomBytes(2).toString("hex")}`,
      actorId: `seed-actor-${i + 1}`,
      slotId,
      syntheticLabel: SYNTHETIC_STUDENT_NAMES[i] ?? `Student ${i + 1} (demo)`,
      isSeeded: true,
      status: "ACTIVE",
      priceInr,
      pickupCode: code,
      createdAtIso: now,
      updatedAtIso: now
    });
  }
  return list;
}

function buildFreshRunDoc(scenario: ScenarioKey, customSettings?: DemoSettings): PlainRun {
  const settings = customSettings ? structuredClone(customSettings) : cloneOriginalPreset();
  const now = new Date();
  const runId = `run-${crypto.randomBytes(5).toString("hex")}`;

  if (scenario === "quick_demo") {
    const offer = buildOfferFromSettings(settings);
    const seeded = buildSeededReservations(9, offer.totalPriceInr, offer.slotId);
    const seedSignals: SignalRecord[] = [
      { actorId: "seed-sig-1", slotId: offer.slotId, compartment: "lauki", preference: "richer", createdAtIso: now.toISOString() },
      { actorId: "seed-sig-2", slotId: offer.slotId, compartment: "lauki", preference: "richer", createdAtIso: now.toISOString() },
      { actorId: "seed-sig-3", slotId: offer.slotId, compartment: "lauki", preference: "richer", createdAtIso: now.toISOString() },
      { actorId: "seed-sig-4", slotId: offer.slotId, compartment: "lauki", preference: "crunchy", createdAtIso: now.toISOString() }
    ];
    return {
      runId,
      scenario,
      status: "OPEN",
      version: 1,
      simTimeMin: Math.min(QUICK_DEMO_START_MIN, settings.cutoffMin - 1),
      settings,
      activeOffer: offer,
      signals: seedSignals,
      reservations: seeded,
      dispatch: null,
      hasSeededDemoDemand: true,
      createdAt: now,
      updatedAt: now
    };
  }

  return {
    runId,
    scenario: "early_signal",
    status: "SIGNALING",
    version: 1,
    simTimeMin: Math.min(EARLY_SIGNAL_START_MIN, settings.cutoffMin - 10),
    settings,
    activeOffer: null,
    signals: [],
    reservations: [],
    dispatch: null,
    hasSeededDemoDemand: false,
    createdAt: now,
    updatedAt: now
  };
}

function docToPlain(doc: Record<string, unknown>): PlainRun {
  return {
    runId: String(doc.runId),
    scenario: doc.scenario as ScenarioKey,
    status: doc.status as RunStatus,
    version: Number(doc.version),
    simTimeMin: Number(doc.simTimeMin),
    settings: structuredClone(doc.settings as DemoSettings),
    activeOffer: doc.activeOffer ? structuredClone(doc.activeOffer as DishOffer) : null,
    signals: structuredClone((doc.signals as SignalRecord[]) || []),
    reservations: structuredClone((doc.reservations as ReservationRecord[]) || []),
    dispatch: doc.dispatch ? structuredClone(doc.dispatch as DispatchRecord) : null,
    hasSeededDemoDemand: Boolean(doc.hasSeededDemoDemand),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt : new Date(String(doc.createdAt)),
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt : new Date(String(doc.updatedAt))
  };
}

function computeSignalSummary(signals: SignalRecord[]): SignalSummary {
  const byCompartment: Record<TrayCompartmentId, number> = {
    rice: 0,
    rotis: 0,
    dal: 0,
    lauki: 0
  };
  const byPreference: Record<CravingPreference, number> = {
    richer: 0,
    crunchy: 0
  };
  for (const s of signals) {
    if (s.compartment in byCompartment) byCompartment[s.compartment] += 1;
    if (s.preference in byPreference) byPreference[s.preference] += 1;
  }
  return {
    total: signals.length,
    byCompartment,
    byPreference
  };
}

function activeReservationsCount(run: PlainRun): number {
  return run.reservations.filter((r) => r.status === "ACTIVE" || r.status === "COLLECTED").length;
}

function collectedReservationsCount(run: PlainRun): number {
  return run.reservations.filter((r) => r.status === "COLLECTED").length;
}

function droppedCancelledCount(run: PlainRun): number {
  return run.reservations.filter((r) => r.status === "DROPPED_BATCH_CANCELLED").length;
}

export async function getFeedbackForActor(runId: string, actorId: string): Promise<boolean | null> {
  if (isMongoConnected()) {
    const doc = await FeedbackModel.findOne({ runId, actorId }).lean();
    return doc ? Boolean((doc as unknown as { wouldChooseAgain: boolean }).wouldChooseAgain) : null;
  }
  const fb = memoryFeedback.get(`${runId}:${actorId}`);
  return fb ? fb.wouldChooseAgain : null;
}

export async function getFeedbackCount(runId: string): Promise<number> {
  if (isMongoConnected()) {
    return FeedbackModel.countDocuments({ runId });
  }
  let count = 0;
  for (const key of memoryFeedback.keys()) {
    if (key.startsWith(`${runId}:`)) count += 1;
  }
  return count;
}

export async function toRunView(run: PlainRun, actorId: string): Promise<RunView> {
  const db = getDbStatus();
  const mcp = getMcpStatus();
  const activeCount = activeReservationsCount(run);
  const cancelledBatchCount = droppedCancelledCount(run);
  const collectedCount = collectedReservationsCount(run);
  const mySignalDoc = run.signals.find((s) => s.actorId === actorId) ?? null;
  const myResDoc = run.reservations.find((r) => r.actorId === actorId) ?? null;
  const canRevealCode =
    myResDoc &&
    (myResDoc.status === "ACTIVE" || myResDoc.status === "COLLECTED") &&
    (run.status === "LOCKED" || run.status === "PACKED" || run.status === "ARRIVED" || run.status === "COMPLETED");

  const [myFb, fbCount] = await Promise.all([
    getFeedbackForActor(run.runId, actorId),
    getFeedbackCount(run.runId)
  ]);

  return {
    runId: run.runId,
    scenario: run.scenario,
    status: run.status,
    version: run.version,
    simTimeMin: run.simTimeMin,
    simTimeFormatted: formatIstMinutes(run.simTimeMin),
    settings: run.settings,
    activeOffer: run.activeOffer,
    activeCount,
    cancelledBatchCount,
    collectedCount,
    threshold: run.settings.threshold,
    capacity: run.settings.capacity,
    isSoldOut: activeCount >= run.settings.capacity,
    isPastCutoff: run.simTimeMin >= run.settings.cutoffMin,
    isThresholdMet: activeCount >= run.settings.threshold,
    hasSeededDemoDemand: run.hasSeededDemoDemand,
    signalSummary: computeSignalSummary(run.signals),
    mySignal: mySignalDoc
      ? { compartment: mySignalDoc.compartment, preference: mySignalDoc.preference }
      : null,
    myReservation: myResDoc
      ? {
          reservationId: myResDoc.reservationId,
          status: myResDoc.status,
          priceInr: myResDoc.priceInr,
          pickupCode: canRevealCode ? myResDoc.pickupCode : null,
          collectedAtIso: myResDoc.collectedAtIso
        }
      : null,
    myFeedback: myFb !== null ? { wouldChooseAgain: myFb } : null,
    dispatch: run.dispatch,
    feedbackCount: fbCount,
    dataSource: {
      engine: db.engine,
      label: db.label,
      mcpConnected: mcp.connected,
      mcpLabel: mcp.label
    },
    updatedAtIso: run.updatedAt.toISOString()
  };
}

export async function createRun(scenario: ScenarioKey, customSettings?: DemoSettings): Promise<PlainRun> {
  const fresh = buildFreshRunDoc(scenario, customSettings);
  if (isMongoConnected()) {
    await RunModel.create(fresh);
  } else {
    memoryRuns.set(fresh.runId, fresh);
    memoryLatestRunId = fresh.runId;
  }
  return fresh;
}

export async function getRunById(runId: string): Promise<PlainRun | null> {
  if (isMongoConnected()) {
    const doc = await RunModel.findOne({ runId }).lean();
    return doc ? docToPlain(doc as unknown as Record<string, unknown>) : null;
  }
  return memoryRuns.get(runId) ?? null;
}

export async function getLatestOrDefaultRun(): Promise<PlainRun> {
  if (isMongoConnected()) {
    const doc = await RunModel.findOne().sort({ updatedAt: -1 }).lean();
    if (doc) return docToPlain(doc as unknown as Record<string, unknown>);
    return createRun("quick_demo");
  }
  if (memoryLatestRunId && memoryRuns.has(memoryLatestRunId)) {
    return memoryRuns.get(memoryLatestRunId)!;
  }
  return createRun("quick_demo");
}

/**
 * Executes a state transition with optimistic compare-and-swap (CAS) retry loop.
 * Guarantees safe serialization under concurrent requests (e.g., racing for slot 20 or cutoff vs join).
 */
async function mutateRunAtomic(
  runId: string,
  mutator: (draft: PlainRun) => void | { skipSave: true }
): Promise<PlainRun> {
  const maxAttempts = 12;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const current = await getRunById(runId);
    if (!current) {
      throw new ApiError(404, "RUN_NOT_FOUND", "This demo session was not found. Start a fresh scenario.");
    }

    const draft = structuredClone(current);
    const result = mutator(draft);
    if (result && "skipSave" in result && result.skipSave) {
      return current;
    }

    const nextVersion = current.version + 1;
    const now = new Date();
    draft.version = nextVersion;
    draft.updatedAt = now;

    if (isMongoConnected()) {
      const updated = await RunModel.findOneAndUpdate(
        { runId, version: current.version },
        {
          $set: {
            status: draft.status,
            version: nextVersion,
            simTimeMin: draft.simTimeMin,
            settings: draft.settings,
            activeOffer: draft.activeOffer,
            signals: draft.signals,
            reservations: draft.reservations,
            dispatch: draft.dispatch,
            hasSeededDemoDemand: draft.hasSeededDemoDemand,
            updatedAt: now
          }
        },
        { new: true, lean: true }
      );
      if (updated) {
        const plain = docToPlain(updated as unknown as Record<string, unknown>);
        broadcastRunUpdated(runId, plain.version, plain.status);
        return plain;
      }
      // CAS conflict — retry with fresh snapshot
      await new Promise((r) => setTimeout(r, 8 + Math.random() * 16));
      continue;
    }

    // In-memory store is single-threaded within the Node event loop
    memoryRuns.set(runId, draft);
    memoryLatestRunId = runId;
    broadcastRunUpdated(runId, draft.version, draft.status);
    return draft;
  }

  throw new ApiError(409, "CONCURRENCY_CONFLICT", "Too many simultaneous updates. Please retry.");
}

export async function submitSignal(
  runId: string,
  actorId: string,
  compartment: TrayCompartmentId,
  preference: CravingPreference
): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "SIGNALING" && draft.status !== "OPEN") {
      throw new ApiError(409, "SIGNAL_CLOSED", "Signal window has closed for tonight's dinner.");
    }
    if (draft.simTimeMin >= draft.settings.cutoffMin) {
      throw new ApiError(409, "PAST_CUTOFF", "Past cutoff time. Signals are closed.");
    }
    const slotId = `wed-dinner-${compartment}`;
    const existing = draft.signals.find((s) => s.actorId === actorId && s.slotId === slotId);
    if (existing) {
      if (existing.preference === preference) {
        return { skipSave: true };
      }
      existing.preference = preference;
      existing.createdAtIso = new Date().toISOString();
      return;
    }
    if (draft.signals.length >= 60) {
      throw new ApiError(409, "SIGNAL_LIMIT", "Signal buffer reached demo limit.");
    }
    draft.signals.push({
      actorId,
      slotId,
      compartment,
      preference,
      createdAtIso: new Date().toISOString()
    });
  });
}

export async function publishOffer(
  runId: string,
  input: {
    dishId: string;
    title?: string;
    foodPriceInr?: number;
    portionGrams?: number;
    sourceType?: "sample_menu" | "swiggy_mcp";
    sourceLabel?: string;
    kitchenName?: string;
  }
): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "SIGNALING") {
      throw new ApiError(409, "INVALID_TRANSITION", "An offer is already published or this run is closed.");
    }
    if (draft.simTimeMin >= draft.settings.cutoffMin) {
      throw new ApiError(409, "PAST_CUTOFF", "Cannot publish an offer after the reservation cutoff.");
    }
    draft.activeOffer = buildOfferFromSettings(draft.settings, input);
    draft.status = "OPEN";
    draft.reservations = []; // Fresh offer MUST always start at 0 reservations
    draft.hasSeededDemoDemand = false;
  });
}

export async function populateDemoDemand(runId: string, targetCount = 9): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "OPEN" || !draft.activeOffer) {
      throw new ApiError(409, "INVALID_TRANSITION", "Publish an offer before simulating demo reservations.");
    }
    if (draft.simTimeMin >= draft.settings.cutoffMin) {
      throw new ApiError(409, "PAST_CUTOFF", "Cutoff has passed; cannot populate simulated demand.");
    }
    const desired = Math.min(Math.max(1, targetCount), draft.settings.capacity - 1);
    const usedCodes = new Set(draft.reservations.map((r) => r.pickupCode));
    const existingSeedIds = new Set(
      draft.reservations.filter((r) => r.isSeeded && r.status === "ACTIVE").map((r) => r.actorId)
    );
    const now = new Date().toISOString();
    let added = 0;

    for (let i = 1; i <= desired; i++) {
      const seedActor = `seed-actor-${i}`;
      if (existingSeedIds.has(seedActor)) continue;
      if (activeReservationsCount(draft) >= desired) break;
      const code = generatePickupCode(usedCodes);
      usedCodes.add(code);
      draft.reservations.push({
        reservationId: `seed-res-${i}-${crypto.randomBytes(2).toString("hex")}`,
        actorId: seedActor,
        slotId: draft.activeOffer.slotId,
        syntheticLabel: SYNTHETIC_STUDENT_NAMES[i - 1] ?? `Student ${i} (demo)`,
        isSeeded: true,
        status: "ACTIVE",
        priceInr: draft.activeOffer.totalPriceInr,
        pickupCode: code,
        createdAtIso: now,
        updatedAtIso: now
      });
      added++;
    }

    if (added === 0 && draft.hasSeededDemoDemand) {
      return { skipSave: true };
    }
    draft.hasSeededDemoDemand = true;
  });
}

export async function reserveSeat(runId: string, actorId: string): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "OPEN" || !draft.activeOffer) {
      throw new ApiError(
        409,
        "RESERVATION_CLOSED",
        draft.status === "CANCELLED"
          ? "Cutoff passed and the drop was cancelled (₹0 charged)."
          : draft.status === "SIGNALING"
            ? "Waiting for a kitchen to publish tonight's side offer."
            : "Reservations are locked for tonight's batch."
      );
    }
    if (draft.simTimeMin >= draft.settings.cutoffMin) {
      throw new ApiError(
        409,
        "PAST_CUTOFF",
        `Reservations closed at ${formatIstMinutes(draft.settings.cutoffMin)}.`
      );
    }

    const existing = draft.reservations.find(
      (r) => r.actorId === actorId && r.slotId === draft.activeOffer!.slotId
    );
    // Idempotent duplicate tap handling — never add quantity twice!
    if (existing && existing.status === "ACTIVE") {
      return { skipSave: true };
    }

    if (activeReservationsCount(draft) >= draft.settings.capacity) {
      throw new ApiError(
        409,
        "SOLD_OUT",
        `This batch has reached its maximum capacity of ${draft.settings.capacity} bowls.`
      );
    }

    const now = new Date().toISOString();
    const serverPrice = draft.settings.foodPriceInr + draft.settings.dropFeeInr;
    draft.activeOffer.foodPriceInr = draft.settings.foodPriceInr;
    draft.activeOffer.dropFeeInr = draft.settings.dropFeeInr;
    draft.activeOffer.totalPriceInr = serverPrice;

    if (existing) {
      existing.status = "ACTIVE";
      existing.priceInr = serverPrice;
      existing.updatedAtIso = now;
      return;
    }

    const usedCodes = new Set(draft.reservations.map((r) => r.pickupCode));
    draft.reservations.push({
      reservationId: `res-${crypto.randomBytes(4).toString("hex")}`,
      actorId,
      slotId: draft.activeOffer.slotId,
      syntheticLabel: "You (demo session)",
      isSeeded: false,
      status: "ACTIVE",
      priceInr: serverPrice,
      pickupCode: generatePickupCode(usedCodes),
      createdAtIso: now,
      updatedAtIso: now
    });
  });
}

export async function withdrawSeat(runId: string, actorId: string): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "OPEN" || !draft.activeOffer) {
      throw new ApiError(
        409,
        "WITHDRAW_CLOSED",
        "Withdrawal is only allowed before the cutoff closes."
      );
    }
    if (draft.simTimeMin >= draft.settings.cutoffMin) {
      throw new ApiError(
        409,
        "PAST_CUTOFF",
        `Cutoff passed at ${formatIstMinutes(draft.settings.cutoffMin)}. Withdrawals are locked.`
      );
    }
    const existing = draft.reservations.find(
      (r) => r.actorId === actorId && r.slotId === draft.activeOffer!.slotId
    );
    if (!existing || existing.status !== "ACTIVE") {
      return { skipSave: true };
    }
    existing.status = "CANCELLED_BY_USER";
    existing.updatedAtIso = new Date().toISOString();
  });
}

export async function advanceClock(runId: string, targetMin: number): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.simTimeMin === targetMin && targetMin < draft.settings.cutoffMin) {
      return { skipSave: true };
    }

    // Prevent rewinding past a closed cutoff (forces clean reset for alternate outcome)
    if (
      targetMin < draft.settings.cutoffMin &&
      (draft.status === "LOCKED" ||
        draft.status === "CANCELLED" ||
        draft.status === "PACKED" ||
        draft.status === "ARRIVED" ||
        draft.status === "COMPLETED")
    ) {
      throw new ApiError(
        409,
        "CANNOT_REWIND_CLOSED",
        "This batch already closed at cutoff. Start a fresh scenario to replay before cutoff."
      );
    }

    draft.simTimeMin = targetMin;

    // Close atomically at/after cutoff
    if (
      targetMin >= draft.settings.cutoffMin &&
      (draft.status === "OPEN" || draft.status === "SIGNALING")
    ) {
      const count = activeReservationsCount(draft);
      const now = new Date().toISOString();
      if (draft.activeOffer && count >= draft.settings.threshold) {
        draft.status = "LOCKED";
        if (!draft.dispatch) {
          draft.dispatch = {
            dispatchId: `disp-${crypto.randomBytes(4).toString("hex")}`,
            offerId: draft.activeOffer.offerId,
            quantity: count,
            portionGrams: draft.activeOffer.portionGrams,
            prepDeadlineMin: draft.settings.prepDeadlineMin,
            pickupLabel: draft.settings.pickupLabel,
            pickupStartMin: draft.settings.pickupStartMin,
            pickupEndMin: draft.settings.pickupEndMin,
            lockedAtIso: now,
            sealedBatchCode: `B-${crypto.randomBytes(2).toString("hex").toUpperCase()}`
          };
        }
      } else {
        draft.status = "CANCELLED";
        for (const r of draft.reservations) {
          if (r.status === "ACTIVE") {
            r.status = "DROPPED_BATCH_CANCELLED";
            r.updatedAtIso = now;
          }
        }
        draft.dispatch = null;
      }
    }
  });
}

export async function markBatchPacked(runId: string): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "LOCKED" || !draft.dispatch) {
      throw new ApiError(
        409,
        "INVALID_TRANSITION",
        "A batch can only be marked packed after cutoff locks it."
      );
    }
    draft.status = "PACKED";
    draft.dispatch.packedAtIso = new Date().toISOString();
  });
}

export async function markBatchArrived(runId: string): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    if (draft.status !== "PACKED" || !draft.dispatch) {
      throw new ApiError(
        409,
        "INVALID_TRANSITION",
        "Partner must mark the sealed batch packed before delivery marks arrival."
      );
    }
    draft.status = "ARRIVED";
    draft.dispatch.arrivedAtIso = new Date().toISOString();
    if (draft.simTimeMin < draft.settings.pickupStartMin) {
      draft.simTimeMin = draft.settings.pickupStartMin;
    }
  });
}

export async function redeemPickupCode(runId: string, rawCode: string): Promise<{ run: PlainRun; redeemedLabel: string }> {
  const code = rawCode.trim().toUpperCase();
  let redeemedLabel = "";

  const run = await mutateRunAtomic(runId, (draft) => {
    if (draft.status === "CANCELLED") {
      throw new ApiError(409, "BATCH_CANCELLED", "This drop was cancelled below threshold. No pickup codes are active.");
    }
    if (draft.status === "OPEN" || draft.status === "SIGNALING") {
      throw new ApiError(409, "TOO_EARLY", "Batch is not locked yet. Collection opens after arrival at pickup.");
    }
    if (draft.status === "LOCKED" || draft.status === "PACKED") {
      throw new ApiError(
        409,
        "NOT_ARRIVED",
        `Sealed batch has not arrived at ${draft.settings.pickupLabel} yet. Mark arrival first.`
      );
    }
    const target = draft.reservations.find((r) => r.pickupCode.toUpperCase() === code);
    if (!target) {
      throw new ApiError(404, "INVALID_CODE", `No active bowl found for code "${code}". Check and retry.`);
    }
    if (target.status === "COLLECTED") {
      throw new ApiError(409, "ALREADY_REDEEMED", `Code "${code}" was already redeemed. Each code works once.`);
    }
    if (target.status !== "ACTIVE") {
      throw new ApiError(409, "CODE_INACTIVE", `Reservation for code "${code}" is no longer active.`);
    }

    const now = new Date().toISOString();
    target.status = "COLLECTED";
    target.collectedAtIso = now;
    target.updatedAtIso = now;
    redeemedLabel = target.syntheticLabel;

    const remainingActive = draft.reservations.filter((r) => r.status === "ACTIVE").length;
    if (remainingActive === 0) {
      draft.status = "COMPLETED";
    }
  });

  return { run, redeemedLabel };
}

export async function submitFeedback(
  runId: string,
  actorId: string,
  wouldChooseAgain: boolean,
  note?: string
): Promise<PlainRun> {
  const run = await getRunById(runId);
  if (!run) {
    throw new ApiError(404, "RUN_NOT_FOUND", "Run not found.");
  }
  const myRes = run.reservations.find((r) => r.actorId === actorId);
  if (!myRes || myRes.status !== "COLLECTED") {
    throw new ApiError(
      409,
      "NOT_COLLECTED",
      "Collect your bowl first before answering the post-collection question."
    );
  }
  const record: FeedbackRecord = {
    feedbackId: `fb-${crypto.randomBytes(4).toString("hex")}`,
    runId,
    actorId,
    wouldChooseAgain,
    note: note?.trim().slice(0, 240) || undefined,
    createdAtIso: new Date().toISOString()
  };

  if (isMongoConnected()) {
    await FeedbackModel.findOneAndUpdate(
      { runId, actorId },
      {
        $set: { wouldChooseAgain: record.wouldChooseAgain, note: record.note },
        $setOnInsert: { feedbackId: record.feedbackId }
      },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } else {
    memoryFeedback.set(`${runId}:${actorId}`, record);
  }
  broadcastRunUpdated(runId, run.version, run.status);
  return run;
}

export async function updateRunSettings(
  runId: string,
  patch: {
    dinnerLabel?: string;
    pickupLabel?: string;
    walkEstimateLabel?: string;
    existingExtraLabel?: string;
    existingExtraPriceInr?: number | null;
    wholeReplacementPriceInr?: number;
    laukiName?: string;
    foodPriceInr?: number;
    dropFeeInr?: number;
    partnerPayoutInr?: number;
    fixedBatchCostInr?: number;
    portionGrams?: number;
    threshold?: number;
    signalOpenMin?: number;
    cutoffMin?: number;
    prepDeadlineMin?: number;
    pickupStartMin?: number;
    pickupEndMin?: number;
    restorePreset?: boolean;
  }
): Promise<PlainRun> {
  return mutateRunAtomic(runId, (draft) => {
    const next: DemoSettings = patch.restorePreset
      ? cloneOriginalPreset()
      : structuredClone(draft.settings);

    if (!patch.restorePreset) {
      if (patch.dinnerLabel !== undefined) next.dinnerLabel = patch.dinnerLabel;
      if (patch.pickupLabel !== undefined) next.pickupLabel = patch.pickupLabel;
      if (patch.walkEstimateLabel !== undefined) next.walkEstimateLabel = patch.walkEstimateLabel;
      if (patch.existingExtraLabel !== undefined) next.existingExtraLabel = patch.existingExtraLabel;
      if (patch.existingExtraPriceInr !== undefined) next.existingExtraPriceInr = patch.existingExtraPriceInr;
      if (patch.wholeReplacementPriceInr !== undefined) next.wholeReplacementPriceInr = patch.wholeReplacementPriceInr;
      if (patch.laukiName !== undefined) {
        const lauki = next.menuItems.find((i) => i.id === "lauki");
        if (lauki) lauki.name = patch.laukiName;
      }
      if (patch.foodPriceInr !== undefined) next.foodPriceInr = patch.foodPriceInr;
      if (patch.dropFeeInr !== undefined) next.dropFeeInr = patch.dropFeeInr;
      if (patch.partnerPayoutInr !== undefined) next.partnerPayoutInr = patch.partnerPayoutInr;
      if (patch.fixedBatchCostInr !== undefined) next.fixedBatchCostInr = patch.fixedBatchCostInr;
      if (patch.portionGrams !== undefined) next.portionGrams = patch.portionGrams;
      if (patch.threshold !== undefined) next.threshold = Math.min(patch.threshold, next.capacity);
      if (patch.signalOpenMin !== undefined) next.signalOpenMin = patch.signalOpenMin;
      if (patch.cutoffMin !== undefined) next.cutoffMin = patch.cutoffMin;
      if (patch.prepDeadlineMin !== undefined) next.prepDeadlineMin = patch.prepDeadlineMin;
      if (patch.pickupStartMin !== undefined) next.pickupStartMin = patch.pickupStartMin;
      if (patch.pickupEndMin !== undefined) next.pickupEndMin = patch.pickupEndMin;
    }

    const orderCheck = validateEventOrdering(next);
    if (!orderCheck.ok) {
      throw new ApiError(400, "INVALID_TIMING_ORDER", orderCheck.error);
    }

    draft.settings = next;
    if (draft.activeOffer) {
      draft.activeOffer.foodPriceInr = next.foodPriceInr;
      draft.activeOffer.dropFeeInr = next.dropFeeInr;
      draft.activeOffer.totalPriceInr = next.foodPriceInr + next.dropFeeInr;
      draft.activeOffer.portionGrams = next.portionGrams;
    }
    if (draft.dispatch) {
      draft.dispatch.pickupLabel = next.pickupLabel;
      draft.dispatch.portionGrams = next.portionGrams;
      draft.dispatch.prepDeadlineMin = next.prepDeadlineMin;
      draft.dispatch.pickupStartMin = next.pickupStartMin;
      draft.dispatch.pickupEndMin = next.pickupEndMin;
    }
    if (draft.status === "OPEN" || draft.status === "SIGNALING") {
      const serverPrice = next.foodPriceInr + next.dropFeeInr;
      for (const r of draft.reservations) {
        if (r.status === "ACTIVE") r.priceInr = serverPrice;
      }
      if (draft.simTimeMin >= next.cutoffMin) {
        draft.simTimeMin = next.cutoffMin - 1;
      }
    }
  });
}
