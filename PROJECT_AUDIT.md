# Katori AI — Comprehensive Final Release Audit (`PROJECT_AUDIT.md`)

Audit Date: **2026-12-19 (IST)**  
Institution: **Delhi Technological University** (DTU · Hostel dinner)  
Project: **Katori AI** — *Complete your plate.*

---

## 1. Complete Feature Classification Matrix

| Feature | Classification | Verification / Evidence |
|---|---|---|
| Katori branding (`#FF5200`, `#FFF9F0`/`#FFFBF6`, `#231C17`, `#146C43`, Plus Jakarta Sans) | **IMPLEMENTED AND VERIFIED** | Self-hosted `PlusJakartaSans.ttf` + `JetBrainsMono.ttf`, bespoke bowl logo, visually verified across viewports |
| Premium responsive interface (`360px` → `1920px`) | **IMPLEMENTED AND VERIFIED** | Playwright zero-horizontal-overflow checks & inspected screenshots across mobile, tablet, desktop |
| Interactive stainless-steel digital thali | **IMPLEMENTED AND VERIFIED** | Bespoke top-down SVG with lathe-grain rim, 195+ layered rice grains, overlapping phulkas with char blisters, dal tadka, cooked lauki cubes, keyboard & click access |
| AI mess menu recognition (`Katori Vision`, `/scan`) | **IMPLEMENTED AND VERIFIED** | Ephemeral RAM upload (`multer.memoryStorage`), file/size validation, manual correction screen, dinner → thali handoff tested in Playwright & Vitest |
| Google Gemini API multimodal extraction (`gemini-2.5-flash`) | **IMPLEMENTED BUT UNVERIFIED** | Official `@google/genai` SDK + strict JSON schema + untrusted-data prompt guard implemented; **no live `GEMINI_API_KEY` provided locally** |
| Local OCR fallback (`tesseract.js`) | **IMPLEMENTED AND VERIFIED** | Genuine local image OCR fallback runs when `GEMINI_API_KEY` is absent; honest warning banner requires manual confirmation |
| Taste DNA personalisation | **IMPLEMENTED AND VERIFIED** | MongoDB `taste_profiles` model, cosine similarity vectors, hard veg/exclusion/dislike filters applied before scoring, editable UI |
| Intelligent dish recommendations & Plate Intelligence | **IMPLEMENTED AND VERIFIED** | Indian pairing rules (Rajma+Raita, Khichdi+Papad, Roti+Paneer, Dal Rice), explicit “Why this?” matching attributes, allergen uncertainty notices |
| Budget Brain constrained optimiser | **IMPLEMENTED AND VERIFIED** | Hard total caps (₹30/₹50/₹75/₹100/custom incl. ₹5 drop fee), same-kitchen shared-drop combos, non-pressuring ₹0 empty state |
| Reverse Marketplace (`/marketplace`) | **SIMULATED** | Real Express/MongoDB craving aggregation, semantic grouping, duplicate prevention, competing offers from **3 fictional kitchens**; partner actions simulated |
| Demand forecasting (`Demand Radar`, Python FastAPI) | **SIMULATED** (experimental ML) | Real Scikit-learn `GradientBoostingRegressor` trained on **synthetic** 720-row dataset (`MAE 1.799` vs baseline `3.088`), honest Node baseline fallback when ML offline |
| Batch completion prediction (`Batch Intelligence`) | **SIMULATED** (experimental ML) | Real Scikit-learn `RandomForestClassifier` trained on **synthetic** 900-row dataset (`Brier 0.0875`, `F1 0.803`), never overrides real cutoff threshold |
| Campus Pulse (`/pulse`) | **IMPLEMENTED AND VERIFIED** | Strictly separates actual app events, simulated demo events, experimental synthetic ML forecasts, and real `/study` response counts |
| Real-time updates (SSE + 2s polling) | **IMPLEMENTED AND VERIFIED** | `/api/runs/:runId/stream` and `/api/ai/marketplace/stream` with automatic 2s polling fallback |
| Collective reservations & atomic state machine | **IMPLEMENTED AND VERIFIED** | Optimistic CAS (`version` predicate) in MongoDB; capacity `20` race tested (18 concurrent actors → 11 succeed, 7 `409 SOLD_OUT`) |
| Signature tenth-bowl animation | **IMPLEMENTED AND VERIFIED** | 10 spun-steel mini katoris; 10th bowl animates green (`10 reached · Locks at 6:45 pm`); `prefers-reduced-motion` aware |
| Restaurant kitchen ticket dashboard | **SIMULATED** | Thermal ticket aesthetic, large quantity (`10`), portion (`120 g`), deadline (`7:10 pm`), mark packed action; no PII exposed |
| Delivery workflow & Pickup A · Proposed counter | **SIMULATED** | Single sealed crate, zero room numbers, arrival gate, handoff progress bar |
| One-time pickup code verification | **IMPLEMENTED AND VERIFIED** | Random `KTR-XXXX` code visible only to owner; invalid code rejected (`404`), repeat use rejected (`409`), early redemption rejected (`409`) |
| Order cancellation (9 at cutoff / withdrawal) | **IMPLEMENTED AND VERIFIED** | Drops cleanly at `₹0` charged, shows true `9 of 10 · Drop cancelled` count, zero kitchen dispatch |
| Anonymous research module (`/study`) | **IMPLEMENTED AND VERIFIED** | Unseeded, consent gate (refusal saves 0), 4 neutral Qs before offer, rotated choices, separate confirm tap, isolated `study_responses`, researcher-only CSV export |
| MongoDB persistence | **IMPLEMENTED AND VERIFIED** | Local persistent WiredTiger `mongod v8.0.10` (`127.0.0.1:27019`, `.data/mongo`); disconnect/reconnect persistence verified |
| Swiggy Food MCP integration | **IMPLEMENTED BUT UNVERIFIED** | Official read-only OAuth 2.1 PKCE client (`search_restaurants`, `get_restaurant_menu`, `search_menu` allowlisted); unsigned locally → displays `Sample menu · MCP disconnected` |
| Cloud HTTPS deployment | **IMPLEMENTED BUT UNVERIFIED** | `vercel` CLI present (`58.9.0`), requires user OAuth login (`https://vercel.com/oauth/device?user_code=LMXZ-PWBB`) and MongoDB Atlas / Railway DB provisioning |
| Genuine DTU campus field interviews | **MISSING** | Field research (12–20 consenting students) has not been executed yet; deck honestly marks **Research pending** with zero fabricated quotes/counts |

