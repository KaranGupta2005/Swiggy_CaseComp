import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const SUB = path.join(ROOT, "FINAL_SUBMISSION");
const DOCS_04 = path.join(SUB, "04_Technical_Documentation");
const CHECK_06 = path.join(SUB, "06_Final_Checklist");
fs.mkdirSync(DOCS_04, { recursive: true });
fs.mkdirSync(CHECK_06, { recursive: true });

// Copy audit & AI implementation docs into 04_Technical_Documentation
for (const name of ["PROJECT_AUDIT.md", "AI_IMPLEMENTATION.md"]) {
  const src = path.join(ROOT, name);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(DOCS_04, name));
  }
}

// Create Submission_Links.txt
const links = [
  "KATORI AI — Competition Submission Links",
  "Institution: Delhi Technological University (DTU · Hostel dinner)",
  "Tagline: Complete your plate.",
  "",
  "1. Local Production Demo URL (verified):",
  "   http://127.0.0.1:3000/demo",
  "   Scan menu:   http://127.0.0.1:3000/scan",
  "   Marketplace: http://127.0.0.1:3000/marketplace",
  "   Campus Pulse:http://127.0.0.1:3000/pulse",
  "   /study test: http://127.0.0.1:3000/study (PRIVATE — never submit publicly)",
  "",
  "2. Cloud HTTPS Evaluator Preview URL:",
  "   PENDING USER AUTHENTICATION — Vercel CLI (58.9.0) installed locally; run `vercel login` to deploy free Hobby tier.",
  "",
  "3. Walkthrough Video Sharing URL (viewer-only):",
  "   PENDING UPLOAD — Upload FINAL_SUBMISSION/01_Submission/Katori_AI_Product_Demo.mp4 to Google Drive / Loom / unlisted link and test signed out.",
  "",
  "4. Official Competition Form (do NOT submit automatically):",
  "   https://tally.so/r/o9RLeO",
  "   Deadline: 22 Dec 2026, 11:59 pm IST"
].join("\n");
fs.writeFileSync(path.join(SUB, "01_Submission", "Submission_Links.txt"), links, "utf8");

// Create Submission_Checklist.md
const checklist = [
  "# Final Submission Checklist — Katori AI (DTU)",
  "",
  "- [x] Complete working full-stack prototype (Next.js, TypeScript, Express, MongoDB, Python FastAPI ML)",
  "- [x] Katori Vision (/scan) + local OCR fallback + labelled sample menu",
  "- [x] Taste DNA + Plate Intelligence + Budget Brain",
  "- [x] Reverse Marketplace (3 fictional kitchens, craving dedupe, offer comparison)",
  "- [x] Demand Radar + Batch Intelligence (real trained Scikit-learn models on synthetic data, honestly labelled)",
  "- [x] Campus Pulse (4 strictly separated provenance buckets)",
  "- [x] Signature 9 → 10 animation, kitchen ticket, Pickup A · Proposed, one-time code, cancellation at 9",
  "- [x] 17/17 unit tests + 16/16 MongoDB integration tests + 6/6 Playwright E2E tests PASSED",
  "- [x] 7-viewport responsive check (360×800 to 1920×1080) zero horizontal overflow",
  "- [x] 1920×1080 H.264 30fps MP4 demo video + SRT subtitles + voiceover script",
  "- [x] Editable 5-slide PPTX (with native chart & tables) + matching 5-page PDF",
  "- [x] Zero credentials, API keys, or raw /study data inside FINAL_SUBMISSION/",
  "- [ ] **User action:** Complete real DTU campus field interviews via `/study` (target n=12–20), run `npm run study:export`, and update Slide 1 (currently marked Research pending)",
  "- [ ] **User action:** Insert registered team name on Slide 1",
  "- [ ] **User action:** Authenticate Vercel (`vercel login`) + free MongoDB Atlas/Railway URI to publish private HTTPS evaluator preview",
  "- [ ] **User action:** Upload `Katori_AI_Product_Demo.mp4` to a viewer-only link, verify signed out, insert URL + QR code on Slide 5",
  "- [ ] **User action:** Optionally add `GEMINI_API_KEY` and Swiggy MCP localhost OAuth sign-in for live external integrations",
  "- [ ] **User action:** Confirm Student Rewards eligibility for all 2–4 team members and submit via official form before 22 Dec, 11:59 pm IST"
].join("\n");
fs.writeFileSync(path.join(CHECK_06, "Submission_Checklist.md"), checklist, "utf8");

