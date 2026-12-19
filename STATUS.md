# Katori AI · Delhi Technological University — Final Release Status

Last updated: **2026-12-19 11:24 IST**  
Tagline: **Complete your plate.**

## Complete Release Summary
All independently executable release phases are **COMPLETE & VERIFIED**:

### 1. Application & AI/ML Architecture
- [x] **Core preserved & polished:** Next.js App Router + TypeScript, Express.js + TypeScript, MongoDB/Mongoose (`v8.0.10` persistent WiredTiger at `127.0.0.1:27019`), self-hosted `Plus Jakarta Sans` + `JetBrains Mono`, upgraded bespoke SVG stainless-steel thali & 10-bowl strip
- [x] **Katori Vision (`/scan`):** `@google/genai` (`gemini-2.5-flash`) strict JSON schema extraction + RAM-only `multer` upload + **local Tesseract.js OCR fallback** + labelled sample menu + manual edit gate → interactive thali handoff
- [x] **Taste DNA & Plate Intelligence:** MongoDB `taste_profiles`, content-based **cosine similarity**, hard veg/exclusion/dislike/budget filters before scoring, Indian pairing rules, allergen uncertainty warnings, “Why this?” explanations
- [x] **Budget Brain:** Hard total caps (`₹30`, `₹50`, `₹75`, `₹100`, custom incl. ₹5 drop fee), same-kitchen shared-drop combos, honest non-pressuring `₹0 extra` empty state
- [x] **Reverse Marketplace (`/marketplace`):** Anonymous craving aggregation, semantic grouping, duplicate prevention, **3 fictional local kitchens**, competing offer comparison with recommended-first sorting, explicit student confirmation, SSE live sync
- [x] **Demand Radar & Batch Intelligence (`services/ml/`):** Real Python FastAPI + Scikit-learn models trained on reproducible **synthetic** datasets (`time_aware_60_20_20` split):
  - `GradientBoostingRegressor` test MAE **`1.799`**, RMSE **`2.171`** (vs Historical Average baseline MAE `3.088`)
  - `RandomForestClassifier` test Brier **`0.0875`**, precision **`0.887`**, recall **`0.734`**, F1 **`0.803`** (vs LogisticRegression Brier `0.0993`)
  - Verified live Python inference + clean transparent Node heuristic fallback when ML service is offline
- [x] **Campus Pulse (`/pulse`):** Strictly separates actual app events, simulated demo events, experimental synthetic ML forecasts, and real `/study` response counts
- [x] **Swiggy Food MCP:** Official read-only OAuth 2.1 PKCE client (`search_restaurants`, `get_restaurant_menu`, `search_menu` allowlisted); unsigned locally → honest `Sample menu · MCP disconnected` fallback
- [x] **Anonymous Campus Study (`/study`):** Isolated `study_responses`, consent gate (refusal saves 0), 4 neutral Section 03 Qs, rotated choices, separate confirm tap, researcher-only CSV export (`npm run study:export`)

### 2. Verification Results (Actual Runs)
- `npm run typecheck`: **PASSED** (`@katori/shared`, `@katori/api`, `@katori/web`)
- `npm run build`: **PASSED** (`/`, `/demo`, `/scan`, `/marketplace`, `/pulse`, `/study`)
- `npm run test:unit`: **17 / 17 PASSED** (`domain.test.ts` 10/10, `ai.test.ts` 7/7)
- `tests/integration/api.test.ts`: **11 / 11 PASSED** (isolated local `mongod`)
- `tests/integration/ai.test.ts`: **5 / 5 PASSED** (isolated local `mongod`)
- `npx playwright test`: **6 / 6 PASSED**
- **7-viewport responsive check (`360×800`, `390×844`, `430×932`, `768×1024`, `1366×768`, `1440×900`, `1920×1080`):** **PASSED** (zero horizontal overflow)
- **Video QA:** `1920×1080`, 30fps, H.264 `yuv420p` `faststart` MP4 (`3.60 MB`, `76.3s`); two extracted frames visually verified
- **Deck QA:** Exact 5-page PDF + editable 5-slide PPTX with native editable contribution chart; all 5 slide previews visually verified (Slide 2 updated to uncropped `object-fit: contain`)

### 3. Submission Package
- **`FINAL_SUBMISSION/`** (complete 6-folder competition structure, zero credentials/raw study data)
- **`Katori_AI_Final_Submission.zip`** (`7.42 MB`, verified `ZIP_OK`)
- Root regeneration command: **`npm run submission:build`**

### 4. Remaining User-Only Actions (Honest Blockers)
1. **Cloud HTTPS deployment:** `vercel` CLI (`58.9.0`) is installed locally — run `vercel login` (free Hobby tier) + connect free MongoDB Atlas/Railway URI to publish a private evaluator preview. No paid services enabled.
2. **Real DTU field research:** Zero interviews recorded yet; Slide 1 honestly reads **Research pending**. Collect 12–20 consenting sessions via `/study`, export via `npm run study:export`, update Slide 1, and insert registered team name.
3. **Video upload & QR code:** Upload `FINAL_SUBMISSION/01_Submission/Katori_AI_Product_Demo.mp4` privately (viewer-only), test signed out, insert URL & QR code on Slide 5, regenerate PDF/PPTX.
4. **Optional live AI/MCP keys:** Provide `GEMINI_API_KEY` (for live photo/PDF Gemini Vision) and complete Swiggy Builders localhost OAuth if desired.
5. **Submit manually** via official form before **22 Dec 2026, 11:59 pm IST**.
