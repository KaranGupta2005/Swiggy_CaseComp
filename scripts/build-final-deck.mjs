import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import PptxGenJS from "pptxgenjs";

const ROOT = process.cwd();
const SUB_DIR = path.join(ROOT, "FINAL_SUBMISSION");
const SUB_01 = path.join(SUB_DIR, "01_Submission");
const EDIT_02 = path.join(SUB_DIR, "02_Editable_Files");
const SHOTS_03 = path.join(SUB_DIR, "03_Product_Screenshots");
const PREV_DIR = path.join(ROOT, "deliverables", "deck-pages");

for (const d of [SUB_01, EDIT_02, SHOTS_03, PREV_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

function imgData(fileName) {
  const full = path.join(SHOTS_03, fileName);
  if (fs.existsSync(full)) {
    return `data:image/png;base64,${fs.readFileSync(full).toString("base64")}`;
  }
  const alt = path.join(ROOT, "deliverables", "qa", fileName);
  if (fs.existsSync(alt)) {
    return `data:image/png;base64,${fs.readFileSync(alt).toString("base64")}`;
  }
  return "";
}

function imgPath(fileName) {
  const full = path.join(SHOTS_03, fileName);
  if (fs.existsSync(full)) return full;
  const alt = path.join(ROOT, "deliverables", "qa", fileName);
  return fs.existsSync(alt) ? alt : null;
}

const imgs = {
  home: imgData("Home.png"),
  thali: imgData("Interactive_Thali.png"),
  scan: imgData("Menu_Scanner.png"),
  recs: imgData("Recommendations.png"),
  market: imgData("Marketplace.png"),
  reserve: imgData("Reservation.png"),
  ticket: imgData("Restaurant.png"),
  delivery: imgData("Delivery.png")
};

// SVG sensitivity chart matching Phase 7 exact economics:
// Student pays ₹49 (₹44 food incl packing + ₹5 drop), partner payout ₹38, platform before var ₹11,
// variable processing/support ₹2 -> ₹9 unit contribution before ₹90 fixed batch fulfilment cost.
const vols = [8, 9, 10, 12, 15, 20];
const sensSvg = (() => {
  const w = 520, h = 215, padL = 48, padR = 16, padT = 22, padB = 34;
  const plotW = w - padL - padR, plotH = h - padT - padB;
  const minY = -50, maxY = 100;
  const yOf = (v) => padT + ((maxY - v) / (maxY - minY)) * plotH;
  const zeroY = yOf(0);
  const gw = plotW / vols.length;
  const bars = vols.map((v, i) => {
    const c90 = 9 * v - 90;
    const c120 = 9 * v - 120;
    const xb = padL + i * gw + 14;
    const bw = 20;
    const y1 = c90 >= 0 ? yOf(c90) : zeroY;
    const h1 = Math.max(2, Math.abs(yOf(c90) - zeroY));
    const y2 = c120 >= 0 ? yOf(c120) : zeroY;
    const h2 = Math.max(2, Math.abs(yOf(c120) - zeroY));
    return `
      <rect x="${xb}" y="${y1}" width="${bw}" height="${h1}" rx="3" fill="${c90 >= 0 ? "#16794A" : "#C4451D"}" />
      <text x="${xb + bw / 2}" y="${c90 >= 0 ? y1 - 5 : y1 + h1 + 12}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1C1C1C">${c90 >= 0 ? "₹" + c90 : "−₹" + Math.abs(c90)}</text>
      <rect x="${xb + bw + 4}" y="${y2}" width="${bw}" height="${h2}" rx="3" fill="${c120 >= 0 ? "#7DA58E" : "#E6B9A8"}" />
      <text x="${xb + bw + 2}" y="${h - 11}" text-anchor="middle" font-size="11" font-weight="700" fill="#564A41">${v}</text>
    `;
  }).join("");

  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;font-family:'Plus Jakarta Sans',ui-sans-serif,sans-serif">
    <line x1="${padL}" y1="${yOf(90)}" x2="${w - padR}" y2="${yOf(90)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${yOf(45)}" x2="${w - padR}" y2="${yOf(45)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${zeroY}" x2="${w - padR}" y2="${zeroY}" stroke="#1C1C1C" stroke-width="1.5" />
    <line x1="${padL}" y1="${yOf(-45)}" x2="${w - padR}" y2="${yOf(-45)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <text x="${padL - 8}" y="${yOf(90) + 4}" text-anchor="end" font-size="10" fill="#786A5E">₹90</text>
    <text x="${padL - 8}" y="${yOf(45) + 4}" text-anchor="end" font-size="10" fill="#786A5E">₹45</text>
    <text x="${padL - 8}" y="${zeroY + 4}" text-anchor="end" font-size="10" font-weight="800" fill="#1C1C1C">₹0</text>
    <text x="${padL - 8}" y="${yOf(-45) + 4}" text-anchor="end" font-size="10" fill="#786A5E">−₹45</text>
    ${bars}
  </svg>`;
})();

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page { size: 13.333in 7.5in; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Plus Jakarta Sans", ui-sans-serif, -apple-system, "Segoe UI", sans-serif; color: #1C1C1C; background: #FFFBF6; }
  .slide {
    width: 13.333in;
    height: 7.5in;
    padding: 0.48in 0.58in 0.38in;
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
  .top-rule { height: 4px; width: 100%; background: #FF5200; position: absolute; top: 0; left: 0; right: 0; }
  .kicker { font-size: 11px; font-weight: 800; letter-spacing: 0.09em; text-transform: uppercase; color: #B83700; display: flex; justify-content: space-between; align-items: center; margin-top: 4px; }
  .tag { background: #FFF1E9; border: 1px solid #F5C7AF; color: #B83700; padding: 3px 10px; border-radius: 999px; font-size: 10px; letter-spacing: 0.03em; font-weight: 700; }
  .tag-warn { background: #FFF3DF; border-color: #EBD0A4; color: #7A4200; }
  h1 { margin: 8px 0 4px; font-size: 38px; line-height: 1.06; letter-spacing: -0.035em; font-weight: 900; max-width: 1060px; color: #1C1C1C; }
  .sub { margin: 0; font-size: 15px; color: #564A41; max-width: 980px; }
  .split { display: grid; grid-template-columns: 1.06fr 0.94fr; gap: 26px; align-items: center; flex: 1; margin: 14px 0; }
  .cols-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; flex: 1; margin: 14px 0; align-items: stretch; }
  .cols-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 10px; }
  .panel { background: #FFFFFF; border: 1px solid #E6DAC9; border-radius: 14px; padding: 16px 18px; }
  .shot { width: 100%; border-radius: 10px; border: 1px solid #E6DAC9; display: block; object-fit: cover; background: #FFFBF6; }
  .big-num { font-size: 36px; font-weight: 900; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; line-height: 1; }
  .footer { font-size: 10px; color: #786A5E; border-top: 1px solid #E6DAC9; padding-top: 8px; display: flex; justify-content: space-between; gap: 16px; }
  ul { margin: 6px 0 0; padding-left: 16px; font-size: 13px; line-height: 1.48; color: #2D2620; }
  li { margin-bottom: 5px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 6.5px 8px; border-bottom: 1px solid #EAE0D2; }
  th { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #786A5E; }
  .step-box { background: #FFFFFF; border: 1px solid #E6DAC9; border-radius: 12px; padding: 12px 13px; }
  .road-node { background: #FFFFFF; border: 1px solid #E6DAC9; border-top: 3px solid #FF5200; border-radius: 10px; padding: 10px 12px; font-size: 12px; }
</style>
</head>
<body>

  <!-- SLIDE 1 — THE CAMPUS INSIGHT -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="kicker">
        <span>Katori AI · Complete your plate · Delhi Technological University · 01 / 05</span>
        <span class="tag tag-warn">Research pending — draft awaiting field interviews</span>
      </div>
      <h1>Why should students pay for dinner twice?</h1>
      <p class="sub">Hostel students already prepay for rice, rotis, and dal. When one bowl misses the mark, ordering a whole replacement meal duplicates food they already own.</p>
    </div>
    <div class="split">
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="panel">
          <div style="font-size:11px;font-weight:800;color:#786A5E;text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px;">Field validation status (honest baseline)</div>
          <div class="big-num" style="color:#7A4200;margin-bottom:6px;">0 / 12–20 interviews logged</div>
          <p style="font-size:12.5px;color:#564A41;margin:0;">Anonymous <span style="font-family:monospace">/study</span> instrument is built &amp; verified locally (consent gate, 4 neutral questions before offer, rotated options, separate confirm tap, isolated CSV). Replace this placeholder with real DTU rows before final submission.</p>
        </div>
        <div class="panel">
          <table>
            <tr><th>Research question (Section 03)</th><th>Status</th></tr>
            <tr><td>Last-meal left component &amp; what was eaten instead</td><td>Pending field test</td></tr>
            <tr><td>Frequency vs. dinners attended (last 7)</td><td>Pending field test</td></tr>
            <tr><td>Verified canteen extra, price &amp; wait time</td><td>Unverified</td></tr>
            <tr><td>Outside-food permission &amp; walk time to Pickup A</td><td>Unverified</td></tr>
          </table>
        </div>
      </div>
      <div class="panel" style="padding:12px;">
        <div style="font-size:10.5px;font-weight:800;color:#B83700;letter-spacing:0.06em;margin-bottom:6px;">ONE UNWANTED BOWL — PREPAID MEAL STILL INTACT</div>
        ${imgs.thali ? `<img class="shot" style="height:295px;object-position:top left;" src="${imgs.thali}" alt="Katori interactive thali" />` : `<div style="height:295px;display:grid;place-items:center;">Interactive thali preview</div>`}
        <div style="font-size:11.5px;color:#564A41;margin-top:8px;">
          <strong>Design bet tested:</strong> Pool independent ₹49 single sides around tonight’s menu gap — no group organiser, shared bill, or permanent discount. <em>Team: insert registered team name.</em>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>Scope: One DTU hostel dinner service · Pickup A · Proposed · Fictional kitchens. DTU hostel site confirms mess facilities only. No institutional or Swiggy endorsement claimed.</span>
      <span>Slide 1 of 5</span>
    </div>
  </section>

  <!-- SLIDE 2 — THE SOLUTION -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 02 / 05</span>
        <span class="tag">Menu → Thali · Taste DNA · Budget Brain</span>
      </div>
      <h1>Complete the plate students already have.</h1>
      <p class="sub">Katori AI turns tonight’s mess menu into an interactive digital thali and recommends diet-safe, budget-capped complementary sides — never another full thali.</p>
    </div>
    <div class="split">
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div class="panel" style="padding:10px;">
          <div style="font-size:10.5px;font-weight:800;color:#B83700;margin-bottom:5px;">1 · SCAN MENU (/scan)</div>
          ${imgs.scan ? `<img class="shot" style="height:178px;object-fit:contain;background:#FFFBF6;" src="${imgs.scan}" alt="Menu scanner" />` : ""}
        </div>
        <div class="panel" style="padding:10px;">
          <div style="font-size:10.5px;font-weight:800;color:#16794A;margin-bottom:5px;">2 · PLATE INTELLIGENCE &amp; BUDGET BRAIN (/demo)</div>
          ${imgs.recs ? `<img class="shot" style="height:178px;object-fit:contain;background:#FFFBF6;" src="${imgs.recs}" alt="Recommendations" />` : ""}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="panel">
          <div style="font-size:11px;font-weight:800;color:#786A5E;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">Why Katori beats existing alternatives</div>
          <table>
            <tr><th>Option</th><th>Organiser</th><th>Extra spend</th><th>Meal-gap fit</th></tr>
            <tr><td>Mess canteen extra</td><td>No</td><td>Unverified</td><td>Limited variety</td></tr>
            <tr><td>Whole replacement meal</td><td>No</td><td>₹149 (sample)</td><td>Duplicates rice/roti</td></tr>
            <tr><td>Swiggy Group Ordering</td><td>Yes</td><td>Shared cart</td><td>Requires friends</td></tr>
            <tr style="background:#FFF1E9;font-weight:800;"><td>Katori AI conditional side</td><td>No</td><td>₹49 all-in*</td><td>1 bowl · 1 drop</td></tr>
          </table>
        </div>
        <div class="panel">
          <ul>
            <li><strong>Katori Vision:</strong> Gemini <span style="font-family:monospace">gemini-2.5-flash</span> multimodal JSON extraction (in RAM, discarded), local Tesseract OCR fallback, manual edit gate.</li>
            <li><strong>Taste DNA + Plate Intelligence:</strong> Cosine similarity + Indian pairing rules (Rajma+Raita, Khichdi+Papad, Roti+Paneer). Hard veg, exclusion &amp; budget filters run first.</li>
            <li><strong>Swiggy fit:</strong> Leverages existing restaurant discovery, campus reach &amp; rider logistics. <em>No fake Swiggy API claims.</em></li>
          </ul>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>*Illustrative ₹44 food incl. packing + ₹5 shared drop fee. Gemini Vision awaits server GEMINI_API_KEY; local OCR + sample menu verified.</span>
      <span>Slide 2 of 5</span>
    </div>
  </section>

  <!-- SLIDE 3 — THE PRODUCT EXPERIENCE -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 03 / 05</span>
        <span class="tag">Four-party flow · Atomic MongoDB state machine</span>
      </div>
      <h1>One more Katori unlocks the batch.</h1>
      <p class="sub">Nine reservations at 6:45 pm cancels cleanly at ₹0 charged. The tenth confirmed seat locks one sealed batch, one thermal kitchen ticket, and one timed counter handoff.</p>
    </div>
    <div class="cols-3">
      <div class="panel" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:11px;font-weight:800;color:#B83700;">CRAVING → OFFER (/marketplace)</div>
        ${imgs.market ? `<img class="shot" style="height:225px;object-position:top left;" src="${imgs.market}" alt="Reverse marketplace" />` : ""}
        <div style="font-size:12px;color:#3D342C;">Anonymous cravings aggregate separately from reservations. 3 fictional kitchens respond; recommended offer surfaces first.</div>
      </div>
      <div class="panel" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:11px;font-weight:800;color:#16794A;">9 → 10 BOWL LOCK (/demo)</div>
        ${imgs.reserve ? `<img class="shot" style="height:225px;object-position:top left;" src="${imgs.reserve}" alt="10th bowl animation" />` : ""}
        <div style="font-size:12px;color:#3D342C;">Tenth seat fills the final steel bowl green. Withdraw allowed before cutoff. Below 10 cancels automatically at ₹0.</div>
      </div>
      <div class="panel" style="display:flex;flex-direction:column;gap:8px;padding:12px;">
        <div style="font-size:11px;font-weight:800;color:#1C1C1C;">TICKET &amp; PICKUP A · PROPOSED</div>
        ${imgs.ticket ? `<img class="shot" style="height:225px;object-position:top left;" src="${imgs.ticket}" alt="Kitchen ticket" />` : ""}
        <div style="font-size:12px;color:#3D342C;">Prep starts <em>only</em> after lock. Single sealed crate, 0 room numbers, staffed counter, one-time private code (<span style="font-family:monospace">KTR-XXXX</span>).</div>
      </div>
    </div>
    <div class="cols-4">
      <div class="step-box"><strong style="font-size:11.5px;color:#B83700;">Student</strong><div style="font-size:11.5px;color:#564A41;">All-in ₹49 before tapping; zero risk below 10.</div></div>
      <div class="step-box"><strong style="font-size:11.5px;color:#16794A;">Restaurant</strong><div style="font-size:11.5px;color:#564A41;">Guaranteed batch qty (10), zero PII exposed.</div></div>
      <div class="step-box"><strong style="font-size:11.5px;color:#1C1C1C;">Delivery partner</strong><div style="font-size:11.5px;color:#564A41;">1 sealed drop, 1 counter, no hostel climbs.</div></div>
      <div class="step-box"><strong style="font-size:11.5px;color:#FF5200;">Swiggy MCP</strong><div style="font-size:11.5px;color:#564A41;">Read-only menu search ready; bidding is proposed.</div></div>
    </div>
    <div class="footer">
      <span>Verified locally: capacity-20 concurrency race, duplicate tap dedupe, invalid/repeat code rejection, MongoDB restart persistence.</span>
      <span>Slide 3 of 5</span>
    </div>
  </section>

  <!-- SLIDE 4 — BUSINESS IMPACT AND ECONOMICS -->
  <section class="slide">
    <div class="top-rule"></div>
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 04 / 05</span>
        <span class="tag tag-warn">Illustrative assumptions — not Swiggy actuals</span>
      </div>
      <h1>Can a ₹49 side dish become a viable transaction?</h1>
      <p class="sub">Consolidated drop delivery spreads ₹90 fixed cost across 10+ bowls. Formula: Contribution = (₹9 × completed paid portions) − ₹90. Break-even = <strong>10 portions</strong>.</p>
    </div>
    <div class="split">
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
          <strong style="font-size:13px;">Batch contribution &amp; fulfilment sensitivity</strong>
          <span style="font-size:10.5px;color:#564A41;">Dark: ₹90 fixed · Muted: ₹120 fixed</span>
        </div>
        ${sensSvg}
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px;text-align:center;">
          <div style="background:#FFFBF6;border:1px solid #EAE0D2;border-radius:8px;padding:6px;"><div style="font-size:10px;color:#786A5E;">10 bowls</div><strong style="font-size:15px;">₹0</strong></div>
          <div style="background:#E9F5EE;border:1px solid #A5D5BA;border-radius:8px;padding:6px;"><div style="font-size:10px;color:#16794A;">12 bowls</div><strong style="font-size:15px;color:#16794A;">₹18</strong></div>
          <div style="background:#E9F5EE;border:1px solid #A5D5BA;border-radius:8px;padding:6px;"><div style="font-size:10px;color:#16794A;">15 bowls</div><strong style="font-size:15px;color:#16794A;">₹45</strong></div>
          <div style="background:#E9F5EE;border:1px solid #A5D5BA;border-radius:8px;padding:6px;"><div style="font-size:10px;color:#16794A;">20 bowls</div><strong style="font-size:15px;color:#16794A;">₹90</strong></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="panel">
          <table>
            <tr><th>Line item per bowl (illustrative)</th><th style="text-align:right;">₹</th></tr>
            <tr><td>Student payment (₹44 food incl. packing + ₹5 drop)</td><td style="text-align:right;">₹49</td></tr>
            <tr><td>Restaurant payout (requires unit cost &lt; ₹38)</td><td style="text-align:right;">−₹38</td></tr>
            <tr><td>Platform amount before variable costs</td><td style="text-align:right;">₹11</td></tr>
            <tr><td>Variable processing &amp; support cost</td><td style="text-align:right;">−₹2</td></tr>
            <tr style="background:#E9F5EE;font-weight:800;"><td>Contribution before shared fulfilment</td><td style="text-align:right;">₹9</td></tr>
            <tr><td><strong>10 prepared, 9 paid (no-show risk)</strong></td><td style="text-align:right;color:#8F1D1D;font-weight:800;">−₹47</td></tr>
          </table>
        </div>
        <div class="panel" style="font-size:12px;color:#3D342C;line-height:1.45;">
          <strong>Key risks &amp; exclusions:</strong> Full-meal cannibalisation, taxes, fixed tech cost, and partner quote verification. Experimental synthetic ML forecasts (Demand Radar MAE <strong>1.799</strong> vs baseline 3.088; Batch Brier <strong>0.0875</strong>) never represent real DTU demand or override the cutoff threshold.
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
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 05 / 05</span>
        <span class="tag tag-warn">2-week controlled pilot — permissions pending</span>
      </div>
      <h1>Start with one DTU dinner. Test the opportunity.</h1>
      <p class="sub">Paired similar dinner menus across two weeks at one approved counter — scale only after proving positive contribution, zero safety issues, and genuine incremental demand.</p>
    </div>
    <div class="split">
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="panel">
          <table>
            <tr><th>Pilot dimension</th><th>Proposed execution</th></tr>
            <tr><td>Scope &amp; timeline</td><td>1 hostel dinner · 1 staffed Pickup A · Proposed · 14 nights</td></tr>
            <tr><td>Setup budget</td><td>₹3,000 learning expense (signage ₹1,000 + 14 shifts ₹1,400 + ₹600 buffer)</td></tr>
            <tr><td>Partner &amp; safety gate</td><td>Written quote &lt; ₹38, verified allergens, sealed packs, safe holding</td></tr>
            <tr><td>Core metrics</td><td>Adoption, confirm conversion, completed batches, no-shows, displacement, repeat rate, rider wait, contribution after misses</td></tr>
          </table>
        </div>
        <div class="cols-4" style="margin-top:0;">
          <div class="road-node"><strong>1 · DTU pilot</strong><div style="color:#564A41;margin-top:3px;">1 hostel dinner, 2 weeks</div></div>
          <div class="road-node"><strong>2 · More hostels</strong><div style="color:#564A41;margin-top:3px;">Eligible outside-food counters</div></div>
          <div class="road-node"><strong>3 · Delhi campuses</strong><div style="color:#564A41;margin-top:3px;">After ≥ 90% on-time proof</div></div>
          <div class="road-node"><strong>4 · Wider scale</strong><div style="color:#564A41;margin-top:3px;">Only if incremental margin &gt; 0</div></div>
        </div>
      </div>
      <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;background:#1C1C1C;color:#FFFBF6;border-color:#1C1C1C;">
        <div>
          <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#FF5200;text-transform:uppercase;">Stop / Go Decision Rule</div>
          <ul style="color:#F0E8DE;margin-top:10px;font-size:13px;">
            <li>Positive aggregate contribution <em>after</em> missed pickups.</li>
            <li>No evidence of lower total dinner contribution per student.</li>
            <li>Willing kitchen partner &amp; ≥ 90% on-time pickups.</li>
            <li>Pause immediately on permission, queue, or food-safety issues.</li>
          </ul>
        </div>
        <div style="border-top:1px solid #3A342F;padding-top:14px;display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <div>
            <div style="font-size:28px;font-weight:900;letter-spacing:-0.03em;color:#FFFBF6;line-height:1;">KATORI AI</div>
            <div style="font-size:15px;font-weight:600;color:#FF5200;margin-top:4px;">Complete your plate.</div>
          </div>
          <div style="font-size:10.5px;color:#C9BEB2;text-align:right;max-width:190px;">
            Walkthrough video URL &amp; QR code inserted here once evaluator-accessible link is uploaded.
          </div>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>Local prototype &amp; MP4 demo verified · Zero fabricated quotes, permissions, or survey metrics · No automatic submission.</span>
      <span>Slide 5 of 5</span>
    </div>
  </section>

</body>
</html>`;

const htmlPath = path.join(ROOT, "deliverables", "katori-ai-final-deck.html");
const pdfPath = path.join(SUB_01, "Katori_AI_Business_Case.pdf");
const pptxPath = path.join(EDIT_02, "Katori_AI_Business_Case.pptx");
fs.writeFileSync(htmlPath, html, "utf8");

// 1. Export exact 5-page PDF + slide PNG previews
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`file:///${htmlPath.replace(/\\/g, "/")}`, { waitUntil: "networkidle" });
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
  await slideLoc.nth(i).screenshot({ path: path.join(PREV_DIR, `final-slide-${i + 1}.png`) });
}
await browser.close();

// 2. Build editable 5-slide PPTX (REAL editable text, shapes, tables & NATIVE editable chart!)
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Katori AI · DTU Student Team";
pptx.title = "Katori AI — Complete your plate (Swiggy Food for Thought 2.0)";

const IVORY = "FFFBF6";
const INK = "1C1C1C";
const ORANGE = "FF5200";
const RUST = "B83700";
const GREEN = "16794A";
const MUTED = "564A41";
const BORDER = "E6DAC9";

function chrome(slide, num, title, sub, tag, tagFill = "FFF1E9", tagColor = RUST) {
  slide.background = { color: IVORY };
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.06, fill: { color: ORANGE } });
  slide.addText(`KATORI AI · DTU · 0${num} / 05`, { x: 0.55, y: 0.25, w: 5.5, h: 0.28, fontSize: 9.5, bold: true, color: RUST });
  slide.addShape(pptx.ShapeType.roundRect, { x: 8.5, y: 0.22, w: 4.28, h: 0.3, fill: { color: tagFill }, line: { color: tagColor, pt: 0.6 }, rectRadius: 0.5 });
  slide.addText(tag, { x: 8.5, y: 0.22, w: 4.28, h: 0.3, fontSize: 8.5, bold: true, color: tagColor, align: "center", valign: "middle" });
  slide.addText(title, { x: 0.55, y: 0.58, w: 12.2, h: 0.6, fontSize: 28, bold: true, color: INK });
  slide.addText(sub, { x: 0.55, y: 1.18, w: 11.9, h: 0.42, fontSize: 12.5, color: MUTED });
  slide.addShape(pptx.ShapeType.line, { x: 0.55, y: 7.05, w: 12.23, h: 0, line: { color: BORDER, pt: 0.8 } });
  slide.addText("Delhi Technological University · Pickup A · Proposed · Illustrative figures unless verified · No institutional or Swiggy endorsement", { x: 0.55, y: 7.1, w: 10.6, h: 0.28, fontSize: 8, color: "786A5E" });
  slide.addText(`Slide ${num} of 5`, { x: 11.5, y: 7.1, w: 1.28, h: 0.28, fontSize: 8, color: "786A5E", align: "right" });
}

