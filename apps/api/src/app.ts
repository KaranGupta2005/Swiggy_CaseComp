import crypto from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import {
  AdvanceClockInputSchema,
  FeedbackInputSchema,
  PublishOfferInputSchema,
  RedeemCodeInputSchema,
  ScenarioSchema,
  SettingsUpdateSchema,
  SignalInputSchema,
  StudySubmissionSchema
} from "@katori/shared";
import {
  CURRENT_STUDY_VERSION,
  DEMO_COOKIE_NAME,
  STUDY_COOKIE_NAME
} from "./config.js";
import { getDbStatus, isMongoConnected } from "./db.js";
import {
  completeMcpOAuth,
  disconnectMcp,
  findMatchingDishes,
  getMcpAuditTrail,
  getMcpStatus,
  startMcpOAuth
} from "./mcp/swiggyMcp.js";
import { StudyResponseModel } from "./models.js";
import { createAiRouter } from "./routes/aiRoutes.js";
import {
  ApiError,
  advanceClock,
  createRun,
  getLatestOrDefaultRun,
  getRunById,
  markBatchArrived,
  markBatchPacked,
  populateDemoDemand,
  publishOffer,
  redeemPickupCode,
  reserveSeat,
  submitFeedback,
  submitSignal,
  subscribeToRun,
  toRunView,
  updateRunSettings,
  withdrawSeat
} from "./services/runService.js";

// In-memory study fallback ONLY when Mongo is completely unavailable
const memoryStudyResponses = new Map<string, Record<string, unknown>>();

