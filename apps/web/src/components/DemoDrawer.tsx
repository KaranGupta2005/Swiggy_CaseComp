"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { formatIstMinutes, type Role, type RunView, type ScenarioKey } from "@katori/shared";

interface DemoDrawerProps {
  open: boolean;
  onClose: () => void;
  role: Role;
  onRoleChange: (role: Role) => void;
  run: RunView;
  busy: boolean;
  onSwitchScenario: (scenario: ScenarioKey) => Promise<void>;
  onResetRun: () => Promise<void>;
  onAdvanceClock: (targetMin: number) => Promise<void>;
  onSimulateDemand: () => Promise<void>;
  onUpdateSettings: (patch: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>;
}

export function DemoDrawer({
  open,
  onClose,
  role,
  onRoleChange,
  run,
  busy,
  onSwitchScenario,
  onResetRun,
  onAdvanceClock,
  onSimulateDemand,
  onUpdateSettings
}: DemoDrawerProps) {
  const [dinnerLabel, setDinnerLabel] = useState(run.settings.dinnerLabel);
  const [pickupLabel, setPickupLabel] = useState(run.settings.pickupLabel);
  const [foodPriceInr, setFoodPriceInr] = useState(String(run.settings.foodPriceInr));
  const [dropFeeInr, setDropFeeInr] = useState(String(run.settings.dropFeeInr));
  const [portionGrams, setPortionGrams] = useState(String(run.settings.portionGrams));
  const [threshold, setThreshold] = useState(String(run.settings.threshold));
  const [cutoffMin, setCutoffMin] = useState(String(run.settings.cutoffMin));
  const [pickupStartMin, setPickupStartMin] = useState(String(run.settings.pickupStartMin));
  const [pickupEndMin, setPickupEndMin] = useState(String(run.settings.pickupEndMin));
  const [settingsFeedback, setSettingsFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setDinnerLabel(run.settings.dinnerLabel);
    setPickupLabel(run.settings.pickupLabel);
    setFoodPriceInr(String(run.settings.foodPriceInr));
    setDropFeeInr(String(run.settings.dropFeeInr));
    setPortionGrams(String(run.settings.portionGrams));
    setThreshold(String(run.settings.threshold));
    setCutoffMin(String(run.settings.cutoffMin));
    setPickupStartMin(String(run.settings.pickupStartMin));
    setPickupEndMin(String(run.settings.pickupEndMin));
  }, [run.settings, run.runId]);