// Slide 1
const s1 = pptx.addSlide();
chrome(s1, 1, "Why should students pay for dinner twice?", "Students already prepay for rice, rotis, and dal. Replacing one bowl shouldn't mean buying a whole second meal.", "Research pending — no fabricated counts", "FFF3DF", "7A4200");
s1.addShape(pptx.ShapeType.roundRect, { x: 0.55, y: 1.8, w: 6.2, h: 2.0, fill: { color: "FFFFFF" }, line: { color: BORDER } });
s1.addText("0 / 12–20 interviews logged", { x: 0.82, y: 2.05, w: 5.6, h: 0.55, fontSize: 26, bold: true, color: "7A4200" });
s1.addText("Unseeded /study app verified locally: consent gate (refusal saves 0), 4 neutral Section 03 questions, rotated options, separate confirm tap, isolated CSV export.", { x: 0.82, y: 2.68, w: 5.6, h: 0.9, fontSize: 11.5, color: MUTED });
s1.addTable(
  [
    [{ text: "VALIDATION QUESTION", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }, { text: "STATUS", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }],
    ["Last-meal left component & what eaten instead", "Pending field test"],
    ["Frequency vs. dinners attended (last 7)", "Pending field test"],
    ["Verified canteen extra, price & wait time", "Unverified"],
    ["Outside-food rule & walk to Pickup A", "Unverified"]
  ],
  { x: 0.55, y: 4.02, w: 6.2, colW: [4.3, 1.9], border: { pt: 0.5, color: BORDER }, fontSize: 10.5, rowH: 0.45 }
);
const thaliImgFile = imgPath("Interactive_Thali.png");
if (thaliImgFile) s1.addImage({ path: thaliImgFile, x: 7.05, y: 1.8, w: 5.73, h: 3.58 });
s1.addText("Design bet: pool independent ₹49 single sides around tonight’s menu gap — no group organiser or shared bill. Registered team: [Insert team name].", { x: 7.05, y: 5.55, w: 5.73, h: 0.9, fontSize: 11, color: MUTED });