function getOrMintCookie(req: Request, res: Response, name: string): string {
  const existing = req.cookies?.[name];
  if (typeof existing === "string" && /^[a-f0-9-]{16,64}$/i.test(existing)) {
    return existing;
  }
  const fresh = crypto.randomBytes(16).toString("hex");
  res.cookie(name, fresh, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  return fresh;
}

function setNoStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  next();
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // needed behind Render / Vercel reverse proxies

  // CORS — allow the Next.js frontend origin in production
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin as string | undefined;
    if (origin && (allowedOrigins.includes(origin) || allowedOrigins.includes("*"))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    }
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser());

  // Health & status
  app.get("/api/health", setNoStore, (_req, res) => {
    const db = getDbStatus();
    const mcp = getMcpStatus();
    res.json({
      ok: true,
      service: "katori-api",
      storage: db,
      mcp
    });
  });

  // Get current run (either by runId query param or latest)
  app.get("/api/runs/current", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const requestedId = typeof req.query.runId === "string" ? req.query.runId.trim() : "";
      let run = requestedId ? await getRunById(requestedId) : null;
      if (!run) {
        run = await getLatestOrDefaultRun();
      }
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Create a fresh isolated scenario run (never drops existing runs or study records)
  app.post("/api/runs/scenarios", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const scenario = ScenarioSchema.parse(req.body?.scenario ?? "quick_demo");
      const preserveSettings = Boolean(req.body?.preserveSettings);
      let customSettings;
      if (preserveSettings && typeof req.body?.fromRunId === "string") {
        const prev = await getRunById(req.body.fromRunId);
        if (prev) customSettings = prev.settings;
      }
      const run = await createRun(scenario, customSettings);
      res.status(201).json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Get specific run
  app.get("/api/runs/:runId", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const run = await getRunById(req.params.runId);
      if (!run) throw new ApiError(404, "RUN_NOT_FOUND", "Scenario run not found.");
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Real-time SSE stream for instant sync across open views (< 2s)
  app.get("/api/runs/:runId/stream", async (req, res) => {
    const { runId } = req.params;
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ runId, ts: Date.now() })}\n\n`);
    const unsubscribe = subscribeToRun(runId, res);
    const keepAlive = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        // handled on close
      }
    }, 15000);

    req.on("close", () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // Student submits anonymous empty-bowl signal
  app.post("/api/runs/:runId/signals", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = SignalInputSchema.parse(req.body);
      const run = await submitSignal(req.params.runId, actorId, parsed.compartment, parsed.preference);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Partner publishes tonight's offer (always starts at 0 reservations)
  app.post("/api/runs/:runId/publish", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = PublishOfferInputSchema.parse(req.body);
      const run = await publishOffer(req.params.runId, parsed);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Labelled rehearsal control: populate 9 unique synthetic reservations (idempotent)
  app.post("/api/runs/:runId/simulate-demand", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const count = typeof req.body?.count === "number" ? req.body.count : 9;
      const run = await populateDemoDemand(req.params.runId, count);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Student reserves one bowl (idempotent per actor)
  app.post("/api/runs/:runId/reservations", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const run = await reserveSeat(req.params.runId, actorId);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Student withdraws before cutoff
  app.post("/api/runs/:runId/withdraw", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const run = await withdrawSeat(req.params.runId, actorId);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Simulated IST clock control
  app.post("/api/runs/:runId/clock", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = AdvanceClockInputSchema.parse(req.body);
      const run = await advanceClock(req.params.runId, parsed.targetMin);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Partner marks sealed batch packed
  app.post("/api/runs/:runId/pack", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const run = await markBatchPacked(req.params.runId);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Delivery marks sealed batch arrived at Pickup A · Proposed
  app.post("/api/runs/:runId/arrive", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const run = await markBatchArrived(req.params.runId);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Counter redeems a student's unique pickup code exactly once
  app.post("/api/runs/:runId/redeem", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = RedeemCodeInputSchema.parse(req.body);
      const { run, redeemedLabel } = await redeemPickupCode(req.params.runId, parsed.pickupCode);
      const view = await toRunView(run, actorId);
      res.json({ ...view, redeemedLabel });
    } catch (err) {
      next(err);
    }
  });

  // Post-collection feedback (saved separately in feedback collection)
  app.post("/api/runs/:runId/feedback", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = FeedbackInputSchema.parse(req.body);
      const run = await submitFeedback(req.params.runId, actorId, parsed.wouldChooseAgain, parsed.note);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // Editable local demo settings (preserves event ordering and keeps receipt/tray/API consistent)
  app.patch("/api/runs/:runId/settings", setNoStore, async (req, res, next) => {
    try {
      const actorId = getOrMintCookie(req, res, DEMO_COOKIE_NAME);
      const parsed = SettingsUpdateSchema.parse(req.body);
      const run = await updateRunSettings(req.params.runId, parsed);
      res.json(await toRunView(run, actorId));
    } catch (err) {
      next(err);
    }
  });

  // --- Optional Read-Only Swiggy Food MCP endpoints ---
  app.get("/api/mcp/status", setNoStore, async (_req, res) => {
    res.json({ ...getMcpStatus(), audit: await getMcpAuditTrail() });
  });

  app.get("/api/mcp/search", setNoStore, async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q : "paneer masala";
      const result = await findMatchingDishes(query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/mcp/auth/start", setNoStore, async (_req, res, next) => {
    try {
      const result = await startMcpOAuth();
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/mcp/auth/callback", setNoStore, async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    if (!code || !state) {
      res.status(400).send("Missing OAuth code or state.");
      return;
    }
    const result = await completeMcpOAuth(code, state);
    if (!result.ok) {
      res.status(400).send(`OAuth error: ${result.error}`);
      return;
    }
    res.redirect("/demo?mcp=connected");
  });

  app.post("/api/mcp/disconnect", setNoStore, (_req, res) => {
    disconnectMcp();
    res.json(getMcpStatus());
  });

  // --- Anonymous /study Research Endpoints (Strictly Isolated — NO public export route!) ---
  app.get("/api/study/config", setNoStore, async (_req, res, next) => {
    try {
      const run = await getLatestOrDefaultRun();
      const s = run.settings;
      res.json({
        studyVersion: CURRENT_STUDY_VERSION,
        institutionFirstMention: s.institutionFirstMention,
        institutionShort: s.institutionShort,
        dinnerLabel: s.dinnerLabel,
        pickupLabel: s.pickupLabel,
        pickupNote: s.pickupNote,
        walkEstimateLabel: s.walkEstimateLabel,
        outsideFoodPermissionNote: s.outsideFoodPermissionNote,
        existingExtraLabel: s.existingExtraLabel,
        existingExtraPriceInr: s.existingExtraPriceInr,
        wholeReplacementPriceInr: s.wholeReplacementPriceInr,
        menuItems: s.menuItems,
        foodPriceInr: s.foodPriceInr,
        dropFeeInr: s.dropFeeInr,
        totalPriceInr: s.foodPriceInr + s.dropFeeInr,
        portionGrams: s.portionGrams,
        threshold: s.threshold,
        cutoffMin: s.cutoffMin,
        pickupStartMin: s.pickupStartMin,
        pickupEndMin: s.pickupEndMin,
        isIllustrative: s.isIllustrative
      });
    } catch (err) {
      next(err);
    }
  });

  // Explicit next-participant session reset for one-device campus testing
  app.post("/api/study/session/reset", setNoStore, (_req, res) => {
    const freshToken = crypto.randomBytes(16).toString("hex");
    res.cookie(STUDY_COOKIE_NAME, freshToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60 * 1000
    });
    res.json({ ok: true, reset: true });
  });

  // Submit anonymous study response — consent refusal saves NOTHING!
  app.post("/api/study/responses", setNoStore, async (req, res, next) => {
    try {
      const parsed = StudySubmissionSchema.parse(req.body);
      if (!parsed.consentGiven) {
        // Explicit binding rule: consent refusal MUST save nothing.
        res.json({ saved: false, reason: "consent_declined" });
        return;
      }

      const sessionToken = getOrMintCookie(req, res, STUDY_COOKIE_NAME);

      if (isMongoConnected()) {
        const existing = await StudyResponseModel.findOne({ sessionToken }).lean();
        if (existing) {
          // Deduplicate double taps — one response per session
          res.json({
            saved: true,
            deduplicated: true,
            responseId: (existing as unknown as { responseId: string }).responseId
          });
          return;
        }
        const responseId = `study-${crypto.randomBytes(5).toString("hex")}`;
        await StudyResponseModel.create({
          responseId,
          sessionToken,
          ...parsed,
          q2ExtraSpendInr: parsed.q2ExtraSpendInr ?? null
        });
        res.status(201).json({ saved: true, deduplicated: false, responseId });
        return;
      }

      // Fallback in-memory study storage (clearly labelled)
      const existingMem = memoryStudyResponses.get(sessionToken);
      if (existingMem) {
        res.json({
          saved: true,
          deduplicated: true,
          responseId: existingMem.responseId,
          storage: "in_memory_fallback"
        });
        return;
      }
      const responseId = `study-${crypto.randomBytes(5).toString("hex")}`;
      memoryStudyResponses.set(sessionToken, {
        responseId,
        sessionToken,
        ...parsed,
        createdAt: new Date().toISOString()
      });
      res.status(201).json({
        saved: true,
        deduplicated: false,
        responseId,
        storage: "in_memory_fallback"
      });
    } catch (err) {
      next(err);
    }
  });

  // --- KATORI AI modular endpoints ---
  app.use("/api/ai", createAiRouter());

  // 404 for unknown API paths
  app.use("/api/*", (_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "API endpoint not found." } });
  });

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err && typeof err === "object" && "name" in err && err.name === "ZodError") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request payload. Please check the values and retry."
        }
      });
      return;
    }
    console.error("[katori-api]", err);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Something went wrong on the local server. Please retry."
      }
    });
  });

  return app;
}
