"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ScoredRecommendation, TasteProfile } from "@katori/shared";
import { getDishImage } from "@/lib/foodImages";
import {
  fetchBudgetOptimization,
  fetchRecommendations,
  fetchTasteProfile,
  saveTasteProfile,
  type BudgetOptimizeResponse
} from "@/lib/aiApi";

const BUDGET_PRESETS = [30, 50, 75, 100];

const CUISINE_OPTS = [
  { id: "north_indian", label: "North Indian" },
  { id: "punjabi", label: "Punjabi" },
  { id: "home_style", label: "Homestyle" },
  { id: "south_indian", label: "South Indian" },
  { id: "street_snacks", label: "Snacks" },
  { id: "indo_chinese", label: "Indo-Chinese" }
] as const;

const TEXTURE_OPTS = [
  { id: "gravy", label: "Rich gravy" },
  { id: "creamy", label: "Creamy" },
  { id: "crunchy", label: "Crunchy" },
  { id: "dry", label: "Dry masala" },
  { id: "tangy", label: "Tangy" }
] as const;

interface TasteAndBudgetStripProps {
  existingDishes: string[];
  dislikedDish: string;
}

export function TasteAndBudgetStrip({ existingDishes, dislikedDish }: TasteAndBudgetStripProps) {
  const [profile, setProfile] = useState<TasteProfile | null>(null);
  const [editingTaste, setEditingTaste] = useState(false);
  const [budget, setBudget] = useState<number>(60);
  const [recs, setRecs] = useState<ScoredRecommendation[]>([]);
  const [keepSummary, setKeepSummary] = useState("Keep your rice and rotis");
  const [pairingReason, setPairingReason] = useState<string | null>(null);
  const [filteredOutCount, setFilteredOutCount] = useState(0);
  const [budgetData, setBudgetData] = useState<BudgetOptimizeResponse | null>(null);
  const [openWhyId, setOpenWhyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(
    async (activeBudget: number) => {
      try {
        const [recRes, budRes] = await Promise.all([
          fetchRecommendations({ existingDishes, dislikedDish, budgetInr: activeBudget }),
          fetchBudgetOptimization({ budgetInr: activeBudget, existingDishes, dislikedDish })
        ]);
        setRecs(recRes.recommendations);
        setKeepSummary(recRes.keepSummary);
        setPairingReason(recRes.pairingRuleApplied);
        setFilteredOutCount(recRes.filteredOutCount);
        setBudgetData(budRes);
      } catch {
        // non-blocking AI enhancement
      }
    },
    [existingDishes, dislikedDish]
  );

  useEffect(() => {
    fetchTasteProfile()
      .then((p) => {
        setProfile(p);
        setBudget(p.maxBudgetInr || 60);
        return loadAll(p.maxBudgetInr || 60);
      })
      .catch(() => loadAll(60));
  }, [loadAll]);

  async function handleSaveTaste() {
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await saveTasteProfile({ ...profile, maxBudgetInr: budget, onboardingSkipped: false });
      setProfile(updated);
      setEditingTaste(false);
      await loadAll(budget);
    } finally {
      setSaving(false);
    }
  }

  function handleBudgetSelect(amount: number) {
    setBudget(amount);
    loadAll(amount);
  }

  return (
    <section className="plate-intel-section" aria-label="Plate Intelligence, Taste DNA, and Budget Brain">
      <div className="plate-intel-head">
        <div>
          <div className="section-eyebrow">Plate Intelligence · Taste DNA · Budget Brain</div>
          <h2 className="ops-heading" style={{ fontSize: 22, marginTop: 2 }}>
            {keepSummary} — pairs that fit your plate
          </h2>
          {pairingReason && <p className="quiet-note" style={{ marginTop: 4 }}>{pairingReason}</p>}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <button type="button" className="btn-secondary" style={{ width: "auto" }} onClick={() => setEditingTaste((v) => !v)}>
            {editingTaste ? "Close Taste DNA" : "Edit Taste DNA"}
          </button>
          <Link href="/scan" className="btn-subtle-outline" style={{ width: "auto", textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            Scan mess menu →
          </Link>
        </div>
      </div>

      {/* Optional Taste DNA preference selector */}
      {editingTaste && profile && (
        <div className="taste-drawer">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <strong style={{ fontSize: 15 }}>Your Taste DNA (optional · stored privately in MongoDB)</strong>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 12.5, minHeight: 34 }}
              onClick={() => setEditingTaste(false)}
            >
              Skip for now
            </button>
          </div>

          <div className="taste-grid">
            <div>
              <div className="metric-label" style={{ marginBottom: 6 }}>Dietary preference (hard filter)</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {(
                  [
                    ["veg", "Vegetarian"],
                    ["eggetarian", "Eggetarian"],
                    ["non_veg", "Non-veg"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`chip-btn${profile.dietary === val ? " active" : ""}`}
                    style={{ minHeight: 38, fontSize: 12.5 }}
                    onClick={() => setProfile({ ...profile, dietary: val })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="metric-label" style={{ marginBottom: 6 }}>
                Spice tolerance ({profile.spiceTolerance} / 5)
              </div>
              <input
                type="range"
                min={1}
                max={5}
                value={profile.spiceTolerance}
                onChange={(e) => setProfile({ ...profile, spiceTolerance: Number(e.target.value) })}
                style={{ width: "100%", accentColor: "#B83700" }}
                aria-label="Spice tolerance from 1 mild to 5 spicy"
              />
            </div>

            <div>
              <div className="metric-label" style={{ marginBottom: 6 }}>Cuisines</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {CUISINE_OPTS.map((c) => {
                  const has = profile.cuisines.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`chip-btn${has ? " active" : ""}`}
                      style={{ minHeight: 36, fontSize: 12, padding: "0 11px" }}
                      onClick={() =>
                        setProfile({
                          ...profile,
                          cuisines: has
                            ? profile.cuisines.filter((x) => x !== c.id)
                            : [...profile.cuisines, c.id]
                        })
                      }
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="metric-label" style={{ marginBottom: 6 }}>Preferred textures</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {TEXTURE_OPTS.map((t) => {
                  const has = profile.textures.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`chip-btn${has ? " active" : ""}`}
                      style={{ minHeight: 36, fontSize: 12, padding: "0 11px" }}
                      onClick={() =>
                        setProfile({
                          ...profile,
                          textures: has
                            ? profile.textures.filter((x) => x !== t.id)
                            : [...profile.textures, t.id]
                        })
                      }
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="field-label">
              Disliked ingredients (comma separated)
              <input
                className="field-input"
                placeholder="e.g. capsicum, mushroom"
                value={profile.dislikedIngredients.join(", ")}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    dislikedIngredients: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  })
                }
              />
            </label>

            <label className="field-label">
              Strict exclusions / allergens to filter out
              <input
                className="field-input"
                placeholder="e.g. egg, soy, tree nuts"
                value={profile.exclusions.join(", ")}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    exclusions: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  })
                }
              />
            </label>
          </div>

          <button type="button" className="btn-primary" style={{ maxWidth: 260 }} disabled={saving} onClick={handleSaveTaste}>
            {saving ? "Saving…" : "Save Taste DNA"}
          </button>
        </div>
      )}

      {/* Budget Brain selector */}
      <div className="budget-bar">
        <span className="metric-label" style={{ whiteSpace: "nowrap" }}>Budget Brain cap (incl. drop fee):</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {BUDGET_PRESETS.map((amt) => (
            <button
              key={amt}
              type="button"
              className={`chip-btn tabular${budget === amt ? " active" : ""}`}
              style={{ minHeight: 38, padding: "0 13px", fontSize: 13 }}
              onClick={() => handleBudgetSelect(amt)}
            >
              ₹{amt}
            </button>
          ))}
          <input
            type="number"
            className="field-input tabular"
            style={{ width: 84, minHeight: 38, padding: "4px 8px" }}
            min={15}
            max={300}
            value={budget}
            aria-label="Custom max budget in rupees"
            onChange={(e) => handleBudgetSelect(Math.max(15, Math.min(300, Number(e.target.value) || 15)))}
          />
        </div>
        {filteredOutCount > 0 && (
          <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            {filteredOutCount} option(s) hidden by diet, exclusion, duplicate-meal or ₹{budget} cap
          </span>
        )}
      </div>

      {/* Empty budget state — never pressures user upward! */}
      {budgetData?.noQualifyingMessage ? (
        <div className="quiet-callout">{budgetData.noQualifyingMessage}</div>
      ) : (
        <div className="rec-grid">
          {recs.map((rec) => {
            const expanded = openWhyId === rec.dish.dishId;
            return (
              <article key={rec.dish.dishId} className="rec-card">
                <img
                  src={getDishImage(rec.dish.dishId || rec.dish.name, rec.dish.category)}
                  alt={rec.dish.name}
                  className="rec-card-photo"
                  loading="lazy"
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      {rec.dish.isVeg && <span className="veg-badge" aria-label="Vegetarian" />}
                      <strong style={{ fontSize: 15 }}>{rec.dish.name}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 2 }}>
                      {rec.dish.partnerName} · {rec.dish.portionGrams} g
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <strong className="tabular" style={{ fontSize: 17 }}>₹{rec.totalPriceInr}</strong>
                    <div style={{ fontSize: 11, color: "var(--ink-muted)" }} className="tabular">
                      ₹{rec.dish.foodPriceInr} + ₹{rec.dish.dropFeeInr} drop
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  <span className="status-tag" style={{ marginRight: 6 }}>{rec.matchTier}</span>
                  {rec.whyThis[0]}
                </div>

                <button
                  type="button"
                  className="btn-ghost"
                  style={{ width: "auto", alignSelf: "flex-start", padding: "2px 0", minHeight: 30, fontSize: 12.5, color: "var(--orange-deep)" }}
                  onClick={() => setOpenWhyId(expanded ? null : rec.dish.dishId)}
                >
                  {expanded ? "Hide explanation" : "Why this?"}
                </button>

                {expanded && (
                  <div className="why-panel">
                    <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>
                      {rec.keepSummary} · {rec.addSummary}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "var(--ink-secondary)" }}>
                      {rec.whyThis.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                    <div style={{ fontSize: 11, color: "var(--warn-ink)", marginTop: 6 }}>
                      {rec.allergenWarning}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Affordable same-kitchen 2-item combinations when budget allows */}
      {budgetData && budgetData.comboOptions.length > 0 && (
        <div style={{ marginTop: 6 }}>
          <div className="metric-label" style={{ marginBottom: 8 }}>
            Shared-drop combinations within ₹{budget} (one ₹5 drop fee)
          </div>
          <div className="combo-row">
            {budgetData.comboOptions.map((c) => (
              <div key={c.bundleId} className="combo-chip">
                <strong>{c.label}</strong>
                <span className="tabular">
                  ₹{c.totalPayableInr} total · ₹{c.remainingInBudgetInr} left under cap
                </span>
                <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{c.whyItFits}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