---

## 2. Issues Identified & Fixed During Audit

1. **Duplicate `feedbackId: null` upsert bug (CRITICAL — FIXED):** `FeedbackModel.findOneAndUpdate(..., { upsert: true })` lacked `$setOnInsert: { feedbackId }`, causing a duplicate key error on persistent MongoDB after the first run. Fixed in `apps/api/src/services/runService.ts`.
2. **Cancelled count showing `0 of 10` instead of `9 of 10` (HIGH — FIXED):** Added `cancelledBatchCount` to `RunView` and `KatoriProgressStrip` so cancelled runs accurately display `9 of 10 · Drop cancelled`.
3. **Recommended Reverse Marketplace offer rendered 3rd (MEDIUM — FIXED):** Sorted `isRecommended` offers first in `apps/api/src/ai/reverseMarketplace.ts`.
4. **Budget-fit reason truncated in Taste DNA explanations (MEDIUM — FIXED):** Updated `tasteEngine.ts` to keep top 3 matching attribute reasons **plus** the explicit budget confirmation line.
5. **SVG pulsing ring destabilizing Playwright click target (MEDIUM — FIXED):** Replaced `transform: scale()` keyframe on `.lauki-pulse-ring` with opacity-only pulse so clicks never miss during animation.
6. **Card-in-card nesting & mobile docked CTA overlap (MEDIUM — FIXED):** Removed outer box framing around the thali, replaced system font with self-hosted `Plus Jakarta Sans` + `JetBrains Mono`, and built a dedicated bottom bar showing `₹49 · 9/10 reserved` + CTA.

---

## 3. Known Non-Code Blockers (Honest Disclosure)

- **Gemini API key (`GEMINI_API_KEY`):** Not present locally; Katori Vision safely uses local Tesseract OCR + labelled sample menu.
- **Swiggy Food MCP OAuth:** Requires user-driven browser sign-in via Swiggy Builders localhost OAuth.
- **Cloud hosting auth:** `vercel` CLI awaits device login (`LMXZ-PWBB`); no paid subscriptions or billing enabled.
- **DTU campus field data:** Pending anonymous interviews via `/study`.

