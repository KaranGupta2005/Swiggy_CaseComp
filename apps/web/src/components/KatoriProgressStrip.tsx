"use client";

import React from "react";

interface KatoriProgressStripProps {
  activeCount: number;
  cancelledBatchCount?: number;
  threshold: number;
  status: string;
  cutoffFormatted: string;
}

export function KatoriProgressStrip({
  activeCount,
  cancelledBatchCount = 0,
  threshold,
  status,
  cutoffFormatted
}: KatoriProgressStripProps) {
  const isCancelled = status === "CANCELLED";
  const displayCount = isCancelled ? cancelledBatchCount : activeCount;
  const isConfirmed =
    !isCancelled &&
    (status === "LOCKED" ||
      status === "PACKED" ||
      status === "ARRIVED" ||
      status === "COMPLETED" ||
      activeCount >= threshold);

  const bowlSlots = Math.min(Math.max(threshold, 10), 10);
  const displayFilled = Math.min(displayCount, bowlSlots);
  const remaining = Math.max(0, threshold - displayCount);

  const headline = isCancelled
    ? `${displayCount} of ${threshold} · Drop cancelled`
    : displayCount > threshold
      ? `${displayCount} reserved · Threshold ${threshold} met`
      : displayCount === threshold
        ? status === "OPEN"
          ? `${threshold} reached · Locks at ${cutoffFormatted}`
          : `${displayCount} confirmed · Batch locked`
        : `${displayCount} of ${threshold} reserved`;

  const subMeta = isCancelled
    ? remaining > 0
      ? `Needed ${remaining} more · ₹0 charged`
      : "₹0 charged"
    : status === "OPEN"
      ? remaining > 0
        ? `${remaining} more to lock · ${cutoffFormatted}`
        : `Locks at ${cutoffFormatted}`
      : status === "LOCKED"
        ? "One batch locked"
        : status === "PACKED"
          ? "Sealed & ready"
          : status === "ARRIVED"
            ? "At Pickup A"
            : status === "COMPLETED"
              ? "All collected"
              : `Cutoff ${cutoffFormatted}`;

  return (
    <div className="katori-strip-wrap" aria-label="Batch reservation progress">
      <div className="katori-strip-header">
        <span
          className={`katori-strip-count tabular${isConfirmed ? " confirmed" : isCancelled ? " cancelled" : ""}`}
          aria-live="polite"
          aria-atomic="true"
        >
          {headline}
        </span>
        <span className="katori-strip-meta tabular">{subMeta}</span>
      </div>

      <div
        className="katori-strip-grid"
        role="img"
        aria-label={`${displayCount} of ${threshold} stainless-steel katoris filled`}
      >
        {Array.from({ length: bowlSlots }).map((_, idx) => {
          const isFilled = idx < displayFilled;
          const isThresholdSlot = idx === bowlSlots - 1;
          const isFinalGreen = isThresholdSlot && isFilled && !isCancelled && displayCount >= threshold;
          const fillId = `mk-grad-${idx}`;
          const fillDelay = `${idx * 22}ms`;

          return (
            <svg
              key={idx}
              className={`mini-katori${isThresholdSlot && !isFilled && !isCancelled ? " target-slot" : ""}`}
              viewBox="0 0 40 40"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id={fillId} cx="38%" cy="32%" r="68%">
                  {isCancelled ? (
                    <>
                      <stop offset="0%" stopColor="#B8B0A6" />
                      <stop offset="70%" stopColor="#8F877D" />
                      <stop offset="100%" stopColor="#6D665E" />
                    </>
                  ) : isFinalGreen ? (
                    <>
                      <stop offset="0%" stopColor="#2A9B64" />
                      <stop offset="65%" stopColor="#146C43" />
                      <stop offset="100%" stopColor="#0C4A2D" />
                    </>
                  ) : (
                    <>
                      <stop offset="0%" stopColor="#F08338" />
                      <stop offset="56%" stopColor="#C94513" />
                      <stop offset="100%" stopColor="#852607" />
                    </>
                  )}
                </radialGradient>
                <linearGradient id={`mk-rim-${idx}`} x1="12%" y1="8%" x2="88%" y2="92%">
                  <stop offset="0%" stopColor="#F5F7F9" />
                  <stop offset="45%" stopColor="#B9C1C9" />
                  <stop offset="100%" stopColor="#7C858E" />
                </linearGradient>
              </defs>

              {/* Spun steel empty shell */}
              <circle
                cx="20"
                cy="20"
                r="17"
                fill={`url(#mk-rim-${idx})`}
                stroke={isThresholdSlot && !isFilled && !isCancelled ? "#FF5200" : "#9AA3AC"}
                strokeWidth={isThresholdSlot && !isFilled && !isCancelled ? "1.6" : "0.7"}
                strokeDasharray={isThresholdSlot && !isFilled && !isCancelled ? "3 2.5" : undefined}
              />
              <circle cx="20" cy="20" r="13.4" fill="#A8B1BA" />
              <circle cx="20" cy="20" r="12.6" fill="#E4E7EA" />

              {/* Animated gravy fill (no dice dots!) */}
              <g
                className={`mini-katori-fill${isFilled ? " filled" : ""}`}
                style={{ transitionDelay: isFilled ? fillDelay : "0ms" }}
              >
                <circle cx="20" cy="20" r="13" fill={`url(#${fillId})`} />
                {/* Subtle organic cream swirl arc */}
                <path
                  d="M 13 21 C 13 13, 24 12, 26 19"
                  fill="none"
                  stroke="#FFF7EA"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity={isCancelled ? 0.35 : 0.72}
                />
                {/* Glossy oil rim glint */}
                <path
                  d="M 11.5 15 A 10 10 0 0 1 21 10"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  opacity={isCancelled ? 0.2 : 0.42}
                />
              </g>

              {/* Tiny "+1" inside empty final target bowl */}
              {isThresholdSlot && !isFilled && !isCancelled && (
                <text
                  x="20"
                  y="23.5"
                  textAnchor="middle"
                  fill="#B83700"
                  fontSize="9.5"
                  fontWeight="800"
                  className="tabular"
                >
                  +1
                </text>
              )}
            </svg>
          );
        })}
      </div>

      {displayCount > threshold && !isCancelled && (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--ink-secondary)" }} className="tabular">
          Showing threshold row of {bowlSlots} bowls. Exact batch count: <strong>{displayCount}</strong> (capacity 20).
        </p>
      )}
    </div>
  );
}
