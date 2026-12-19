import crypto from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import {
  CravingSignalInputSchema,
  PartnerOfferCreateSchema,
  RecommendationRequestSchema,
  TasteProfileInputSchema,
  type TasteProfile
} from "@katori/shared";
import { DEMO_COOKIE_NAME } from "../config.js";
import { isMongoConnected } from "../db.js";
import { TasteProfileModel } from "../aiModels.js";
import {
  ALLOWED_MENU_MIMES,
  MAX_UPLOAD_BYTES,
  getSampleMenuResponse,
  getVisionStatus,
  scanUploadedMenu
} from "../ai/menuVision.js";
import { recommendSides } from "../ai/tasteEngine.js";
import { optimizeForBudget } from "../ai/budgetBrain.js";
import {
  addCravingSignal,
  createPartnerOffer,
  getMarketplaceSnapshot,
  reserveMarketplaceOffer
} from "../ai/reverseMarketplace.js";
import { getMlServiceHealth, predictBatchLikelihood, predictDemand } from "../ai/mlClient.js";
import { getCampusPulseSnapshot } from "../ai/campusPulse.js";
import { getVisionStatus as _check } from "../ai/menuVision.js";

void _check;

// In-memory fallback for Taste Profiles if Mongo is offline
const memProfiles = new Map<string, TasteProfile>();

function actorFromReq(req: Request, res: Response): string {
  const existing = req.cookies?.[DEMO_COOKIE_NAME];
  if (typeof existing === "string" && /^[a-f0-9-]{16,64}$/i.test(existing)) {
    return existing;
  }
  const fresh = crypto.randomBytes(16).toString("hex");
  res.cookie(DEMO_COOKIE_NAME, fresh, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  return fresh;
}

const DEFAULT_PROFILE: TasteProfile = {
  dietary: "veg",
  cuisines: ["north_indian", "home_style"],
  spiceTolerance: 3,
  textures: ["gravy", "creamy"],
  favouriteDishes: [],
  dislikedIngredients: [],
  exclusions: [],
  maxBudgetInr: 60,
  onboardingSkipped: true
};

async function loadProfile(actorId: string): Promise<TasteProfile> {
  if (isMongoConnected()) {
    const doc = await TasteProfileModel.findOne({ actorId }).lean();
    if (doc) {
      const d = doc as unknown as Record<string, unknown>;
      return {
        actorId,
        dietary: (d.dietary as TasteProfile["dietary"]) || "veg",
        cuisines: (d.cuisines as TasteProfile["cuisines"]) || ["north_indian", "home_style"],
        spiceTolerance: Number(d.spiceTolerance ?? 3),
        textures: (d.textures as TasteProfile["textures"]) || ["gravy", "creamy"],
        favouriteDishes: (d.favouriteDishes as string[]) || [],
        dislikedIngredients: (d.dislikedIngredients as string[]) || [],
        exclusions: (d.exclusions as string[]) || [],
        maxBudgetInr: Number(d.maxBudgetInr ?? 60),
        onboardingSkipped: Boolean(d.onboardingSkipped),
        updatedAtIso: d.updatedAt instanceof Date ? d.updatedAt.toISOString() : undefined
      };
    }
  }
  return memProfiles.get(actorId) ?? { ...DEFAULT_PROFILE, actorId };
}

// Memory-only multer storage — original uploaded menu images are NEVER written to disk!
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MENU_MIMES.has(file.mimetype)) {
      cb(new Error(`Unsupported file type "${file.mimetype}". Upload JPG, PNG, WebP, or PDF.`));
      return;
    }
    cb(null, true);
  }
});

// Simple SSE channel for live Reverse Marketplace sync
const marketSubscribers = new Set<Response>();
function broadcastMarketUpdate(event: string) {
  const payload = JSON.stringify({ event, ts: Date.now() });
  for (const res of marketSubscribers) {
    try {
      res.write(`event: market_updated\ndata: ${payload}\n\n`);
    } catch {
      // disconnected
    }
  }
}

