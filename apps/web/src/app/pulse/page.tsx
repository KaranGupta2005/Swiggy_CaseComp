"use client";

import React, { useEffect, useState } from "react";
import type { BatchPredictionResult, DemandForecastResult } from "@katori/shared";
import { KatoriEcosystemBar } from "@/components/KatoriNav";
import {
  fetchCampusPulse,
  postBatchPrediction,
  postDemandForecast,
  type CampusPulseSnapshot
} from "@/lib/aiApi";

export default function CampusPulsePage() {
  const [pulse, setPulse] = useState<CampusPulseSnapshot | null>(null);
  const [demandInput, setDemandInput] = useState({
    dayOfWeek: 2,
    mealType: "dinner" as "dinner" | "lunch",
    menuQualityScore: 2,
    dishCategory: "paneer",
    priceInr: 49,
    minutesBeforeCutoff: 15,
    hostelActiveStudents: 140,
    isExamPeriod: false,
    prevComparableDemand: 11
  });
  const [demandPred, setDemandPred] = useState<DemandForecastResult | null>(null);

  const [batchInput, setBatchInput] = useState({
    currentReservations: 9,
    requiredReservations: 10,
    minutesRemaining: 1,
    recentVelocityPer5Min: 1.4,
    dishCategory: "paneer",
    priceInr: 49,
    prevComparableSuccessRate: 0.65
  });
  const [batchPred, setBatchPred] = useState<BatchPredictionResult | null>(null);

  useEffect(() => {
    fetchCampusPulse().then(setPulse).catch(() => {});
    postDemandForecast(demandInput).then(setDemandPred).catch(() => {});
    postBatchPrediction(batchInput).then(setBatchPred).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runDemand() {
    const res = await postDemandForecast(demandInput);
    setDemandPred(res);
  }

  async function runBatch() {
    const res = await postBatchPrediction(batchInput);
    setBatchPred(res);
  }

  const maxSlot = Math.max(1, ...(pulse?.demandByMealSlot.map((s) => s.requests) ?? [1]));

  return (
    <div className="app-shell">
      <KatoriEcosystemBar subtitle="Campus Pulse · Partner intelligence (aggregate only)" />

      <main className="main-container">
        <div style={{ marginBottom: 20 }}>
          <div className="context-line">
            <span>Partner analytics</span>
            <span className="dot-sep" aria-hidden="true">·</span>
            <span>Anonymous aggregates only</span>
          </div>
          <h1 className="hero-heading">Campus Pulse &amp; Demand Radar</h1>
          <p className="hero-sub">
            Separates actual application events, simulated demo events, experimental synthetic ML forecasts, and genuine campus research counts. Never combines them into misleading totals.
          </p>
        </div>

        {/* Four strictly separated provenance buckets */}
        {pulse && (
          <div className="provenance-grid">
            <div className="receipt-sheet" style={{ padding: 16, gap: 6 }}>
              <span className="status-tag">Actual app events</span>
              <strong className="tabular" style={{ fontSize: 28 }}>
                {pulse.categories.actualAppEvents.menuScansCompleted + pulse.categories.actualAppEvents.realMarketplaceSignals}
              </strong>
              <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                {pulse.categories.actualAppEvents.menuScansCompleted} menu scans · {pulse.categories.actualAppEvents.realMarketplaceSignals} real craving signals
              </span>
            </div>

            <div className="receipt-sheet" style={{ padding: 16, gap: 6 }}>
              <span className="status-tag">Simulated demo events</span>
              <strong className="tabular" style={{ fontSize: 28 }}>
                {pulse.categories.simulatedDemoEvents.confirmedDemoParticipants}
              </strong>
              <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                {pulse.categories.simulatedDemoEvents.lockedBatches} locked · {pulse.categories.simulatedDemoEvents.cancelledBatches} cancelled · {pulse.categories.simulatedDemoEvents.activeMarketplaceOffers} offers
              </span>
            </div>

            <div className="receipt-sheet" style={{ padding: 16, gap: 6 }}>
              <span className="status-tag" style={{ background: "var(--warn-soft)", color: "var(--warn-ink)" }}>
                Experimental ML (synthetic)
              </span>
              <strong className="tabular" style={{ fontSize: 28 }}>
                {pulse.categories.experimentalForecast.demandForecast.estimatedDemand} bowls
              </strong>
              <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                {pulse.categories.experimentalForecast.mlServiceOnline
                  ? "Python FastAPI ML service online"
                  : "Node baseline fallback (ML offline)"}
              </span>
            </div>

            <div className="receipt-sheet" style={{ padding: 16, gap: 6 }}>
              <span className="status-tag" style={{ background: "var(--confirmed-soft)", color: "var(--confirmed)" }}>
                Real /study sessions
              </span>
              <strong className="tabular" style={{ fontSize: 28 }}>
                {pulse.categories.campusResearch.consentingResponses}
              </strong>
              <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                Count only — raw rows isolated privately
              </span>
            </div>
          </div>
        )}

        {/* Interactive Demand Radar + Batch Intelligence */}
        <div className="ops-layout" style={{ marginTop: 24, alignItems: "start" }}>
          <div className="receipt-sheet">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 className="receipt-title" style={{ fontSize: 19 }}>Demand Radar</h2>
              <span className="status-tag" style={{ background: "var(--warn-soft)", color: "var(--warn-ink)" }}>
                Experimental forecast — simulated training data
              </span>
            </div>

            <div className="field-grid">
              <label className="field-label">
                Dish category
                <select
                  className="field-input"
                  value={demandInput.dishCategory}
                  onChange={(e) => setDemandInput({ ...demandInput, dishCategory: e.target.value })}
                >
                  <option value="paneer">Paneer</option>
                  <option value="chole_rajma">Chole / Rajma</option>
                  <option value="dry_veg">Dry veg</option>
                  <option value="raita_curd">Raita / Curd</option>
                  <option value="dal">Dal makhani</option>
                </select>
              </label>
              <label className="field-label">
                All-in price (₹)
                <input
                  type="number"
                  className="field-input tabular"
                  value={demandInput.priceInr}
                  onChange={(e) => setDemandInput({ ...demandInput, priceInr: Number(e.target.value) || 49 })}
                />
              </label>
              <label className="field-label">
                Mess menu appeal (1=poor, 5=great)
                <input
                  type="number"
                  min={1}
                  max={5}
                  className="field-input tabular"
                  value={demandInput.menuQualityScore}
                  onChange={(e) => setDemandInput({ ...demandInput, menuQualityScore: Number(e.target.value) || 2 })}
                />
              </label>
              <label className="field-label">
                Active hostel students
                <input
                  type="number"
                  className="field-input tabular"
                  value={demandInput.hostelActiveStudents}
                  onChange={(e) => setDemandInput({ ...demandInput, hostelActiveStudents: Number(e.target.value) || 140 })}
                />
              </label>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={demandInput.isExamPeriod}
                onChange={(e) => setDemandInput({ ...demandInput, isExamPeriod: e.target.checked })}
              />
              Exam-period scenario
            </label>
            <button type="button" className="btn-primary" onClick={runDemand}>Run Demand Radar forecast</button>

            {demandPred && (
              <div className="why-panel">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <strong className="tabular" style={{ fontSize: 28 }}>{demandPred.estimatedDemand} bowls</strong>
                  <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }} className="tabular">
                    Prep range: {demandPred.suggestedPrepLow}–{demandPred.suggestedPrepHigh}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-muted)", marginBottom: 6 }}>
                  Model: {demandPred.modelName}
                  {demandPred.metrics?.mae !== undefined && (
                    <> · Test MAE {demandPred.metrics.mae} (baseline {demandPred.metrics.baselineMae})</>
                  )}
                </div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  {demandPred.drivers.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
                <div style={{ fontSize: 11, color: "var(--warn-ink)", marginTop: 8 }}>{demandPred.disclosure}</div>
              </div>
            )}
          </div>

          <div className="receipt-sheet">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 className="receipt-title" style={{ fontSize: 19 }}>Batch Intelligence</h2>
              <span className="status-tag">Never overrides cutoff rule</span>
            </div>

            <div className="field-grid">
              <label className="field-label">
                Current reservations
                <input
                  type="number"
                  className="field-input tabular"
                  value={batchInput.currentReservations}
                  onChange={(e) => setBatchInput({ ...batchInput, currentReservations: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="field-label">
                Required minimum
                <input
                  type="number"
                  className="field-input tabular"
                  value={batchInput.requiredReservations}
                  onChange={(e) => setBatchInput({ ...batchInput, requiredReservations: Number(e.target.value) || 10 })}
                />
              </label>
              <label className="field-label">
                Minutes left
                <input
                  type="number"
                  className="field-input tabular"
                  value={batchInput.minutesRemaining}
                  onChange={(e) => setBatchInput({ ...batchInput, minutesRemaining: Number(e.target.value) || 1 })}
                />
              </label>
              <label className="field-label">
                Pace (joins / 5 min)
                <input
                  type="number"
                  step="0.2"
                  className="field-input tabular"
                  value={batchInput.recentVelocityPer5Min}
                  onChange={(e) => setBatchInput({ ...batchInput, recentVelocityPer5Min: Number(e.target.value) || 0 })}
                />
              </label>
            </div>
            <button type="button" className="btn-secondary" onClick={runBatch}>Check experimental batch outlook</button>

            {batchPred && (
              <div className="why-panel">
                <strong style={{ fontSize: 16 }}>{batchPred.likelyToFillLabel}</strong>
                <div style={{ fontSize: 12, color: "var(--ink-muted)", margin: "2px 0 6px" }}>
                  Model: {batchPred.modelName}
                  {batchPred.metrics?.brier !== undefined && (
                    <> · F1 {batchPred.metrics.f1} · Brier {batchPred.metrics.brier}</>
                  )}
                </div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: "var(--ink-secondary)" }}>
                  {batchPred.keyFactors.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
                <div style={{ fontSize: 11, color: "var(--warn-ink)", marginTop: 8 }}>{batchPred.disclosure}</div>
              </div>
            )}
          </div>
        </div>

        {/* Demand by meal slot bar chart (clean bespoke SVG) */}
        {pulse && (
          <section className="receipt-sheet" style={{ marginTop: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
              <h2 className="receipt-title" style={{ fontSize: 18 }}>Anonymous craving signals by meal slot</h2>
              <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>Simulated + local app signals (labelled)</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {pulse.demandByMealSlot.map((item) => (
                <div key={item.slot} style={{ display: "grid", gridTemplateColumns: "120px 1fr 40px", gap: 12, alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{item.slot}</span>
                  <div className="meter-track" style={{ height: 12 }}>
                    <div
                      className="meter-fill"
                      style={{
                        width: `${Math.round((item.requests / maxSlot) * 100)}%`,
                        background: item.slot === "Dinner" ? "var(--accent)" : "#C9B9A6"
                      }}
                    />
                  </div>
                  <strong className="tabular" style={{ textAlign: "right", fontSize: 13 }}>{item.requests}</strong>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

