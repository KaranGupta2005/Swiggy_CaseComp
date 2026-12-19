"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { MarketplaceOfferView } from "@katori/shared";
import { KatoriEcosystemBar } from "@/components/KatoriNav";
import { getDishImage } from "@/lib/foodImages";
import {
  fetchMarketplace,
  postCraving,
  postPartnerOffer,
  postReserveOffer,
  type MarketplaceSnapshot
} from "@/lib/aiApi";

const QUICK_CRAVINGS = [
  "I wish we had paneer masala tonight",
  "Chilled boondi raita would be great",
  "Something crispy like aloo jeera",
  "Dry pindi chole with rotis"
];

export default function MarketplacePage() {
  const [snapshot, setSnapshot] = useState<MarketplaceSnapshot | null>(null);
  const [viewMode, setViewMode] = useState<"student" | "partner">("student");
  const [cravingText, setCravingText] = useState("");
  const [maxPrice, setMaxPrice] = useState(55);
  const [cravingNotice, setCravingNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Partner offer composer
  const [partnerId, setPartnerId] = useState("partner-rohini");
  const [dishName, setDishName] = useState("Shahi Paneer Mini Katori");
  const [category, setCategory] = useState("paneer");
  const [portionGrams, setPortionGrams] = useState(120);
  const [foodPriceInr, setFoodPriceInr] = useState(42);
  const [minBatch, setMinBatch] = useState(10);
  const [prepMinutes, setPrepMinutes] = useState(18);
  const [partnerNotice, setPartnerNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchMarketplace()
      .then(setSnapshot)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load marketplace."));
  }, []);

  useEffect(() => {
    load();
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/ai/marketplace/stream");
      es.addEventListener("market_updated", load);
    } catch {}
    const poll = window.setInterval(load, 4000);
    return () => {
      es?.close();
      window.clearInterval(poll);
    };
  }, [load]);

  async function handleSubmitCraving(e: React.FormEvent) {
    e.preventDefault();
    if (!cravingText.trim()) return;
    setError(null);
    setCravingNotice(null);
    setBusy(true);
    try {
      const res = await postCraving({
        text: cravingText.trim(),
        mealSlot: "Wednesday · Dinner",
        preferredMaxPriceInr: maxPrice,
        pickupLabel: "Pickup A · Proposed"
      });
      setSnapshot(res.snapshot);
      setCravingNotice(
        res.deduplicated
          ? `Your anonymous craving in "${res.category}" is already counted for tonight (duplicate prevented).`
          : `Anonymous demand added to "${res.category}". Interest signals stay separate from confirmed reservations.`
      );
      setCravingText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit craving.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishOffer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPartnerNotice(null);
    setBusy(true);
    try {
      const res = await postPartnerOffer({
        partnerId,
        dishName,
        category,
        portionGrams: Number(portionGrams),
        foodPriceInr: Number(foodPriceInr),
        dropFeeInr: 5,
        minBatch: Number(minBatch),
        maxCapacity: 20,
        prepMinutes: Number(prepMinutes),
        pickupWindow: "7:20 pm–7:30 pm",
        dietaryLabel: "Vegetarian",
        allergens: ["Contains milk (unverified — confirm with kitchen)"]
      });
      setSnapshot(res.snapshot);
      setPartnerNotice(`Published simulated offer "${res.offer.dishName}" at 0 confirmed reservations.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish offer.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReserveOffer(offer: MarketplaceOfferView) {
    setError(null);
    setBusy(true);
    try {
      const res = await postReserveOffer(offer.offerId);
      setSnapshot(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reserve offer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <KatoriEcosystemBar subtitle="Reverse Marketplace · Simulated demand & offers" />

      <main className="main-container">
        <div className="sub-header-row" style={{ marginBottom: 18 }}>
          <div>
            <div className="context-line">
              <span>Demand-first marketplace</span>
              <span className="dot-sep" aria-hidden="true">·</span>
              <span>3 fictional local kitchens</span>
            </div>
            <h1 className="hero-heading">Reverse Marketplace</h1>
            <p className="hero-sub">
              Cravings aggregate anonymously before kitchens commit. Simulated partners publish competing structured offers — students always choose and confirm explicitly.
            </p>
          </div>
          <div className="role-tabs" role="tablist" aria-label="Marketplace view">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "student"}
              className={`role-tab${viewMode === "student" ? " active" : ""}`}
              onClick={() => setViewMode("student")}
            >
              Student view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "partner"}
              className={`role-tab${viewMode === "partner" ? " active" : ""}`}
              onClick={() => setViewMode("partner")}
            >
              Partner demand screen
            </button>
          </div>
        </div>

        {error && <div className="error-inline" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

        {viewMode === "student" ? (
          <div className="ops-layout" style={{ alignItems: "start" }}>
            {/* Express a craving */}
            <div className="receipt-sheet">
              <h2 className="receipt-title" style={{ fontSize: 19 }}>Wish for a dish tonight</h2>
              <p className="quiet-note" style={{ margin: 0 }}>
                Signals are grouped anonymously by category and deduplicated per student. Expressing a craving is never an order or payment.
              </p>

              <form onSubmit={handleSubmitCraving} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label className="field-label">
                  What would you like beside tonight’s mess meal?
                  <input
                    className="field-input"
                    placeholder="e.g. I wish we had paneer tonight"
                    value={cravingText}
                    onChange={(e) => setCravingText(e.target.value)}
                  />
                </label>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {QUICK_CRAVINGS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="chip-btn"
                      style={{ minHeight: 34, fontSize: 12, padding: "0 11px" }}
                      onClick={() => setCravingText(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>

                <label className="field-label">
                  Preferred max total price (₹)
                  <input
                    type="number"
                    className="field-input tabular"
                    min={20}
                    max={250}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value) || 50)}
                  />
                </label>

                <button type="submit" className="btn-primary" disabled={busy || !cravingText.trim()}>
                  Send anonymous craving signal
                </button>
              </form>

              {cravingNotice && <div className="inline-confirm">{cravingNotice}</div>}

              <div className="detail-list" style={{ marginTop: 4 }}>
                <div className="metric-label">Current aggregated cravings (separate from reservations)</div>
                {(snapshot?.aggregates ?? []).map((agg) => (
                  <div key={agg.category} className="detail-row">
                    <span>
                      <strong>{agg.label}</strong>{" "}
                      <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                        · avg max ₹{agg.avgMaxPriceInr}
                      </span>
                    </span>
                    <strong className="tabular">{agg.interestedCount} interested</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Compare competing offers */}
            <div className="ops-primary">
              <div className="section-eyebrow">Live offers from fictional partners (simulated)</div>
              {(snapshot?.offers ?? []).map((offer) => (
                <article key={offer.offerId} className={`receipt-sheet${offer.isRecommended ? " rec-highlight" : ""}`} style={{ padding: 18, gap: 12 }}>
                  <img
                    src={getDishImage(offer.dishName, offer.category)}
                    alt={offer.dishName}
                    className="offer-card-photo"
                    loading="lazy"
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                    <div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                        <strong style={{ fontSize: 17 }}>{offer.dishName}</strong>
                        {offer.isRecommended && (
                          <span className="status-tag" style={{ background: "var(--orange-soft)", color: "var(--orange-deep)" }}>
                            Recommended
                          </span>
                        )}
                        {offer.status === "LOCKED" && (
                          <span className="status-tag" style={{ background: "var(--confirmed-soft)", color: "var(--confirmed)" }}>
                            Threshold met · Ticket ready
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 2 }}>
                        {offer.partnerName} · {offer.portionGrams} g · {offer.prepMinutes} min prep
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong className="tabular" style={{ fontSize: 22 }}>₹{offer.totalPriceInr}</strong>
                      <div style={{ fontSize: 11, color: "var(--ink-muted)" }} className="tabular">
                        ₹{offer.foodPriceInr} + ₹{offer.dropFeeInr} drop
                      </div>
                    </div>
                  </div>

                  {offer.recommendationReason && (
                    <div className="quiet-callout" style={{ padding: "8px 11px", fontSize: 12.5 }}>
                      <strong>Why recommended:</strong> {offer.recommendationReason}
                    </div>
                  )}

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 12.5, color: "var(--ink-secondary)" }} className="tabular">
                    <span><strong>{offer.confirmedCount}</strong> / {offer.minBatch} min (max {offer.maxCapacity})</span>
                    <span>Pickup {offer.pickupWindow}</span>
                    <span>{offer.dietaryLabel} · {offer.allergens.join(", ")}</span>
                  </div>

                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{
                        width: `${Math.min(100, Math.round((offer.confirmedCount / Math.max(1, offer.minBatch)) * 100))}%`,
                        background: offer.status === "LOCKED" ? "var(--confirmed)" : "var(--orange)"
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className={offer.myReserved ? "btn-primary confirmed" : "btn-primary"}
                    disabled={busy || offer.myReserved || offer.confirmedCount >= offer.maxCapacity}
                    onClick={() => handleReserveOffer(offer)}
                  >
                    {offer.myReserved
                      ? offer.status === "LOCKED"
                        ? "Confirmed · Batch locked"
                        : "Seat held · waiting for threshold"
                      : `Confirm demo reservation (₹${offer.totalPriceInr})`}
                  </button>
                </article>
              ))}
              <p className="quiet-note">
                Existing Swiggy APIs are not claimed to support restaurant bidding. All partner actions here are local simulations.
              </p>
            </div>
          </div>
        ) : (
          /* PARTNER DEMAND SCREEN */
          <div className="ops-layout" style={{ alignItems: "start" }}>
            <div className="ops-primary">
              <div className="section-eyebrow">Live anonymous demand queue</div>
              {(snapshot?.aggregates ?? []).map((agg) => (
                <div key={agg.category} className="receipt-sheet" style={{ padding: 16, gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <strong style={{ fontSize: 17 }}>{agg.label}</strong>
                    <span className="tabular" style={{ fontSize: 22, fontWeight: 800, color: "var(--btn-rust)" }}>
                      {agg.interestedCount}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }} className="tabular">
                    {agg.mealSlot} · {agg.pickupLabel} · Price range ₹{agg.minMaxPriceInr}–₹{agg.maxMaxPriceInr} · {agg.timeRemainingMin} min left
                  </div>
                  <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    Examples: {agg.samplePhrases.map((p) => `“${p}”`).join(" · ")}
                  </div>
                </div>
              ))}
            </div>

            <div className="receipt-sheet">
              <h2 className="receipt-title" style={{ fontSize: 19 }}>Respond with structured offer</h2>
              <form onSubmit={handlePublishOffer} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label className="field-label">
                  Fictional partner kitchen
                  <select className="field-input" value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                    {(snapshot?.partners ?? []).map((p) => (
                      <option key={p.partnerId} value={p.partnerId}>
                        {p.name} — {p.areaLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Dish name
                  <input className="field-input" value={dishName} onChange={(e) => setDishName(e.target.value)} />
                </label>
                <div className="field-grid">
                  <label className="field-label">
                    Category
                    <select className="field-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="paneer">Paneer</option>
                      <option value="chole_rajma">Chole / Rajma</option>
                      <option value="dry_veg">Dry veg</option>
                      <option value="raita_curd">Raita / Curd</option>
                      <option value="papad_crunch">Papad / Crunchy</option>
                      <option value="dal">Rich dal</option>
                    </select>
                  </label>
                  <label className="field-label">
                    Portion (g)
                    <input type="number" className="field-input tabular" value={portionGrams} onChange={(e) => setPortionGrams(Number(e.target.value))} />
                  </label>
                  <label className="field-label">
                    Food price (₹)
                    <input type="number" className="field-input tabular" value={foodPriceInr} onChange={(e) => setFoodPriceInr(Number(e.target.value))} />
                  </label>
                  <label className="field-label">
                    Min batch
                    <input type="number" className="field-input tabular" value={minBatch} onChange={(e) => setMinBatch(Number(e.target.value))} />
                  </label>
                  <label className="field-label">
                    Prep time (min)
                    <input type="number" className="field-input tabular" value={prepMinutes} onChange={(e) => setPrepMinutes(Number(e.target.value))} />
                  </label>
                </div>
                <button type="submit" className="btn-primary" disabled={busy}>
                  Publish offer · starts at 0 confirmed
                </button>
              </form>
              {partnerNotice && <div className="inline-confirm">{partnerNotice}</div>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

