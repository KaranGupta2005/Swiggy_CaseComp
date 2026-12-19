"""
Katori AI — Reproducible Experimental ML Training Pipeline
ALL DATA IS SYNTHETIC (simulated for development & prototype demonstration).
Never represent these metrics as observed DTU student behaviour.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    brier_score_loss,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    recall_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ROOT = Path(__file__).resolve().parent
ARTIFACTS = ROOT / "artifacts"
ARTIFACTS.mkdir(parents=True, exist_ok=True)


def generate_synthetic_demand_data(n_rows: int = 720, seed: int = 42) -> pd.DataFrame:
    """Generates chronological synthetic hostel meal records (2 meals/day over ~360 days)."""
    rng = np.random.default_rng(seed)
    categories = ["paneer", "chole_rajma", "dry_veg", "raita_curd", "papad_crunch", "dal"]
    cat_effect = {
        "paneer": 3.8,
        "chole_rajma": 2.1,
        "dry_veg": 1.2,
        "raita_curd": 0.6,
        "papad_crunch": -0.4,
        "dal": 1.5,
    }

    rows = []
    prev_demand_by_cat = {c: 9.0 for c in categories}

    for t in range(n_rows):
        day_idx = t // 2
        day_of_week = day_idx % 7
        meal_type = "lunch" if t % 2 == 0 else "dinner"
        is_exam = bool((day_idx % 90) >= 72 and (day_idx % 90) <= 84)
        menu_quality = int(rng.choice([1, 2, 3, 4, 5], p=[0.18, 0.28, 0.26, 0.18, 0.10]))
        category = str(rng.choice(categories, p=[0.32, 0.18, 0.16, 0.14, 0.10, 0.10]))
        base_price = {"paneer": 49, "chole_rajma": 39, "dry_veg": 44, "raita_curd": 27, "papad_crunch": 24, "dal": 54}[category]
        price_inr = float(np.clip(base_price + rng.normal(0, 5), 20, 85))
        hostel_active = int(np.clip(rng.normal(145 if meal_type == "dinner" else 115, 22), 70, 210))
        minutes_before_cutoff = float(rng.choice([15, 30, 45, 60]))

        # Lag feature strictly from PAST meals only (no target leakage!)
        prev_comp = float(prev_demand_by_cat[category])

        expected = (
            4.0
            + (3.2 - menu_quality) * 2.15
            + cat_effect[category]
            + (1.8 if meal_type == "dinner" else 0.0)
            + (1.4 if day_of_week in (2, 3, 4) else -0.3)
            + (2.1 if is_exam else 0.0)
            + (hostel_active - 125) * 0.045
            - (price_inr - 45) * 0.11
            + (prev_comp - 9.0) * 0.28
        )
        noise = rng.normal(0, 2.1)
        demand = int(np.clip(round(expected + noise), 0, 20))

        rows.append(
            {
                "time_idx": t,
                "day_of_week": day_of_week,
                "meal_type": meal_type,
                "menu_quality_score": menu_quality,
                "dish_category": category,
                "price_inr": round(price_inr, 1),
                "minutes_before_cutoff": minutes_before_cutoff,
                "hostel_active_students": hostel_active,
                "is_exam_period": int(is_exam),
                "prev_comparable_demand": round(prev_comp, 2),
                "demand_target": demand,
            }
        )
        # Update rolling lag AFTER recording current row
        prev_demand_by_cat[category] = 0.7 * prev_comp + 0.3 * demand

    df = pd.DataFrame(rows)
    df.to_csv(ARTIFACTS / "synthetic_demand.csv", index=False)
    return df


def generate_synthetic_batch_data(n_rows: int = 900, seed: int = 123) -> pd.DataFrame:
    """Generates chronological synthetic open-batch snapshots (features ONLY available at prediction time)."""
    rng = np.random.default_rng(seed)
    categories = ["paneer", "chole_rajma", "dry_veg", "raita_curd", "papad_crunch", "dal"]

    rows = []
    for t in range(n_rows):
        required = int(rng.choice([8, 10, 12], p=[0.15, 0.75, 0.10]))
        minutes_remaining = float(rng.choice([1, 3, 5, 10, 15, 20, 30]))
        category = str(rng.choice(categories, p=[0.35, 0.2, 0.15, 0.12, 0.08, 0.10]))
        price = float(np.clip(rng.normal(46, 11), 22, 85))
        prev_rate = float(np.clip(rng.normal(0.62, 0.18), 0.15, 0.95))
        current = int(np.clip(rng.integers(0, required + 2), 0, 18))
        velocity = float(np.clip(rng.normal(1.25 if category == "paneer" else 0.85, 0.55), 0.0, 4.0))

        # True latent arrival count before cutoff (simulated Poisson process)
        expected_more = (minutes_remaining / 5.0) * velocity * (0.85 + 0.3 * prev_rate) * max(0.55, 1.15 - (price - 40) * 0.012)
        additional_joins = int(rng.poisson(max(0.05, expected_more)))
        reached_threshold = int((current + additional_joins) >= required)

        rows.append(
            {
                "time_idx": t,
                "current_reservations": current,
                "required_reservations": required,
                "gap_to_threshold": max(0, required - current),
                "minutes_remaining": minutes_remaining,
                "recent_velocity_per_5min": round(velocity, 2),
                "dish_category": category,
                "price_inr": round(price, 1),
                "prev_comparable_success_rate": round(prev_rate, 3),
                "reached_threshold": reached_threshold,
            }
        )

    df = pd.DataFrame(rows)
    df.to_csv(ARTIFACTS / "synthetic_batches.csv", index=False)
    return df


def train_demand_models(df: pd.DataFrame) -> dict:
    # Strict time-aware 60 / 20 / 20 split (no future leakage!)
    n = len(df)
    i_train = int(n * 0.6)
    i_val = int(n * 0.8)

    train_df = df.iloc[:i_train]
    val_df = df.iloc[i_train:i_val]
    test_df = df.iloc[i_val:]

    num_cols = [
        "day_of_week",
        "menu_quality_score",
        "price_inr",
        "minutes_before_cutoff",
        "hostel_active_students",
        "is_exam_period",
        "prev_comparable_demand",
    ]
    cat_cols = ["meal_type", "dish_category"]
    feature_cols = num_cols + cat_cols

    X_train, y_train = train_df[feature_cols], train_df["demand_target"]
    X_val, y_val = val_df[feature_cols], val_df["demand_target"]
    X_test, y_test = test_df[feature_cols], test_df["demand_target"]

    # Historical average baseline grouped by dish_category
    cat_means = train_df.groupby("dish_category")["demand_target"].mean().to_dict()
    global_mean = float(y_train.mean())
    base_val_pred = val_df["dish_category"].map(cat_means).fillna(global_mean)
    base_test_pred = test_df["dish_category"].map(cat_means).fillna(global_mean)
    baseline_val_mae = float(mean_absolute_error(y_val, base_val_pred))
    baseline_test_mae = float(mean_absolute_error(y_test, base_test_pred))
    baseline_test_rmse = float(np.sqrt(mean_squared_error(y_test, base_test_pred)))

    pre = ColumnTransformer(
        [
            ("num", StandardScaler(), num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
        ]
    )

    candidates = {
        "RandomForestRegressor": Pipeline(
            [
                ("pre", pre),
                ("model", RandomForestRegressor(n_estimators=180, max_depth=10, random_state=42)),
            ]
        ),
        "GradientBoostingRegressor": Pipeline(
            [
                ("pre", pre),
                ("model", GradientBoostingRegressor(n_estimators=140, learning_rate=0.06, max_depth=3, random_state=42)),
            ]
        ),
    }

    results = {
        "HistoricalAverageBaseline": {
            "val_mae": round(baseline_val_mae, 3),
            "test_mae": round(baseline_test_mae, 3),
            "test_rmse": round(baseline_test_rmse, 3),
        }
    }

    best_name = "HistoricalAverageBaseline"
    best_val_mae = baseline_val_mae
    best_pipe = None

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        v_pred = pipe.predict(X_val)
        t_pred = pipe.predict(X_test)
        v_mae = float(mean_absolute_error(y_val, v_pred))
        t_mae = float(mean_absolute_error(y_test, t_pred))
        t_rmse = float(np.sqrt(mean_squared_error(y_test, t_pred)))
        results[name] = {
            "val_mae": round(v_mae, 3),
            "test_mae": round(t_mae, 3),
            "test_rmse": round(t_rmse, 3),
        }
        if v_mae < best_val_mae:
            best_val_mae = v_mae
            best_name = name
            best_pipe = pipe

    joblib.dump(best_pipe, ARTIFACTS / "demand_model.joblib")
    return {
        "selected_model": best_name,
        "split": {"train": len(train_df), "val": len(val_df), "test": len(test_df), "strategy": "time_aware_60_20_20"},
        "feature_columns": feature_cols,
        "baseline_mae": round(baseline_test_mae, 3),
        "models": results,
    }


def train_batch_models(df: pd.DataFrame) -> dict:
    n = len(df)
    i_train = int(n * 0.6)
    i_val = int(n * 0.8)

    train_df = df.iloc[:i_train]
    val_df = df.iloc[i_train:i_val]
    test_df = df.iloc[i_val:]

    num_cols = [
        "current_reservations",
        "required_reservations",
        "gap_to_threshold",
        "minutes_remaining",
        "recent_velocity_per_5min",
        "price_inr",
        "prev_comparable_success_rate",
    ]
    cat_cols = ["dish_category"]
    feature_cols = num_cols + cat_cols

    X_train, y_train = train_df[feature_cols], train_df["reached_threshold"]
    X_val, y_val = val_df[feature_cols], val_df["reached_threshold"]
    X_test, y_test = test_df[feature_cols], test_df["reached_threshold"]

    pre = ColumnTransformer(
        [
            ("num", StandardScaler(), num_cols),
            ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
        ]
    )

    candidates = {
        "LogisticRegression": Pipeline(
            [("pre", pre), ("model", LogisticRegression(max_iter=500, random_state=42))]
        ),
        "RandomForestClassifier": Pipeline(
            [("pre", pre), ("model", RandomForestClassifier(n_estimators=160, max_depth=8, random_state=42))]
        ),
    }

    results = {}
    best_name = "LogisticRegression"
    best_val_brier = 999.0
    best_pipe = None
    best_calib = []

    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        v_prob = pipe.predict_proba(X_val)[:, 1]
        t_prob = pipe.predict_proba(X_test)[:, 1]
        t_pred = (t_prob >= 0.5).astype(int)
        v_brier = float(brier_score_loss(y_val, v_prob))
        t_brier = float(brier_score_loss(y_test, t_prob))
        prec = float(precision_score(y_test, t_pred, zero_division=0))
        rec = float(recall_score(y_test, t_pred, zero_division=0))
        f1 = float(f1_score(y_test, t_pred, zero_division=0))
        results[name] = {
            "val_brier": round(v_brier, 4),
            "test_brier": round(t_brier, 4),
            "precision": round(prec, 3),
            "recall": round(rec, 3),
            "f1": round(f1, 3),
        }
        if v_brier < best_val_brier:
            best_val_brier = v_brier
            best_name = name
            best_pipe = pipe
            # 5-bin calibration table
            bins = np.linspace(0.0, 1.0, 6)
            calib = []
            for b0, b1 in zip(bins[:-1], bins[1:]):
                mask = (t_prob >= b0) & (t_prob <= b1 if b1 == 1.0 else t_prob < b1)
                if int(mask.sum()) > 0:
                    calib.append(
                        {
                            "range": f"{b0:.1f}-{b1:.1f}",
                            "count": int(mask.sum()),
                            "mean_pred": round(float(t_prob[mask].mean()), 3),
                            "observed_rate": round(float(y_test.values[mask].mean()), 3),
                        }
                    )
            best_calib = calib

    joblib.dump(best_pipe, ARTIFACTS / "batch_model.joblib")
    return {
        "selected_model": best_name,
        "split": {"train": len(train_df), "val": len(val_df), "test": len(test_df), "strategy": "time_aware_60_20_20"},
        "models": results,
        "calibration_bins": best_calib,
    }


def main() -> None:
    print("Generating synthetic datasets (clearly marked simulated)...")
    demand_df = generate_synthetic_demand_data()
    batch_df = generate_synthetic_batch_data()

    print("Training Demand Radar models...")
    demand_report = train_demand_models(demand_df)
    print("Demand report:", json.dumps(demand_report, indent=2))

    print("Training Batch Intelligence classifiers...")
    batch_report = train_batch_models(batch_df)
    print("Batch report:", json.dumps(batch_report, indent=2))

    summary = {
        "dataset_disclosure": "Synthetic simulated campus data — NOT observed DTU student behaviour.",
        "demand": demand_report,
        "batch": batch_report,
    }
    (ARTIFACTS / "metrics.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Saved trained models & metrics to {ARTIFACTS}")


if __name__ == "__main__":
    main()

