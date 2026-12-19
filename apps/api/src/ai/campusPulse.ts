import { isMongoConnected } from "../db.js";
import { RunModel, StudyResponseModel } from "../models.js";
import { MenuScanAuditModel } from "../aiModels.js";
import { getMarketplaceSnapshot } from "./reverseMarketplace.js";
import { getMlServiceHealth, predictDemand } from "./mlClient.js";

/**
 * Campus Pulse aggregate partner intelligence.
 * Strictly separates:
 *  - Actual application events
 *  - Simulated demonstration events
 *  - Experimental ML predictions
 *  - Genuine campus research count (NEVER exposes raw rows or PII!)
 */
export async function getCampusPulseSnapshot(actorId: string) {
  const [marketplace, mlHealth, forecast] = await Promise.all([
    getMarketplaceSnapshot(actorId),
    getMlServiceHealth(),
    predictDemand({
      dayOfWeek: 2, // Wednesday
      mealType: "dinner",
      menuQualityScore: 2, // light lauki sabzi
      dishCategory: "paneer",
      priceInr: 49,
      minutesBeforeCutoff: 15,
      hostelActiveStudents: 140,
      isExamPeriod: false,
      prevComparableDemand: 11
    })
  ]);

  let totalRuns = 0;
  let lockedBatches = 0;
  let cancelledBatches = 0;
  let actualStudyCount = 0;
  let menuScansCount = 0;

  if (isMongoConnected()) {
    [totalRuns, lockedBatches, cancelledBatches, actualStudyCount, menuScansCount] = await Promise.all([
      RunModel.countDocuments({}),
      RunModel.countDocuments({ status: { $in: ["LOCKED", "PACKED", "ARRIVED", "COMPLETED"] } }),
      RunModel.countDocuments({ status: "CANCELLED" }),
      StudyResponseModel.countDocuments({ consentGiven: true }),
      MenuScanAuditModel.countDocuments({})
    ]);
  }

  return {
    generatedAtIso: new Date().toISOString(),
    categories: {
      actualAppEvents: {
        label: "Actual local app events",
        menuScansCompleted: menuScansCount,
        realMarketplaceSignals: marketplace.totalRealSignals
      },
      simulatedDemoEvents: {
        label: "Simulated demo events (rehearsal)",
        totalScenarioRuns: totalRuns,
        lockedBatches,
        cancelledBatches,
        seededCravingSignals: marketplace.totalSeededSignals,
        activeMarketplaceOffers: marketplace.offers.length,
        confirmedDemoParticipants: marketplace.offers.reduce((sum, o) => sum + o.confirmedCount, 0)
      },
      experimentalForecast: {
        label: "Experimental ML forecast (simulated training data)",
        mlServiceOnline: mlHealth.online,
        demandForecast: forecast,
        modelMetrics: mlHealth.metrics || null
      },
      campusResearch: {
        label: "Genuine anonymous /study sessions (count only)",
        consentingResponses: actualStudyCount,
        note: "Raw research records are strictly isolated and never exposed via public routes."
      }
    },
    topRequestedDishes: marketplace.aggregates.slice(0, 6),
    activeBatches: marketplace.offers.map((o) => ({
      offerId: o.offerId,
      dishName: o.dishName,
      partnerName: o.partnerName,
      confirmed: o.confirmedCount,
      minBatch: o.minBatch,
      pickupWindow: o.pickupWindow,
      status: o.status,
      isSimulated: true
    })),
    demandByMealSlot: [
      { slot: "Breakfast", requests: 2, source: "simulated" },
      { slot: "Lunch", requests: 5, source: "simulated" },
      { slot: "Evening snacks", requests: 4, source: "simulated" },
      { slot: "Dinner", requests: Math.max(6, marketplace.totalSeededSignals + marketplace.totalRealSignals), source: "mixed_labelled" }
    ]
  };
}

