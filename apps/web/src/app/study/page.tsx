"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatIstMinutes, type StudyOption } from "@katori/shared";

interface StudyConfig {
  studyVersion: string;
  institutionFirstMention: string;
  institutionShort: string;
  dinnerLabel: string;
  pickupLabel: string;
  pickupNote: string;
  walkEstimateLabel: string;
  outsideFoodPermissionNote: string;
  existingExtraLabel: string;
  existingExtraPriceInr: number | null;
  wholeReplacementPriceInr: number;
  menuItems: Array<{ id: string; name: string; subtitle: string }>;
  foodPriceInr: number;
  dropFeeInr: number;
  totalPriceInr: number;
  portionGrams: number;
  threshold: number;
  cutoffMin: number;
  pickupStartMin: number;
  pickupEndMin: number;
  isIllustrative: boolean;
}

type Step =
  | "consent"
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "choice"
  | "review"
  | "objection"
  | "done"
  | "declined";

function shuffleIds(ids: StudyOption["id"][]): StudyOption["id"][] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function StudyPage() {
  const [config, setConfig] = useState<StudyConfig | null>(null);
  const [step, setStep] = useState<Step>("consent");
  const [optionOrder, setOptionOrder] = useState<StudyOption["id"][]>([]);

  // Neutral questions (asked BEFORE exposing any solution)
  const [q1LastLeft, setQ1LastLeft] = useState("");
  const [q1AteInstead, setQ1AteInstead] = useState("");
  const [q2Attended, setQ2Attended] = useState<number | "skipped">(5);
  const [q2TimesLeft, setQ2TimesLeft] = useState<number | "skipped">("skipped");
  const [q2ExtraSpend, setQ2ExtraSpend] = useState("");
  const [q2ExtraWhere, setQ2ExtraWhere] = useState("");
  const [q3Extra, setQ3Extra] = useState("");
  const [q3Wait, setQ3Wait] = useState("");
  const [q4Change, setQ4Change] = useState("");

  // Choice & reservation simulation
  const [chosenOption, setChosenOption] = useState<StudyOption["id"] | "skipped">("skipped");
  const [completedDemo, setCompletedDemo] = useState(false);
  const [abandonedReview, setAbandonedReview] = useState(false);
  const [pickupObjection, setPickupObjection] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ saved: boolean; responseId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buildOrder = useCallback((cfg: StudyConfig) => {
    const ids: StudyOption["id"][] = ["mess_alone", "whole_replacement", "proposed_side"];
    if (cfg.existingExtraPriceInr !== null) ids.push("existing_extra");
    const rotated = shuffleIds(ids);
    rotated.push("other");
    return rotated;
  }, []);

  useEffect(() => {
    fetch("/api/study/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((cfg: StudyConfig) => {
        setConfig(cfg);
        setOptionOrder(buildOrder(cfg));
      })
      .catch(() => setError("Could not load study configuration."));
  }, [buildOrder]);

  // Prevent back navigation from showing the previous student's answers
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.history.replaceState({ katoriStudy: true }, "", window.location.pathname);
    }
  }, [step]);

  async function saveResponse(overrides?: {
    chosenOption?: StudyOption["id"] | "skipped";
    completedDemoReservation?: boolean;
    abandonedReview?: boolean;
    pickupObjection?: string;
  }) {
    if (!config || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const spendParsed = q2ExtraSpend.trim() ? Number(q2ExtraSpend) : null;
      const res = await fetch("/api/study/responses", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studyVersion: config.studyVersion,
          consentGiven: true,
          optionOrder,
          q1LastLeft: q1LastLeft || "don't remember",
          q1AteInstead,
          q2Last7Attended: q2Attended,
          q2TimesLeft:
            typeof q2Attended === "number" && typeof q2TimesLeft === "number"
              ? Math.min(q2TimesLeft, q2Attended)
              : q2TimesLeft,
          q2ExtraSpendInr: spendParsed !== null && Number.isFinite(spendParsed) ? Math.max(0, Math.round(spendParsed)) : null,
          q2ExtraWhere,
          q3ExistingExtra: q3Extra || "don't remember",
          q3WaitTime: q3Wait || "don't remember",
          q4RequestedChange: q4Change || "nothing",
          chosenOption: overrides?.chosenOption ?? chosenOption,
          completedDemoReservation: overrides?.completedDemoReservation ?? completedDemo,
          abandonedReview: overrides?.abandonedReview ?? abandonedReview,
          pickupObjection: overrides?.pickupObjection ?? pickupObjection
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Could not save response.");
        return;
      }
      setSubmitResult({ saved: Boolean(data.saved), responseId: data.responseId });
      setStep("done");
    } catch {
      setError("Network error saving anonymous response. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNextParticipantReset() {
    setSubmitting(true);
    try {
      await fetch("/api/study/session/reset", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store"
      });
    } finally {
      setSubmitting(false);
    }
    // Scrub all answers immediately so the next student starts completely clean
    setQ1LastLeft("");
    setQ1AteInstead("");
    setQ2Attended(5);
    setQ2TimesLeft("skipped");
    setQ2ExtraSpend("");
    setQ2ExtraWhere("");
    setQ3Extra("");
    setQ3Wait("");
    setQ4Change("");
    setChosenOption("skipped");
    setCompletedDemo(false);
    setAbandonedReview(false);
    setPickupObjection("");
    setSubmitResult(null);
    setError(null);
    if (config) setOptionOrder(buildOrder(config));
    setStep("consent");
    window.history.replaceState({ katoriStudy: true }, "", window.location.pathname);
  }

  function handleDeclineConsent() {
    // Binding rule: consent refusal saves NOTHING to the server/DB.
    setSubmitResult({ saved: false });
    setStep("declined");
  }

  const optionsMap: Record<StudyOption["id"], StudyOption> | null = config
    ? {
        mess_alone: {
          id: "mess_alone",
          title: "Mess dinner alone",
          subtitle: "Eat the regular mess meal as served",
          priceLabel: "₹0 extra",
          available: true
        },
        existing_extra: {
          id: "existing_extra",
          title: config.existingExtraLabel,
          subtitle: "Existing campus option",
          priceLabel: config.existingExtraPriceInr !== null ? `₹${config.existingExtraPriceInr}` : "Price unverified",
          available: config.existingExtraPriceInr !== null
        },
        whole_replacement: {
          id: "whole_replacement",
          title: "Order a whole replacement meal",
          subtitle: "Example replacement thali (illustrative price)",
          priceLabel: `₹${config.wholeReplacementPriceInr}`,
          available: true
        },
        proposed_side: {
          id: "proposed_side",
          title: `Small paneer masala side (${config.portionGrams} g)`,
          subtitle: `Only if ${config.threshold} reserve by ${formatIstMinutes(config.cutoffMin)} · ${config.pickupLabel}`,
          priceLabel: `₹${config.totalPriceInr} total`,
          meta: `Pickup ${formatIstMinutes(config.pickupStartMin)}–${formatIstMinutes(config.pickupEndMin)} · ${config.walkEstimateLabel}`,
          available: true
        },
        other: {
          id: "other",
          title: "Other / skip tonight",
          subtitle: "Something else or prefer not to choose",
          priceLabel: "—",
          available: true
        }
      }
    : null;

  return (
    <div className="study-shell">
      <header className="top-bar">
        <div className="top-bar-inner">
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink)" }}>
            DTU student project • anonymous simulation • no money or food changes hands
          </div>
          {step !== "done" && step !== "declined" && (
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: 12.5, minHeight: 36, padding: "4px 8px" }}
              onClick={handleDeclineConsent}
            >
              Exit
            </button>
          )}
        </div>
      </header>

      <main className="main-container">
        {error && <div className="error-inline" style={{ maxWidth: 560, margin: "0 auto 12px" }}>{error}</div>}

        {/* STEP: CONSENT GATE */}
        {step === "consent" && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>
              2-minute anonymous test · {config?.institutionFirstMention || "Delhi Technological University"}
            </span>
            <h1 className="hero-heading" style={{ fontSize: 26 }}>
              Quick check on tonight’s mess dinner
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "var(--ink-secondary)" }}>
              We never ask for your name, roll number, phone number, hostel room, exact location, or login.
              No real food arrives and no money changes hands.
            </p>
            <div className="rule-callout">
              May we store your anonymous answers locally for this student project?
              You can skip any question or exit at any time.
            </div>
            <button type="button" className="btn-primary" onClick={() => setStep("q1")}>
              Yes, I agree — start anonymously
            </button>
            <button type="button" className="btn-secondary" onClick={handleDeclineConsent}>
              No thanks, exit without saving
            </button>
            <Link href="/demo" style={{ fontSize: 12, color: "var(--ink-muted)", alignSelf: "center" }}>
              Researcher? Back to rehearsal demo
            </Link>
          </section>
        )}

        {/* STEP: DECLINED */}
        {step === "declined" && (
          <section className="study-card">
            <h1 className="hero-heading" style={{ fontSize: 24 }}>Nothing was saved</h1>
            <p style={{ margin: 0, fontSize: 14, color: "var(--ink-secondary)" }}>
              You exited without storing any answers. Thank you for your time.
            </p>
            <button type="button" className="btn-primary" onClick={handleNextParticipantReset}>
              Start for next participant
            </button>
          </section>
        )}

        {/* STEP: Q1 */}
        {step === "q1" && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>Question 1 of 4</span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              Walk through the last mess dinner where you left something. What did you eat instead?
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {["Nothing left", "Don’t remember", "Sabzi / curry", "Dal", "Rice", "Roti"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`chip-btn${q1LastLeft === opt ? " active" : ""}`}
                  style={{ justifyContent: "center" }}
                  onClick={() => setQ1LastLeft(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <label className="field-label">
              What did you eat instead? (optional)
              <input
                className="field-input"
                placeholder="e.g., ate only dal and roti, canteen maggi, skipped"
                value={q1AteInstead}
                onChange={(e) => setQ1AteInstead(e.target.value)}
              />
            </label>
            <button type="button" className="btn-primary" onClick={() => setStep("q2")}>
              Next question
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setQ1LastLeft("skipped"); setStep("q2"); }}>
              Skip this question
            </button>
          </section>
        )}

        {/* STEP: Q2 */}
        {step === "q2" && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>Question 2 of 4</span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              In your last seven mess dinners, how many did you attend, and how often did you leave something?
            </h2>
            <label className="field-label">
              Dinners attended (out of 7)
              <select
                className="field-input tabular"
                value={String(q2Attended)}
                onChange={(e) => setQ2Attended(e.target.value === "skipped" ? "skipped" : Number(e.target.value))}
              >
                <option value="skipped">Don’t remember / skip</option>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>{n} of 7 dinners</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              How many of those did you leave a component?
              <select
                className="field-input tabular"
                value={String(q2TimesLeft)}
                onChange={(e) => setQ2TimesLeft(e.target.value === "skipped" ? "skipped" : Number(e.target.value))}
              >
                <option value="skipped">Don’t remember / skip</option>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>{n} times</option>
                ))}
              </select>
            </label>
            <div className="field-grid">
              <label className="field-label">
                Extra spent, ₹ (optional)
                <input
                  className="field-input tabular"
                  type="number"
                  min="0"
                  max="2000"
                  placeholder="0"
                  value={q2ExtraSpend}
                  onChange={(e) => setQ2ExtraSpend(e.target.value)}
                />
              </label>
              <label className="field-label">
                From where? (optional)
                <input
                  className="field-input"
                  placeholder="canteen / outside"
                  value={q2ExtraWhere}
                  onChange={(e) => setQ2ExtraWhere(e.target.value)}
                />
              </label>
            </div>
            <button type="button" className="btn-primary" onClick={() => setStep("q3")}>
              Next question
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => { setQ2Attended("skipped"); setQ2TimesLeft("skipped"); setStep("q3"); }}
            >
              Skip this question
            </button>
          </section>
        )}

        {/* STEP: Q3 */}
        {step === "q3" && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>Question 3 of 4</span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              What can you already get here as an extra? How long does it take?
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {["Nothing", "Don’t remember", "Canteen snack", "Egg / omelette", "Curd / paneer extra", "Outside delivery"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`chip-btn${q3Extra === opt ? " active" : ""}`}
                  style={{ justifyContent: "center" }}
                  onClick={() => setQ3Extra(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <label className="field-label">
              Typical wait time (optional)
              <input
                className="field-input"
                placeholder="e.g., 5 mins, 20 mins, don't remember"
                value={q3Wait}
                onChange={(e) => setQ3Wait(e.target.value)}
              />
            </label>
            <button type="button" className="btn-primary" onClick={() => setStep("q4")}>
              Next question
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setQ3Extra("skipped"); setStep("q4"); }}>
              Skip this question
            </button>
          </section>
        )}

        {/* STEP: Q4 (show sample menu before suggesting an answer) */}
        {step === "q4" && config && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>Question 4 of 4</span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              Which one thing on this sample dinner menu, if any, would you change?
            </h2>
            <div className="pickup-box">
              <strong>{config.dinnerLabel} (illustrative)</strong>
              <span>{config.menuItems.map((m) => m.name).join(" · ")}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {["Nothing", "Don’t remember", ...config.menuItems.map((m) => m.name)].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`chip-btn${q4Change === opt ? " active" : ""}`}
                  style={{ justifyContent: "center" }}
                  onClick={() => setQ4Change(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button type="button" className="btn-primary" onClick={() => setStep("choice")}>
              See tonight’s hypothetical choices
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setQ4Change("skipped"); setStep("choice"); }}>
              Skip this question
            </button>
          </section>
        )}

        {/* STEP: CHOICE (unseeded, rotated order, zero social proof or fake demand!) */}
        {step === "choice" && config && optionsMap && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>
              Private choice · no real order or payment
            </span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              What would you honestly do tonight?
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
              No reservations are preloaded. Order is rotated between participants.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {optionOrder.map((id) => {
                const opt = optionsMap[id];
                if (!opt) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`study-option${chosenOption === id ? " selected" : ""}`}
                    onClick={() => setChosenOption(id)}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <strong style={{ fontSize: 14.5 }}>{opt.title}</strong>
                      <span style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{opt.subtitle}</span>
                      {opt.meta && (
                        <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{opt.meta}</span>
                      )}
                    </div>
                    <strong className="tabular" style={{ fontSize: 14, whiteSpace: "nowrap" }}>
                      {opt.priceLabel}
                    </strong>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={chosenOption === "skipped" || submitting}
              onClick={() => {
                if (chosenOption === "proposed_side") {
                  setStep("review");
                } else {
                  setStep("objection");
                }
              }}
            >
              Continue
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setChosenOption("skipped");
                setStep("objection");
              }}
            >
              Skip choice
            </button>
          </section>
        )}

        {/* STEP: SEPARATE RESERVATION REVIEW & CONFIRM TAP (only if student picked proposed_side) */}
        {step === "review" && config && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>
              Simulation review · ₹0 charged
            </span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              Confirm hypothetical demo reservation?
            </h2>
            <div className="fee-table" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="fee-row">
                <span>Side bowl ({config.portionGrams} g) incl. packing</span>
                <span className="tabular">₹{config.foodPriceInr}</span>
              </div>
              <div className="fee-row">
                <span>Shared drop fee</span>
                <span className="tabular">₹{config.dropFeeInr}</span>
              </div>
              <div className="fee-row total">
                <span>Total (simulation only)</span>
                <span className="tabular">₹{config.totalPriceInr}</span>
              </div>
            </div>
            <div className="pickup-box">
              <strong>{config.pickupLabel}</strong>
              <span>
                Window {formatIstMinutes(config.pickupStartMin)}–{formatIstMinutes(config.pickupEndMin)} · {config.pickupNote}
              </span>
              <span>{config.walkEstimateLabel}</span>
            </div>
            <div className="rule-callout">
              If fewer than {config.threshold} reserve by {formatIstMinutes(config.cutoffMin)}, the drop is cancelled.
              No money or food changes hands.
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={submitting}
              onClick={() => {
                setCompletedDemo(true);
                setAbandonedReview(false);
                setStep("objection");
              }}
            >
              Confirm demo reservation
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={submitting}
              onClick={() => {
                setCompletedDemo(false);
                setAbandonedReview(true);
                setStep("objection");
              }}
            >
              Abandon reservation review
            </button>
          </section>
        )}

        {/* STEP: OPTIONAL PICKUP FRICTION QUESTION */}
        {step === "objection" && (
          <section className="study-card">
            <span className="sample-tag" style={{ alignSelf: "flex-start" }}>Final optional question</span>
            <h2 className="receipt-title" style={{ fontSize: 20 }}>
              What would stop you from collecting it before entering the mess?
            </h2>
            <label className="field-label">
              Your answer (optional)
              <input
                className="field-input"
                placeholder="e.g., walking distance, cutoff too early, outside food rules, price"
                value={pickupObjection}
                onChange={(e) => setPickupObjection(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn-primary"
              disabled={submitting}
              onClick={() => saveResponse()}
            >
              {submitting ? "Saving anonymously…" : "Finish & save anonymously"}
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={submitting}
              onClick={() => saveResponse({ pickupObjection: "" })}
            >
              Skip & finish
            </button>
          </section>
        )}

        {/* STEP: DONE (explicit next-participant reset) */}
        {step === "done" && (
          <section className="study-card">
            <div className="status-banner confirmed">
              <strong style={{ display: "block", marginBottom: 4 }}>Thank you — response saved anonymously</strong>
              {submitResult?.responseId && (
                <span className="mono" style={{ fontSize: 12 }}>
                  Ref: {submitResult.responseId}
                </span>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-secondary)" }}>
              No order was placed and no money moved. Tap below before handing this device to the next student so your answers are cleared.
            </p>
            <button
              type="button"
              className="btn-primary"
              disabled={submitting}
              onClick={handleNextParticipantReset}
            >
              Next participant (clear screen & reset session)
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