// Create RELEASE_REPORT.md
const report = [
  "# Katori AI — Final Release Report",
  "",
  "Date: **2026-12-19 (IST)**",
  "Institution: **Delhi Technological University**",
  "Status: **Local production prototype & full submission package COMPLETE (draft pending real DTU field research, cloud auth & video upload URL)**",
  "",
  "## Key Deliverables Built",
  "- `FINAL_SUBMISSION/01_Submission/Katori_AI_Business_Case.pdf` — exact 5-page 16:9 consulting deck",
  "- `FINAL_SUBMISSION/01_Submission/Katori_AI_Product_Demo.mp4` — 1920×1080 30fps H.264 MP4 walkthrough with burned-in scene titles & captions",
  "- `FINAL_SUBMISSION/02_Editable_Files/Katori_AI_Business_Case.pptx` — fully editable 5-slide PPTX with native editable contribution chart & tables",
  "- `FINAL_SUBMISSION/02_Editable_Files/Katori_AI_Voiceover.txt` — timestamped 9-scene Indian-English narration script",
  "- `FINAL_SUBMISSION/02_Editable_Files/Katori_AI_Subtitles.srt` — synchronized SRT captions",
  "- `FINAL_SUBMISSION/03_Product_Screenshots/` — all 9 named high-res clean screenshots",
  "- `FINAL_SUBMISSION/04_Technical_Documentation/` — `PROJECT_AUDIT.md`, `AI_IMPLEMENTATION.md`, `DEPLOYMENT.md`, `TEST_RESULTS.md`, `RELEASE_REPORT.md`",
  "- `FINAL_SUBMISSION/05_Business_Research/` — `Anonymised_Research_Summary.md`, `Financial_Assumptions.md`, `Pilot_Plan.md`",
  "- `FINAL_SUBMISSION/06_Final_Checklist/Submission_Checklist.md`",
  "",
  "## Honest Blockers Requiring User Input",
  "1. **Cloud HTTPS deployment:** `vercel` CLI installed; awaits user login (`vercel login`). No paid services activated.",
  "2. **Genuine DTU research:** Zero interviews recorded yet; Slide 1 honestly marked **Research pending**.",
  "3. **Live Gemini / Swiggy MCP keys:** Gracefully fall back to local Tesseract OCR, sample menu, and clearly labelled offline Swiggy MCP state.",
  "4. **Video hosting URL & QR code:** Upload MP4 privately, then insert the viewer-only URL & QR code on Slide 5."
].join("\n");
fs.writeFileSync(path.join(DOCS_04, "RELEASE_REPORT.md"), report, "utf8");

// Create ZIP archive of FINAL_SUBMISSION/ cleanly via Python zipfile
const zipPath = path.join(ROOT, "Katori_AI_Final_Submission.zip");
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
const pyZip = spawnSync(
  "python",
  [
    "-c",
    `import os, zipfile; sub = r'${SUB}'; out = r'${zipPath}'; z = zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED); [z.write(os.path.join(r, f), os.path.relpath(os.path.join(r, f), sub)) for r, _, fs in os.walk(sub) for f in fs]; z.close(); print('ZIP_OK')`
  ],
  { stdio: "inherit" }
);
if (pyZip.status === 0 && fs.existsSync(zipPath)) {
  const sizeMb = (fs.statSync(zipPath).size / (1024 * 1024)).toFixed(2);
  console.log(`Created ZIP archive: ${zipPath} (${sizeMb} MB)`);
} else {
  console.warn("ZIP archive step returned non-zero status:", pyZip.status);
}

