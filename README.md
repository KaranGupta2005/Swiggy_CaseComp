# Katori AI — Complete your plate.

**Swiggy Food for Thought Challenge 2.0** · Delhi Technological University student prototype

Katori treats your prepaid mess meal as the start of an order. It surfaces a single restaurant side-dish that fills the gap tonight's menu leaves — conditional on enough students signalling the same gap in the same dinner window.

---

## What's here

| Layer | Stack | Purpose |
|---|---|---|
| `apps/web` | Next.js 14 · App Router · TypeScript | Student-facing UI (`/demo`, `/scan`, `/marketplace`, `/pulse`, `/study`) |
| `apps/api` | Express.js · TypeScript · MongoDB/Mongoose | REST + SSE backend, AI/ML routes |
| `packages/shared` | TypeScript | Shared types, seed data, economics helpers |
| `services/ml` | Python · FastAPI · Scikit-learn | Demand Radar & Batch Intelligence models |
| `tests/` | Vitest · Playwright | Unit, integration and end-to-end tests |
| `scripts/` | Node.js ESM | Build, QA, packaging automation |

---

## AI / ML modules

| Module | File | Model / Method |
|---|---|---|
| **Katori Vision** | `apps/api/src/ai/menuVision.ts` | Gemini `gemini-2.5-flash` multimodal extraction + Tesseract.js OCR fallback |
| **Taste DNA** | `apps/api/src/ai/tasteEngine.ts` | Cosine-similarity content-based filtering with Indian pairing rules |
| **Budget Brain** | `apps/api/src/ai/budgetBrain.ts` | Constrained optimiser (₹30 / ₹50 / ₹75 / ₹100 / custom hard caps) |
| **Reverse Marketplace** | `apps/api/src/ai/reverseMarketplace.ts` | Anonymous demand aggregation + semantic duplicate prevention + SSE sync |
| **Demand Radar** | `services/ml/train.py` | `GradientBoostingRegressor` · synthetic dataset · MAE 1.799 vs baseline 3.088 |
| **Batch Intelligence** | `services/ml/train.py` | `RandomForestClassifier` · Brier 0.0875 · F1 0.803 |
| **Campus Pulse** | `apps/api/src/ai/campusPulse.ts` | Partner analytics — strictly separates real events, demo events, ML forecasts, study counts |
| **Swiggy Food MCP** | `apps/api/src/mcp/swiggyMcp.ts` | Read-only OAuth 2.1 PKCE client (allowlisted: search, menu only) |

> All ML training data in `services/ml/artifacts/` is **reproducible synthetic data**. No metric reflects real DTU student behaviour or Swiggy conversion.

---

## Quickstart

**Prerequisites:** Node ≥ 20, Python ≥ 3.11, MongoDB running on `127.0.0.1:27019`

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and add your keys
cp .env.example .env

# 3. Run API + Web in parallel
npm run dev
```

App runs at:
- Web: http://localhost:3000
- API: http://localhost:3001
- Demo: http://localhost:3000/demo
- Campus study: http://localhost:3000/study

### ML service (optional)

```bash
cd services/ml
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
python train.py               # generates model artifacts
uvicorn app:app --port 8000
```

---

## Tests

```bash
npm run test            # all unit + integration
npm run test:unit       # unit only (17 tests)
npm run test:e2e        # Playwright (6 tests)
```

**Last verified results:**
- `npm run typecheck` — PASSED
- `npm run build` — PASSED
- Unit tests — 17 / 17
- Integration tests — 16 / 16
- Playwright e2e — 6 / 6

---

## Key design decisions

- **Offline-first AI:** every AI module has a deterministic fallback that runs with no API key. The app is fully usable without Gemini or the ML service.
- **Privacy by default:** Gemini menu images are processed in RAM only (`multer.memoryStorage`) and never persisted. Study responses are anonymous, stored separately, and excluded from all demo resets.
- **No group coordination:** a student signals a *personal* gap; the batch forms from independent signals. There is no group invite, shared bill, or organiser.
- **Honest simulation:** the demo seeds 9 existing reservations so you can watch the tenth lock the batch. The `/study` route hides all seeds and artificial demand.

---

## Environment variables

See `.env.example`. Required for full AI features:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Katori Vision multimodal extraction |
| `MONGODB_URI` | MongoDB connection (defaults to `127.0.0.1:27019`) |
| `MCP_CLIENT_ID` | Swiggy Food MCP OAuth client (optional) |

---

## Repository structure

```
katori/
├── apps/
│   ├── api/          Express API + AI modules
│   └── web/          Next.js frontend
├── packages/
│   └── shared/       Shared TypeScript types & utilities
├── services/
│   └── ml/           Python ML service
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── scripts/          Build & QA automation
├── .env.example
├── package.json      Workspace root
└── AI_IMPLEMENTATION.md
```

---

## Docs

- [`AI_IMPLEMENTATION.md`](./AI_IMPLEMENTATION.md) — full AI architecture, security controls, ML disclosure
- [`PROJECT_AUDIT.md`](./PROJECT_AUDIT.md) — feature classification matrix & verification evidence
- [`STATUS.md`](./STATUS.md) — final release status & test results
- [`Katori-DTU.md`](./Katori-DTU.md) — original build brief

---

*Independent student prototype. Not affiliated with or endorsed by Swiggy or Delhi Technological University.*
