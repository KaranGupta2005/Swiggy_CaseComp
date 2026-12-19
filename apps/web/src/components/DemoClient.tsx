"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, ScanLine, X } from "lucide-react";
import {
  formatIstMinutes,
  type CravingPreference,
  type DishCandidate,
  type Role,
  type RunView,
  type ScenarioKey,
  type TrayCompartmentId
} from "@katori/shared";
import {
  ClientApiError,
  advanceClockApi,
  arriveBatchApi,
  createScenarioRun,
  fetchCurrentRun,
  packBatchApi,
  publishOfferApi,
  redeemCodeApi,
  reserveApi,
  sendSignal,
  simulateDemandApi,
  submitFeedbackApi,
  updateSettingsApi,
  withdrawApi
} from "@/lib/api";
import { getDishImage } from "@/lib/foodImages";
import { KatoriLogo } from "./KatoriLogo";
import { PhotoThali } from "./PhotoThali";
import { BowlProgressStrip } from "./BowlProgressStrip";
import { PartnerTicketView } from "./PartnerTicketView";
import { DeliveryCounterView } from "./DeliveryCounterView";
import { DemoDrawer } from "./DemoDrawer";
import { TasteAndBudgetStrip } from "./TasteAndBudgetStrip";

const RUN_STORAGE_KEY = "katori_active_run_id";

const DISCOVERY_GALLERY = [
  {
    id: "paneer-masala-katori",
    name: "Paneer masala",
    price: 49,
    desc: "Rich tomato-butter gravy · 120 g sealed bowl",
    image: "/images/paneer-masala.jpg"
  },
  {
    id: "dal-makhani-katori",
    name: "Dal makhani",
    price: 49,
    desc: "Slow-simmered black dal · 140 g sealed bowl",
    image: "/images/dal-makhani.jpg"
  },
  {
    id: "pindi-chole-katori",
    name: "Pindi chole",
    price: 44,
    desc: "Tangy spiced chickpeas · 130 g sealed bowl",
    image: "/images/chole.jpg"
  },
  {
    id: "boondi-raita-cup",
    name: "Boondi raita",
    price: 30,
    desc: "Chilled spiced curd · 100 g sealed cup",
    image: "/images/boondi-raita.jpg"
  }
];

