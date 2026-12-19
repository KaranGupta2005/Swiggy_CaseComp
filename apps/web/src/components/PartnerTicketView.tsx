"use client";

import React, { useEffect, useState } from "react";
import {
  computeBatchContribution,
  formatInr,
  formatIstMinutes,
  type DishCandidate,
  type RunView
} from "@katori/shared";
import {
  searchMcpDishes,
  startMcpOAuthApi,
  type McpSearchResponse
} from "@/lib/api";

interface PartnerTicketViewProps {
  run: RunView;
  busy: boolean;
  onPublish: (dish: DishCandidate) => Promise<void>;
  onPack: () => Promise<void>;
  onSimulateDemand: () => Promise<void>;
  onAdvanceToCutoff: () => Promise<void>;
  onResetQuickDemo: () => Promise<void>;
}

export function PartnerTicketView({
  run,
  busy,
  onPublish,
  onPack,
  onSimulateDemand,
  onAdvanceToCutoff,
  onResetQuickDemo
}: PartnerTicketViewProps) {
  const [query, setQuery] = useState("paneer masala");
  const [searchResult, setSearchResult] = useState<McpSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedDishId, setSelectedDishId] = useState<string>("paneer-masala-katori");
  const [oauthMsg, setOauthMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSearching(true);
    searchMcpDishes("paneer masala")
      .then((res) => {
        if (!active) return;
        setSearchResult(res);
        if (res.candidates[0]) setSelectedDishId(res.candidates[0].id);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setSearching(false);
      });
    return () => {
      active = false;
    };
  }, [run.runId]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await searchMcpDishes(query);
      setSearchResult(res);
      if (res.candidates[0]) setSelectedDishId(res.candidates[0].id);
    } finally {
      setSearching(false);
    }
  }

  async function handleStartMcpLogin() {
    setOauthMsg(null);
    const res = await startMcpOAuthApi();
    if (res.ok && res.authUrl) {
      window.open(res.authUrl, "_blank", "noopener,noreferrer");
      setOauthMsg("Opened Swiggy Builders localhost OAuth sign-in in a new tab.");
    } else {
      setOauthMsg(res.missingStep || res.error || "MCP OAuth unavailable in this environment.");
    }
  }

  const selectedCandidate =
    searchResult?.candidates.find((c) => c.id === selectedDishId) ??
    searchResult?.candidates[0] ??
    null;

  const econQty = run.dispatch?.quantity ?? (run.status === "CANCELLED" ? 0 : run.activeCount);
  const econ = computeBatchContribution(
    {
      foodPriceInr: run.settings.foodPriceInr,
      dropFeeInr: run.settings.dropFeeInr,
      partnerPayoutInr: run.settings.partnerPayoutInr,
      variableCostInr: run.settings.variableCostInr,
      fixedBatchCostInr: run.settings.fixedBatchCostInr
    },
    econQty,
    econQty
  );

  // ========== STATE 1: SIGNALING (6:10 pm) ==========
  if (run.status === "SIGNALING") {
    return (
      <div className="ops-layout">
        <div className="ops-primary">
          <div className="section-eyebrow">Partner view · Anonymous demand only</div>
          <h2 className="ops-heading">Empty-bowl signals for tonight</h2>
          <p className="hero-sub">
            An interest tap is never a reservation. No kitchen prepares food or commits until you publish one feasible side.
          </p>

          <div className="metric-trio">
            <div className="metric-cell">
              <span className="metric-label">Lauki swaps</span>
              <strong className="metric-num tabular">{run.signalSummary.byCompartment.lauki}</strong>
            </div>
            <div className="metric-cell">
              <span className="metric-label">Something richer</span>
              <strong className="metric-num tabular">{run.signalSummary.byPreference.richer}</strong>
            </div>
            <div className="metric-cell">
              <span className="metric-label">Something crunchy</span>
              <strong className="metric-num tabular">{run.signalSummary.byPreference.crunchy}</strong>
            </div>
          </div>

          <p className="quiet-note">
            Aggregate counts only. Zero student names, room numbers, roll numbers, or pickup codes are ever visible to kitchens.
          </p>
        </div>

        <div className="receipt-sheet">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h3 className="receipt-title" style={{ fontSize: 18 }}>Find a matching dish</h3>
            <span
              className="status-tag"
              style={{
                background: run.dataSource.mcpConnected ? "var(--confirmed-soft)" : "var(--warn-soft)",
                color: run.dataSource.mcpConnected ? "var(--confirmed)" : "var(--warn-ink)"
              }}
            >
              {searchResult?.label || run.dataSource.mcpLabel}
            </span>
          </div>

          <form onSubmit={handleSearch} style={{ display: "flex", gap: 8 }}>
            <input
              type="text"
              className="field-input"
              aria-label="Search dish for tonight's side"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="paneer masala"
            />
            <button type="submit" className="btn-secondary" style={{ width: "auto", flexShrink: 0, padding: "0 16px" }} disabled={searching}>
              {searching ? "Checking…" : "Search"}
            </button>
          </form>

          {searchResult && (
            <p className="quiet-note" style={{ margin: 0 }}>{searchResult.notice}</p>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {(searchResult?.candidates ?? []).map((dish) => {
              const isSelected = selectedCandidate?.id === dish.id;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => setSelectedDishId(dish.id)}
                  className={`dish-row${isSelected ? " selected" : ""}`}
                >
                  <div style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 14.5 }}>{dish.name}</strong>
                    <span className="tabular" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>
                      {dish.samplePriceInr !== null ? `₹${dish.samplePriceInr} ref` : "Unpriced"}
                    </span>
                  </div>
                  <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                    {dish.restaurantName} · {dish.portionGrams} g proposed · {dish.dietaryLabel}
                  </span>
                  <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                    {dish.sourceLabel} · {dish.allergens.join(", ")}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn-primary"
            disabled={busy || !selectedCandidate}
            onClick={() => selectedCandidate && onPublish(selectedCandidate)}
          >
            Publish offer · starts at 0 reservations
          </button>

          <button
            type="button"
            className="btn-ghost"
            style={{ alignSelf: "flex-start", paddingLeft: 0, textAlign: "left", fontSize: 12.5 }}
            onClick={handleStartMcpLogin}
          >
            Optional: connect read-only Swiggy Food MCP (localhost OAuth)
          </button>
          {oauthMsg && <p className="quiet-note" style={{ margin: 0 }}>{oauthMsg}</p>}
        </div>
      </div>
    );
  }

  // ========== STATE 2: CANCELLED ==========
  if (run.status === "CANCELLED") {
    return (
      <div className="ops-layout">
        <div className="kitchen-ticket">
          <div className="ticket-top">
            <span className="mono ticket-code">NO DISPATCH</span>
            <span className="ticket-stamp stamp-cancel">CANCELLED</span>
          </div>
          <hr className="ticket-rule" />
          <div className="ticket-qty-hero tabular" style={{ color: "var(--danger-ink)" }}>0</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>
            Ended at {run.cancelledBatchCount} of {run.threshold} · Cutoff {formatIstMinutes(run.settings.cutoffMin)}
          </div>
          <p className="quiet-note" style={{ marginTop: 8 }}>
            Nothing prepared. Nothing dispatched. Zero charge to any student.
          </p>
          <hr className="ticket-rule" />
          <button type="button" className="btn-primary" onClick={onResetQuickDemo} disabled={busy}>
            Start fresh 9/10 rehearsal
          </button>
        </div>

        <div className="ops-aside">
          <div className="section-eyebrow">Why cancellation protects everyone</div>
          <div className="detail-list">
            <div className="detail-row">
              <span>Partner waste</span>
              <strong>0 bowls prepared</strong>
            </div>
            <div className="detail-row">
              <span>Rider dispatch cost</span>
              <strong className="tabular">₹0</strong>
            </div>
            <div className="detail-row">
              <span>Student charge</span>
              <strong className="tabular">₹0</strong>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ========== STATE 3: OPEN (Preview before cutoff) ==========
  if (run.status === "OPEN") {
    return (
      <div className="ops-layout">
        <div className="kitchen-ticket">
          <div className="ticket-top">
            <span className="mono ticket-code">PREVIEW · {run.simTimeFormatted} IST</span>
            <span className="ticket-stamp stamp-hold">DO NOT PREP</span>
          </div>
          <hr className="ticket-rule" />
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink-secondary)" }}>
            {run.activeOffer?.title || "Side offer"} · {run.settings.portionGrams} g katori
          </div>
          <div className="ticket-qty-hero tabular" style={{ marginTop: 6 }}>
            {run.activeCount}
            <span style={{ fontSize: 24, fontWeight: 600, color: "var(--ink-muted)" }}>
              {" "}/ {run.threshold} min
            </span>
          </div>
          <p className="quiet-note" style={{ marginTop: 8 }}>
            Preparation starts only after <strong className="tabular">{formatIstMinutes(run.settings.cutoffMin)}</strong> locks
            at least {run.threshold} individual reservations.
          </p>
          <hr className="ticket-rule" />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {run.activeCount < 9 && (
              <button type="button" className="btn-secondary" disabled={busy} onClick={onSimulateDemand}>
                Simulate 9 demo reservations
              </button>
            )}
            <button type="button" className="btn-primary" disabled={busy} onClick={onAdvanceToCutoff}>
              Advance clock to cutoff ({formatIstMinutes(run.settings.cutoffMin)})
            </button>
          </div>
        </div>

        <div className="ops-aside">
          <div className="section-eyebrow">Illustrative batch economics</div>
          <div className="detail-list">
            <div className="detail-row">
              <span>Partner payout / bowl</span>
              <strong className="tabular">₹{run.settings.partnerPayoutInr}</strong>
            </div>
            <div className="detail-row">
              <span>Est. payout if locked now</span>
              <strong className="tabular">
                {run.activeCount >= run.threshold ? formatInr(run.activeCount * run.settings.partnerPayoutInr) : "₹0 (below min)"}
              </strong>
            </div>
            <div className="detail-row">
              <span>Fixed drop cost</span>
              <strong className="tabular">₹{run.settings.fixedBatchCostInr}</strong>
            </div>
            <div className="detail-row">
              <span>Projected contribution</span>
              <strong className="tabular" style={{ color: econ.netContributionInr >= 0 ? "var(--confirmed)" : "var(--danger-ink)" }}>
                {run.activeCount >= run.threshold ? formatInr(econ.netContributionInr) : "₹0"}
              </strong>
            </div>
          </div>
          <p className="quiet-note">Illustrative model only; excludes taxes and tech costs. Replace with real kitchen quote before live trial.</p>
        </div>
      </div>
    );
  }

  // ========== STATE 4: LOCKED / PACKED / ARRIVED / COMPLETED ==========
  const dispatch = run.dispatch;
  const isPackedOrLater = run.status === "PACKED" || run.status === "ARRIVED" || run.status === "COMPLETED";

  return (
    <div className="ops-layout">
      <div className="kitchen-ticket">
        <div className="ticket-top">
          <span className="mono ticket-code">TICKET · {dispatch?.sealedBatchCode || "BATCH"}</span>
          <span className={`ticket-stamp ${isPackedOrLater ? "stamp-packed" : "stamp-live"}`}>
            {run.status === "LOCKED"
              ? "LOCKED · PREP NOW"
              : run.status === "PACKED"
                ? "PACKED"
                : run.status === "ARRIVED"
                  ? "ARRIVED"
                  : "COMPLETED"}
          </span>
        </div>

        <hr className="ticket-rule" />

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div className="mono ticket-micro">PREPARE EXACTLY</div>
            <div className="ticket-qty-hero tabular">{dispatch?.quantity ?? run.activeCount}</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
              {run.activeOffer?.title || "Paneer Masala Katori"}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div className="mono ticket-micro">PORTION</div>
            <div className="tabular" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>
              {dispatch?.portionGrams ?? run.settings.portionGrams} g
            </div>
            <div className="mono ticket-micro" style={{ marginTop: 14 }}>PREP DEADLINE</div>
            <div className="tabular" style={{ fontSize: 22, fontWeight: 800, color: "var(--btn-rust)" }}>
              {formatIstMinutes(dispatch?.prepDeadlineMin ?? run.settings.prepDeadlineMin)}
            </div>
          </div>
        </div>

        <hr className="ticket-rule" />

        <div className="detail-list" style={{ borderTop: 0, paddingTop: 0 }}>
          <div className="detail-row">
            <span>Drop point</span>
            <strong>{run.settings.pickupLabel}</strong>
          </div>
          <div className="detail-row">
            <span>Pickup window</span>
            <strong className="tabular">
              {formatIstMinutes(run.settings.pickupStartMin)}–{formatIstMinutes(run.settings.pickupEndMin)}
            </strong>
          </div>
          <div className="detail-row">
            <span>Dispatch count</span>
            <strong>1 sealed crate · no room numbers</strong>
          </div>
        </div>

        <div style={{ marginTop: 20 }}>
          {run.status === "LOCKED" && (
            <button type="button" className="btn-primary confirmed" onClick={onPack} disabled={busy}>
              Mark sealed batch packed ({dispatch?.quantity ?? run.activeCount} bowls)
            </button>
          )}
          {isPackedOrLater && (
            <div className="inline-confirm">
              {run.status === "PACKED" && "Sealed batch packed and ready for single-drop rider pickup."}
              {run.status === "ARRIVED" && "Arrived at Pickup A · Proposed. Counter is redeeming individual codes."}
              {run.status === "COMPLETED" && "All bowls in this sealed batch have been handed off."}
            </div>
          )}
        </div>
      </div>

      <div className="ops-aside">
        <div className="section-eyebrow">Sealed batch checklist</div>
        <div className="detail-list">
          <div className="detail-row">
            <span>Portion weight</span>
            <strong className="tabular">{dispatch?.portionGrams ?? run.settings.portionGrams} g per sealed bowl</strong>
          </div>
          <div className="detail-row">
            <span>Allergen label</span>
            <strong>{run.activeOffer?.allergens.join(", ") || "Contains milk"}</strong>
          </div>
          <div className="detail-row">
            <span>Partner payout (illustrative)</span>
            <strong className="tabular">{formatInr(econ.totalPartnerPayoutInr)}</strong>
          </div>
          <div className="detail-row">
            <span>Handed off so far</span>
            <strong className="tabular">{run.collectedCount} / {dispatch?.quantity ?? run.activeCount}</strong>
          </div>
        </div>
        <p className="quiet-note">
          Simulated kitchen ticket. Partners see batch aggregates only — never student identities or pickup codes.
        </p>
      </div>
    </div>
  );
}