// Slide 2
const s2 = pptx.addSlide();
chrome(s2, 2, "Complete the plate students already have.", "Katori AI converts tonight’s mess menu into a digital thali with explainable, diet-safe and budget-capped sides.", "Menu → Thali · Taste DNA · Budget Brain");
const scanFile = imgPath("Menu_Scanner.png");
const recsFile = imgPath("Recommendations.png");
if (scanFile) s2.addImage({ path: scanFile, x: 0.55, y: 1.82, w: 3.85, h: 2.41 });
if (recsFile) s2.addImage({ path: recsFile, x: 0.55, y: 4.38, w: 3.85, h: 2.41 });
s2.addTable(
  [
    [{ text: "OPTION", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }, { text: "ORGANISER?", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }, { text: "EXTRA SPEND", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }, { text: "FIT", options: { bold: true, fill: { color: "FFF1E9" }, fontSize: 9.5 } }],
    ["Mess canteen extra", "No", "Unverified", "Limited variety"],
    ["Whole replacement meal", "No", "₹149 (sample)", "Duplicates rice/roti"],
    ["Swiggy Group Ordering", "Yes", "Shared cart", "Needs friends"],
    [{ text: "Katori AI conditional side", options: { bold: true, fill: { color: "E9F5EE" } } }, { text: "No", options: { bold: true, fill: { color: "E9F5EE" } } }, { text: "₹49 all-in*", options: { bold: true, fill: { color: "E9F5EE" } } }, { text: "1 bowl · 1 drop", options: { bold: true, fill: { color: "E9F5EE" } } }]
  ],
  { x: 4.75, y: 1.85, w: 8.0, colW: [2.75, 1.35, 1.75, 2.15], border: { pt: 0.5, color: BORDER }, fontSize: 10.5, rowH: 0.44 }
);
s2.addShape(pptx.ShapeType.roundRect, { x: 4.75, y: 4.25, w: 8.0, h: 2.52, fill: { color: "FFFFFF" }, line: { color: BORDER } });
s2.addText(
  "• Katori Vision (/scan): Gemini gemini-2.5-flash JSON schema extraction in RAM (image discarded), local Tesseract OCR fallback, manual edit gate.\n• Taste DNA & Plate Intelligence: Content-based cosine similarity + Indian pairing rules (Rajma+Raita, Khichdi+Papad, Roti+Paneer). Hard veg/exclusion/budget filters run first.\n• Budget Brain: Hard caps (₹30/₹50/₹75/₹100/custom incl. ₹5 drop fee) + shared-drop combos.\n• Swiggy fit: Restaurant discovery, campus reach & rider network already exist.",
  { x: 5.02, y: 4.48, w: 7.45, h: 2.1, fontSize: 11.2, color: INK, lineSpacing: 19 }
);