export function DemoClient() {
  const [run, setRun] = useState<RunView | null>(null);
  const [role, setRole] = useState<Role>("student");
  const [selectedCompartment, setSelectedCompartment] = useState<TrayCompartmentId | null>("lauki");
  const [craving, setCraving] = useState<CravingPreference>("richer");
  const [previewDishId, setPreviewDishId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveNotice, setLiveNotice] = useState<string>("");
  const [scannedMealBanner, setScannedMealBanner] = useState<{
    mealLabel: string;
    dishes: string[];
    sourceLabel: string;
  } | null>(null);
  const lastFetchedRef = useRef<string>("");

  const applyRun = useCallback((next: RunView) => {
    setRun(next);
    lastFetchedRef.current = next.runId;
    try {
      window.sessionStorage.setItem(RUN_STORAGE_KEY, next.runId);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem("katori_scanned_meal");
      if (raw) {
        const parsed = JSON.parse(raw) as {
          mealLabel: string;
          dishes: string[];
          sourceLabel: string;
        };
        if (Array.isArray(parsed.dishes) && parsed.dishes.length > 0) {
          setScannedMealBanner(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let savedRunId: string | undefined;
    try {
      savedRunId = window.sessionStorage.getItem(RUN_STORAGE_KEY) || undefined;
    } catch {
      savedRunId = undefined;
    }
    fetchCurrentRun(savedRunId)
      .then((data) => {
        applyRun(data);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Could not load Katori server.");
      });
  }, [applyRun]);

  // Real-time SSE sync + 2s fallback polling
  useEffect(() => {
    const activeRunId = run?.runId;
    if (!activeRunId) return;

    let closed = false;
    let eventSource: EventSource | null = null;
    const refresh = () => {
      if (closed) return;
      fetchCurrentRun(activeRunId)
        .then((next) => {
          if (!closed && next.runId === activeRunId) {
            setRun((prev) =>
              !prev || next.version !== prev.version || next.feedbackCount !== prev.feedbackCount
                ? next
                : prev
            );
          }
        })
        .catch(() => {});
    };

    try {
      eventSource = new EventSource(`/api/runs/${encodeURIComponent(activeRunId)}/stream`);
      eventSource.addEventListener("run_updated", refresh);
    } catch {
      // fallback polling handles updates
    }

    const pollId = window.setInterval(refresh, 2000);
    return () => {
      closed = true;
      window.clearInterval(pollId);
      eventSource?.close();
    };
  }, [run?.runId]);

  const handleAction = useCallback(
    async (fn: () => Promise<RunView>, noticeText?: string): Promise<boolean> => {
      setErrorMsg(null);
      setBusy(true);
      try {
        const next = await fn();
        applyRun(next);
        if (noticeText) setLiveNotice(noticeText);
        return true;
      } catch (err) {
        const msg = err instanceof ClientApiError ? err.message : "Action failed. Please retry.";
        setErrorMsg(msg);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [applyRun]
  );

  const hasActiveReservation =
    run?.myReservation?.status === "ACTIVE" || run?.myReservation?.status === "COLLECTED";

  const activeDishImage = useMemo(() => {
    if (previewDishId) return getDishImage(previewDishId);
    if (run?.activeOffer) return getDishImage(run.activeOffer.sourceDishId || run.activeOffer.title);
    return "/images/paneer-masala.jpg";
  }, [previewDishId, run?.activeOffer]);

  const activeDishMeta = useMemo(() => {
    if (previewDishId) {
      const g = DISCOVERY_GALLERY.find((d) => d.id === previewDishId);
      if (g) return { title: g.name, price: g.price, grams: run?.settings.portionGrams ?? 120 };
    }
    return {
      title: run?.activeOffer?.title?.replace(/\s*katori$/i, "") || "Paneer masala",
      price: (run?.settings.foodPriceInr ?? 44) + (run?.settings.dropFeeInr ?? 5),
      grams: run?.activeOffer?.portionGrams ?? run?.settings.portionGrams ?? 120
    };
  }, [previewDishId, run?.activeOffer, run?.settings.dropFeeInr, run?.settings.foodPriceInr, run?.settings.portionGrams]);

  function handleSelectCompartment(id: TrayCompartmentId) {
    setErrorMsg(null);
    setSelectedCompartment(id);
    if (id === "lauki") {
      setLiveNotice(
        run?.activeOffer
          ? `Selected lauki sabzi. Suggested side: ${run.activeOffer.title}.`
          : "Selected lauki sabzi. Choose what you would prefer instead."
      );
    } else {
      const name = run?.settings.menuItems.find((m) => m.id === id)?.name || id;
      setLiveNotice(`${name} is included in tonight's mess meal.`);
    }
  }

  async function handleSubmitSignal(pref: CravingPreference) {
    if (!run) return;
    setCraving(pref);
    const comp = selectedCompartment || "lauki";
    await handleAction(
      () => sendSignal(run.runId, comp, pref),
      `Anonymous ${pref} signal recorded for ${comp}. An interest tap is not a reservation.`
    );
  }

  async function handleReserve() {
    if (!run) return;
    const nextCount = run.activeCount + 1;
    const ok = await handleAction(
      () => reserveApi(run.runId),
      `Reservation confirmed. ${nextCount >= run.threshold ? `${run.threshold} reached · Locks at ${formatIstMinutes(run.settings.cutoffMin)}.` : `Seat held.`}`
    );
    if (ok) {
      setReviewOpen(false);
      setSelectedCompartment("lauki");
    }
  }

  async function handleWithdraw() {
    if (!run) return;
    await handleAction(
      () => withdrawApi(run.runId),
      "Your reservation was withdrawn. ₹0 charged."
    );
  }

  async function handleSwitchScenario(scenario: ScenarioKey) {
    setReviewOpen(false);
    setPreviewDishId(null);
    const ok = await handleAction(
      () => createScenarioRun(scenario, false),
      scenario === "quick_demo"
        ? "Loaded Quick demo at 6:44 pm with 9 seeded reservations."
        : "Loaded How this offer started scenario at 6:10 pm with 0 reservations."
    );
    if (ok) {
      setSelectedCompartment("lauki");
      setRole("student");
      setDrawerOpen(false);
    }
  }

  async function handleResetRun() {
    if (!run) return;
    setReviewOpen(false);
    setPreviewDishId(null);
    const ok = await handleAction(
      () => createScenarioRun(run.scenario, true, run.runId),
      "Started a fresh isolated run."
    );
    if (ok) {
      setSelectedCompartment("lauki");
      setDrawerOpen(false);
    }
  }

  async function handlePublish(dish: DishCandidate) {
    if (!run) return;
    await handleAction(
      () =>
        publishOfferApi(run.runId, {
          dishId: dish.id,
          title: dish.name,
          foodPriceInr: dish.samplePriceInr ?? run.settings.foodPriceInr,
          portionGrams: dish.portionGrams,
          sourceType: dish.sourceType,
          sourceLabel: dish.sourceLabel,
          kitchenName: dish.restaurantName
        }),
      `Published ${dish.name} starting at 0 reservations.`
    );
  }

  async function handleRedeem(code: string): Promise<{ ok: boolean; message: string }> {
    if (!run) return { ok: false, message: "No active run." };
    setBusy(true);
    try {
      const res = await redeemCodeApi(run.runId, code);
      applyRun(res);
      setLiveNotice(`Code ${code} redeemed for ${res.redeemedLabel}.`);
      return { ok: true, message: `Handed off 1 bowl for ${res.redeemedLabel}. Code ${code} is now used.` };
    } catch (err) {
      const msg = err instanceof ClientApiError ? err.message : "Could not redeem code.";
      return { ok: false, message: msg };
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateSettings(patch: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
    if (!run) return { ok: false, error: "Run not loaded." };
    setBusy(true);
    try {
      const next = await updateSettingsApi(run.runId, patch);
      applyRun(next);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof ClientApiError ? err.message : "Failed to save settings." };
    } finally {
      setBusy(false);
    }
  }

  if (!run) {
    return (
      <div className="app-shell">
        <header className="v2-header">
          <div className="v2-header-inner">
            <KatoriLogo size="md" />
          </div>
        </header>
        <main className="main-container" style={{ paddingTop: 80, textAlign: "center" }}>
          <h1 className="hero-heading" style={{ fontSize: 24 }}>Setting tonight’s thali…</h1>
          {errorMsg && (
            <div className="error-inline" style={{ maxWidth: 420, margin: "16px auto" }}>
              {errorMsg}
            </div>
          )}
        </main>
      </div>
    );
  }

  const totalInr = run.settings.foodPriceInr + run.settings.dropFeeInr;
  const cutoffFormatted = formatIstMinutes(run.settings.cutoffMin);
  const pickupWindowFormatted = `${formatIstMinutes(run.settings.pickupStartMin)}–${formatIstMinutes(run.settings.pickupEndMin)}`;
  const isConfirmedLocked =
    run.status === "LOCKED" ||
    run.status === "PACKED" ||
    run.status === "ARRIVED" ||
    run.status === "COMPLETED";

  const canReserveNow =
    run.status === "OPEN" && !run.isPastCutoff && !hasActiveReservation && !run.isSoldOut;
  const showMobileCta =
    role === "student" &&
    run.activeOffer !== null &&
    !reviewOpen &&
    (canReserveNow || (hasActiveReservation && run.status === "OPEN" && !run.isPastCutoff));

  const mealEyebrow = run.settings.dinnerLabel.replace(/·/g, " ").trim().toUpperCase();
  const allergenText = run.activeOffer?.allergens?.[0] || "Contains milk";

  return (
    <div className={`app-shell${showMobileCta ? " has-mobile-bar" : ""}`}>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveNotice}
      </div>

      {/* ==================== MINIMAL V2 MASTHEAD ==================== */}
      <header className="v2-header">
        <div className="v2-header-inner">
          <div className="v2-header-left">
            <Link href="/demo" className="v2-brand-link" aria-label="katori home">
              <KatoriLogo size="md" />
            </Link>
            <span className="v2-vbar hide-mobile" aria-hidden="true" />
            <span className="v2-location hide-mobile">
              <MapPin size={16} strokeWidth={2.3} className="v2-pin" aria-hidden="true" />
              <span>{run.settings.institutionShort}</span>
            </span>
          </div>

          <div className="v2-header-right">
            <Link href="/scan" className="v2-header-action">
              <ScanLine size={18} strokeWidth={2.1} aria-hidden="true" />
              <span>Scan menu</span>
            </Link>
            <span className="v2-vbar" aria-hidden="true" />
            <button
              type="button"
              className="v2-header-action subtle"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open demo controls"
            >
              <span>Demo</span>
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div style={{ maxWidth: 1320, width: "100%", margin: "12px auto 0", padding: "0 28px" }}>
          <div className="error-inline" role="alert">{errorMsg}</div>
        </div>
      )}

      {/* ==================== STUDENT VIEW (REFERENCE SPLIT HERO) ==================== */}
      {role === "student" && (
        <>
          <section className="v2-split-hero" aria-label="Complete your plate">
            {/* LEFT (~55%): Warm textured peach surface + oversized photorealistic thali */}
            <div className="v2-hero-left">
              <div className="v2-hero-left-inner">
                <p className="v2-eyebrow">{mealEyebrow}</p>
                <h1 className="v2-hero-title">What would you change?</h1>

                <PhotoThali
                  menuItems={run.settings.menuItems}
                  selectedCompartment={selectedCompartment}
                  onSelectCompartment={handleSelectCompartment}
                  showReplacementKatori={hasActiveReservation || (selectedCompartment === "lauki" && previewDishId !== null)}
                  replacementTitle={activeDishMeta.title}
                  replacementImage={activeDishImage}
                  isReserved={hasActiveReservation}
                  isConfirmedLocked={isConfirmedLocked}
                />

                {/* Quiet pill selector for keyboard/mobile accessibility */}
                <div className="v2-thali-hint" role="group" aria-label="Choose a tray bowl">
                  {run.settings.menuItems.map((item) => {
                    const isSel = (selectedCompartment ?? "lauki") === item.id;
                    const shortLabel =
                      item.id === "rice"
                        ? "Rice"
                        : item.id === "rotis"
                          ? "Rotis"
                          : item.id === "dal"
                            ? "Dal"
                            : "Lauki";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`v2-comp-chip${isSel ? " active" : ""}`}
                        onClick={() => handleSelectCompartment(item.id)}
                        aria-pressed={isSel}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT (~45%): Pure white editorial side panel */}
            <div className="v2-hero-right">
              <div className="v2-hero-right-inner">
                {scannedMealBanner && (
                  <div className="inline-confirm" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 13 }}>
                      Scanned: <strong>{scannedMealBanner.mealLabel}</strong> ({scannedMealBanner.dishes.slice(0, 3).join(", ")})
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ width: "auto", minHeight: 28, padding: "0 6px", fontSize: 12 }}
                      onClick={() => {
                        setScannedMealBanner(null);
                        try { window.sessionStorage.removeItem("katori_scanned_meal"); } catch {}
                      }}
                    >
                      Hide
                    </button>
                  </div>
                )}

                {/* State 1: Signaling (6:10 pm) */}
                {run.status === "SIGNALING" && (
                  <>
                    <div>
                      <h2 className="v2-side-heading">Tell kitchens what you crave</h2>
                      <p className="v2-side-sub">
                        No side offer published yet. Send one anonymous signal first.
                      </p>
                    </div>
                    <div className="v2-dish-photo-frame">
                      <img src="/images/paneer-masala.jpg" alt="Rich paneer masala in steel katori" className="v2-dish-photo" />
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className={`chip-btn${craving === "richer" ? " active" : ""}`}
                        disabled={busy || run.isPastCutoff}
                        onClick={() => handleSubmitSignal("richer")}
                      >
                        Something richer
                      </button>
                      <button
                        type="button"
                        className={`chip-btn${craving === "crunchy" ? " active" : ""}`}
                        disabled={busy || run.isPastCutoff}
                        onClick={() => handleSubmitSignal("crunchy")}
                      >
                        Something crunchy
                      </button>
                    </div>
                    <div className="v2-dish-detail">
                      {run.signalSummary.total} anonymous signal{run.signalSummary.total === 1 ? "" : "s"} collected · Interest ≠ reservation
                    </div>
                    <button type="button" className="v2-cta-primary" onClick={() => setRole("partner")}>
                      Open partner ticket <ArrowRight size={19} aria-hidden="true" />
                    </button>
                  </>
                )}

                {/* State 2: Cancelled */}
                {run.status === "CANCELLED" && (
                  <>
                    <div>
                      <h2 className="v2-side-heading">Batch cancelled</h2>
                      <p className="v2-side-sub">
                        Only {run.cancelledBatchCount} of {run.threshold} reserved by {cutoffFormatted}. ₹0 charged.
                      </p>
                    </div>
                    <div className="v2-dish-photo-frame">
                      <img src="/images/paneer-masala.jpg" alt="Paneer masala side dish" className="v2-dish-photo" style={{ filter: "grayscale(0.6)", opacity: 0.75 }} />
                    </div>
                    <BowlProgressStrip
                      activeCount={run.activeCount}
                      cancelledBatchCount={run.cancelledBatchCount}
                      threshold={run.threshold}
                      status={run.status}
                      cutoffFormatted={cutoffFormatted}
                    />
                    <button
                      type="button"
                      className="v2-cta-primary"
                      disabled={busy}
                      onClick={() => handleSwitchScenario("quick_demo")}
                    >
                      Try 9/10 rehearsal <ArrowRight size={19} aria-hidden="true" />
                    </button>
                    <button type="button" className="v2-quiet-link" onClick={() => setSelectedCompartment(null)}>
                      Keep my meal · ₹0
                    </button>
                  </>
                )}

                {/* State 3: Active Offer (Hero Reference State!) */}
                {run.activeOffer && run.status !== "CANCELLED" && (
                  <>
                    <div>
                      <h2 className="v2-side-heading">Pick a side</h2>
                      <p className="v2-side-sub">To go with your rice and rotis</p>
                    </div>

                    <div className="v2-dish-photo-frame">
                      <img
                        src={activeDishImage}
                        alt={activeDishMeta.title}
                        className="v2-dish-photo"
                      />
                    </div>

                    <div className="v2-dish-meta-block">
                      <div className="v2-dish-title-row">
                        <h3 className="v2-dish-name">{activeDishMeta.title}</h3>
                        <span className="v2-dish-price tabular">₹{previewDishId ? activeDishMeta.price : totalInr}</span>
                      </div>
                      <div className="v2-dish-detail tabular">
                        {activeDishMeta.grams} g · {allergenText} · Delivery included
                      </div>
                    </div>

                    <BowlProgressStrip
                      activeCount={run.activeCount}
                      cancelledBatchCount={run.cancelledBatchCount}
                      threshold={run.threshold}
                      status={run.status}
                      cutoffFormatted={cutoffFormatted}
                    />

                    {/* Private one-time code once reserved */}
                    {hasActiveReservation && run.myReservation?.pickupCode && (
                      <div className="v2-code-panel">
                        <div className="v2-code-label">
                          {run.myReservation.status === "COLLECTED"
                            ? "Collected · Code used once"
                            : run.status === "ARRIVED"
                              ? `Ready at ${run.settings.pickupLabel}`
                              : run.status === "PACKED"
                                ? "Sealed batch dispatched"
                                : `Locked · Ready by ${formatIstMinutes(run.settings.prepDeadlineMin)}`}
                        </div>
                        <div className="v2-code-value">{run.myReservation.pickupCode}</div>
                        <div className="v2-code-sub">Private one-time pickup code</div>
                      </div>
                    )}

                    {/* Post-collection feedback */}
                    {run.myReservation?.status === "COLLECTED" && (
                      <div className="quiet-callout" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <strong style={{ fontSize: 14, color: "var(--ink)" }}>
                          Would you pick this side again?
                        </strong>
                        {run.myFeedback ? (
                          <span style={{ color: "var(--confirmed)", fontWeight: 700, fontSize: 13.5 }}>
                            Recorded: {run.myFeedback.wouldChooseAgain ? "Yes, again" : "Probably not"}.
                          </span>
                        ) : (
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={busy}
                              onClick={() => handleAction(() => submitFeedbackApi(run.runId, true), "Feedback saved: Yes.")}
                            >
                              Yes, again
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={busy}
                              onClick={() => handleAction(() => submitFeedbackApi(run.runId, false), "Feedback saved: No.")}
                            >
                              Probably not
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Primary Action */}
                    {canReserveNow && (
                      <>
                        <button
                          type="button"
                          className="v2-cta-primary"
                          disabled={busy}
                          onClick={() => {
                            setPreviewDishId(null);
                            setSelectedCompartment("lauki");
                            setReviewOpen(true);
                          }}
                        >
                          Review ₹{totalInr} side <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="v2-quiet-link"
                          onClick={() => setSelectedCompartment("rice")}
                        >
                          Keep my meal · ₹0
                        </button>
                      </>
                    )}

                    {hasActiveReservation && run.status === "OPEN" && !run.isPastCutoff && (
                      <>
                        <button
                          type="button"
                          className="v2-cta-primary confirmed"
                          disabled={busy}
                          onClick={() =>
                            handleAction(
                              () => advanceClockApi(run.runId, run.settings.cutoffMin),
                              `Clock advanced to ${cutoffFormatted}.`
                            )
                          }
                        >
                          Advance to cutoff ({cutoffFormatted}) <ArrowRight size={18} aria-hidden="true" />
                        </button>
                        <button type="button" className="v2-quiet-link" disabled={busy} onClick={handleWithdraw}>
                          Withdraw before {cutoffFormatted} · ₹0
                        </button>
                      </>
                    )}

                    {(run.status === "LOCKED" || run.status === "PACKED") && (
                      <button
                        type="button"
                        className="v2-cta-primary"
                        onClick={() => setRole(run.status === "LOCKED" ? "partner" : "delivery")}
                      >
                        {run.status === "LOCKED" ? "Open kitchen ticket" : "Open pickup counter"} <ArrowRight size={18} aria-hidden="true" />
                      </button>
                    )}

                    {run.status === "ARRIVED" && (
                      <button type="button" className="v2-cta-primary confirmed" onClick={() => setRole("delivery")}>
                        Verify code at {run.settings.pickupLabel} <ArrowRight size={18} aria-hidden="true" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>

          {/* ==================== BELOW-FOLD DISCOVERY & ECOSYSTEM ==================== */}
          <div className="v2-below-fold">
            <section aria-label="Popular hostel dinner sides">
              <div className="v2-section-head">
                <div>
                  <h2 className="v2-section-title">Popular tonight</h2>
                  <p className="v2-section-sub">Tap any dish to preview it alongside your mess tray</p>
                </div>
                <Link href="/marketplace" className="v2-text-link">
                  Request a craving <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <div className="v2-dish-gallery">
                {DISCOVERY_GALLERY.map((dish) => (
                  <button
                    key={dish.id}
                    type="button"
                    className="v2-dish-card"
                    onClick={() => {
                      setPreviewDishId(dish.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <div className="v2-dish-card-img">
                      <img src={dish.image} alt={dish.name} loading="lazy" />
                    </div>
                    <div className="v2-dish-card-row">
                      <span className="v2-dish-card-title">{dish.name}</span>
                      <span className="v2-dish-card-price tabular">₹{dish.price}</span>
                    </div>
                    <span className="v2-dish-card-desc">{dish.desc}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="v2-eco-strip" aria-label="More ways to complete your meal">
              <Link href="/scan" className="v2-eco-tile">
                <div>
                  <span className="v2-eyebrow" style={{ fontSize: 11.5 }}>Katori Vision</span>
                  <h3>Scan your mess menu</h3>
                  <p>Upload a photo or PDF to turn tonight’s dinner into an interactive thali.</p>
                </div>
                <img src="/images/thali-hostel.jpg" alt="Indian hostel mess tray" loading="lazy" />
              </Link>
              <Link href="/marketplace" className="v2-eco-tile">
                <div>
                  <span className="v2-eyebrow" style={{ fontSize: 11.5 }}>Reverse Marketplace</span>
                  <h3>Share a craving</h3>
                  <p>When enough students ask for the same side, nearby kitchens publish batch offers.</p>
                </div>
                <img src="/images/chilli-paneer.jpg" alt="Chilli paneer side dish" loading="lazy" />
              </Link>
            </section>

            <TasteAndBudgetStrip
              existingDishes={scannedMealBanner?.dishes ?? run.settings.menuItems.map((m) => m.name)}
              dislikedDish="Lauki sabzi"
            />
          </div>
        </>
      )}

      {/* ==================== PARTNER & DELIVERY VIEWS ==================== */}
      {role === "partner" && (
        <main className="main-container">
          <div style={{ marginBottom: 20 }}>
            <button type="button" className="btn-ghost" style={{ width: "auto", paddingLeft: 0 }} onClick={() => setRole("student")}>
              ← Back to student thali
            </button>
          </div>
          <PartnerTicketView
            run={run}
            busy={busy}
            onPublish={handlePublish}
            onPack={async () => {
              await handleAction(() => packBatchApi(run.runId), "Sealed batch marked packed.");
            }}
            onSimulateDemand={async () => {
              await handleAction(() => simulateDemandApi(run.runId, 9), "Populated 9 unique simulated reservations.");
            }}
            onAdvanceToCutoff={async () => {
              await handleAction(
                () => advanceClockApi(run.runId, run.settings.cutoffMin),
                `Clock advanced to ${cutoffFormatted}.`
              );
            }}
            onResetQuickDemo={() => handleSwitchScenario("quick_demo")}
          />
        </main>
      )}

      {role === "delivery" && (
        <main className="main-container">
          <div style={{ marginBottom: 20 }}>
            <button type="button" className="btn-ghost" style={{ width: "auto", paddingLeft: 0 }} onClick={() => setRole("student")}>
              ← Back to student thali
            </button>
          </div>
          <DeliveryCounterView
            run={run}
            busy={busy}
            onArrive={async () => {
              await handleAction(
                () => arriveBatchApi(run.runId),
                `Sealed batch marked arrived at ${run.settings.pickupLabel}.`
              );
            }}
            onRedeem={handleRedeem}
          />
        </main>
      )}

      {/* ==================== CHECKOUT SLIDE-OVER / BOTTOM SHEET ==================== */}
      {reviewOpen && run.activeOffer && (
        <div
          className="v2-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Review side reservation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewOpen(false);
          }}
        >
          <div className="v2-sheet-panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 className="receipt-title">Review your side</h2>
              <button
                type="button"
                aria-label="Close checkout"
                onClick={() => setReviewOpen(false)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 999,
                  border: "1px solid var(--hairline-strong)",
                  background: "var(--white)",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer"
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="v2-dish-photo-frame" style={{ aspectRatio: "16 / 9" }}>
              <img src={getDishImage(run.activeOffer.sourceDishId || run.activeOffer.title)} alt={run.activeOffer.title} className="v2-dish-photo" />
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <strong style={{ fontSize: 20 }}>{run.activeOffer.title}</strong>
                <strong className="tabular" style={{ fontSize: 22 }}>₹{totalInr}</strong>
              </div>
              <div className="veg-row">
                <span className="veg-badge" aria-label="Vegetarian" />
                <span>{run.activeOffer.dietaryLabel}</span>
                <span>· {run.activeOffer.portionGrams} g</span>
                <span>· {run.activeOffer.kitchenName}</span>
              </div>
            </div>

            <div className="fee-table" aria-label="Fee breakdown">
              <div className="fee-row">
                <span>Food incl. sealed packing</span>
                <span className="tabular">₹{run.settings.foodPriceInr}</span>
              </div>
              <div className="fee-row">
                <span>Shared drop fee</span>
                <span className="tabular">₹{run.settings.dropFeeInr}</span>
              </div>
              <div className="fee-row">
                <span>Other demo fees</span>
                <span className="tabular">₹0</span>
              </div>
              <div className="fee-row total">
                <span>Total payable (simulated)</span>
                <span className="tabular">₹{totalInr}</span>
              </div>
            </div>

            <div className="quiet-callout" style={{ fontSize: 13.5 }}>
              <strong>Pickup:</strong> {pickupWindowFormatted} at {run.settings.pickupLabel}.<br />
              If fewer than {run.threshold} reserve by {cutoffFormatted}, the batch cancels automatically at ₹0. No real payment is taken.
            </div>

            <button type="button" className="v2-cta-primary" disabled={busy} onClick={handleReserve}>
              {busy ? "Confirming…" : `Reserve for ₹${totalInr} · Demo`}
            </button>
            <button type="button" className="v2-quiet-link" disabled={busy} onClick={() => setReviewOpen(false)}>
              Cancel · keep my meal
            </button>
          </div>
        </div>
      )}

      {/* ==================== QUIET FOOTER ==================== */}
      <footer className="v2-footer">
        <div className="v2-footer-inner">
          <span>
            Independent student prototype · Simulated orders · {run.settings.institutionFirstMention}
          </span>
          <div className="v2-footer-links">
            <Link href="/scan">Scan menu</Link>
            <Link href="/marketplace">Marketplace</Link>
            <Link href="/pulse">Campus Pulse</Link>
            <Link href="/study">Anonymous study</Link>
          </div>
        </div>
      </footer>

      {/* ==================== MOBILE STICKY BAR ==================== */}
      {showMobileCta && (
        <div className="v2-mobile-sticky">
          <div className="v2-mobile-sticky-inner">
            <div className="v2-mobile-price">
              <strong className="tabular">₹{totalInr}</strong>
              <span className="tabular">{run.activeCount}/{run.threshold} reserved</span>
            </div>
            {canReserveNow ? (
              <button
                type="button"
                className="v2-cta-primary v2-mobile-cta-btn"
                disabled={busy}
                onClick={() => setReviewOpen(true)}
              >
                Review ₹{totalInr} side
              </button>
            ) : (
              <button
                type="button"
                className="v2-cta-primary confirmed v2-mobile-cta-btn"
                disabled={busy}
                onClick={() =>
                  handleAction(
                    () => advanceClockApi(run.runId, run.settings.cutoffMin),
                    `Clock advanced to ${cutoffFormatted}.`
                  )
                }
              >
                Advance to {cutoffFormatted}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== DISCREET DEMO DRAWER ==================== */}
      <DemoDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        role={role}
        onRoleChange={(nextRole) => {
          setRole(nextRole);
          setDrawerOpen(false);
        }}
        run={run}
        busy={busy}
        onSwitchScenario={handleSwitchScenario}
        onResetRun={handleResetRun}
        onAdvanceClock={async (targetMin) => {
          await handleAction(
            () => advanceClockApi(run.runId, targetMin),
            `Clock set to ${formatIstMinutes(targetMin)}.`
          );
        }}
        onSimulateDemand={async () => {
          await handleAction(
            () => simulateDemandApi(run.runId, 9),
            "Populated 9 unique demo reservations."
          );
        }}
        onUpdateSettings={handleUpdateSettings}
      />
    </div>
  );
}
