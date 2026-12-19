"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, Upload, Check, AlertTriangle } from "lucide-react";
import type { ExtractedMenu, MenuScanResponse } from "@katori/shared";
import { KatoriEcosystemBar } from "@/components/KatoriNav";
import { fetchAiStatus, fetchSampleMenu, uploadMenuFile, type VisionStatus } from "@/lib/aiApi";

type MealKey = "breakfast" | "lunch" | "eveningSnacks" | "dinner";

const MEAL_LABELS: Array<{ key: MealKey; title: string }> = [
  { key: "breakfast", title: "Breakfast" },
  { key: "lunch", title: "Lunch" },
  { key: "eveningSnacks", title: "Evening snacks" },
  { key: "dinner", title: "Dinner" }
];

export default function ScanMenuPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [visionStatus, setVisionStatus] = useState<VisionStatus | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewIsPdf, setPreviewIsPdf] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<MenuScanResponse | null>(null);
  const [editableMenu, setEditableMenu] = useState<ExtractedMenu | null>(null);
  const [selectedMeal, setSelectedMeal] = useState<MealKey>("dinner");
  const [error, setError] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    fetchAiStatus()
      .then((s) => setVisionStatus(s.vision))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleFileSelect(file: File) {
    setError(null);
    setScanResult(null);
    setEditableMenu(null);

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setError(`Unsupported file type (${file.type || "unknown"}). Upload JPG, PNG, WebP, or PDF.`);
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError("File exceeds 6 MB limit. Please upload a smaller photo or screenshot.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewIsPdf(file.type === "application/pdf");
    setPreviewUrl(file.type === "application/pdf" ? null : URL.createObjectURL(file));

    setScanning(true);
    try {
      const res = await uploadMenuFile(file);
      setScanResult(res);
      setEditableMenu(structuredClone(res.menu));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not extract menu items.");
    } finally {
      setScanning(false);
    }
  }

  async function handleUseSample() {
    setError(null);
    setPreviewUrl(null);
    setPreviewIsPdf(false);
    setScanning(true);
    try {
      const res = await fetchSampleMenu();
      setScanResult(res);
      setEditableMenu(structuredClone(res.menu));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample menu.");
    } finally {
      setScanning(false);
    }
  }

  function updateDishName(meal: MealKey, idx: number, value: string) {
    setEditableMenu((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      next[meal].dishes[idx].name = value;
      next[meal].dishes[idx].ambiguous = false;
      return next;
    });
  }

  function removeDish(meal: MealKey, idx: number) {
    setEditableMenu((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      next[meal].dishes.splice(idx, 1);
      return next;
    });
  }

  function addDish(meal: MealKey) {
    setEditableMenu((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      next[meal].dishes.push({ name: "", description: null, ambiguous: false, note: null });
      return next;
    });
  }

  function handleBuildThali() {
    if (!editableMenu) return;
    const chosenDishes = editableMenu[selectedMeal].dishes
      .map((d) => d.name.trim())
      .filter(Boolean);
    if (chosenDishes.length === 0) {
      setError("Add at least one dish to the selected meal before building your thali.");
      return;
    }

    setTransitioning(true);
    try {
      window.sessionStorage.setItem(
        "katori_scanned_meal",
        JSON.stringify({
          dayOfWeek: editableMenu.dayOfWeek || "Wednesday",
          mealLabel: `${editableMenu.dayOfWeek || "Today"} · ${MEAL_LABELS.find((m) => m.key === selectedMeal)?.title || "Dinner"}`,
          timing: editableMenu[selectedMeal].timing,
          dishes: chosenDishes,
          extractionMethod: scanResult?.extractionMethod || "sample_demo",
          sourceLabel: scanResult?.sourceLabel || "Manual review"
        })
      );
    } catch {
      // ignore storage errors
    }

    window.setTimeout(() => {
      router.push("/demo?from=scan");
    }, 320);
  }

  return (
    <div className="app-shell">
      <KatoriEcosystemBar subtitle="Katori Vision · Menu scanner" />

      <main className="main-container">
        <div className="ops-layout" style={{ alignItems: "start" }}>
          {/* LEFT: Upload / Camera / Preview + Honest scanning animation */}
          <div className="ops-primary">
            <div className="context-line">
              <span>Katori Vision</span>
              <span className="dot-sep" aria-hidden="true">·</span>
              <span>
                {visionStatus?.geminiConfigured
                  ? `Gemini ${visionStatus.geminiModel} ready`
                  : "Local OCR fallback (no Gemini key)"}
              </span>
            </div>
            <h1 className="hero-heading">Scan your mess menu</h1>
            <p className="hero-sub">
              Upload a photo, screenshot, or PDF of tonight’s hostel menu. Original images are processed in memory and discarded — never stored permanently.
            </p>

            {/* Hidden file inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelect(f);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelect(f);
              }}
            />

            <div className="vision-dropzone">
              {previewUrl ? (
                <div className="vision-preview-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Uploaded mess menu preview" className="vision-preview-img" />
                  {scanning && <div className="vision-scan-line" aria-hidden="true" />}
                </div>
              ) : previewIsPdf ? (
                <div style={{ textAlign: "center", padding: "32px 16px" }}>
                  <FileText size={32} color="#B83700" aria-hidden="true" />
                  <div style={{ fontWeight: 700, marginTop: 8 }}>
                    {scanning ? "Extracting PDF via Gemini Vision…" : "PDF selected"}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "28px 16px" }}>
                  <Upload size={28} color="#786A5E" aria-hidden="true" />
                  <div style={{ fontWeight: 700, marginTop: 8, fontSize: 15 }}>
                    Drop a menu photo or choose an option below
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 4 }}>
                    JPG, PNG, WebP or PDF · max 6 MB · Hindi, English &amp; Hinglish supported with Gemini
                  </div>
                </div>
              )}

              <div className="vision-actions">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={scanning}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} aria-hidden="true" />
                  {scanning ? "Reading menu…" : "Upload photo / PDF"}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={scanning}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera size={16} aria-hidden="true" />
                  Use camera
                </button>
              </div>

              <button
                type="button"
                className="btn-subtle-outline"
                disabled={scanning}
                onClick={handleUseSample}
              >
                Try included sample hostel menu (labelled demo)
              </button>
            </div>

            {error && <div className="error-inline" role="alert">{error}</div>}

            {scanResult && (
              <div className="quiet-callout">
                <strong>Extraction method:</strong> {scanResult.sourceLabel}
                <div style={{ fontSize: 12, marginTop: 4 }}>{scanResult.disclaimer}</div>
              </div>
            )}
          </div>

          {/* RIGHT: Editable structured meal review before building digital thali */}
          <div className="receipt-sheet" style={{ opacity: transitioning ? 0.6 : 1, transition: "opacity 280ms ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 className="receipt-title" style={{ fontSize: 20 }}>Review extracted meals</h2>
              {editableMenu?.dayOfWeek && (
                <span className="status-tag">{editableMenu.dayOfWeek}</span>
              )}
            </div>

            {!editableMenu ? (
              <p className="quiet-note">
                Upload a menu image or tap <strong>Try included sample hostel menu</strong> on the left to extract meal categories, review ambiguous items, and generate your interactive dinner thali.
              </p>
            ) : (
              <>
                {editableMenu.warnings.length > 0 && (
                  <div className="guarantee-note" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                    <div>
                      {editableMenu.warnings.map((w, i) => (
                        <div key={i}>{w}</div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Meal category tabs */}
                <div className="role-tabs" role="tablist" aria-label="Choose extracted meal">
                  {MEAL_LABELS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      role="tab"
                      aria-selected={selectedMeal === m.key}
                      className={`role-tab${selectedMeal === m.key ? " active" : ""}`}
                      onClick={() => setSelectedMeal(m.key)}
                    >
                      {m.title} ({editableMenu[m.key].dishes.length})
                    </button>
                  ))}
                </div>

                <div style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                  Timing: <strong>{editableMenu[selectedMeal].timing || "Not detected in menu"}</strong>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {editableMenu[selectedMeal].dishes.map((dish, idx) => (
                    <div
                      key={idx}
                      className={`editable-dish-row${dish.ambiguous ? " ambiguous" : ""}`}
                    >
                      <input
                        className="field-input"
                        value={dish.name}
                        aria-label={`Dish ${idx + 1} name`}
                        onChange={(e) => updateDishName(selectedMeal, idx, e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ minHeight: 36, padding: "4px 8px", fontSize: 12 }}
                        onClick={() => removeDish(selectedMeal, idx)}
                      >
                        Remove
                      </button>
                      {dish.ambiguous && (
                        <span style={{ gridColumn: "1 / -1", fontSize: 11.5, color: "var(--warn-ink)" }}>
                          Check spelling/reading: {dish.note || "Marked ambiguous by extractor"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <button type="button" className="btn-subtle-outline" onClick={() => addDish(selectedMeal)}>
                  + Add missing dish
                </button>

                <button type="button" className="btn-primary" onClick={handleBuildThali}>
                  <Check size={16} aria-hidden="true" />
                  Build interactive thali from {MEAL_LABELS.find((m) => m.key === selectedMeal)?.title}
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