// Slide 3
const s3 = pptx.addSlide();
chrome(s3, 3, "One more Katori unlocks the batch.", "Nine reservations at cutoff cancels at ₹0. The tenth locks one sealed crate, one kitchen ticket, and one timed drop.", "Real Express + MongoDB state machine");
const mktFile = imgPath("Marketplace.png");
const resFile = imgPath("Reservation.png");
const tktFile = imgPath("Restaurant.png");
if (mktFile) s3.addImage({ path: mktFile, x: 0.55, y: 1.85, w: 3.9, h: 2.44 });
if (resFile) s3.addImage({ path: resFile, x: 4.72, y: 1.85, w: 3.9, h: 2.44 });
if (tktFile) s3.addImage({ path: tktFile, x: 8.88, y: 1.85, w: 3.9, h: 2.44 });
s3.addText("1 · Anonymous craving → 3 fictional partner offers", { x: 0.55, y: 4.38, w: 3.9, h: 0.5, fontSize: 10.5, bold: true, color: RUST });
s3.addText("2 · 9 → 10 locks batch (withdraw before cutoff)", { x: 4.72, y: 4.38, w: 3.9, h: 0.5, fontSize: 10.5, bold: true, color: GREEN });
s3.addText("3 · Sealed crate ticket + one-time code KTR-XXXX", { x: 8.88, y: 4.38, w: 3.9, h: 0.5, fontSize: 10.5, bold: true, color: INK });
s3.addTable(
  [
    [{ text: "STUDENT", options: { bold: true, fill: { color: "FFF1E9" } } }, { text: "RESTAURANT", options: { bold: true, fill: { color: "E9F5EE" } } }, { text: "DELIVERY PARTNER", options: { bold: true, fill: { color: "F4EBE0" } } }, { text: "SWIGGY MCP", options: { bold: true, fill: { color: "FFF1E9" } } }],
    ["All-in ₹49 before tapping; ₹0 if < 10 at cutoff.", "Prep starts only after lock; zero PII exposed.", "1 sealed drop, 1 counter, zero room climbs.", "Read-only menu search ready; bidding is proposed."]
  ],
  { x: 0.55, y: 5.1, w: 12.23, colW: [3.05, 3.06, 3.06, 3.06], border: { pt: 0.5, color: BORDER }, fontSize: 10.5, rowH: 0.58 }
);

