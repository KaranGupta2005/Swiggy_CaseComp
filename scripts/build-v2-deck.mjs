import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import PptxGenJS from "pptxgenjs";

const ROOT = process.cwd();
const V2_DIR = path.join(ROOT, "FINAL_SUBMISSION_V2");
const SUB_01 = path.join(V2_DIR, "01_Submission");
const EDIT_02 = path.join(V2_DIR, "02_Editable_Files");
const SHOTS_03 = path.join(V2_DIR, "03_Product_Screenshots");
const PREV_DIR = path.join(V2_DIR, "04_Slide_Previews");

for (const d of [SUB_01, EDIT_02, SHOTS_03, PREV_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

function toDataUri(filePath, mime) {
  if (!fs.existsSync(filePath)) return "";
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

function shotUri(name) {
  return toDataUri(path.join(SHOTS_03, name), "image/png");
}

function shotPath(name) {
  const full = path.join(SHOTS_03, name);
  return fs.existsSync(full) ? full : null;
}

const fontSansPath = path.join(ROOT, "apps/web/src/app/fonts/PlusJakartaSans.ttf");
const fontMonoPath = path.join(ROOT, "apps/web/src/app/fonts/JetBrainsMono.ttf");
const fontSansUri = toDataUri(fontSansPath, "font/ttf");
const fontMonoUri = toDataUri(fontMonoPath, "font/ttf");

const imgs = {
  home: shotUri("Home.png"),
  checkout: shotUri("Checkout_Sheet.png"),
  reserve: shotUri("Reservation.png"),
  collection: shotUri("Collection.png"),
  ticket: shotUri("Restaurant.png"),
  delivery: shotUri("Delivery.png"),
  scan: shotUri("Menu_Scanner.png"),
  recs: shotUri("Recommendations.png"),
  market: shotUri("Marketplace.png"),
  thaliRound: toDataUri(path.join(ROOT, "apps/web/public/images/thali-round.webp"), "image/webp"),
  paneerPhoto: toDataUri(path.join(ROOT, "apps/web/public/images/paneer-masala.jpg"), "image/jpeg"),
  dalPhoto: toDataUri(path.join(ROOT, "apps/web/public/images/dal-makhani.jpg"), "image/jpeg"),
  cholePhoto: toDataUri(path.join(ROOT, "apps/web/public/images/chole.jpg"), "image/jpeg")
};

// SVG sensitivity chart matching verified economics:
// Student pays ₹49 (₹44 food incl packing + ₹5 drop), partner payout ₹38, var ₹2 -> ₹9 unit contribution before fixed.
const vols = [8, 9, 10, 12, 15, 20];
const sensSvg = (() => {
  const w = 540, h = 224, padL = 50, padR = 16, padT = 24, padB = 34;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const minY = -55, maxY = 105;
  const yOf = (v) => padT + ((maxY - v) / (maxY - minY)) * plotH;
  const zeroY = yOf(0);
  const gw = plotW / vols.length;
  const bars = vols.map((v, i) => {
    const c90 = 9 * v - 90;
    const c120 = 9 * v - 120;
    const xb = padL + i * gw + 15;
    const bw = 21;
    const y1 = c90 >= 0 ? yOf(c90) : zeroY;
    const h1 = Math.max(2, Math.abs(yOf(c90) - zeroY));
    const y2 = c120 >= 0 ? yOf(c120) : zeroY;
    const h2 = Math.max(2, Math.abs(yOf(c120) - zeroY));
    return `
      <rect x="${xb}" y="${y1}" width="${bw}" height="${h1}" rx="4" fill="${c90 >= 0 ? "#16794A" : "#C83C00"}" />
      <text x="${xb + bw / 2}" y="${c90 >= 0 ? y1 - 6 : y1 + h1 + 12}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#161616">${c90 >= 0 ? "₹" + c90 : "−₹" + Math.abs(c90)}</text>
      <rect x="${xb + bw + 4}" y="${y2}" width="${bw}" height="${h2}" rx="4" fill="${c120 >= 0 ? "#85B79C" : "#EABFA9"}" />
      <text x="${xb + bw + 2}" y="${h - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#4E4742">${v}</text>
    `;
  }).join("");

  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;font-family:'Plus Jakarta Sans',sans-serif">
    <line x1="${padL}" y1="${yOf(90)}" x2="${w - padR}" y2="${yOf(90)}" stroke="#ECE4DC" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${yOf(45)}" x2="${w - padR}" y2="${yOf(45)}" stroke="#ECE4DC" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${zeroY}" x2="${w - padR}" y2="${zeroY}" stroke="#161616" stroke-width="1.6" />
    <line x1="${padL}" y1="${yOf(-45)}" x2="${w - padR}" y2="${yOf(-45)}" stroke="#ECE4DC" stroke-dasharray="3 3" />
    <text x="${padL - 8}" y="${yOf(90) + 4}" text-anchor="end" font-size="10" fill="#766D66">₹90</text>
    <text x="${padL - 8}" y="${yOf(45) + 4}" text-anchor="end" font-size="10" fill="#766D66">₹45</text>
    <text x="${padL - 8}" y="${zeroY + 4}" text-anchor="end" font-size="10" font-weight="800" fill="#161616">₹0</text>
    <text x="${padL - 8}" y="${yOf(-45) + 4}" text-anchor="end" font-size="10" fill="#766D66">−₹45</text>
    ${bars}
  </svg>`;
})();

const logoSvg = (textColor = "#161616", size = 18) => `
  <span style="display:inline-flex;align-items:center;gap:6px;line-height:1;">
    <svg width="${size + 4}" height="${size + 4}" viewBox="0 0 32 32" fill="none">
      <path d="M11.5 11.5 C10.3 9.5, 12.7 7.8, 11.5 5.8" stroke="#F4511E" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M16 11 C14.8 8.8, 17.2 7.1, 16 4.8" stroke="#F4511E" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M20.5 11.5 C19.3 9.5, 21.7 7.8, 20.5 5.8" stroke="#F4511E" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M3.5 15.2 H28.5 C28.5 22.8, 23.6 27.6, 16 27.6 C8.4 27.6, 3.5 22.8, 3.5 15.2 Z" fill="#C83C00"/>
    </svg>
    <span style="font-size:${size}px;font-weight:800;letter-spacing:-0.045em;color:${textColor};text-transform:none;">katori</span>
  </span>`;

const bowlStripSvg = `
  <div style="display:grid;grid-template-columns:repeat(10,1fr);gap:8px;align-items:center;max-width:7.2in;margin:10px 0 2px;">
    ${Array.from({ length: 10 }).map((_, i) =>
      i < 9
        ? `<svg viewBox="0 0 36 22" style="width:100%;height:auto;"><path d="M2.5 4.5 H33.5 C33.5 14.5, 26.8 19.5, 18 19.5 C9.2 19.5, 2.5 14.5, 2.5 4.5 Z" fill="#C83C00"/></svg>`
        : `<svg viewBox="0 0 36 22" style="width:100%;height:auto;"><path d="M2.5 4.5 H33.5 C33.5 14.5, 26.8 19.5, 18 19.5 C9.2 19.5, 2.5 14.5, 2.5 4.5 Z" fill="#16794A"/></svg>`
    ).join("")}
  </div>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: "Plus Jakarta Sans"; src: url("${fontSansUri}") format("truetype"); font-weight: 200 800; }
  @font-face { font-family: "JetBrains Mono"; src: url("${fontMonoUri}") format("truetype"); font-weight: 200 800; }
  @page { size: 13.333in 7.5in; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Plus Jakarta Sans", sans-serif; color: #161616; background: #FFFBF6; }
  .slide {
    width: 13.333in;
    height: 7.5in;
    padding: 0.42in 0.56in 0.34in;
    background: #FFFBF6;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
    position: relative;
  }
  .slide:last-child { page-break-after: auto; break-after: auto; }
  .slide-peach-split {
    padding: 0;
    display: grid;
    grid-template-columns: 1.08fr 0.92fr;
  }
  .top-rule { height: 4px; width: 100%; background: linear-gradient(90deg, #F4511E 0%, #C83C00 100%); position: absolute; top: 0; left: 0; right: 0; z-index: 3; }
  .hdr { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .kicker { font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #C83C00; display: flex; align-items: center; gap: 12px; }
  .tag { background: #FFF1E9; color: #C83C00; padding: 4px 11px; border-radius: 999px; font-size: 10px; font-weight: 700; letter-spacing: 0.02em; }
  .tag-warn { background: #FFF5E3; color: #8F4B00; }
  .tag-green { background: #EAF6EF; color: #16794A; }
  h1 { margin: 8px 0 4px; font-size: 37px; line-height: 1.06; letter-spacing: -0.035em; font-weight: 800; color: #161616; }
  .sub { margin: 0; font-size: 14.5px; color: #4E4742; line-height: 1.42; max-width: 980px; }
  .split { display: grid; grid-template-columns: 1.06fr 0.94fr; gap: 24px; align-items: center; flex: 1; margin: 12px 0; }
  .cols-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; flex: 1; margin: 12px 0; align-items: stretch; }
  .cols-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .card { background: #FFFFFF; border: 1px solid #ECE4DC; border-radius: 16px; padding: 14px 16px; }
  .shot-frame { border-radius: 12px; overflow: hidden; border: 1px solid #ECE4DC; background: #FFFFFF; box-shadow: 0 8px 22px rgba(22,22,22,0.06); }
  .shot { width: 100%; height: 100%; object-fit: cover; display: block; }
  .big-num { font-size: 34px; font-weight: 800; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; line-height: 1.05; }
  .footer { font-size: 9.8px; color: #766D66; border-top: 1px solid #ECE4DC; padding-top: 7px; display: flex; justify-content: space-between; gap: 16px; align-items: center; }
  table { width: 100%; border-collapse: collapse; font-size: 11.8px; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 6.5px 8px; border-bottom: 1px solid #ECE4DC; }
  th { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #766D66; font-weight: 800; }
  ul { margin: 6px 0 0; padding-left: 16px; font-size: 12.6px; line-height: 1.46; color: #2D2620; }
  li { margin-bottom: 5px; }
  .mono { font-family: "JetBrains Mono", monospace; }
  .pill-row { background: #FFFFFF; border: 1px solid #ECE4DC; border-radius: 11px; padding: 10px 12px; }
  .road-node { background: #FFFFFF; border: 1px solid #ECE4DC; border-top: 3px solid #F4511E; border-radius: 10px; padding: 10px 12px; font-size: 11.5px; }
</style>
</head>
<body>

  <!-- SLIDE 1 — EDITORIAL SPLIT INSIGHT (Matches v2 App Reference!) -->
  <section class="slide slide-peach-split">
    <div class="top-rule"></div>
    <div style="background:linear-gradient(155deg,#FFE5D4 0%,#FBD3BA 58%,#F5C3A3 100%);padding:0.44in 0.5in 0.34in 0.56in;display:flex;flex-direction:column;justify-content:space-between;position:relative;">
      <div class="hdr">
        ${logoSvg("#161616", 19)}
        <span style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:#C83C00;text-transform:uppercase;">Delhi Technological University · 01 / 05</span>
      </div>
      <div style="margin:6px 0 2px;">
        <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#C83C00;text-transform:uppercase;margin-bottom:6px;">The Campus Insight</div>
        <h1 style="font-size:40px;margin:0 0 8px;">Why should students pay for dinner twice?</h1>
        <p class="sub" style="color:#3D2E25;">Hostel students already prepay for rice, rotis, and dal. When one bowl misses the mark, ordering a whole replacement meal duplicates food they already own.</p>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;position:relative;margin:4px 0;">
        ${imgs.thaliRound ? `<img src="${imgs.thaliRound}" alt="Stainless steel Indian thali" style="width:3.55in;height:3.55in;object-fit:contain;filter:drop-shadow(0 20px 30px rgba(128,56,20,0.28));" />` : ""}
        <div style="position:absolute;left:18%;top:40%;background:#FFFFFF;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:800;box-shadow:0 8px 18px rgba(22,22,22,0.2);color:#161616;">
          Lauki <span style="color:#C83C00;">✓</span>
        </div>
      </div>
      <div style="font-size:9.8px;color:#5E4232;display:flex;justify-content:space-between;">
        <span>Pickup A · Proposed · Fictional kitchens · No endorsement claimed</span>
        <span>Swiggy Food for Thought 2.0</span>
      </div>
    </div>

    <div style="background:#FFFFFF;padding:0.44in 0.56in 0.34in 0.48in;display:flex;flex-direction:column;justify-content:space-between;">
      <div style="display:flex;justify-content:flex-end;">
        <span class="tag tag-warn">Research pending — zero fabricated data</span>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        <div class="card" style="background:#FFFBF6;">
          <div style="font-size:10px;font-weight:800;color:#766D66;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:4px;">Anonymous Campus Validation Status</div>
          <div class="big-num" style="color:#8F4B00;">0 / 12–20 interviews</div>
          <p style="font-size:12px;color:#4E4742;margin:6px 0 0;line-height:1.45;">
            Unseeded <span class="mono">/study</span> app verified locally: explicit consent gate (refusal saves 0), 4 neutral Section 03 questions before exposing any offer, rotated choice order, and isolated MongoDB export.
          </p>
        </div>

        <div class="card">
          <table>
            <tr><th>Field validation item</th><th>Status</th></tr>
            <tr><td>Last-meal left component &amp; swap eaten</td><td>Pending field test</td></tr>
            <tr><td>Frequency vs. dinners attended (last 7)</td><td>Pending field test</td></tr>
            <tr><td>Verified canteen extra, price &amp; wait time</td><td>Unverified</td></tr>
            <tr><td>Outside-food rule &amp; walk to Pickup A</td><td>Unverified</td></tr>
          </table>
        </div>

        <div style="display:flex;align-items:center;gap:14px;background:#FFF1E9;border-radius:14px;padding:12px 14px;">
          ${imgs.paneerPhoto ? `<img src="${imgs.paneerPhoto}" style="width:92px;height:62px;border-radius:9px;object-fit:cover;flex-shrink:0;" />` : ""}
          <div style="font-size:12px;color:#2D2620;line-height:1.4;">
            <strong style="color:#C83C00;">Design bet tested:</strong> Pool independent ₹49 single sides around tonight’s menu gap — no group organiser, shared bill, or permanent discount. <em>Team: [Insert registered name].</em>
          </div>
        </div>
      </div>

      <div class="footer" style="border-top-color:#ECE4DC;">
        <span>Honest draft baseline — insert real DTU rows before final submission.</span>
        <span>Slide 1 of 5</span>
      </div>
    </div>
  </section>

  <!-- SLIDE 2 — THE SOLUTION (Redesigned v2 Visuals!) -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="hdr">
        <div class="kicker">${logoSvg("#161616", 16)} <span>DTU · Hostel dinner · 02 / 05</span></div>
        <span class="tag">Menu → Thali · Taste DNA · Budget Brain</span>
      </div>
      <h1>Complete the plate students already have.</h1>
      <p class="sub">Katori AI transforms tonight’s hostel menu into an interactive photographic thali and surfaces diet-safe, budget-capped complementary sides — never another full meal.</p>
    </div>
    <div class="split">
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="shot-frame" style="height:2.42in;position:relative;">
          ${imgs.home ? `<img class="shot" style="object-position:center top;" src="${imgs.home}" alt="Redesigned Katori v2 home" />` : ""}
          <span style="position:absolute;top:10px;left:10px;background:#161616;color:#FFFFFF;font-size:9.5px;font-weight:800;padding:4px 9px;border-radius:999px;">REDESIGNED V2 · INTERACTIVE THALI</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div class="shot-frame" style="height:1.72in;position:relative;">
            ${imgs.scan ? `<img class="shot" style="object-position:top center;" src="${imgs.scan}" alt="Katori Vision scanner" />` : ""}
            <span style="position:absolute;top:8px;left:8px;background:#C83C00;color:#FFFFFF;font-size:9px;font-weight:800;padding:3px 8px;border-radius:999px;">1 · SCAN MENU</span>
          </div>
          <div class="shot-frame" style="height:1.72in;position:relative;">
            ${imgs.recs ? `<img class="shot" style="object-position:top center;" src="${imgs.recs}" alt="Plate Intelligence recommendations" />` : ""}
            <span style="position:absolute;top:8px;left:8px;background:#16794A;color:#FFFFFF;font-size:9px;font-weight:800;padding:3px 8px;border-radius:999px;">2 · PLATE INTEL</span>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card">
          <div style="font-size:10px;font-weight:800;color:#766D66;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Why Katori beats existing alternatives</div>
          <table>
            <tr><th>Option</th><th>Organiser</th><th>Extra spend</th><th>Meal-gap fit</th></tr>
            <tr><td>Mess canteen extra</td><td>No</td><td>Unverified</td><td>Limited variety</td></tr>
            <tr><td>Whole replacement meal</td><td>No</td><td>₹149 (sample)</td><td>Duplicates rice/roti</td></tr>
            <tr><td>Swiggy Group Ordering</td><td>Yes</td><td>Shared cart</td><td>Requires friends</td></tr>
            <tr style="background:#FFF1E9;font-weight:800;color:#C83C00;"><td>Katori AI side</td><td>No</td><td>₹49 all-in*</td><td>1 bowl · 1 drop</td></tr>
          </table>
        </div>
        <div class="card">
          <ul>
            <li><strong>Katori Vision (<span class="mono">/scan</span>):</strong> Gemini <span class="mono">gemini-2.5-flash</span> multimodal JSON extraction (in RAM, discarded), local Tesseract OCR fallback &amp; mandatory manual edit gate.</li>
            <li><strong>Taste DNA + Plate Intelligence:</strong> Cosine similarity + Indian pairing rules (Rajma+Raita, Khichdi+Papad, Roti+Paneer). Hard veg, exclusion &amp; budget filters run before scoring.</li>
            <li><strong>Budget Brain:</strong> Hard caps (₹30 / ₹50 / ₹75 / ₹100 / custom incl. ₹5 drop fee) + shared-drop combos.</li>
            <li><strong>Swiggy fit:</strong> Leverages existing restaurant discovery, campus reach &amp; rider logistics.</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>*Illustrative ₹44 food incl. packing + ₹5 shared drop fee. Gemini Vision activates when GEMINI_API_KEY is supplied; OCR + sample menu verified.</span>
      <span>Slide 2 of 5</span>
    </div>
  </section>

  <!-- SLIDE 3 — THE PRODUCT EXPERIENCE (9 → 10 Signature Moment!) -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="hdr">
        <div class="kicker">${logoSvg("#161616", 16)} <span>DTU · Hostel dinner · 03 / 05</span></div>
        <span class="tag tag-green">Four-party flow · Atomic MongoDB state machine</span>
      </div>
      <h1>One more Katori unlocks the batch.</h1>
      <p class="sub">Fewer than 10 reservations at 6:45 pm cancels cleanly at ₹0 charged. The tenth confirmed seat locks one sealed crate, one kitchen ticket, and one timed counter handoff.</p>
      ${bowlStripSvg}
    </div>
    <div class="cols-3">
      <div class="card" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:10.5px;font-weight:800;color:#C83C00;letter-spacing:0.05em;">1 · CRAVING → OFFER (/marketplace)</div>
        <div class="shot-frame" style="height:2.15in;">
          ${imgs.market ? `<img class="shot" style="object-position:top center;" src="${imgs.market}" alt="Reverse marketplace" />` : ""}
        </div>
        <div style="font-size:11.8px;color:#4E4742;line-height:1.4;">Anonymous cravings aggregate separately from reservations. 3 fictional kitchens respond; best offer surfaces first.</div>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:10.5px;font-weight:800;color:#16794A;letter-spacing:0.05em;">2 · 9 → 10 BOWL LOCK (/demo)</div>
        <div class="shot-frame" style="height:2.15in;">
          ${imgs.reserve ? `<img class="shot" style="object-position:top center;" src="${imgs.reserve}" alt="10th bowl locked" />` : ""}
        </div>
        <div style="font-size:11.8px;color:#4E4742;line-height:1.4;">Tenth seat fills the final bowl green. Withdraw allowed before cutoff. Below 10 cancels automatically at ₹0.</div>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:10.5px;font-weight:800;color:#161616;letter-spacing:0.05em;">3 · TICKET &amp; PICKUP A · PROPOSED</div>
        <div class="shot-frame" style="height:2.15in;">
          ${imgs.ticket ? `<img class="shot" style="object-position:top center;" src="${imgs.ticket}" alt="Kitchen ticket" />` : ""}
        </div>
        <div style="font-size:11.8px;color:#4E4742;line-height:1.4;">Prep starts <em>only</em> after lock. Single sealed crate, zero room numbers, one-time private code (<span class="mono">KTR-XXXX</span>).</div>
      </div>
    </div>
    <div class="cols-4">
      <div class="pill-row"><strong style="font-size:11px;color:#C83C00;">Student</strong><div style="font-size:11px;color:#4E4742;margin-top:2px;">All-in ₹49 before tapping; zero risk below 10.</div></div>
      <div class="pill-row"><strong style="font-size:11px;color:#16794A;">Restaurant</strong><div style="font-size:11px;color:#4E4742;margin-top:2px;">Confirmed batch qty (10), zero PII exposed.</div></div>
      <div class="pill-row"><strong style="font-size:11px;color:#161616;">Delivery partner</strong><div style="font-size:11px;color:#4E4742;margin-top:2px;">1 sealed drop, 1 counter, no hostel climbs.</div></div>
      <div class="pill-row"><strong style="font-size:11px;color:#F4511E;">Swiggy MCP</strong><div style="font-size:11px;color:#4E4742;margin-top:2px;">Read-only menu search ready; bidding is proposed.</div></div>
    </div>
    <div class="footer">
      <span>Verified locally: MongoDB persistence, capacity-20 race safety, duplicate tap dedupe, invalid/repeat pickup code rejection.</span>
      <span>Slide 3 of 5</span>
    </div>
  </section>

  <!-- SLIDE 4 — BUSINESS IMPACT AND ECONOMICS -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="hdr">
        <div class="kicker">${logoSvg("#161616", 16)} <span>DTU · Hostel dinner · 04 / 05</span></div>
        <span class="tag tag-warn">Illustrative assumptions — not Swiggy actuals</span>
      </div>
      <h1>Can a ₹49 side dish become a viable transaction?</h1>
      <p class="sub">Consolidated drop delivery spreads ₹90 fixed fulfilment cost across 10+ bowls. Formula: Contribution = (₹9 × completed paid portions) − ₹90. Break-even = <strong>10 portions</strong>.</p>
    </div>
    <div class="split">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
          <strong style="font-size:13px;">Batch contribution &amp; fulfilment sensitivity</strong>
          <span style="font-size:10px;color:#766D66;">Dark: ₹90 fixed · Muted: ₹120 fixed</span>
        </div>
        ${sensSvg}
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px;text-align:center;">
          <div style="background:#FFFBF6;border-radius:10px;padding:7px;"><div style="font-size:10px;color:#766D66;">10 bowls</div><strong style="font-size:16px;">₹0</strong></div>
          <div style="background:#EAF6EF;border-radius:10px;padding:7px;"><div style="font-size:10px;color:#16794A;">12 bowls</div><strong style="font-size:16px;color:#16794A;">₹18</strong></div>
          <div style="background:#EAF6EF;border-radius:10px;padding:7px;"><div style="font-size:10px;color:#16794A;">15 bowls</div><strong style="font-size:16px;color:#16794A;">₹45</strong></div>
          <div style="background:#EAF6EF;border-radius:10px;padding:7px;"><div style="font-size:10px;color:#16794A;">20 bowls</div><strong style="font-size:16px;color:#16794A;">₹90</strong></div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card">
          <table>
            <tr><th>Line item per bowl (illustrative)</th><th style="text-align:right;">₹</th></tr>
            <tr><td>Student payment (₹44 food incl. packing + ₹5 drop)</td><td style="text-align:right;">₹49</td></tr>
            <tr><td>Restaurant payout (requires unit cost &lt; ₹38)</td><td style="text-align:right;">−₹38</td></tr>
            <tr><td>Platform amount before variable costs</td><td style="text-align:right;">₹11</td></tr>
            <tr><td>Variable processing &amp; support cost</td><td style="text-align:right;">−₹2</td></tr>
            <tr style="background:#EAF6EF;font-weight:800;"><td>Contribution before shared fulfilment</td><td style="text-align:right;">₹9</td></tr>
            <tr><td><strong>10 prepared, 9 paid (no-show risk)</strong></td><td style="text-align:right;color:#B12328;font-weight:800;">−₹47</td></tr>
          </table>
        </div>
        <div class="card" style="font-size:11.8px;color:#4E4742;line-height:1.45;background:#FFFBF6;">
          <strong style="color:#161616;">Risks, exclusions &amp; ML disclosure:</strong> Full-meal cannibalisation, taxes, fixed engineering cost, and live partner quote verification remain excluded. Experimental synthetic ML models (Demand Radar MAE <strong>1.799</strong> vs baseline 3.088; Batch Brier <strong>0.0875</strong>) never represent real DTU demand or override the cutoff threshold.
        </div>
      </div>
    </div>
    <div class="footer">
      <span>At ₹120 fixed batch cost, break-even rises to 14 bowls. Cancelled batch = ₹0 dispatch cost. No nationwide revenue extrapolation.</span>
      <span>Slide 4 of 5</span>
    </div>
  </section>

  <!-- SLIDE 5 — PILOT AND SCALABILITY -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="hdr">
        <div class="kicker">${logoSvg("#161616", 16)} <span>DTU · Hostel dinner · 05 / 05</span></div>
        <span class="tag tag-warn">2-week controlled pilot — permissions pending</span>
      </div>
      <h1>Start with one DTU dinner. Test the opportunity.</h1>
      <p class="sub">Run paired similar dinner menus across two weeks at one approved counter — scale only after proving positive contribution, zero safety issues, and incremental demand.</p>
    </div>
    <div class="split">
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card">
          <table>
            <tr><th>Pilot dimension</th><th>Proposed execution</th></tr>
            <tr><td>Scope &amp; timeline</td><td>1 hostel dinner · 1 staffed Pickup A · Proposed · 14 nights</td></tr>
            <tr><td>Setup budget</td><td>₹3,000 learning expense (signage ₹1,000 + 14 shifts ₹1,400 + ₹600 buffer)</td></tr>
            <tr><td>Partner &amp; safety gate</td><td>Written quote &lt; ₹38, verified allergens, sealed packs, safe holding</td></tr>
            <tr><td>Core metrics</td><td>Adoption, confirm conversion, completed batches, no-shows, displacement, repeat rate, rider wait, net contribution</td></tr>
          </table>
        </div>
        <div class="cols-4">
          <div class="road-node"><strong>1 · DTU pilot</strong><div style="color:#4E4742;margin-top:3px;">1 hostel dinner, 2 wks</div></div>
          <div class="road-node"><strong>2 · More hostels</strong><div style="color:#4E4742;margin-top:3px;">Permitted counters</div></div>
          <div class="road-node"><strong>3 · Delhi campuses</strong><div style="color:#4E4742;margin-top:3px;">≥ 90% on-time proof</div></div>
          <div class="road-node"><strong>4 · Wider scale</strong><div style="color:#4E4742;margin-top:3px;">Positive net margin</div></div>
        </div>
      </div>

      <div style="background:#161616;color:#FFFBF6;border-radius:18px;padding:24px 26px;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
        <div>
          <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#F4511E;text-transform:uppercase;">Stop / Go Decision Rule</div>
          <ul style="color:#EDE5DC;margin-top:10px;font-size:13px;line-height:1.6;">
            <li>Positive aggregate contribution <em>after</em>&nbsp;missed pickups.</li>
            <li>No evidence of lower total dinner contribution per student.</li>
            <li>Willing kitchen partner &amp; ≥ 90% on-time pickups.</li>
            <li>Pause immediately on permission, queue, or food-safety issues.</li>
          </ul>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          ${imgs.paneerPhoto ? `<img src="${imgs.paneerPhoto}" style="width:100%;height:74px;border-radius:10px;object-fit:cover;" />` : ""}
          ${imgs.dalPhoto ? `<img src="${imgs.dalPhoto}" style="width:100%;height:74px;border-radius:10px;object-fit:cover;" />` : ""}
          ${imgs.cholePhoto ? `<img src="${imgs.cholePhoto}" style="width:100%;height:74px;border-radius:10px;object-fit:cover;" />` : ""}
        </div>
        <div style="border-top:1px solid #352F2A;padding-top:14px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <div>
            ${logoSvg("#FFFFFF", 26)}
            <div style="font-size:14.5px;font-weight:700;color:#F4511E;margin-top:5px;">Complete your plate.</div>
          </div>
          <div style="font-size:9.5px;color:#C4B8AB;text-align:right;max-width:170px;">
            Demo video URL &amp; QR code added once evaluator-accessible link is uploaded.
          </div>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>Redesigned v2 prototype &amp; screenshots verified locally · Zero fabricated quotes, permissions, or survey metrics · Original FINAL_SUBMISSION preserved.</span>
      <span>Slide 5 of 5</span>
    </div>
  </section>

</body>
</html>`;

const htmlPath = path.join(V2_DIR, "04_Slide_Previews", "katori-v2-deck.html");
const pdfPath = path.join(SUB_01, "Katori_AI_Business_Case_V2.pdf");
const pptxPath = path.join(EDIT_02, "Katori_AI_Business_Case_V2.pptx");
fs.writeFileSync(htmlPath, html, "utf8");

// 1. Export exact 5-page PDF + slide PNG previews
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`, { waitUntil: "networkidle" });
await page.waitForTimeout(300);
await page.pdf({
  path: pdfPath,
  width: "13.333in",
  height: "7.5in",
  printBackground: true,
  margin: { top: 0, right: 0, bottom: 0, left: 0 }
});
const slideLoc = page.locator(".slide");
const count = await slideLoc.count();
for (let i = 0; i < count; i++) {
  await slideLoc.nth(i).screenshot({ path: path.join(PREV_DIR, `Slide_${i + 1}.png`) });
}
await browser.close();

// 2. Build editable 5-slide PPTX (REAL editable text, tables, shapes, native chart!)
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "katori · DTU Student Team";
pptx.title = "katori — Complete your plate (v2 · Swiggy Food for Thought 2.0)";

const IVORY = "FFFBF6";
const PEACH = "FBD3BA";
const INK = "161616";
const ORANGE = "F4511E";
const RUST = "C83C00";
const GREEN = "16794A";
const MUTED = "4E4742";
const BORDER = "ECE4DC";

function chrome(slide, num, title, sub, tag, tagFill = "FFF1E9", tagColor = RUST) {
  slide.background = { color: IVORY };
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.06, fill: { color: ORANGE } });
  slide.addText(`katori  ·  DTU · Hostel dinner  ·  0${num} / 05`, { x: 0.56, y: 0.22, w: 6.2, h: 0.3, fontSize: 10, bold: true, color: RUST, fontFace: "Plus Jakarta Sans" });
  slide.addShape(pptx.ShapeType.roundRect, { x: 8.6, y: 0.2, w: 4.17, h: 0.3, fill: { color: tagFill }, rectRadius: 0.5 });
  slide.addText(tag, { x: 8.6, y: 0.2, w: 4.17, h: 0.3, fontSize: 8.5, bold: true, color: tagColor, align: "center", valign: "middle", fontFace: "Plus Jakarta Sans" });
  slide.addText(title, { x: 0.56, y: 0.54, w: 12.2, h: 0.58, fontSize: 27, bold: true, color: INK, fontFace: "Plus Jakarta Sans" });
  slide.addText(sub, { x: 0.56, y: 1.12, w: 12.0, h: 0.42, fontSize: 12, color: MUTED, fontFace: "Plus Jakarta Sans" });
  slide.addShape(pptx.ShapeType.line, { x: 0.56, y: 7.06, w: 12.21, h: 0, line: { color: BORDER, pt: 0.8 } });
  slide.addText("Delhi Technological University · Pickup A · Proposed · Illustrative figures unless verified · No institutional or Swiggy endorsement", { x: 0.56, y: 7.1, w: 10.6, h: 0.28, fontSize: 8, color: "766D66", fontFace: "Plus Jakarta Sans" });
  slide.addText(`Slide ${num} of 5`, { x: 11.5, y: 7.1, w: 1.27, h: 0.28, fontSize: 8, color: "766D66", align: "right", fontFace: "Plus Jakarta Sans" });
}

// Slide 1 — Peach split matching v2 app
const s1 = pptx.addSlide();
s1.background = { color: "FFFFFF" };
s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 7.2, h: 7.5, fill: { color: PEACH } });
s1.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.06, fill: { color: ORANGE } });
s1.addText("katori", { x: 0.56, y: 0.28, w: 2.0, h: 0.42, fontSize: 22, bold: true, color: INK, fontFace: "Plus Jakarta Sans" });
s1.addText("DELHI TECHNOLOGICAL UNIVERSITY · 01 / 05", { x: 3.0, y: 0.34, w: 3.8, h: 0.3, fontSize: 8.5, bold: true, color: RUST, align: "right", fontFace: "Plus Jakarta Sans" });
s1.addText("THE CAMPUS INSIGHT", { x: 0.56, y: 0.9, w: 6.0, h: 0.25, fontSize: 9.5, bold: true, color: RUST, fontFace: "Plus Jakarta Sans" });
s1.addText("Why should students pay for dinner twice?", { x: 0.56, y: 1.18, w: 6.2, h: 1.05, fontSize: 29, bold: true, color: INK, fontFace: "Plus Jakarta Sans" });
s1.addText("Students already prepay for rice, rotis, and dal. Replacing one bowl shouldn't mean buying a whole second meal.", { x: 0.56, y: 2.28, w: 6.1, h: 0.55, fontSize: 12, color: "3D2E25", fontFace: "Plus Jakarta Sans" });
const thaliImg = path.join(ROOT, "apps/web/public/images/thali-round.webp");
const paneerImg = path.join(ROOT, "apps/web/public/images/paneer-masala.jpg");
if (fs.existsSync(thaliImg)) s1.addImage({ path: thaliImg, x: 1.78, y: 3.0, w: 3.7, h: 3.7 });
s1.addText("Pickup A · Proposed · Fictional kitchens · Swiggy Food for Thought 2.0", { x: 0.56, y: 7.05, w: 6.2, h: 0.28, fontSize: 8, color: "5E4232", fontFace: "Plus Jakarta Sans" });

s1.addShape(pptx.ShapeType.roundRect, { x: 9.15, y: 0.26, w: 3.65, h: 0.3, fill: { color: "FFF5E3" }, rectRadius: 0.5 });
s1.addText("Research pending — zero fabricated data", { x: 9.15, y: 0.26, w: 3.65, h: 0.3, fontSize: 8.5, bold: true, color: "8F4B00", align: "center", valign: "middle", fontFace: "Plus Jakarta Sans" });
s1.addShape(pptx.ShapeType.roundRect, { x: 7.65, y: 1.05, w: 5.15, h: 1.85, fill: { color: IVORY }, line: { color: BORDER }, rectRadius: 0.12 });
s1.addText("ANONYMOUS CAMPUS VALIDATION", { x: 7.9, y: 1.24, w: 4.6, h: 0.25, fontSize: 8.5, bold: true, color: "766D66", fontFace: "Plus Jakarta Sans" });
s1.addText("0 / 12–20 interviews", { x: 7.9, y: 1.5, w: 4.6, h: 0.5, fontSize: 25, bold: true, color: "8F4B00", fontFace: "Plus Jakarta Sans" });
s1.addText("Unseeded /study app verified locally: consent gate (refusal saves 0), 4 neutral Section 03 questions, rotated options, isolated MongoDB export.", { x: 7.9, y: 2.04, w: 4.6, h: 0.72, fontSize: 10, color: MUTED, fontFace: "Plus Jakarta Sans" });
s1.addTable(
  [
    [{ text: "FIELD VALIDATION ITEM", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 8.5 } }, { text: "STATUS", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 8.5 } }],
    ["Last-meal left component & swap", "Pending field test"],
    ["Frequency vs. dinners attended (last 7)", "Pending field test"],
    ["Verified canteen extra, price & wait", "Unverified"],
    ["Outside-food rule & walk to Pickup A", "Unverified"]
  ],
  { x: 7.65, y: 3.15, w: 5.15, colW: [3.45, 1.7], border: { pt: 0.5, color: BORDER }, fontSize: 9.8, rowH: 0.43, fontFace: "Plus Jakarta Sans" }
);
s1.addShape(pptx.ShapeType.roundRect, { x: 7.65, y: 5.45, w: 5.15, h: 1.15, fill: { color: "FFF1E9" }, rectRadius: 0.12 });
if (fs.existsSync(paneerImg)) s1.addImage({ path: paneerImg, x: 7.82, y: 5.65, w: 1.1, h: 0.74 });
s1.addText("Design bet: pool independent ₹49 single sides around tonight’s menu gap — no group organiser or shared bill. Team: [Insert name].", { x: 9.08, y: 5.62, w: 3.52, h: 0.8, fontSize: 9.6, color: INK, fontFace: "Plus Jakarta Sans" });
s1.addText("Slide 1 of 5", { x: 11.5, y: 7.05, w: 1.27, h: 0.28, fontSize: 8, color: "766D66", align: "right", fontFace: "Plus Jakarta Sans" });

// Slide 2
const s2 = pptx.addSlide();
chrome(s2, 2, "Complete the plate students already have.", "Katori AI converts tonight’s hostel menu into an interactive photographic thali with explainable, budget-capped sides.", "Menu → Thali · Taste DNA · Budget Brain");
const homeP = shotPath("Home.png");
const scanP = shotPath("Menu_Scanner.png");
const recsP = shotPath("Recommendations.png");
if (homeP) s2.addImage({ path: homeP, x: 0.56, y: 1.72, w: 5.75, h: 3.59 });
if (scanP) s2.addImage({ path: scanP, x: 0.56, y: 5.43, w: 2.8, h: 1.48 });
if (recsP) s2.addImage({ path: recsP, x: 3.51, y: 5.43, w: 2.8, h: 1.48 });
s2.addTable(
  [
    [{ text: "OPTION", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9 } }, { text: "ORGANISER", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9 } }, { text: "EXTRA", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9 } }, { text: "FIT", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9 } }],
    ["Mess canteen extra", "No", "Unverified", "Limited variety"],
    ["Whole replacement meal", "No", "₹149 (sample)", "Duplicates rice/roti"],
    ["Swiggy Group Ordering", "Yes", "Shared cart", "Needs friends"],
    [{ text: "Katori AI side", options: { bold: true, fill: { color: "FFF1E9" }, color: RUST } }, { text: "No", options: { bold: true, fill: { color: "FFF1E9" }, color: RUST } }, { text: "₹49 all-in*", options: { bold: true, fill: { color: "FFF1E9" }, color: RUST } }, { text: "1 bowl · 1 drop", options: { bold: true, fill: { color: "FFF1E9" }, color: RUST } }]
  ],
  { x: 6.58, y: 1.72, w: 6.19, colW: [2.15, 1.05, 1.35, 1.64], border: { pt: 0.5, color: BORDER }, fontSize: 9.8, rowH: 0.45, fontFace: "Plus Jakarta Sans" }
);
s2.addShape(pptx.ShapeType.roundRect, { x: 6.58, y: 4.18, w: 6.19, h: 2.72, fill: { color: "FFFFFF" }, line: { color: BORDER }, rectRadius: 0.12 });
s2.addText(
  "• Katori Vision (/scan): Gemini gemini-2.5-flash JSON schema extraction in RAM (image discarded), local Tesseract OCR fallback, manual edit gate.\n• Taste DNA & Plate Intelligence: Cosine similarity + Indian pairing rules. Hard veg, exclusion & budget filters run before scoring.\n• Budget Brain: Hard caps (₹30/₹50/₹75/₹100/custom incl. ₹5 drop fee) + shared-drop combos.\n• Swiggy fit: Restaurant discovery, campus reach & rider network already exist.",
  { x: 6.84, y: 4.4, w: 5.7, h: 2.35, fontSize: 10.6, color: INK, lineSpacing: 17, fontFace: "Plus Jakarta Sans" }
);

// Slide 3
const s3 = pptx.addSlide();
chrome(s3, 3, "One more Katori unlocks the batch.", "Nine reservations at cutoff cancels at ₹0. The tenth locks one sealed crate, one kitchen ticket, and one timed counter handoff.", "Atomic Express + MongoDB state machine", "EAF6EF", GREEN);
const mktP = shotPath("Marketplace.png");
const resP = shotPath("Reservation.png");
const tktP = shotPath("Restaurant.png");
if (mktP) s3.addImage({ path: mktP, x: 0.56, y: 1.85, w: 3.9, h: 2.44 });
if (resP) s3.addImage({ path: resP, x: 4.72, y: 1.85, w: 3.9, h: 2.44 });
if (tktP) s3.addImage({ path: tktP, x: 8.88, y: 1.85, w: 3.9, h: 2.44 });
s3.addText("1 · Anonymous craving → 3 fictional partner offers", { x: 0.56, y: 4.4, w: 3.9, h: 0.45, fontSize: 10.2, bold: true, color: RUST, fontFace: "Plus Jakarta Sans" });
s3.addText("2 · 9 → 10 locks batch (withdraw before cutoff)", { x: 4.72, y: 4.4, w: 3.9, h: 0.45, fontSize: 10.2, bold: true, color: GREEN, fontFace: "Plus Jakarta Sans" });
s3.addText("3 · Sealed crate ticket + one-time code KTR-XXXX", { x: 8.88, y: 4.4, w: 3.9, h: 0.45, fontSize: 10.2, bold: true, color: INK, fontFace: "Plus Jakarta Sans" });
s3.addTable(
  [
    [{ text: "STUDENT", options: { bold: true, fill: { color: "FFF1E9" } } }, { text: "RESTAURANT", options: { bold: true, fill: { color: "EAF6EF" } } }, { text: "DELIVERY PARTNER", options: { bold: true, fill: { color: "F4EBE0" } } }, { text: "SWIGGY MCP", options: { bold: true, fill: { color: "FFF1E9" } } }],
    ["All-in ₹49 before tapping; ₹0 if < 10 at cutoff.", "Prep starts only after lock; zero PII exposed.", "1 sealed drop, 1 counter, zero room climbs.", "Read-only menu search ready; bidding proposed."]
  ],
  { x: 0.56, y: 5.15, w: 12.21, colW: [3.05, 3.05, 3.05, 3.06], border: { pt: 0.5, color: BORDER }, fontSize: 10.2, rowH: 0.56, fontFace: "Plus Jakarta Sans" }
);

// Slide 4 — Native Editable PPTX Chart
const s4 = pptx.addSlide();
chrome(s4, 4, "Can a ₹49 side dish become a viable transaction?", "Contribution = (₹9 × completed paid portions) − ₹90 fixed fulfilment cost. Break-even = 10 portions.", "Illustrative assumptions — not Swiggy actuals", "FFF5E3", "8F4B00");
s4.addChart(
  pptx.ChartType.bar,
  [
    { name: "₹90 fixed cost", labels: ["8", "9", "10", "12", "15", "20"], values: [-18, -9, 0, 18, 45, 90] },
    { name: "₹120 fixed cost", labels: ["8", "9", "10", "12", "15", "20"], values: [-48, -39, -30, -12, 15, 60] }
  ],
  {
    x: 0.56, y: 1.82, w: 6.3, h: 4.15,
    barDir: "col",
    chartColors: [GREEN, "85B79C"],
    showLegend: true,
    legendPos: "b",
    title: "Net batch contribution (₹) by collected bowls",
    showTitle: true,
    titleFontSize: 12,
    valAxisTitle: "Contribution (₹)"
  }
);
s4.addTable(
  [
    [{ text: "PER BOWL (ILLUSTRATIVE)", options: { bold: true, fill: { color: "FFF1E9" } } }, { text: "₹", options: { bold: true, fill: { color: "FFF1E9" }, align: "right" } }],
    ["Student payment (₹44 food + ₹5 drop)", { text: "₹49", options: { align: "right" } }],
    ["Restaurant payout (cost < ₹38)", { text: "−₹38", options: { align: "right" } }],
    ["Platform before variable costs", { text: "₹11", options: { align: "right" } }],
    ["Variable processing / support", { text: "−₹2", options: { align: "right" } }],
    [{ text: "Contribution before fixed", options: { bold: true, fill: { color: "EAF6EF" } } }, { text: "₹9", options: { bold: true, fill: { color: "EAF6EF" }, align: "right" } }],
    [{ text: "10 prepared, 9 paid (no-show risk)", options: { bold: true } }, { text: "−₹47", options: { bold: true, color: "B12328", align: "right" } }]
  ],
  { x: 7.16, y: 1.85, w: 5.61, colW: [4.31, 1.3], border: { pt: 0.5, color: BORDER }, fontSize: 10.2, rowH: 0.44, fontFace: "Plus Jakarta Sans" }
);
s4.addText(
  "Excludes taxes, fixed tech cost, and full-meal cannibalisation. Experimental synthetic ML: GradientBoostingRegressor MAE 1.799 vs baseline 3.088; RandomForestClassifier Brier 0.0875 (F1 0.803). Never overrides cutoff threshold.",
  { x: 7.16, y: 5.18, w: 5.61, h: 1.0, fontSize: 9.8, color: MUTED, fontFace: "Plus Jakarta Sans" }
);

// Slide 5
const s5 = pptx.addSlide();
chrome(s5, 5, "Start with one DTU dinner. Test the opportunity.", "Two-week paired-menu pilot at one approved counter — scale only after proving incremental contribution & safety.", "2-week pilot — permissions pending", "FFF5E3", "8F4B00");
s5.addTable(
  [
    [{ text: "PILOT DIMENSION", options: { bold: true, fill: { color: "FFF1E9" } } }, { text: "PROPOSED EXECUTION", options: { bold: true, fill: { color: "FFF1E9" } } }],
    ["Scope & timeline", "1 DTU hostel dinner · Pickup A · Proposed · 14 nights"],
    ["Setup budget", "₹3,000 learning expense (signage ₹1,000 + shifts ₹1,400 + ₹600)"],
    ["Safety gate", "Quote < ₹38, verified allergens, sealed packs, staffed counter"],
    ["Design", "Paired similar dinner menus; randomise offer vs control night"],
    ["Metrics", "Adoption, conversion, no-shows, displacement, repeat rate, margin"]
  ],
  { x: 0.56, y: 1.82, w: 7.0, colW: [2.2, 4.8], border: { pt: 0.5, color: BORDER }, fontSize: 10.2, rowH: 0.52, fontFace: "Plus Jakarta Sans" }
);
const roadmap = [
  ["1 · DTU pilot", "1 hostel dinner"],
  ["2 · More hostels", "Permitted counters"],
  ["3 · Delhi campuses", "≥90% on-time proof"],
  ["4 · Wider scale", "Net margin > 0"]
];
roadmap.forEach(([h, b], idx) => {
  const rx = 0.56 + idx * 1.78;
  s5.addShape(pptx.ShapeType.roundRect, { x: rx, y: 5.15, w: 1.66, h: 1.25, fill: { color: "FFFFFF" }, line: { color: BORDER }, rectRadius: 0.08 });
  s5.addShape(pptx.ShapeType.rect, { x: rx, y: 5.15, w: 1.66, h: 0.06, fill: { color: ORANGE } });
  s5.addText(h, { x: rx + 0.1, y: 5.32, w: 1.46, h: 0.35, fontSize: 9.8, bold: true, color: INK, fontFace: "Plus Jakarta Sans" });
  s5.addText(b, { x: rx + 0.1, y: 5.68, w: 1.46, h: 0.55, fontSize: 9, color: MUTED, fontFace: "Plus Jakarta Sans" });
});
s5.addShape(pptx.ShapeType.roundRect, { x: 7.85, y: 1.82, w: 4.92, h: 4.58, fill: { color: INK }, rectRadius: 0.16 });
s5.addText("STOP / GO DECISION RULE", { x: 8.18, y: 2.12, w: 4.25, h: 0.32, fontSize: 10, bold: true, color: ORANGE, fontFace: "Plus Jakarta Sans" });
s5.addText(
  "• Positive batch contribution after missed pickups\n• No drop in total dinner contribution per student\n• Willing partner & ≥ 90% on-time pickups\n• Pause immediately on permission, queue, or safety issues",
  { x: 8.18, y: 2.58, w: 4.25, h: 1.95, fontSize: 11.2, color: "EDE5DC", lineSpacing: 20, fontFace: "Plus Jakarta Sans" }
);
s5.addText("katori", { x: 8.18, y: 4.9, w: 4.25, h: 0.5, fontSize: 28, bold: true, color: IVORY, fontFace: "Plus Jakarta Sans" });
s5.addText("Complete your plate.", { x: 8.18, y: 5.4, w: 4.25, h: 0.35, fontSize: 14.5, bold: true, color: ORANGE, fontFace: "Plus Jakarta Sans" });
s5.addText("Demo video URL & QR code added after evaluator upload.", { x: 8.18, y: 5.84, w: 4.25, h: 0.35, fontSize: 8.5, color: "C4B8AB", fontFace: "Plus Jakarta Sans" });

await pptx.writeFile({ fileName: pptxPath });
console.log(`Built V2 ${count}-page PDF: ${pdfPath}`);
console.log(`Built V2 editable 5-slide PPTX: ${pptxPath}`);
console.log(`Rendered slide PNG previews in: ${PREV_DIR}`);
