import fs from "node:fs";
import path from "node:path";
import { toCsvRow } from "@katori/shared";
import { REPO_ROOT } from "../config.js";
import { connectDatabase, disconnectDatabase } from "../db.js";
import { StudyResponseModel } from "../models.js";

/**
 * Researcher-only local CLI export for anonymous DTU study sessions.
 * NEVER exposed as a public HTTP endpoint.
 * Writes CSV into gitignored exports/ directory with spreadsheet-safe cell escaping.
 */
async function exportStudy() {
  const status = await connectDatabase();
  if (status.engine === "in_memory_fallback") {
    console.error("Cannot export: MongoDB is not reachable.", status.blocker);
    process.exit(1);
  }

  const rows = await StudyResponseModel.find().sort({ createdAt: 1 }).lean();
  const outDir = path.join(REPO_ROOT, "exports");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outPath = path.join(outDir, `katori-study-${stamp}.study.csv`);

  const header = [
    "response_id",
    "study_version",
    "created_at_iso",
    "option_order",
    "q1_last_left",
    "q1_ate_instead",
    "q2_last7_attended",
    "q2_times_left",
    "q2_extra_spend_inr",
    "q2_extra_where",
    "q3_existing_extra",
    "q3_wait_time",
    "q4_requested_change",
    "chosen_option",
    "completed_demo_reservation",
    "abandoned_review",
    "pickup_objection"
  ];

  const lines = [toCsvRow(header)];
  const versionCounts = new Map<string, number>();
  const choiceCounts = new Map<string, number>();
  let skippedQ1 = 0;
  let skippedQ4 = 0;
  let confirmedCount = 0;
  let abandonedCount = 0;
  let recalledLeftCount = 0;

  for (const doc of rows) {
    const d = doc as unknown as Record<string, unknown>;
    const version = String(d.studyVersion || "unknown");
    versionCounts.set(version, (versionCounts.get(version) || 0) + 1);
    const choice = String(d.chosenOption || "skipped");
    choiceCounts.set(choice, (choiceCounts.get(choice) || 0) + 1);

    const q1 = String(d.q1LastLeft || "").trim().toLowerCase();
    if (!q1 || q1 === "skipped") skippedQ1++;
    if (q1 && !["skipped", "nothing", "nothing left", "don't remember"].includes(q1)) {
      recalledLeftCount++;
    }
    const q4 = String(d.q4RequestedChange || "").trim().toLowerCase();
    if (!q4 || q4 === "skipped") skippedQ4++;
    if (d.completedDemoReservation) confirmedCount++;
    if (d.abandonedReview) abandonedCount++;

    lines.push(
      toCsvRow([
        String(d.responseId || ""),
        version,
        d.createdAt instanceof Date ? d.createdAt.toISOString() : String(d.createdAt || ""),
        Array.isArray(d.optionOrder) ? d.optionOrder.join("|") : "",
        String(d.q1LastLeft ?? ""),
        String(d.q1AteInstead ?? ""),
        String(d.q2Last7Attended ?? ""),
        String(d.q2TimesLeft ?? ""),
        d.q2ExtraSpendInr === null || d.q2ExtraSpendInr === undefined ? "" : Number(d.q2ExtraSpendInr),
        String(d.q2ExtraWhere ?? ""),
        String(d.q3ExistingExtra ?? ""),
        String(d.q3WaitTime ?? ""),
        String(d.q4RequestedChange ?? ""),
        choice,
        Boolean(d.completedDemoReservation),
        Boolean(d.abandonedReview),
        String(d.pickupObjection ?? "")
      ])
    );
  }

  fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");

  console.log("=== Katori DTU Anonymous Study Export (Private Local File) ===");
  console.log(`Total consenting sessions (n): ${rows.length}`);
  console.log(`CSV written (gitignored): ${outPath}`);
  console.log(`Recalled leaving a component: ${recalledLeftCount} / ${rows.length}`);
  console.log(`Confirmed demo reservation: ${confirmedCount} / ${rows.length}`);
  console.log(`Abandoned reservation review: ${abandonedCount} / ${rows.length}`);
  console.log(`Skipped Q1: ${skippedQ1} / ${rows.length} | Skipped Q4: ${skippedQ4} / ${rows.length}`);
  console.log("By study version:", Object.fromEntries(versionCounts));
  console.log("By chosen option:", Object.fromEntries(choiceCounts));
  console.log("");
  console.log("To permanently delete all local study records after finishing:");
  console.log("  npm run study:clear -- --confirm-delete-all-study-responses");

  await disconnectDatabase(false);
}

exportStudy().catch(async (err) => {
  console.error("Export failed:", err);
  await disconnectDatabase(false);
  process.exit(1);
});