// Slide 4 — NATIVE EDITABLE PPTX CHART!
const s4 = pptx.addSlide();
chrome(s4, 4, "Can a ₹49 side dish become a viable transaction?", "Contribution = (₹9 × completed paid portions) − ₹90 fixed fulfilment cost. Break-even = 10 portions.", "Illustrative assumptions — not Swiggy actuals", "FFF3DF", "7A4200");
s4.addChart(
  pptx.ChartType.bar,
  [
    { name: "₹90 fixed cost", labels: ["8", "9", "10", "12", "15", "20"], values: [-18, -9, 0, 18, 45, 90] },
    { name: "₹120 fixed cost", labels: ["8", "9", "10", "12", "15", "20"], values: [-48, -39, -30, -12, 15, 60] }
  ],
  {
    x: 0.55, y: 1.85, w: 6.3, h: 4.1,
    barDir: "col",
    chartColors: [GREEN, "94A89B"],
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
    [{ text: "Contribution before fixed", options: { bold: true, fill: { color: "E9F5EE" } } }, { text: "₹9", options: { bold: true, fill: { color: "E9F5EE" }, align: "right" } }],
    [{ text: "10 prepared, 9 paid (no-show risk)", options: { bold: true } }, { text: "−₹47", options: { bold: true, color: "8F1D1D", align: "right" } }]
  ],
  { x: 7.15, y: 1.85, w: 5.63, colW: [4.33, 1.3], border: { pt: 0.5, color: BORDER }, fontSize: 10.5, rowH: 0.44 }
);
s4.addText(
  "Excludes taxes, fixed tech cost, and full-meal cannibalisation. Experimental synthetic ML: GradientBoostingRegressor MAE 1.799 vs baseline 3.088; RandomForestClassifier Brier 0.0875 (F1 0.803). Never overrides cutoff threshold.",
  { x: 7.15, y: 5.2, w: 5.63, h: 1.0, fontSize: 10, color: MUTED }
);

