"use client";

import React, { useState } from "react";
import type { TrayCompartmentId, TrayItem } from "@katori/shared";

interface PhotoThaliProps {
  menuItems: TrayItem[];
  selectedCompartment: TrayCompartmentId | null;
  onSelectCompartment: (id: TrayCompartmentId) => void;
  showReplacementKatori?: boolean;
  replacementTitle?: string;
  replacementImage?: string;
  isReserved?: boolean;
  isConfirmedLocked?: boolean;
}

/**
 * Interactive photorealistic stainless-steel Indian thali.
 * Uses a real overhead CC-licensed stainless-steel thali photograph (/images/thali-round.webp)
 * with responsive SVG hit regions tightly aligned to each steel katori/compartment rim.
 */
interface RegionSpec {
  id: TrayCompartmentId;
  shape: "circle" | "ellipse";
  cx: number;
  cy: number;
  r?: number;
  rx?: number;
  ry?: number;
  pillX: number; // % left
  pillY: number; // % top
  shortLabel: string;
}

const REGIONS: RegionSpec[] = [
  {
    id: "lauki",
    shape: "circle",
    cx: 292,
    cy: 414,
    r: 210,
    pillX: 29,
    pillY: 42,
    shortLabel: "Lauki"
  },
  {
    id: "rice",
    shape: "circle",
    cx: 400,
    cy: 760,
    r: 162,
    pillX: 40,
    pillY: 76,
    shortLabel: "Rice"
  },
  {
    id: "dal",
    shape: "circle",
    cx: 714,
    cy: 744,
    r: 154,
    pillX: 71,
    pillY: 74,
    shortLabel: "Dal"
  },
  {
    id: "rotis",
    shape: "ellipse",
    cx: 828,
    cy: 458,
    rx: 142,
    ry: 188,
    pillX: 83,
    pillY: 46,
    shortLabel: "Rotis"
  }
];

export function PhotoThali({
  menuItems,
  selectedCompartment,
  onSelectCompartment,
  showReplacementKatori = false,
  replacementTitle = "Paneer masala",
  replacementImage,
  isReserved = false,
  isConfirmedLocked = false
}: PhotoThaliProps) {
  const [hoveredId, setHoveredId] = useState<TrayCompartmentId | null>(null);

  const getItem = (id: TrayCompartmentId) => menuItems.find((m) => m.id === id);

  // Default highlight subtly cues the swappable sabzi bowl on initial visit
  const activeVisualId: TrayCompartmentId = selectedCompartment ?? "lauki";

  return (
    <div className="v2-thali-wrap" aria-label="Interactive stainless-steel thali">
      <div className="v2-thali-stage">
        <img
          src="/images/thali-round.webp"
          alt="Overhead stainless-steel Indian thali with sabzi katori, rice bowl, yellow dal, and flatbreads"
          className="v2-thali-photo"
          draggable={false}
        />

        {/* Responsive SVG compartment mask overlay aligned 1:1 with the 960x960 photo */}
        <svg
          className="v2-thali-overlay"
          viewBox="0 0 1000 1000"
          role="group"
          aria-label="Select a dish on the thali"
        >
          <defs>
            <filter id="katoriGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="7" floodColor="#F4511E" floodOpacity="0.65" />
            </filter>
          </defs>

          {REGIONS.map((reg) => {
            const item = getItem(reg.id);
            const label = item
              ? `${item.name}${item.replaceable ? " (tap to replace)" : " (included)"}`
              : reg.shortLabel;
            const isSelected = activeVisualId === reg.id;
            const isHovered = hoveredId === reg.id;

            const strokeColor = isSelected
              ? isConfirmedLocked || (isReserved && reg.id === "lauki")
                ? "#16794A"
                : "#F4511E"
              : isHovered
                ? "rgba(255, 255, 255, 0.92)"
                : "transparent";

            const fillTint = isHovered && !isSelected
              ? "rgba(255, 255, 255, 0.08)"
              : isSelected && reg.id === "lauki" && !isReserved
                ? "rgba(244, 81, 30, 0.08)"
                : "rgba(0, 0, 0, 0.001)";

            const commonProps = {
              role: "button" as const,
              tabIndex: 0,
              "aria-label": label,
              "aria-pressed": selectedCompartment === reg.id,
              className: `v2-thali-region${isSelected ? " is-selected" : ""}`,
              style: {
                cursor: "pointer",
                outline: "none",
                fill: fillTint,
                stroke: strokeColor,
                strokeWidth: isSelected ? 10 : isHovered ? 6 : 0,
                filter: isSelected ? "url(#katoriGlow)" : "none",
                transition: "stroke 180ms ease, fill 180ms ease, stroke-width 180ms ease"
              },
              onClick: () => onSelectCompartment(reg.id),
              onMouseEnter: () => setHoveredId(reg.id),
              onMouseLeave: () => setHoveredId(null),
              onFocus: () => setHoveredId(reg.id),
              onBlur: () => setHoveredId(null),
              onKeyDown: (e: React.KeyboardEvent<SVGElement>) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectCompartment(reg.id);
                }
              }
            };

            return reg.shape === "circle" ? (
              <circle key={reg.id} cx={reg.cx} cy={reg.cy} r={reg.r} {...commonProps} />
            ) : (
              <ellipse
                key={reg.id}
                cx={reg.cx}
                cy={reg.cy}
                rx={reg.rx}
                ry={reg.ry}
                {...commonProps}
              />
            );
          })}
        </svg>

        {/* Crisp floating white pill indicator matching the reference */}
        {REGIONS.map((reg) => {
          const isSelected = activeVisualId === reg.id;
          const isHovered = hoveredId === reg.id;
          if (!isSelected && !isHovered) return null;

          const text = reg.shortLabel;

          return (
            <button
              key={`pill-${reg.id}`}
              type="button"
              className={`v2-thali-pill${isSelected ? " selected" : ""}${isConfirmedLocked && reg.id === "lauki" ? " locked" : ""}`}
              style={{ left: `${reg.pillX}%`, top: `${reg.pillY}%` }}
              onClick={() => onSelectCompartment(reg.id)}
              tabIndex={-1}
              aria-hidden="true"
            >
              <span>{text}</span>
              {isSelected && <span className="v2-pill-check">✓</span>}
            </button>
          );
        })}

        {/* Floating photorealistic replacement preview chip when reserved or actively previewing */}
        {showReplacementKatori && replacementImage && (
          <div
            className={`v2-swap-inset${isReserved ? " reserved" : ""}`}
            aria-label={`Suggested side: ${replacementTitle}`}
          >
            <img src={replacementImage} alt={replacementTitle} />
            <span>{isReserved ? "Added" : "+ Side"}</span>
          </div>
        )}
      </div>
    </div>
  );
}
