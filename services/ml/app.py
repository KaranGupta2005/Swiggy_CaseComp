"""
Katori AI — FastAPI Experimental ML Prediction Service
Serves trained Scikit-learn models on http://127.0.0.1:8000.
All outputs are strictly labelled as experimental forecasts trained on synthetic data.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
ARTIFACTS = ROOT / "artifacts"

app = FastAPI(title="Katori AI ML Service (Experimental)", version="1.0.0")

DEMAND_MODEL = None
BATCH_MODEL = None
METRICS: dict = {}

if (ARTIFACTS / "demand_model.joblib").exists():
    DEMAND_MODEL = joblib.load(ARTIFACTS / "demand_model.joblib")
if (ARTIFACTS / "batch_model.joblib").exists():
    BATCH_MODEL = joblib.load(ARTIFACTS / "batch_model.joblib")
if (ARTIFACTS / "metrics.json").exists():
    METRICS = json.loads((ARTIFACTS / "metrics.json").read_text(encoding="utf-8"))


class DemandRequest(BaseModel):
    dayOfWeek: int = Field(ge=0, le=6, default=2)
    mealType: str = Field(default="dinner")
    menuQualityScore: int = Field(ge=1, le=5, default=2)
    dishCategory: str = Field(default="paneer")
    priceInr: float = Field(ge=10, le=300, default=49)
    minutesBeforeCutoff: float = Field(ge=0, le=180, default=15)
    hostelActiveStudents: int = Field(ge=20, le=400, default=140)
    isExamPeriod: bool = Field(default=False)
    prevComparableDemand: float = Field(ge=0, le=30, default=11)


class BatchRequest(BaseModel):
    currentReservations: int = Field(ge=0, le=30, default=9)
    requiredReservations: int = Field(ge=1, le=30, default=10)
    minutesRemaining: float = Field(ge=0, le=180, default=1)
    recentVelocityPer5Min: float = Field(ge=0, le=20, default=1.4)
    dishCategory: str = Field(default="paneer")
    priceInr: float = Field(ge=10, le=300, default=49)
    prevComparableSuccessRate: float = Field(ge=0, le=1, default=0.65)


@app.get("/health")
def health():
    return {
        "ok": True,
        "demand_model": METRICS.get("demand", {}).get("selected_model", "unloaded"),
        "batch_model": METRICS.get("batch", {}).get("selected_model", "unloaded"),
        "metrics": METRICS,
        "synthetic_disclosure": "Experimental models trained on reproducible synthetic data only.",
    }


@app.post("/predict/demand")
def predict_demand(req: DemandRequest):
    if DEMAND_MODEL is None:
        return {"error": "Demand model artifact not loaded"}

    row = pd.DataFrame(
        [
            {
                "day_of_week": req.dayOfWeek,
                "meal_type": req.mealType,
                "menu_quality_score": req.menuQualityScore,
                "dish_category": req.dishCategory,
                "price_inr": req.priceInr,
                "minutes_before_cutoff": req.minutesBeforeCutoff,
                "hostel_active_students": req.hostelActiveStudents,
                "is_exam_period": int(req.isExamPeriod),
                "prev_comparable_demand": req.prevComparableDemand,
            }
        ]
    )
    est = float(DEMAND_MODEL.predict(row)[0])
    est_rounded = max(0, min(20, int(round(est))))

    d_meta = METRICS.get("demand", {})
    sel = d_meta.get("selected_model", "GradientBoostingRegressor")
    sel_metrics = d_meta.get("models", {}).get(sel, {})

    drivers = []
    if req.menuQualityScore <= 2:
        drivers.append("Lower mess-menu appeal drives more single-side swaps")
    elif req.menuQualityScore >= 4:
        drivers.append("High mess-menu satisfaction lowers expected swap demand")
    if req.dishCategory == "paneer":
        drivers.append("Paneer category carries highest historical synthetic demand")
    if req.isExamPeriod:
        drivers.append("Exam-period scenario adds evening convenience lift")
    if req.priceInr <= 50:
        drivers.append(f"All-in price ₹{int(req.priceInr)} sits inside common student budget")
    else:
        drivers.append(f"Higher price ₹{int(req.priceInr)} dampens simulated uptake")

    return {
        "source": "python_ml_service",
        "modelName": sel,
        "estimatedDemand": est_rounded,
        "suggestedPrepLow": max(0, est_rounded - 2),
        "suggestedPrepHigh": min(20, est_rounded + 2),
        "historicalComparable": req.prevComparableDemand,
        "drivers": drivers[:4],
        "metrics": {
            "mae": sel_metrics.get("test_mae"),
            "rmse": sel_metrics.get("test_rmse"),
            "baselineMae": d_meta.get("baseline_mae"),
        },
        "disclosure": "Experimental forecast — simulated training data. Not observed DTU student behaviour.",
    }


@app.post("/predict/batch")
def predict_batch(req: BatchRequest):
    if BATCH_MODEL is None:
        return {"error": "Batch model artifact not loaded"}

    gap = max(0, req.requiredReservations - req.currentReservations)
    row = pd.DataFrame(
        [
            {
                "current_reservations": req.currentReservations,
                "required_reservations": req.requiredReservations,
                "gap_to_threshold": gap,
                "minutes_remaining": req.minutesRemaining,
                "recent_velocity_per_5min": req.recentVelocityPer5Min,
                "dish_category": req.dishCategory,
                "price_inr": req.priceInr,
                "prev_comparable_success_rate": req.prevComparableSuccessRate,
            }
        ]
    )
    prob = float(BATCH_MODEL.predict_proba(row)[0, 1])

    b_meta = METRICS.get("batch", {})
    sel = b_meta.get("selected_model", "LogisticRegression")
    sel_metrics = b_meta.get("models", {}).get(sel, {})

    if gap == 0 or prob >= 0.72:
        label = "On track (experimental)"
    elif prob >= 0.4:
        label = "Uncertain (experimental)"
    else:
        label = "Needs more joins (experimental)"

    return {
        "source": "python_ml_service",
        "modelName": sel,
        "likelyToFillLabel": label,
        "rawProbabilityExperimental": round(prob, 3),
        "keyFactors": [
            f"{gap} more confirmed reservation(s) needed for threshold {req.requiredReservations}",
            f"{req.minutesRemaining:.0f} min remaining before cutoff",
            f"Recent join pace: {req.recentVelocityPer5Min:.1f} per 5 min",
        ],
        "metrics": {
            "precision": sel_metrics.get("precision"),
            "recall": sel_metrics.get("recall"),
            "f1": sel_metrics.get("f1"),
            "brier": sel_metrics.get("test_brier"),
        },
        "disclosure": "Experimental estimate — synthetic training data. Operational batch lock strictly follows confirmed reservations.",
        "note": "Never shown to real /study participants. Never overrides the actual threshold.",
    }