export function createAiRouter() {
  const router = express.Router();

  const noStore = (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    next();
  };

  // --- AI Status overview ---
  router.get("/status", noStore, async (_req, res) => {
    const [vision, ml] = await Promise.all([getVisionStatus(), getMlServiceHealth()]);
    res.json({
      vision,
      ml,
      tasteEngine: { method: "content_based_cosine_similarity", deterministic: true },
      budgetBrain: { deterministic: true, enforcesHardCap: true }
    });
  });

  // --- Phase 2: Katori Vision ("Scan your mess menu") ---
  router.get("/vision/sample", noStore, async (_req, res, next) => {
    try {
      res.json(await getSampleMenuResponse());
    } catch (err) {
      next(err);
    }
  });

  router.post("/vision/scan", noStore, (req, res) => {
    upload.single("menuFile")(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        const msg = uploadErr instanceof Error ? uploadErr.message : "Invalid file upload.";
        res.status(400).json({ error: { code: "UPLOAD_ERROR", message: msg } });
        return;
      }
      if (!req.file) {
        res.status(400).json({
          error: { code: "FILE_MISSING", message: "Please attach a menu photo, screenshot, or PDF." }
        });
        return;
      }
      try {
        const result = await scanUploadedMenu(req.file.buffer, req.file.mimetype);
        res.json(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to extract menu.";
        res.status(422).json({ error: { code: "EXTRACTION_FAILED", message: msg } });
      }
    });
  });

  // --- Phase 3: Taste DNA profile ---
  router.get("/taste-profile", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      res.json(await loadProfile(actorId));
    } catch (err) {
      next(err);
    }
  });

  router.put("/taste-profile", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const parsed = TasteProfileInputSchema.parse(req.body);
      if (isMongoConnected()) {
        await TasteProfileModel.findOneAndUpdate(
          { actorId },
          { $set: parsed },
          { upsert: true, setDefaultsOnInsert: true }
        );
      } else {
        memProfiles.set(actorId, { ...parsed, actorId, updatedAtIso: new Date().toISOString() });
      }
      res.json(await loadProfile(actorId));
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 4: Plate Intelligence + Content-based Recommendations ---
  router.post("/recommendations", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const parsed = RecommendationRequestSchema.parse(req.body);
      const profile = await loadProfile(actorId);
      const result = recommendSides({
        existingDishes: parsed.existingDishes,
        dislikedDish: parsed.dislikedDish,
        profile,
        budgetInr: parsed.budgetInr
      });
      res.json({ ...result, profileUsed: { dietary: profile.dietary, spiceTolerance: profile.spiceTolerance, maxBudgetInr: parsed.budgetInr ?? profile.maxBudgetInr } });
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 8: Budget Brain constrained optimiser ---
  router.post("/budget-optimize", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const profile = await loadProfile(actorId);
      const budget = Math.max(0, Math.min(500, Math.round(Number(req.body?.budgetInr ?? profile.maxBudgetInr))));
      const existingDishes = Array.isArray(req.body?.existingDishes)
        ? req.body.existingDishes.map(String).slice(0, 12)
        : ["Steamed rice", "2 rotis", "Yellow dal", "Lauki sabzi"];
      const dislikedDish = typeof req.body?.dislikedDish === "string" ? req.body.dislikedDish : "Lauki sabzi";

      res.json(
        optimizeForBudget({
          hardBudgetInr: budget,
          existingDishes,
          dislikedDish,
          profile
        })
      );
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 5: Reverse Marketplace ---
  router.get("/marketplace/stream", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    marketSubscribers.add(res);
    const keepAlive = setInterval(() => {
      try { res.write(`: hb ${Date.now()}\n\n`); } catch {}
    }, 15000);
    req.on("close", () => {
      clearInterval(keepAlive);
      marketSubscribers.delete(res);
    });
  });

  router.get("/marketplace", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      res.json(await getMarketplaceSnapshot(actorId));
    } catch (err) {
      next(err);
    }
  });

  router.post("/marketplace/cravings", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const parsed = CravingSignalInputSchema.parse(req.body);
      const result = await addCravingSignal(actorId, parsed);
      broadcastMarketUpdate("craving_added");
      const snapshot = await getMarketplaceSnapshot(actorId);
      res.status(result.deduplicated ? 200 : 201).json({ ...result, snapshot });
    } catch (err) {
      next(err);
    }
  });

  router.post("/marketplace/offers", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const parsed = PartnerOfferCreateSchema.parse(req.body);
      const offer = await createPartnerOffer(parsed);
      broadcastMarketUpdate("offer_published");
      const snapshot = await getMarketplaceSnapshot(actorId);
      res.status(201).json({ offer, snapshot });
    } catch (err) {
      next(err);
    }
  });

  router.post("/marketplace/offers/:offerId/reserve", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      const result = await reserveMarketplaceOffer(req.params.offerId, actorId);
      if (!result.ok) {
        res.status(409).json({ error: { code: "OFFER_ERROR", message: result.error } });
        return;
      }
      broadcastMarketUpdate("offer_reserved");
      const snapshot = await getMarketplaceSnapshot(actorId);
      res.json({ offer: result.offer, snapshot });
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 6 & 7: Demand Radar + Batch Intelligence ---
  router.post("/ml/demand", noStore, async (req, res, next) => {
    try {
      const b = req.body || {};
      const forecast = await predictDemand({
        dayOfWeek: Number(b.dayOfWeek ?? 2),
        mealType: b.mealType === "lunch" ? "lunch" : "dinner",
        menuQualityScore: Number(b.menuQualityScore ?? 2),
        dishCategory: String(b.dishCategory || "paneer"),
        priceInr: Number(b.priceInr ?? 49),
        minutesBeforeCutoff: Number(b.minutesBeforeCutoff ?? 15),
        hostelActiveStudents: Number(b.hostelActiveStudents ?? 140),
        isExamPeriod: Boolean(b.isExamPeriod),
        prevComparableDemand: Number(b.prevComparableDemand ?? 11)
      });
      res.json(forecast);
    } catch (err) {
      next(err);
    }
  });

  router.post("/ml/batch", noStore, async (req, res, next) => {
    try {
      const b = req.body || {};
      const prediction = await predictBatchLikelihood({
        currentReservations: Number(b.currentReservations ?? 9),
        requiredReservations: Number(b.requiredReservations ?? 10),
        minutesRemaining: Number(b.minutesRemaining ?? 1),
        recentVelocityPer5Min: Number(b.recentVelocityPer5Min ?? 1.4),
        dishCategory: String(b.dishCategory || "paneer"),
        priceInr: Number(b.priceInr ?? 49),
        prevComparableSuccessRate: Number(b.prevComparableSuccessRate ?? 0.65)
      });
      res.json(prediction);
    } catch (err) {
      next(err);
    }
  });

  // --- Phase 9: Campus Pulse ---
  router.get("/campus-pulse", noStore, async (req, res, next) => {
    try {
      const actorId = actorFromReq(req, res);
      res.json(await getCampusPulseSnapshot(actorId));
    } catch (err) {
      next(err);
    }
  });

  return router;
}