  if (!open) return null;

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsFeedback(null);
    const res = await onUpdateSettings({
      dinnerLabel: dinnerLabel.trim(),
      pickupLabel: pickupLabel.trim(),
      foodPriceInr: Number(foodPriceInr),
      dropFeeInr: Number(dropFeeInr),
      portionGrams: Number(portionGrams),
      threshold: Number(threshold),
      cutoffMin: Number(cutoffMin),
      prepDeadlineMin: Number(pickupStartMin) - 10,
      pickupStartMin: Number(pickupStartMin),
      pickupEndMin: Number(pickupEndMin)
    });
    if (res.ok) {
      setSettingsFeedback({ ok: true, text: "Settings saved across tray, receipt, API and threshold." });
    } else {
      setSettingsFeedback({ ok: false, text: res.error || "Could not update settings." });
    }
  }

  async function handleRestorePreset() {
    setSettingsFeedback(null);
    const res = await onUpdateSettings({ restorePreset: true });
    if (res.ok) {
      setSettingsFeedback({ ok: true, text: "Restored original illustrative DTU preset." });
    } else {
      setSettingsFeedback({ ok: false, text: res.error || "Could not restore preset." });
    }
  }

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Private demo controls"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Demo controls</h2>
            <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              Local simulation only · Run <span className="mono">{run.runId}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close demo controls"
            style={{
              minWidth: 44,
              minHeight: 44,
              borderRadius: 999,
              border: "1px solid var(--border-strong)",
              background: "var(--bg-surface)",
              cursor: "pointer",
              display: "grid",
              placeItems: "center"
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Role switcher */}
        <div className="drawer-section">
          <h3 className="drawer-section-title">Role (labelled local simulation)</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
            {(
              [
                ["student", "Student"],
                ["partner", "Partner"],
                ["delivery", "Delivery"]
              ] as const
            ).map(([r, label]) => (
              <button
                key={r}
                type="button"
                className={`chip-btn${role === r ? " active" : ""}`}
                style={{ justifyContent: "center", padding: "0 8px", fontSize: 12.5 }}
                onClick={() => onRoleChange(r)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scenario switcher */}
        <div className="drawer-section">
          <h3 className="drawer-section-title">Scenarios (isolated runs)</h3>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => onSwitchScenario("quick_demo")}
          >
            Quick demo · 6:44 pm (9/10 seeded)
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => onSwitchScenario("early_signal")}
          >
            How this offer started · 6:10 pm (0/10)
          </button>
          {run.status === "OPEN" && run.activeCount < 9 && (
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={onSimulateDemand}
            >
              Simulate 9 unique demo reservations
            </button>
          )}
          <button type="button" className="btn-ghost" disabled={busy} onClick={onResetRun}>
            Start fresh isolated run (keeps study data safe)
          </button>
        </div>

        {/* Simulated IST clock */}
        <div className="drawer-section">
          <h3 className="drawer-section-title">Simulated IST clock</h3>
          <div style={{ fontSize: 13.5, fontWeight: 700 }} className="tabular">
            Current: {run.simTimeFormatted} IST · Cutoff: {formatIstMinutes(run.settings.cutoffMin)}
          </div>
          <div className="field-grid">
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: 12.5 }}
              disabled={busy}
              onClick={() => onAdvanceClock(run.settings.cutoffMin - 1)}
            >
              1 min before cutoff
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ fontSize: 12.5, minHeight: 44 }}
              disabled={busy}
              onClick={() => onAdvanceClock(run.settings.cutoffMin)}
            >
              At cutoff ({formatIstMinutes(run.settings.cutoffMin)})
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: 12.5 }}
              disabled={busy}
              onClick={() => onAdvanceClock(run.settings.pickupStartMin)}
            >
              Pickup ({formatIstMinutes(run.settings.pickupStartMin)})
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: 12.5 }}
              disabled={busy}
              onClick={() => onAdvanceClock(Math.min(1438, run.simTimeMin + 1))}
            >
              +1 min
            </button>
          </div>
        </div>

        {/* Editable Demo Settings */}
        <div className="drawer-section">
          <h3 className="drawer-section-title">Local demo settings (illustrative)</h3>
          <form onSubmit={handleSaveSettings} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label className="field-label">
              Dinner menu label
              <input className="field-input" value={dinnerLabel} onChange={(e) => setDinnerLabel(e.target.value)} />
            </label>
            <label className="field-label">
              Proposed pickup label
              <input className="field-input" value={pickupLabel} onChange={(e) => setPickupLabel(e.target.value)} />
            </label>
            <div className="field-grid">
              <label className="field-label">
                Food price (₹)
                <input className="field-input tabular" type="number" min="10" max="400" value={foodPriceInr} onChange={(e) => setFoodPriceInr(e.target.value)} />
              </label>
              <label className="field-label">
                Drop fee (₹)
                <input className="field-input tabular" type="number" min="0" max="100" value={dropFeeInr} onChange={(e) => setDropFeeInr(e.target.value)} />
              </label>
              <label className="field-label">
                Portion (g)
                <input className="field-input tabular" type="number" min="30" max="500" value={portionGrams} onChange={(e) => setPortionGrams(e.target.value)} />
              </label>
              <label className="field-label">
                Min batch
                <input className="field-input tabular" type="number" min="2" max="20" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </label>
              <label className="field-label">
                Cutoff (min IST)
                <input className="field-input tabular" type="number" min="60" max="1400" value={cutoffMin} onChange={(e) => setCutoffMin(e.target.value)} />
              </label>
              <label className="field-label">
                Pickup start (min)
                <input className="field-input tabular" type="number" min="80" max="1420" value={pickupStartMin} onChange={(e) => setPickupStartMin(e.target.value)} />
              </label>
            </div>
            <button type="submit" className="btn-secondary" disabled={busy}>
              Apply settings across app
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={handleRestorePreset}>
              Restore original preset
            </button>
            {settingsFeedback && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: settingsFeedback.ok ? "var(--confirmed)" : "var(--danger-ink)"
                }}
              >
                {settingsFeedback.text}
              </div>
            )}
          </form>
        </div>

        {/* Data source & /study link */}
        <div className="drawer-section">
          <h3 className="drawer-section-title">Data source & campus test</h3>
          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
            <div><strong>Database:</strong> {run.dataSource.label}</div>
            <div><strong>Swiggy MCP:</strong> {run.dataSource.mcpLabel}</div>
          </div>
          <Link href="/scan" className="btn-secondary" style={{ textDecoration: "none" }}>
            Scan mess menu (Katori Vision) →
          </Link>
          <Link href="/marketplace" className="btn-secondary" style={{ textDecoration: "none" }}>
            Reverse Marketplace →
          </Link>
          <Link href="/pulse" className="btn-secondary" style={{ textDecoration: "none" }}>
            Campus Pulse &amp; Demand Radar →
          </Link>
          <Link href="/study" className="btn-secondary" style={{ textDecoration: "none" }}>
            Open anonymous /study test →
          </Link>
        </div>
      </div>
    </div>
  );
}