// Slide 5
const s5 = pptx.addSlide();
chrome(s5, 5, "Start with one DTU dinner. Test the opportunity.", "Two-week paired-menu pilot at one approved counter — scale only after proving incremental contribution & safety.", "Proposed pilot — permissions pending", "FFF3DF", "7A4200");
s5.addTable(
  [
    [{ text: "PILOT DIMENSION", options: { bold: true, fill: { color: "FFF1E9" } } }, { text: "PLAN", options: { bold: true, fill: { color: "FFF1E9" } } }],
    ["Scope & duration", "1 DTU hostel dinner · Pickup A · Proposed · 14 nights"],
    ["Setup budget", "₹3,000 learning expense (signage ₹1,000 + shifts ₹1,400 + ₹600)"],
    ["Safety gate", "Quote < ₹38, verified allergens, sealed packs, staffed counter"],
    ["Design", "Paired similar dinner menus; randomise offer vs control night"],
    ["Metrics", "Adoption, conversion, no-shows, displacement, repeat rate, margin"]
  ],
  { x: 0.55, y: 1.85, w: 7.0, colW: [2.2, 4.8], border: { pt: 0.5, color: BORDER }, fontSize: 10.5, rowH: 0.52 }
);
const roadmap = [
  ["1 · DTU pilot", "1 hostel dinner"],
  ["2 · More hostels", "Permitted counters"],
  ["3 · Delhi campuses", "≥90% on-time proof"],
  ["4 · Wider scale", "Positive net margin"]
];
roadmap.forEach(([h, b], idx) => {
  const rx = 0.55 + idx * 1.78;
  s5.addShape(pptx.ShapeType.roundRect, { x: rx, y: 5.15, w: 1.66, h: 1.25, fill: { color: "FFFFFF" }, line: { color: BORDER } });
  s5.addShape(pptx.ShapeType.rect, { x: rx, y: 5.15, w: 1.66, h: 0.06, fill: { color: ORANGE } });
  s5.addText(h, { x: rx + 0.1, y: 5.32, w: 1.46, h: 0.35, fontSize: 10, bold: true, color: INK });
  s5.addText(b, { x: rx + 0.1, y: 5.68, w: 1.46, h: 0.55, fontSize: 9, color: MUTED });
});
s5.addShape(pptx.ShapeType.roundRect, { x: 7.85, y: 1.85, w: 4.93, h: 4.55, fill: { color: INK } });
s5.addText("STOP / GO DECISION RULE", { x: 8.18, y: 2.15, w: 4.25, h: 0.35, fontSize: 10.5, bold: true, color: ORANGE });
s5.addText(
  "• Positive batch contribution after missed pickups\n• No drop in total dinner contribution per student\n• Willing partner & ≥ 90% on-time pickups\n• Pause immediately for permission, queue, or safety issues",
  { x: 8.18, y: 2.6, w: 4.25, h: 1.85, fontSize: 11.5, color: "F0E8DE", lineSpacing: 21 }
);
s5.addText("KATORI AI", { x: 8.18, y: 4.88, w: 4.25, h: 0.5, fontSize: 28, bold: true, color: IVORY });
s5.addText("Complete your plate.", { x: 8.18, y: 5.38, w: 4.25, h: 0.35, fontSize: 15, bold: true, color: ORANGE });
s5.addText("Video URL & QR code inserted after evaluator upload.", { x: 8.18, y: 5.82, w: 4.25, h: 0.35, fontSize: 8.5, color: "C9BEB2" });

await pptx.writeFile({ fileName: pptxPath });
console.log(`Built final ${count}-page PDF: ${pdfPath}`);
console.log(`Built editable 5-slide PPTX: ${pptxPath}`);
console.log(`Rendered slide PNG previews in: ${PREV_DIR}`);

