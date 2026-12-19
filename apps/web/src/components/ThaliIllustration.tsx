"use client";

import React, { useMemo } from "react";
import type { CravingPreference, TrayCompartmentId, TrayItem } from "@katori/shared";

interface ThaliIllustrationProps {
  menuItems: TrayItem[];
  selectedCompartment: TrayCompartmentId | null;
  onSelectCompartment: (id: TrayCompartmentId) => void;
  showReplacementKatori: boolean;
  replacementTitle?: string;
  replacementPortionGrams?: number;
  replacementCraving?: CravingPreference;
  isReserved?: boolean;
  isConfirmedLocked?: boolean;
}

// Deterministic PRNG for SSR-safe organic food placement
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function handleKeyActivate(e: React.KeyboardEvent, action: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    action();
  }
}

export function ThaliIllustration({
  menuItems,
  selectedCompartment,
  onSelectCompartment,
  showReplacementKatori,
  replacementTitle = "Paneer Masala Katori",
  replacementPortionGrams = 120,
  replacementCraving = "richer",
  isReserved = false,
  isConfirmedLocked = false
}: ThaliIllustrationProps) {
  const isLaukiSelected = selectedCompartment === "lauki" || showReplacementKatori;
  const laukiItem = menuItems.find((i) => i.id === "lauki");
  const getLabel = (id: TrayCompartmentId) => menuItems.find((i) => i.id === id)?.name || id;

  // Dense, organic, layered basmati rice grains filling the upper-left steel well
  const riceGrains = useMemo(() => {
    const rng = mulberry32(20261219);
    const list: Array<{
      x: number;
      y: number;
      rx: number;
      ry: number;
      rot: number;
      fill: string;
      stroke: string;
      opacity: number;
    }> = [];
    const tones = [
      { fill: "#FFFFFF", stroke: "#CBBCA4" },
      { fill: "#FAF3E6", stroke: "#C3B399" },
      { fill: "#F1E6D2", stroke: "#B9A88C" },
      { fill: "#E5D6BC", stroke: "#AE9B7E" },
      { fill: "#FFFDF9", stroke: "#D2C4AD" }
    ];

    for (let i = 0; i < 195; i++) {
      const u = rng();
      const v = rng();
      const angle = u * Math.PI * 2;
      const dist = Math.sqrt(v);
      const cx = 132 + Math.cos(angle) * dist * 70;
      const cy = 128 + Math.sin(angle) * dist * 60;
      if (cx < 58 || cx > 196 || cy < 52 || cy > 190) continue;
      const lightBias = Math.max(0, Math.min(1, 1 - Math.hypot(cx - 122, cy - 114) / 86));
      const toneIdx =
        lightBias > 0.62
          ? rng() > 0.38 ? 4 : 0
          : lightBias > 0.34
            ? rng() > 0.45 ? 1 : 2
            : 3;
      const tone = tones[toneIdx];
      list.push({
        x: Math.round(cx * 10) / 10,
        y: Math.round(cy * 10) / 10,
        rx: Math.round((5.6 + rng() * 2.4) * 10) / 10,
        ry: Math.round((1.85 + rng() * 0.7) * 10) / 10,
        rot: Math.round(rng() * 180),
        fill: tone.fill,
        stroke: tone.stroke,
        opacity: Math.round((0.86 + lightBias * 0.14) * 100) / 100
      });
    }
    return list;
  }, []);

  // Organic dal lentil micro-speckles (zero artificial symmetry)
  const dalTexture = useMemo(() => {
    const rng = mulberry32(88441);
    const specks: Array<{ x: number; y: number; r: number; fill: string; op: number }> = [];
    for (let i = 0; i < 65; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * 45;
      specks.push({
        x: 264 + Math.cos(a) * d,
        y: 118 + Math.sin(a) * d,
        r: 0.7 + rng() * 1.4,
        fill: rng() > 0.5 ? "#FCE07A" : "#C47D12",
        op: 0.28 + rng() * 0.3
      });
    }
    return specks;
  }, []);

  // Realistic cooked turmeric-olive lauki cubes (chamfered wedges, not circles!)
  const laukiPieces = useMemo(
    () => [
      { x: 236, y: 213, w: 19, h: 15, r: -16, c: "#C7C78A", shade: "#8A8C50", core: "#E2E0AF" },
      { x: 262, y: 209, w: 18, h: 14, r: 22, c: "#B3B875", shade: "#787D44", core: "#D4D69F" },
      { x: 279, y: 226, w: 17, h: 15, r: -34, c: "#C2C383", shade: "#85884B", core: "#DEDCAE" },
      { x: 227, y: 235, w: 18, h: 15, r: 12, c: "#ABB16E", shade: "#72773F", core: "#CDD196" },
      { x: 250, y: 231, w: 20, h: 16, r: -8, c: "#CECE93", shade: "#8C8E53", core: "#E6E5B7" },
      { x: 272, y: 247, w: 19, h: 15, r: 28, c: "#B7BC7A", shade: "#7C8047", core: "#D6D8A3" },
      { x: 238, y: 256, w: 18, h: 14, r: -22, c: "#BEC180", shade: "#82854A", core: "#DCDAA9" },
      { x: 258, y: 263, w: 16, h: 13, r: 15, c: "#A7AE6B", shade: "#6F753D", core: "#C9CE93" }
    ],
    []
  );

  // Brushed steel lathe-grain concentric rings
  const latheRings = useMemo(() => {
    const rings: Array<{ r: number; op: number; stroke: string }> = [];
    for (let r = 104; r <= 156; r += 3.2) {
      rings.push({
        r,
        op: r % 2 === 0 ? 0.14 : 0.08,
        stroke: Math.round(r) % 3 === 0 ? "#FFFFFF" : "#5D6670"
      });
    }
    return rings;
  }, []);

  return (
    <div className={`thali-assembly${showReplacementKatori ? " with-katori" : ""}`}>
      <div className="thali-svg-wrap">
        <svg
          className="thali-svg"
          viewBox="0 0 368 350"
          role="group"
          aria-label="Top-down stainless steel hostel dinner thali with four compartments: steamed rice, two rotis, yellow dal tadka, and lauki sabzi"
        >
          <defs>
            <linearGradient id="steelRimAniso" x1="8%" y1="4%" x2="92%" y2="96%">
              <stop offset="0%" stopColor="#F8F9FA" />
              <stop offset="16%" stopColor="#B8C0C8" />
              <stop offset="30%" stopColor="#EEF1F4" />
              <stop offset="46%" stopColor="#7C858E" />
              <stop offset="62%" stopColor="#DFE4E9" />
              <stop offset="78%" stopColor="#8F98A2" />
              <stop offset="91%" stopColor="#ECE3D6" />
              <stop offset="100%" stopColor="#6B737C" />
            </linearGradient>

            <linearGradient id="steelPlateFloor" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#E4E8EC" />
              <stop offset="22%" stopColor="#BAC2CA" />
              <stop offset="44%" stopColor="#D9DEE3" />
              <stop offset="68%" stopColor="#A6B0B9" />
              <stop offset="88%" stopColor="#CDD3D9" />
              <stop offset="100%" stopColor="#B4BCC4" />
            </linearGradient>

            <linearGradient id="steelLightStreak" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="36%" stopColor="#FFFFFF" stopOpacity="0.34" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            <radialGradient id="wellAO" cx="46%" cy="42%" r="60%">
              <stop offset="0%" stopColor="#D7DCE1" stopOpacity="0.2" />
              <stop offset="72%" stopColor="#8B949E" stopOpacity="0.38" />
              <stop offset="94%" stopColor="#4F5760" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#3B4249" stopOpacity="0.72" />
            </radialGradient>

            <linearGradient id="katoriRimSteel" x1="10%" y1="6%" x2="90%" y2="94%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="22%" stopColor="#BCC4CC" />
              <stop offset="44%" stopColor="#ECEFF2" />
              <stop offset="70%" stopColor="#778089" />
              <stop offset="88%" stopColor="#E6DED2" />
              <stop offset="100%" stopColor="#606871" />
            </linearGradient>

            <radialGradient id="riceBaseMound" cx="42%" cy="36%" r="64%">
              <stop offset="0%" stopColor="#EBE0CE" />
              <stop offset="58%" stopColor="#DDD0BA" />
              <stop offset="88%" stopColor="#C8B89E" />
              <stop offset="100%" stopColor="#AE9E84" />
            </radialGradient>

            <radialGradient id="phulkaBaseTop" cx="38%" cy="34%" r="68%">
              <stop offset="0%" stopColor="#F3DCB0" />
              <stop offset="46%" stopColor="#E2BE84" />
              <stop offset="78%" stopColor="#C89C5F" />
              <stop offset="96%" stopColor="#A57740" />
              <stop offset="100%" stopColor="#8D612E" />
            </radialGradient>
            <radialGradient id="phulkaBaseBottom" cx="40%" cy="36%" r="66%">
              <stop offset="0%" stopColor="#E7C68C" />
              <stop offset="56%" stopColor="#CFA366" />
              <stop offset="88%" stopColor="#B18248" />
              <stop offset="100%" stopColor="#8A5E2C" />
            </radialGradient>

            <radialGradient id="rotiCharDark" cx="45%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#4A270C" stopOpacity="0.82" />
              <stop offset="52%" stopColor="#7D481B" stopOpacity="0.56" />
              <stop offset="100%" stopColor="#C28E4F" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="rotiCharWarm" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#8F5320" stopOpacity="0.62" />
              <stop offset="62%" stopColor="#B97B3B" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#D7AD70" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="dalBaseRich" cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#F9CC4B" />
              <stop offset="54%" stopColor="#E29E1E" />
              <stop offset="84%" stopColor="#BE780F" />
              <stop offset="100%" stopColor="#945608" />
            </radialGradient>
            <radialGradient id="tadkaPool" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#C42D0B" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#DA5917" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#E89E22" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="laukiStewBase" cx="42%" cy="38%" r="64%">
              <stop offset="0%" stopColor="#C3BA78" />
              <stop offset="58%" stopColor="#9D9554" />
              <stop offset="88%" stopColor="#766F39" />
              <stop offset="100%" stopColor="#585227" />
            </radialGradient>
            <radialGradient id="laukiOilGlint" cx="68%" cy="28%" r="48%">
              <stop offset="0%" stopColor="#D99B29" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#9D9554" stopOpacity="0" />
            </radialGradient>

            <filter id="thaliCast" x="-16%" y="-14%" width="132%" height="136%">
              <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#231C17" floodOpacity="0.18" />
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#231C17" floodOpacity="0.12" />
            </filter>
            <filter id="foodElevation" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.8" floodColor="#2D2218" floodOpacity="0.28" />
            </filter>

            <clipPath id="clipPlateCircle">
              <circle cx="184" cy="172" r="144" />
            </clipPath>
            <clipPath id="clipRiceWell">
              <path d="M 52 162 C 52 94, 110 44, 184 44 L 196 44 C 203 44, 206 49, 206 56 L 206 186 C 206 193, 201 198, 194 198 L 62 198 C 56 198, 52 192, 52 184 Z" />
            </clipPath>
            <clipPath id="clipRotiWell">
              <path d="M 55 212 C 55 206, 60 204, 66 204 L 194 204 C 201 204, 206 209, 206 216 L 206 284 C 206 291, 200 296, 192 296 C 122 296, 69 266, 55 212 Z" />
            </clipPath>
            <clipPath id="clipDalWell">
              <circle cx="264" cy="118" r="50.5" />
            </clipPath>
            <clipPath id="clipLaukiWell">
              <circle cx="264" cy="240" r="50.5" />
            </clipPath>
          </defs>

          {/* Subtle warm tabletop wash beneath plate */}
          <ellipse cx="184" cy="182" rx="164" ry="158" fill="#E5D7C3" opacity="0.42" />

          {/* OUTER STAMPED STAINLESS-STEEL THALI */}
          <g filter="url(#thaliCast)">
            <circle cx="184" cy="172" r="160" fill="url(#steelRimAniso)" />
            <circle cx="184" cy="172" r="158" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1" />
            <circle cx="184" cy="172" r="153.5" fill="none" stroke="#535B63" strokeOpacity="0.4" strokeWidth="1.2" />
            <circle cx="184" cy="172" r="149" fill="none" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="1.6" />
            <circle cx="184" cy="172" r="144" fill="url(#steelPlateFloor)" />
            <g clipPath="url(#clipPlateCircle)">
              <rect x="40" y="28" width="288" height="288" fill="url(#steelLightStreak)" />
              {latheRings.map((ring, i) => (
                <circle
                  key={i}
                  cx="184"
                  cy="172"
                  r={ring.r}
                  fill="none"
                  stroke={ring.stroke}
                  strokeOpacity={ring.op}
                  strokeWidth="0.6"
                />
              ))}
            </g>
            <circle cx="184" cy="172" r="144" fill="none" stroke="#5C646C" strokeOpacity="0.38" strokeWidth="1.8" />
          </g>

          {/* Stamped steel divider ribs */}
          <g fill="none">
            <path d="M 209 42 L 209 300" stroke="#767F88" strokeOpacity="0.6" strokeWidth="1.4" />
            <path d="M 210.8 42 L 210.8 300" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" />
            <path d="M 52 200.5 L 209 200.5" stroke="#767F88" strokeOpacity="0.58" strokeWidth="1.4" />
            <path d="M 52 202.3 L 209 202.3" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" />
          </g>

          {/* 1. STEAMED BASMATI RICE */}
          <g
            className="bowl-hit"
            role="button"
            tabIndex={0}
            aria-label={`${getLabel("rice")}. Included in mess. Tap to inspect.`}
            aria-pressed={selectedCompartment === "rice"}
            onClick={() => onSelectCompartment("rice")}
            onKeyDown={(e) => handleKeyActivate(e, () => onSelectCompartment("rice"))}
          >
            <path
              d="M 52 162 C 52 94, 110 44, 184 44 L 196 44 C 203 44, 206 49, 206 56 L 206 186 C 206 193, 201 198, 194 198 L 62 198 C 56 198, 52 192, 52 184 Z"
              fill="url(#wellAO)"
            />
            <g clipPath="url(#clipRiceWell)">
              <path
                d="M 54 162 C 58 98, 112 52, 182 54 C 204 55, 206 108, 204 184 C 202 196, 152 197, 92 196 C 60 195, 52 182, 54 162 Z"
                fill="url(#riceBaseMound)"
                filter="url(#foodElevation)"
              />
              {riceGrains.map((g, i) => (
                <ellipse
                  key={i}
                  cx={g.x}
                  cy={g.y}
                  rx={g.rx}
                  ry={g.ry}
                  fill={g.fill}
                  stroke={g.stroke}
                  strokeWidth="0.45"
                  opacity={g.opacity}
                  transform={`rotate(${g.rot} ${g.x} ${g.y})`}
                />
              ))}
              <ellipse cx="116" cy="108" rx="28" ry="18" fill="#FFFFFF" opacity="0.24" />
            </g>
            <g className="steam-group" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.52">
              <path d="M 108 92 C 103 82, 113 76, 108 66" />
              <path d="M 134 86 C 129 76, 139 70, 134 60" />
            </g>
            <path
              className={`bowl-active-outline${selectedCompartment === "rice" ? " visible" : ""}`}
              d="M 52 162 C 52 94, 110 44, 184 44 L 196 44 C 203 44, 206 49, 206 56 L 206 186 C 206 193, 201 198, 194 198 L 62 198 C 56 198, 52 192, 52 184 Z"
              fill="none"
              stroke="#FF5200"
              strokeWidth="2.8"
            />
          </g>

          {/* 2. TWO OVERLAPPING PHULKA ROTIS */}
          <g
            className="bowl-hit"
            role="button"
            tabIndex={0}
            aria-label={`${getLabel("rotis")}. Included in mess. Tap to inspect.`}
            aria-pressed={selectedCompartment === "rotis"}
            onClick={() => onSelectCompartment("rotis")}
            onKeyDown={(e) => handleKeyActivate(e, () => onSelectCompartment("rotis"))}
          >
            <path
              d="M 55 212 C 55 206, 60 204, 66 204 L 194 204 C 201 204, 206 209, 206 216 L 206 284 C 206 291, 200 296, 192 296 C 122 296, 69 266, 55 212 Z"
              fill="url(#wellAO)"
            />
            <g clipPath="url(#clipRotiWell)" filter="url(#foodElevation)">
              <path
                d="M 80 222 C 98 205, 144 204, 168 220 C 186 232, 184 266, 164 282 C 142 298, 98 293, 82 272 C 70 256, 68 234, 80 222 Z"
                fill="url(#phulkaBaseBottom)"
                stroke="#9A6E38"
                strokeWidth="0.9"
              />
              <ellipse cx="94" cy="242" rx="11" ry="8" fill="url(#rotiCharDark)" transform="rotate(-18 94 242)" />
              <ellipse cx="116" cy="276" rx="14" ry="8" fill="url(#rotiCharWarm)" transform="rotate(14 116 276)" />

              <path
                d="M 106 218 C 122 208, 152 212, 164 226 C 174 242, 166 276, 134 284 C 110 290, 95 270, 98 242 Z"
                fill="#5A3918"
                opacity="0.24"
              />

              <path
                d="M 108 214 C 129 201, 174 206, 191 227 C 206 245, 200 274, 178 287 C 154 300, 115 292, 102 270 C 90 250, 93 224, 108 214 Z"
                fill="url(#phulkaBaseTop)"
                stroke="#A67A40"
                strokeWidth="1"
              />
              <path
                d="M 111 217 C 130 206, 170 210, 186 227 C 199 243, 195 268, 176 281"
                fill="none"
                stroke="#FBF0D9"
                strokeOpacity="0.52"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <ellipse cx="145" cy="240" rx="28" ry="18" fill="#FFF3D6" opacity="0.22" transform="rotate(-14 145 240)" />

              <ellipse cx="131" cy="228" rx="11" ry="6.5" fill="url(#rotiCharDark)" transform="rotate(24 131 228)" />
              <ellipse cx="166" cy="233" rx="12" ry="7.2" fill="url(#rotiCharWarm)" transform="rotate(-32 166 233)" />
              <ellipse cx="152" cy="256" rx="13" ry="7.8" fill="url(#rotiCharDark)" transform="rotate(10 152 256)" />
              <ellipse cx="122" cy="264" rx="10" ry="6" fill="url(#rotiCharWarm)" transform="rotate(-16 122 264)" />
              <ellipse cx="177" cy="262" rx="9" ry="5.5" fill="url(#rotiCharDark)" transform="rotate(38 177 262)" />
              <ellipse cx="143" cy="278" rx="9.5" ry="4.8" fill="url(#rotiCharWarm)" transform="rotate(8 143 278)" />
              <ellipse cx="149" cy="220" rx="7" ry="3.8" fill="url(#rotiCharWarm)" transform="rotate(-12 149 220)" />
              <ellipse cx="114" cy="245" rx="7.5" ry="4.5" fill="url(#rotiCharDark)" transform="rotate(42 114 245)" />
            </g>
            <path
              className={`bowl-active-outline${selectedCompartment === "rotis" ? " visible" : ""}`}
              d="M 55 212 C 55 206, 60 204, 66 204 L 194 204 C 201 204, 206 209, 206 216 L 206 284 C 206 291, 200 296, 192 296 C 122 296, 69 266, 55 212 Z"
              fill="none"
              stroke="#FF5200"
              strokeWidth="2.8"
            />
          </g>

          {/* 3. YELLOW DAL TADKA */}
          <g
            className="bowl-hit"
            role="button"
            tabIndex={0}
            aria-label={`${getLabel("dal")}. Included in mess. Tap to inspect.`}
            aria-pressed={selectedCompartment === "dal"}
            onClick={() => onSelectCompartment("dal")}
            onKeyDown={(e) => handleKeyActivate(e, () => onSelectCompartment("dal"))}
          >
            <circle cx="264" cy="118" r="57" fill="url(#katoriRimSteel)" filter="url(#foodElevation)" />
            <circle cx="264" cy="118" r="52" fill="#5D656E" />
            <g clipPath="url(#clipDalWell)">
              <circle cx="264" cy="118" r="50.5" fill="url(#dalBaseRich)" />
              {dalTexture.map((sp, i) => (
                <circle key={i} cx={sp.x} cy={sp.y} r={sp.r} fill={sp.fill} opacity={sp.op} />
              ))}
              <circle cx="244" cy="96" r="28" fill="url(#tadkaPool)" />
              <circle cx="288" cy="138" r="22" fill="url(#tadkaPool)" opacity="0.62" />
              <path
                d="M 224 110 C 234 92, 256 80, 282 90 C 266 96, 252 104, 248 118 C 242 128, 228 124, 224 110 Z"
                fill="#C4340E"
                opacity="0.34"
              />
              <path
                d="M 244 96 C 254 88, 268 89, 272 96 C 266 100, 254 99, 244 96 Z"
                fill="#8E1C0C"
                stroke="#5F1107"
                strokeWidth="0.6"
              />
              <ellipse cx="238" cy="108" rx="3.2" ry="1.1" fill="#4B2E14" transform="rotate(34 238 108)" />
              <ellipse cx="256" cy="104" rx="2.9" ry="1.0" fill="#4A2A12" transform="rotate(-18 256 104)" />
              <ellipse cx="276" cy="128" rx="3.1" ry="1.0" fill="#513117" transform="rotate(52 276 128)" />
              <ellipse cx="286" cy="112" rx="2.8" ry="1.0" fill="#472811" transform="rotate(-44 286 112)" />
              <ellipse cx="242" cy="132" rx="2.6" ry="0.9" fill="#4E2D13" transform="rotate(12 242 132)" />
              <circle cx="249" cy="101" r="1.4" fill="#2A1B10" />
              <circle cx="268" cy="104" r="1.2" fill="#26180E" />
              <circle cx="234" cy="121" r="1.3" fill="#2F1E12" />
              <circle cx="290" cy="126" r="1.3" fill="#2A1B10" />
              <circle cx="263" cy="144" r="1.2" fill="#322114" />
              <path d="M 271 118 C 276 109, 286 110, 284 119 C 280 123, 274 122, 271 118 Z" fill="#2D6A2E" />
              <path d="M 269 121 C 260 122, 257 130, 265 133 C 269 130, 271 125, 269 121 Z" fill="#3B803A" />
              <path d="M 271 121 C 278 126, 279 135, 272 135 C 269 131, 269 125, 271 121 Z" fill="#265A27" />
              <path d="M 224 102 A 43 43 0 0 1 268 74" fill="none" stroke="#FFF4C2" strokeWidth="3.2" strokeLinecap="round" opacity="0.52" />
              <path d="M 288 150 A 42 42 0 0 1 258 162" fill="none" stroke="#FFE196" strokeWidth="1.8" strokeLinecap="round" opacity="0.34" />
            </g>
            <circle cx="264" cy="118" r="51" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1" />
            <circle
              className={`bowl-active-outline${selectedCompartment === "dal" ? " visible" : ""}`}
              cx="264"
              cy="118"
              r="57.5"
              fill="none"
              stroke="#FF5200"
              strokeWidth="2.8"
            />
          </g>

          {/* 4. LAUKI SABZI */}
          <g
            className="bowl-hit bowl-lauki-interactive"
            role="button"
            tabIndex={0}
            aria-label={`${laukiItem?.name || "Lauki sabzi"}. ${isLaukiSelected ? "Selected to swap with a small katori beside your tray." : "Tap to change just this bowl."}`}
            aria-pressed={isLaukiSelected}
            onClick={() => onSelectCompartment("lauki")}
            onKeyDown={(e) => handleKeyActivate(e, () => onSelectCompartment("lauki"))}
          >
            <circle cx="264" cy="240" r="57" fill="#A7B0B9" opacity="0.4" />
            <circle
              cx="264"
              cy="240"
              r="55.5"
              fill="none"
              stroke={isLaukiSelected ? "#FF5200" : "#778089"}
              strokeWidth={isLaukiSelected ? "2" : "1"}
              strokeDasharray={isLaukiSelected ? "6 4" : undefined}
            />

            <g className={`bowl-lift-group${showReplacementKatori ? " lifted" : ""}`}>
              <circle cx="264" cy="240" r="57" fill="url(#katoriRimSteel)" filter="url(#foodElevation)" />
              <circle cx="264" cy="240" r="52" fill="#5D656E" />
              <g clipPath="url(#clipLaukiWell)">
                <circle cx="264" cy="240" r="50.5" fill="url(#laukiStewBase)" />
                <circle cx="264" cy="240" r="50.5" fill="url(#laukiOilGlint)" />
                {laukiPieces.map((p, i) => (
                  <g key={i} transform={`rotate(${p.r} ${p.x + p.w / 2} ${p.y + p.h / 2})`}>
                    <rect x={p.x - 0.8} y={p.y + 1.2} width={p.w + 1.6} height={p.h + 0.8} rx="3.8" fill="#59572B" opacity="0.34" />
                    <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="3.4" fill={p.c} stroke={p.shade} strokeWidth="0.9" />
                    <rect x={p.x + 2.2} y={p.y + 2} width={p.w - 6} height={p.h - 6} rx="2" fill={p.core} opacity="0.55" />
                  </g>
                ))}
                <ellipse cx="263" cy="228" rx="3.4" ry="2.2" fill="#BC4724" opacity="0.72" transform="rotate(-18 263 228)" />
                <ellipse cx="243" cy="248" rx="2.8" ry="1.8" fill="#B54322" opacity="0.68" transform="rotate(28 243 248)" />
                <ellipse cx="277" cy="241" rx="2.4" ry="0.9" fill="#463218" transform="rotate(-35 277 241)" />
                <ellipse cx="249" cy="226" rx="2.2" ry="0.8" fill="#463218" transform="rotate(22 249 226)" />
                <circle cx="271" cy="229" r="1.8" fill="#2E682B" />
                <circle cx="249" cy="242" r="1.5" fill="#2E682B" />
                <circle cx="264" cy="252" r="1.5" fill="#357230" />
                <path d="M 226 220 A 42 42 0 0 1 268 196" fill="none" stroke="#EDF2D8" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
              </g>
              <circle cx="264" cy="240" r="51" fill="none" stroke="#FFFFFF" strokeOpacity="0.52" strokeWidth="1" />
            </g>

            {showReplacementKatori && (
              <g transform="translate(264, 240)">
                <rect x="-42" y="-12" width="84" height="24" rx="12" fill="rgba(35,28,23,0.88)" />
                <text
                  x="0"
                  y="3.8"
                  textAnchor="middle"
                  fill="#FFF9F0"
                  fontSize="10"
                  fontWeight="700"
                  letterSpacing="0.02em"
                >
                  Swapping out
                </text>
              </g>
            )}

            {!showReplacementKatori && (
              <circle
                className="lauki-pulse-ring"
                cx="264"
                cy="240"
                r="59.5"
                fill="none"
                stroke="#FF5200"
                strokeWidth="2"
                strokeDasharray="5 5"
                opacity="0.72"
              />
            )}

            <circle
              className={`bowl-active-outline${isLaukiSelected ? " visible" : ""}`}
              cx="264"
              cy="240"
              r="58.5"
              fill="none"
              stroke={isConfirmedLocked ? "#146C43" : "#FF5200"}
              strokeWidth="2.8"
            />
          </g>
        </svg>
      </div>

      {/* SEATED SIDE KATORI */}
      {showReplacementKatori && (
        <div
          className="katori-companion"
          role="region"
          aria-label={`Proposed side bowl: ${replacementTitle}, ${replacementPortionGrams} grams`}
        >
          <svg width="144" height="144" viewBox="0 0 148 148" aria-hidden="true" style={{ display: "block" }}>
            <defs>
              <radialGradient id="paneerMasalaDeep" cx="40%" cy="34%" r="68%">
                <stop offset="0%" stopColor="#EC7226" />
                <stop offset="46%" stopColor="#C84412" />
                <stop offset="82%" stopColor="#8F2808" />
                <stop offset="100%" stopColor="#611904" />
              </radialGradient>
              <radialGradient id="roganGloss" cx="28%" cy="30%" r="50%">
                <stop offset="0%" stopColor="#FF9642" stopOpacity="0.58" />
                <stop offset="100%" stopColor="#C84412" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="alooBaseGrad" cx="44%" cy="36%" r="66%">
                <stop offset="0%" stopColor="#E6BA5E" />
                <stop offset="68%" stopColor="#B87E24" />
                <stop offset="100%" stopColor="#7C5010" />
              </radialGradient>
              <linearGradient id="sideKatoriSteel" x1="10%" y1="6%" x2="90%" y2="94%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="22%" stopColor="#B8C0C8" />
                <stop offset="48%" stopColor="#ECEFF2" />
                <stop offset="76%" stopColor="#717A83" />
                <stop offset="100%" stopColor="#586068" />
              </linearGradient>
              <filter id="katoriLift" x="-22%" y="-18%" width="144%" height="148%">
                <feDropShadow dx="0" dy="11" stdDeviation="10" floodColor="#231C17" floodOpacity="0.24" />
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#231C17" floodOpacity="0.14" />
              </filter>
              <clipPath id="clipCompanion">
                <circle cx="74" cy="72" r="48.5" />
              </clipPath>
            </defs>

            <g filter="url(#katoriLift)">
              <circle cx="74" cy="72" r="57" fill="url(#sideKatoriSteel)" />
              <circle cx="74" cy="72" r="52.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.68" strokeWidth="1.2" />
              <circle cx="74" cy="72" r="49.5" fill="#59616A" />
            </g>

            {replacementCraving === "crunchy" ? (
              <g clipPath="url(#clipCompanion)">
                <circle cx="74" cy="72" r="48.5" fill="url(#alooBaseGrad)" />
                <path d="M40 48 c8 -6,18 -4,21 5 c2 9,-5 17,-14 16 c-9 -1,-13 -14,-7 -21z" fill="#DFAB4E" stroke="#8E5B15" strokeWidth="1.1" />
                <path d="M72 38 c9 -4,19 2,20 11 c1 9,-7 16,-16 14 c-8 -2,-11 -18,-4 -25z" fill="#E8BA62" stroke="#96611A" strokeWidth="1.1" />
                <path d="M36 74 c7 -5,17 -2,20 7 c2 9,-5 17,-14 15 c-8 -2,-12 -15,-6 -22z" fill="#C99135" stroke="#7A4D10" strokeWidth="1.1" />
                <path d="M64 62 c10 -5,21 1,22 11 c1 11,-8 19,-18 17 c-10 -2,-14 -20,-4 -28z" fill="#ECC06A" stroke="#8D5A15" strokeWidth="1.2" />
                <path d="M92 64 c8 -4,16 2,16 11 c0 9,-7 16,-15 14 c-7 -2,-8 -18,-1 -25z" fill="#CE9538" stroke="#7D4F12" strokeWidth="1.1" />
                <path d="M52 88 c9 -5,19 0,20 10 c1 9,-6 16,-15 14 c-8 -2,-12 -17,-5 -24z" fill="#DCAA4C" stroke="#855414" strokeWidth="1.1" />
                <ellipse cx="56" cy="54" rx="3.4" ry="1.1" fill="#3D220B" transform="rotate(32 56 54)" />
                <ellipse cx="81" cy="70" rx="3.2" ry="1.1" fill="#3D220B" transform="rotate(-26 81 70)" />
                <ellipse cx="64" cy="90" rx="3" ry="1.0" fill="#3D220B" transform="rotate(14 64 90)" />
                <path d="M88 46 l8 9" stroke="#2F6E2B" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            ) : (
              <g clipPath="url(#clipCompanion)">
                <circle cx="74" cy="72" r="48.5" fill="url(#paneerMasalaDeep)" />
                <circle cx="74" cy="72" r="48.5" fill="url(#roganGloss)" />
                <path
                  d="M 42 78 C 42 46, 92 40, 99 68 C 104 92, 68 106, 56 84 C 49 72, 62 56, 78 62"
                  fill="none"
                  stroke="#FFF4E4"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                {[
                  { x: 45, y: 46, w: 19, h: 16, r: -14 },
                  { x: 77, y: 42, w: 18, h: 16, r: 18 },
                  { x: 59, y: 67, w: 21, h: 18, r: 8 },
                  { x: 86, y: 71, w: 16, h: 15, r: -22 },
                  { x: 44, y: 79, w: 15, h: 14, r: 24 }
                ].map((c, i) => (
                  <g key={i} transform={`rotate(${c.r} ${c.x + c.w / 2} ${c.y + c.h / 2})`}>
                    <rect x={c.x - 1} y={c.y + 1.5} width={c.w + 2} height={c.h + 1} rx="4" fill="#631C06" opacity="0.48" />
                    <rect x={c.x} y={c.y} width={c.w} height={c.h} rx="3.4" fill="#FFF7EB" stroke="#BA6D27" strokeWidth="1" />
                    <rect x={c.x + 1} y={c.y + 0.8} width={c.w - 2} height={5.2} rx="2" fill="#DE913F" opacity="0.58" />
                    <circle cx={c.x + c.w * 0.65} cy={c.y + c.h * 0.72} r="1.6" fill="#B65B1C" opacity="0.35" />
                  </g>
                ))}
                <circle cx="67" cy="48" r="1.3" fill="#2F4A1E" />
                <circle cx="52" cy="70" r="1.2" fill="#2F4A1E" />
                <circle cx="79" cy="92" r="1.4" fill="#2F4A1E" />
                <path d="M 61 59 l 9 -2" stroke="#F8E2B0" strokeWidth="1.2" strokeLinecap="round" opacity="0.88" />
                <path d="M 74 84 l 7 4" stroke="#F8E2B0" strokeWidth="1.1" strokeLinecap="round" opacity="0.84" />
                <path d="M 71 62 C 68 52, 79 49, 82 57 C 79 62, 74 64, 71 62 Z" fill="#2C7838" />
                <path d="M 69 63 C 62 60, 62 52, 68 54 C 70 57, 70 60, 69 63 Z" fill="#3B8E44" />
                <path d="M 38 52 A 37 37 0 0 1 78 30" fill="none" stroke="#FFD6AE" strokeWidth="3" strokeLinecap="round" opacity="0.48" />
              </g>
            )}

            <circle
              cx="74"
              cy="72"
              r="57"
              fill="none"
              stroke={isConfirmedLocked || isReserved ? "#146C43" : "#FF5200"}
              strokeWidth="2.8"
            />
          </svg>
          <div className="katori-companion-caption">{replacementTitle}</div>
          <div className="katori-companion-sub tabular">
            {replacementPortionGrams} g ·{" "}
            {isConfirmedLocked
              ? "Batch locked"
              : isReserved
                ? "Seat held"
                : "Beside your tray"}
          </div>
        </div>
      )}
    </div>
  );
}
