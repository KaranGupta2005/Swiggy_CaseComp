"use client";

import React from "react";

interface BowlProgressStripProps {
  activeCount: number;
  cancelledBatchCount?: number;
  threshold: number;
  status: string;
  cutoffFormatted: string;
}

/**
 * Signature 10-bowl progress strip matching the reference:
 * Sleek side-profile filled orange katori silhouettes with a dashed 10th bowl
 * that fills deep green (#16794A) when the batch unlocks.
 */
export function BowlProgressStrip({
  activeCount,
  cancelledBatchCount = 0,
  threshold,
  status,
  cutoffFormatted
}: BowlProgressStripProps) {
  const isCancelled = status === "CANCELLED";
  const displayCount = isCancelled ? cancelledBatchCount : activeCount;
  const isConfirmed =
    !isCancelled &&
    (status === "LOCKED" ||
      status === "PACKED" ||
      status === "ARRIVED" ||
      status === "COMPLETED" ||
      activeCount >= threshold);

  const slots = Math.min(Math.max(threshold, 10), 10);
  const filledCount = Math.min(displayCount, slots);

  const leftText = isCancelled
    ? `${displayCount} of ${threshold} · Cancelled`
    : displayCount > threshold
      ? `${displayCount} reserved · Threshold met`
      : displayCount === threshold
        ? status === "OPEN"
          ? `${threshold} reached · Locks ${cutoffFormatted}`
          : `${displayCount} confirmed · Batch locked`
        : `${displayCount} of ${threshold} reserved`;

  const rightText = isCancelled
    ? "₹0 charged"
    : status === "OPEN"
      ? `Closes ${cutoffFormatted}`
      : status === "LOCKED"
        ? "Preparing batch"
        : status === "PACKED"
          ? "Sealed & dispatched"
          : status === "ARRIVED"
            ? "Ready at Pickup A"
            : status === "COMPLETED"
              ? "Collected"
              : `Closes ${cutoffFormatted}`;

  return (
    <div className="v2-bowl-progress" aria-label="Batch reservation progress">
      <div
        className="v2-bowl-row"
        role="img"
        aria-label={`${displayCount} of ${threshold} bowls reserved`}
      >
        {Array.from({ length: slots }).map((_, idx) => {
          const isFilled = idx < filledCount;
          const isFinalSlot = idx === slots - 1;
          const isFinalUnlocked = isFinalSlot && isFilled && !isCancelled && displayCount >= threshold;
          const delay = `${idx * 24}ms`;

          return (
            <svg
              key={idx}
              className={`v2-mini-bowl${isFinalUnlocked ? " unlocked" : ""}`}
              viewBox="0 0 36 22"
              aria-hidden="true"
            >
              {isFilled ? (
                <path
                  d="M2.5 4.5 H33.5 C33.5 14.5, 26.8 19.5, 18 19.5 C9.2 19.5, 2.5 14.5, 2.5 4.5 Z"
                  fill={isCancelled ? "#B5ADA6" : isFinalUnlocked ? "#16794A" : "#C83C00"}
                  style={{
                    transition: "fill 300ms ease, transform 320ms cubic-bezier(0.22,1,0.36,1)",
                    transitionDelay: delay
                  }}
                />
              ) : (
                <path
                  d="M2.5 4.5 H33.5 C33.5 14.5, 26.8 19.5, 18 19.5 C9.2 19.5, 2.5 14.5, 2.5 4.5 Z"
                  fill="none"
                  stroke={isCancelled ? "#C8C1B9" : "#C83C00"}
                  strokeWidth="1.9"
                  strokeDasharray="3.2 2.6"
                  strokeLinecap="round"
                />
              )}
            </svg>
          );
        })}
      </div>

      <div className="v2-bowl-meta">
        <span
          className={`v2-bowl-count tabular${isConfirmed ? " confirmed" : isCancelled ? " cancelled" : ""}`}
          aria-live="polite"
        >
          {leftText}
        </span>
        <span className="v2-bowl-close tabular">{rightText}</span>
      </div>

      {displayCount > threshold && !isCancelled && (
        <div className="v2-bowl-extra tabular">
          Showing threshold row of {slots}. Exact batch count: {displayCount} of 20 max.
        </div>
      )}
    </div>
  );
}
