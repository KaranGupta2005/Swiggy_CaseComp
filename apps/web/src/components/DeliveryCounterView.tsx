"use client";

import React, { useState } from "react";
import { formatIstMinutes, type RunView } from "@katori/shared";

interface DeliveryCounterViewProps {
  run: RunView;
  busy: boolean;
  onArrive: () => Promise<void>;
  onRedeem: (code: string) => Promise<{ ok: boolean; message: string }>;
}

export function DeliveryCounterView({
  run,
  busy,
  onArrive,
  onRedeem
}: DeliveryCounterViewProps) {
  const [codeInput, setCodeInput] = useState("");
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const totalQty = run.dispatch?.quantity ?? 0;
  const pct = totalQty > 0 ? Math.min(100, Math.round((run.collectedCount / totalQty) * 100)) : 0;

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setRedeemFeedback(null);
    const result = await onRedeem(codeInput.trim().toUpperCase());
    setRedeemFeedback(result);
    if (result.ok) {
      setCodeInput("");
    }
  }

  return (
    <div className="ops-layout">
      <div className="ops-primary">
        <div className="section-eyebrow">Single drop · Counter handoff</div>
        <h2 className="ops-heading">{run.settings.pickupLabel}</h2>
        <p className="hero-sub">
          {run.settings.pickupNote}. One sealed batch — zero room numbers, zero unattended trays inside the mess.
        </p>

        {!run.dispatch ? (
          <div className="quiet-callout">
            {run.status === "CANCELLED"
              ? `Drop cancelled below ${run.threshold} (${run.cancelledBatchCount} reserved). No rider dispatch created.`
              : "No sealed batch yet. Waiting for cutoff to lock and partner to mark packed."}
          </div>
        ) : (
          <>
            <div className="detail-list">
              <div className="detail-row">
                <span>Sealed batch</span>
                <strong className="mono">{run.dispatch.sealedBatchCode}</strong>
              </div>
              <div className="detail-row">
                <span>Quantity &amp; portion</span>
                <strong className="tabular">{run.dispatch.quantity} × {run.dispatch.portionGrams} g</strong>
              </div>
              <div className="detail-row">
                <span>Pickup window</span>
                <strong className="tabular">
                  {formatIstMinutes(run.dispatch.pickupStartMin)}–{formatIstMinutes(run.dispatch.pickupEndMin)}
                </strong>
              </div>
              <div className="detail-row">
                <span>Site note</span>
                <span>{run.settings.walkEstimateLabel}</span>
              </div>
            </div>

            {run.status === "LOCKED" && (
              <p className="quiet-note" style={{ color: "var(--warn-ink)" }}>
                Waiting for the kitchen to mark this sealed batch packed before rider dispatch.
              </p>
            )}

            {run.status === "PACKED" && (
              <button type="button" className="btn-primary" onClick={onArrive} disabled={busy}>
                Mark arrived at {run.settings.pickupLabel}
              </button>
            )}

            {(run.status === "ARRIVED" || run.status === "COMPLETED") && (
              <div className="inline-confirm">
                {run.status === "ARRIVED"
                  ? `Batch arrived at ${run.settings.pickupLabel}. Verify each student’s one-time code before handoff.`
                  : "All bowls in this sealed batch have been handed off."}
              </div>
            )}

            {/* Real handoff progress bar */}
            <div style={{ marginTop: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
                <span style={{ fontWeight: 600, color: "var(--ink-secondary)" }}>Handoff progress</span>
                <span className="tabular" style={{ fontWeight: 800 }}>
                  {run.collectedCount} / {totalQty}
                </span>
              </div>
              <div className="meter-track">
                <div className="meter-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="receipt-sheet">
        <h3 className="receipt-title" style={{ fontSize: 18 }}>Verify pickup code</h3>
        <p className="quiet-note" style={{ margin: 0 }}>
          Students reveal a private one-time code once the batch arrives. Each code can be redeemed exactly once.
        </p>

        <form onSubmit={handleRedeem} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <label className="field-label">
            One-time code
            <input
              type="text"
              className="field-input mono code-input-hero"
              placeholder="KTR-48AB"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          <button
            type="submit"
            className="btn-primary"
            disabled={busy || !codeInput.trim()}
          >
            Confirm one handoff
          </button>
        </form>

        {redeemFeedback && (
          <div
            role="status"
            className={redeemFeedback.ok ? "inline-confirm" : "error-inline"}
          >
            {redeemFeedback.message}
          </div>
        )}

        <div className="detail-list" style={{ marginTop: 4 }}>
          <div className="detail-row">
            <span>Remaining at counter</span>
            <strong className="tabular">{Math.max(0, totalQty - run.collectedCount)}</strong>
          </div>
          <div className="detail-row">
            <span>Outside-food rule</span>
            <span>Unverified for this counter</span>
          </div>
        </div>
      </div>
    </div>
  );
}
