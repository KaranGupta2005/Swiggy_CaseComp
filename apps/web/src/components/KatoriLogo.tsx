"use client";

import React from "react";

interface KatoriLogoProps {
  size?: "sm" | "md" | "lg";
  color?: "dark" | "light";
}

/**
 * Distinctive bold lowercase "katori" wordmark paired with a crisp
 * steaming-bowl mark inspired by the approved visual identity.
 */
export function KatoriLogo({ size = "md", color = "dark" }: KatoriLogoProps) {
  const iconSize = size === "lg" ? 34 : size === "sm" ? 24 : 28;
  const fontSize = size === "lg" ? 28 : size === "sm" ? 19 : 23;
  const fillText = color === "light" ? "#FFFFFF" : "#161616";
  const bowlFill = "#C83C00";
  const steamFill = "#F4511E";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: size === "sm" ? 7 : 9,
        lineHeight: 1,
        userSelect: "none"
      }}
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        {/* Three delicate rising steam wisps */}
        <path
          d="M11.5 11.5 C10.3 9.5, 12.7 7.8, 11.5 5.8"
          stroke={steamFill}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M16 11 C14.8 8.8, 17.2 7.1, 16 4.8"
          stroke={steamFill}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M20.5 11.5 C19.3 9.5, 21.7 7.8, 20.5 5.8"
          stroke={steamFill}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Crisp rounded Indian katori bowl silhouette */}
        <path
          d="M3.5 15.2 H28.5 C28.5 22.8, 23.6 27.6, 16 27.6 C8.4 27.6, 3.5 22.8, 3.5 15.2 Z"
          fill={bowlFill}
        />
        {/* Subtle foot base */}
        <path
          d="M11.2 27.4 H20.8"
          stroke={bowlFill}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span
        style={{
          fontSize,
          fontWeight: 800,
          letterSpacing: "-0.045em",
          color: fillText,
          textTransform: "lowercase"
        }}
      >
        katori
      </span>
    </span>
  );
}
