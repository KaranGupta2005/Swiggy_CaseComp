import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import PptxGenJS from "pptxgenjs";

const OUT_DIR = path.resolve(process.cwd(), "deliverables");
const PAGES_DIR = path.join(OUT_DIR, "deck-pages");
fs.mkdirSync(PAGES_DIR, { recursive: true });

function imgToDataUri(filePath) {
  if (!fs.existsSync(filePath)) return "";
  return `data:image/png;base64,${fs.readFileSync(filePath).toString("base64")}`;
}

const trayPath = path.join(OUT_DIR, "qa", "demo-swapped-1440.png");
const scanPath = path.join(OUT_DIR, "qa", "scan-1440.png");
const mktPath = path.join(OUT_DIR, "qa", "marketplace-student-1440.png");
const ticketPath = path.join(OUT_DIR, "qa", "partner-ticket-1440.png");
const pulsePath = path.join(OUT_DIR, "qa", "pulse-1440.png");

const trayImg = imgToDataUri(trayPath);
const scanImg = imgToDataUri(scanPath);
const mktImg = imgToDataUri(mktPath);
const ticketImg = imgToDataUri(ticketPath);

// Exact Section 09 SVG sensitivity bars: volume vs net contribution at ₹90 fixed vs ₹120 fixed
const vols = [8, 9, 10, 12, 14, 15, 20];
const barSvg = (() => {
  const w = 540, h = 210, padL = 48, padR = 20, padT = 18, padB = 32;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const minY = -60, maxY = 100;
  const yOf = (v) => padT + ((maxY - v) / (maxY - minY)) * plotH;
  const zeroY = yOf(0);
  const groupW = plotW / vols.length;
  const bars = vols.map((vol, idx) => {
    const c90 = 9 * vol - 90;
    const c120 = 9 * vol - 120;
    const xBase = padL + idx * groupW + 10;
    const bw = 19;
    const y90Top = c90 >= 0 ? yOf(c90) : zeroY;
    const h90 = Math.max(2, Math.abs(yOf(c90) - zeroY));
    const y120Top = c120 >= 0 ? yOf(c120) : zeroY;
    const h120 = Math.max(2, Math.abs(yOf(c120) - zeroY));
    return `
      <rect x="${xBase}" y="${y90Top}" width="${bw}" height="${h90}" rx="3" fill="${c90 >= 0 ? "#146C43" : "#C94A22"}" />
      <text x="${xBase + bw / 2}" y="${c90 >= 0 ? y90Top - 4 : y90Top + h90 + 11}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#231C17">${c90 >= 0 ? "₹" + c90 : "−₹" + Math.abs(c90)}</text>
      <rect x="${xBase + bw + 4}" y="${y120Top}" width="${bw}" height="${h120}" rx="3" fill="${c120 >= 0 ? "#6C8A78" : "#DFB4A3"}" />
      <text x="${xBase + bw + 2}" y="${h - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#5C5047">${vol}</text>
    `;
  }).join("");

  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;font-family:ui-sans-serif,sans-serif">
    <line x1="${padL}" y1="${yOf(90)}" x2="${w - padR}" y2="${yOf(90)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${yOf(45)}" x2="${w - padR}" y2="${yOf(45)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <line x1="${padL}" y1="${zeroY}" x2="${w - padR}" y2="${zeroY}" stroke="#231C17" stroke-width="1.4" />
    <line x1="${padL}" y1="${yOf(-45)}" x2="${w - padR}" y2="${yOf(-45)}" stroke="#EAE0D2" stroke-dasharray="3 3" />
    <text x="${padL - 8}" y="${yOf(90) + 4}" text-anchor="end" font-size="10" fill="#786A5E">₹90</text>
    <text x="${padL - 8}" y="${yOf(45) + 4}" text-anchor="end" font-size="10" fill="#786A5E">₹45</text>
    <text x="${padL - 8}" y="${zeroY + 4}" text-anchor="end" font-size="10" font-weight="700" fill="#231C17">₹0</text>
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
  body { margin: 0; font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #231C17; background: #FFF9F0; }
  .slide {
    width: 13.333in;
    height: 7.5in;
    padding: 0.48in 0.58in 0.4in;
    background: #FFF9F0;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    overflow: hidden;
  }
  .slide:last-child { page-break-after: auto; break-after: auto; }
  .kicker { font-size: 11.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #B83700; display: flex; justify-content: space-between; align-items: center; }
  .draft-badge { background: #FFF3DF; border: 1px solid #EDD0A3; color: #7A4200; padding: 4px 10px; border-radius: 999px; font-size: 10.5px; letter-spacing: 0.02em; }
  h1 { margin: 8px 0 5px; font-size: 36px; line-height: 1.07; letter-spacing: -0.03em; font-weight: 900; max-width: 1040px; }
  .sub { margin: 0; font-size: 15px; color: #564A41; max-width: 980px; }
  .grid-2 { display: grid; grid-template-columns: 1.06fr 0.94fr; gap: 24px; align-items: center; flex: 1; margin: 16px 0; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; flex: 1; margin: 16px 0; align-items: stretch; }
  .card { background: #FFFDF9; border: 1px solid #E6DAC9; border-radius: 15px; padding: 16px 18px; }
  .shot { width: 100%; border-radius: 10px; border: 1px solid #E6DAC9; display: block; object-fit: cover; }
  .metric { font-size: 32px; font-weight: 900; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
  .footer { font-size: 10.5px; color: #786A5E; border-top: 1px solid #E6DAC9; padding-top: 8px; display: flex; justify-content: space-between; gap: 16px; }
  ul { margin: 6px 0 0; padding-left: 18px; font-size: 13.5px; line-height: 1.48; color: #3D342C; }
  li { margin-bottom: 5px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #EAE0D2; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #786A5E; }
</style>
</head>
<body>

  <!-- SLIDE 1 -->
  <section class="slide">
    <div>
      <div class="kicker">
        <span>Katori AI · Delhi Technological University · 01 / 05</span>
        <span class="draft-badge">Research pending — zero fabricated counts</span>
      </div>
      <h1>DTU campus insight and student validation plan</h1>
      <p class="sub">Before pitching Katori AI, anonymous DTU hostel interviews (n = 12–20 target) must test whether students leave a single dinner component and actually confirm a ₹49 side.</p>
    </div>
    <div class="grid-2">
      <div class="card">
        <div style="font-size:11.5px;font-weight:800;color:#786A5E;text-transform:uppercase;letter-spacing:0.06em;">Field evidence status</div>
        <div class="metric" style="margin:6px 0;color:#7A4200;">0 / 12–20 interviews recorded</div>
        <p style="font-size:13px;color:#564A41;margin:0 0 10px;">Unseeded, opt-in <span style="font-family:monospace">/study</span> tool is live locally with consent gate (refusal saves 0), 4 neutral Section 03 questions, rotated options, separate review + confirm tap, and isolated CSV export.</p>
        <table>
          <tr><th>Validation item</th><th>Status</th></tr>
          <tr><td>Last-meal left component &amp; counterexample</td><td>Pending field test</td></tr>
          <tr><td>Frequency vs. dinners attended (last 7)</td><td>Pending field test</td></tr>
          <tr><td>Verified canteen extra, price &amp; wait time</td><td>Unverified</td></tr>
          <tr><td>Outside-food rule &amp; walk to Pickup A · Proposed</td><td>Unverified</td></tr>
        </table>
      </div>
      <div class="card">
        <div style="font-size:11.5px;font-weight:800;color:#B83700;text-transform:uppercase;letter-spacing:0.06em;">What our design tests</div>
        <ul>
          <li><strong>No group organiser:</strong> Independent students pool around tonight’s single menu gap — never a shared cart.</li>
          <li><strong>Signal ≠ reservation:</strong> Interest taps remain strictly separated from confirmed ₹49 commitments.</li>
          <li><strong>Disconfirming test:</strong> If existing mess extras are cheaper &amp; faster, or outside food is prohibited, we pivot or pause.</li>
          <li><strong>Registered team:</strong> Insert registered team name · Food for Thought Challenge 2.0.</li>
        </ul>
      </div>
    </div>
    <div class="footer">
      <span>Scope: One DTU hostel dinner service · Pickup A · Proposed · 3 fictional kitchens. No institute or Swiggy endorsement claimed.</span>
      <span>Slide 1 of 5</span>
    </div>
  </section>

  <!-- SLIDE 2 -->
  <section class="slide">
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 02 / 05</span>
        <span class="draft-badge">Gemini Vision + Cosine Engine + Budget Brain</span>
      </div>
      <h1>Katori AI: menu recognition &amp; meal completion</h1>
      <p class="sub">Scan tonight’s hostel menu → confirm extracted dishes → generate an interactive digital thali → receive explainable, diet- and budget-filtered sides without duplicating rice or rotis.</p>
    </div>
    <div class="grid-2">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        <div class="card" style="padding:10px;">
          <div style="font-size:11px;font-weight:800;color:#B83700;margin-bottom:6px;">MENU → THALI (/scan)</div>
          ${scanImg ? `<img class="shot" style="height:250px;object-position:top left;" src="${scanImg}" alt="Scan menu" />` : ""}
        </div>
        <div class="card" style="padding:10px;">
          <div style="font-size:11px;font-weight:800;color:#146C43;margin-bottom:6px;">THALI → SIDE (/demo)</div>
          ${trayImg ? `<img class="shot" style="height:250px;object-position:top left;" src="${trayImg}" alt="Interactive thali" />` : ""}
        </div>
      </div>
      <div class="card">
        <div style="font-size:11.5px;font-weight:800;color:#786A5E;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:8px;">Four real AI/ML modules (graceful fallback)</div>
        <ul>
          <li><strong>Katori Vision:</strong> Gemini <span style="font-family:monospace">gemini-2.5-flash</span> multimodal JSON extraction (in-memory only, image discarded), local Tesseract OCR fallback, manual edit gate.</li>
          <li><strong>Taste DNA:</strong> Content-based cosine similarity across cuisine, texture, spice &amp; pairing — hard dietary, exclusion &amp; budget filters applied <em>before</em> scoring.</li>
          <li><strong>Plate Intelligence:</strong> Indian pairing rules (Rajma+Raita, Khichdi+Papad, Roti+Paneer) with explicit “Why this?” attributes and allergen uncertainty notices.</li>
          <li><strong>Budget Brain:</strong> Hard caps (₹30/₹50/₹75/₹100/custom incl. ₹5 drop fee) + shared-drop combos. Never pressures users upward.</li>
        </ul>
      </div>
    </div>
    <div class="footer">
      <span>Swiggy Food MCP: read-only OAuth 2.1 PKCE client implemented; currently labelled “Sample menu · MCP disconnected”. No live orders placed.</span>
      <span>Slide 2 of 5</span>
    </div>
  </section>

  <!-- SLIDE 3 -->
  <section class="slide">
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 03 / 05</span>
        <span class="draft-badge">Simulated partners · Real Express + MongoDB</span>
      </div>
      <h1>Demand-first marketplace &amp; complete journey</h1>
      <p class="sub">Anonymous cravings aggregate into a structured opportunity for 3 fictional kitchens. Nine reservations at cutoff cancels at ₹0; the tenth unlocks one sealed crate and one-time pickup codes.</p>
    </div>
    <div class="grid-3">
      <div class="card" style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:11.5px;font-weight:800;color:#B83700;">1 · CRAVING → OFFER (/marketplace)</div>
        ${mktImg ? `<img class="shot" style="height:230px;object-position:top left;" src="${mktImg}" alt="Reverse marketplace" />` : ""}
        <p style="font-size:12.5px;margin:0;color:#3D342C;">Duplicate cravings prevented. 3 fictional kitchens publish structured offers; deterministic comparison highlights the recommended batch.</p>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:11.5px;font-weight:800;color:#146C43;">2 · 9 → 10 LOCK &amp; TICKET</div>
        ${ticketImg ? `<img class="shot" style="height:230px;object-position:top left;" src="${ticketImg}" alt="Kitchen ticket" />` : ""}
        <p style="font-size:12.5px;margin:0;color:#3D342C;">Atomic CAS Mongo locking enforces capacity 20 &amp; single cutoff close. One kitchen ticket shows quantity (10), portion (120 g) &amp; deadline (7:10 pm).</p>
      </div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:11.5px;font-weight:800;color:#231C17;">3 · PICKUP A · PROPOSED</div>
        <div style="background:#FFF9F0;border:1px dashed #D0C0AA;border-radius:10px;padding:14px;height:230px;display:flex;flex-direction:column;justify-content:center;gap:8px;font-size:12.5px;">
          <div><strong>Single sealed batch:</strong> 10 labelled bowls</div>
          <div><strong>Window:</strong> 7:20 pm–7:30 pm before entering mess</div>
          <div><strong>Safety:</strong> Staffed counter · zero unattended trays</div>
          <div><strong>Verification:</strong> Private one-time code (<span style="font-family:monospace">KTR-XXXX</span>) redeemed exactly once</div>
          <div><strong>Below 10:</strong> Automatic cancel · ₹0 charged</div>
        </div>
        <p style="font-size:12.5px;margin:0;color:#3D342C;">Existing Swiggy APIs are not claimed to support restaurant bidding; marketplace is a local simulation.</p>
      </div>
    </div>
    <div class="footer">
      <span>23 unit &amp; MongoDB integration tests + 6 Playwright E2E flows passing locally.</span>
      <span>Slide 3 of 5</span>
    </div>
  </section>

  <!-- SLIDE 4 -->
  <section class="slide">
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 04 / 05</span>
        <span class="draft-badge">Illustrative unit model + synthetic ML</span>
      </div>
      <h1>Unit economics, ML forecasts &amp; limitations</h1>
      <p class="sub">Each paid bowl contributes ₹9 before ₹90 fixed drop cost (break-even = 10 bowls; 14 at ₹120). Experimental Scikit-learn models are trained strictly on reproducible synthetic data.</p>
    </div>
    <div class="grid-2">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-size:13.5px;">Batch contribution by collected bowls</strong>
          <span style="font-size:11px;color:#564A41;">Dark: ₹90 fixed · Muted: ₹120 fixed</span>
        </div>
        ${barSvg}
        <div style="margin-top:8px;padding:8px 10px;background:#FFF3DF;border-radius:8px;font-size:11.5px;color:#7A4200;">
          <strong>Experimental ML (synthetic data only):</strong> GradientBoostingRegressor MAE <strong>1.799</strong> vs baseline 3.088 (Demand Radar). RandomForestClassifier Brier <strong>0.0875</strong>, F1 0.803 (Batch Intelligence). Never overrides real cutoff rule.
        </div>
      </div>
      <div class="card">
        <table>
          <tr><th>Per bowl (illustrative quote)</th><th>₹</th></tr>
          <tr><td>Student food incl. sealed packing</td><td>₹44</td></tr>
          <tr><td>Shared drop fee</td><td>₹5</td></tr>
          <tr><td>Partner payout (needs cost &lt; ₹38)</td><td>−₹38</td></tr>
          <tr><td>Variable processing / support</td><td>−₹2</td></tr>
          <tr style="font-weight:800;background:#E9F5EE;"><td>Unit contribution before fixed</td><td>₹9</td></tr>
          <tr><td><strong>10 prepared, 9 paid (no-show risk)</strong></td><td style="color:#8F1D1D;font-weight:800;">−₹47</td></tr>
        </table>
        <p style="font-size:12px;color:#564A41;margin:10px 0 0;line-height:1.45;">
          <strong>Why pilot pre-auth matters:</strong> One missed pickup flips breakeven to −₹47. Model excludes taxes, tech costs and displaced full-meal orders. No annual extrapolation from tiny sample.
        </p>
      </div>
    </div>
    <div class="footer">
      <span>Pilot setup budget ₹3,000 = ₹1,000 signage + ₹1,400 observation shifts + ₹600 contingency (learning expense, not payback claim).</span>
      <span>Slide 4 of 5</span>
    </div>
  </section>

  <!-- SLIDE 5 -->
  <section class="slide">
    <div>
      <div class="kicker">
        <span>Katori AI · DTU · Hostel dinner · 05 / 05</span>
        <span class="draft-badge">Proposed pilot — permissions pending</span>
      </div>
      <h1>Pilot execution, scalability &amp; success metrics</h1>
      <p class="sub">Run a two-week paired-menu test at one proposed counter before scaling. Stop immediately for permission, food-handling, or queue issues.</p>
    </div>
    <div class="grid-2">
      <div class="card">
        <table>
          <tr><th>Dimension</th><th>Proposed 2-week pilot</th></tr>
          <tr><td>Owner &amp; staffing</td><td>Student team + 14 short observation shifts (₹1,400)</td></tr>
          <tr><td>Campus dependency</td><td>Outside-food approval &amp; staffed Pickup A · Proposed</td></tr>
          <tr><td>Partner dependency</td><td>1 nearby kitchen, verified allergens, sealed packs, quote &lt; ₹38</td></tr>
          <tr><td>Experimental design</td><td>Paired similar dinner menus; randomise offer vs control night</td></tr>
          <tr><td>Success metrics</td><td>Incremental orders, full-meal displacement, no-shows, rider wait, on-time pickups, repeat rate</td></tr>
          <tr><td>Campus Pulse separation</td><td>Actual events, demo runs, synthetic ML &amp; /study never mixed</td></tr>
        </table>
      </div>
      <div class="card">
        <div style="font-size:11.5px;font-weight:800;color:#146C43;text-transform:uppercase;letter-spacing:0.06em;">Decision rule to scale</div>
        <ul>
          <li>Positive aggregate batch contribution <em>after</em> missed pickups.</li>
          <li>No evidence of lower total dinner contribution per student.</li>
          <li>Willing partner &amp; ≥ 90% on-time pickups at counter.</li>
        </ul>
        <div style="margin-top:12px;padding:11px 12px;background:#FFF3DF;border:1px solid #EDD0A3;border-radius:10px;font-size:12.5px;color:#7A4200;">
          <strong>Biggest unresolved assumption:</strong> Whether independent students actually walk out to collect a ₹49 side before entering the mess — and add orders instead of replacing full meals.
        </div>
        <div style="margin-top:10px;font-size:12px;color:#564A41;">
          <strong>Walkthrough video:</strong> Add viewer-only uploaded link here after verification.
        </div>
      </div>
    </div>
    <div class="footer">
      <span>Safety gate before live food trial: verified ingredients, allergens, sealed packs, safe holding, staffed authorised counter.</span>
      <span>Slide 5 of 5</span>
    </div>
  </section>

</body>
</html>`;

const htmlPath = path.join(OUT_DIR, "katori-dtu-deck.html");
const pdfPath = path.join(OUT_DIR, "katori-dtu-deck.pdf");
const pptxPath = path.join(OUT_DIR, "katori-dtu-deck.pptx");
fs.writeFileSync(htmlPath, html, "utf8");

// 1. Render PDF + PNG slide previews via Playwright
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
const slides = page.locator(".slide");
const count = await slides.count();
for (let i = 0; i < count; i++) {
  await slides.nth(i).screenshot({ path: path.join(PAGES_DIR, `slide-${i + 1}.png`) });
}
await browser.close();

// 2. Build editable 5-slide PPTX via PptxGenJS
const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
pptx.author = "Katori AI Student Team";
pptx.title = "Katori AI — DTU Hostel Dinner (Food for Thought 2.0)";

const BG = "FFF9F0";
const INK = "231C17";
const RUST = "B83700";
const GREEN = "146C43";
const MUTED = "564A41";

function addHeader(slide, num, title, sub, badge) {
  slide.background = { color: BG };
  slide.addText(`KATORI AI · DTU · 0${num} / 05`, { x: 0.55, y: 0.35, w: 6, h: 0.3, fontSize: 10, bold: true, color: RUST });
  slide.addText(badge, { x: 8.8, y: 0.32, w: 3.95, h: 0.32, fontSize: 9.5, bold: true, color: "7A4200", fill: { color: "FFF3DF" }, align: "center", shape: pptx.ShapeType.roundRect });
  slide.addText(title, { x: 0.55, y: 0.72, w: 12.2, h: 0.65, fontSize: 28, bold: true, color: INK });
  slide.addText(sub, { x: 0.55, y: 1.38, w: 11.8, h: 0.45, fontSize: 13, color: MUTED });
}

// Slide 1
const s1 = pptx.addSlide();
addHeader(s1, 1, "DTU campus insight and student validation plan", "Anonymous DTU hostel interviews (n = 12–20 target) must validate component waste before claiming demand.", "Research pending — no fabricated counts");
s1.addShape(pptx.ShapeType.roundRect, { x: 0.55, y: 2.05, w: 6.1, h: 4.5, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s1.addText("0 / 12–20 interviews recorded", { x: 0.85, y: 2.35, w: 5.5, h: 0.6, fontSize: 24, bold: true, color: "7A4200" });
s1.addText("Unseeded /study app ready locally:\n• Consent gate (refusal saves nothing)\n• 4 neutral Section 03 questions before offer\n• Rotated choices & separate confirm tap\n• Isolated study_responses CSV export", { x: 0.85, y: 3.1, w: 5.5, h: 3.0, fontSize: 13, color: INK, lineSpacing: 22 });
s1.addShape(pptx.ShapeType.roundRect, { x: 6.95, y: 2.05, w: 5.8, h: 4.5, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s1.addText("Core design decisions to test\n\n• No group organiser — independent ₹49 joins\n• Signal ≠ reservation (strict DB separation)\n• Outside-food permission & walk time unverified\n• Disprove if canteen extras are cheaper & faster", { x: 7.25, y: 2.35, w: 5.2, h: 3.6, fontSize: 13, color: INK, lineSpacing: 22 });

// Slide 2
const s2 = pptx.addSlide();
addHeader(s2, 2, "Katori AI: menu recognition & meal completion", "Scan menu → verify dinner → generate digital thali → explainable diet- and budget-filtered sides.", "Gemini Vision + Cosine + Budget Brain");
if (fs.existsSync(scanPath)) s2.addImage({ path: scanPath, x: 0.55, y: 2.05, w: 4.0, h: 2.6 });
if (fs.existsSync(trayPath)) s2.addImage({ path: trayPath, x: 0.55, y: 4.78, w: 4.0, h: 2.2 });
s2.addShape(pptx.ShapeType.roundRect, { x: 4.85, y: 2.05, w: 7.9, h: 4.9, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s2.addText("Modular AI architecture (graceful degradation)\n\n• Katori Vision (/scan): Gemini gemini-2.5-flash JSON schema extraction in RAM (image discarded). Local Tesseract OCR fallback + manual edit.\n• Taste DNA: Cosine similarity across cuisine, texture, spice & pairing. Hard veg/exclusion/budget filters run before scoring.\n• Plate Intelligence: Indian pairing knowledge base (Rajma+Raita, Khichdi+Papad, Roti+Paneer) with explicit allergen uncertainty.\n• Budget Brain: Hard caps (₹30/₹50/₹75/₹100/custom incl. ₹5 drop fee) + shared-drop combos.\n• Swiggy MCP: Read-only OAuth 2.1 PKCE client; honest offline fallback.", { x: 5.15, y: 2.3, w: 7.3, h: 4.3, fontSize: 12.5, color: INK, lineSpacing: 20 });

// Slide 3
const s3 = pptx.addSlide();
addHeader(s3, 3, "Demand-first marketplace & complete journey", "Anonymous cravings → 3 fictional kitchens publish offers → 10th join locks one sealed drop.", "Real Express + MongoDB state machine");
if (fs.existsSync(mktPath)) s3.addImage({ path: mktPath, x: 0.55, y: 2.1, w: 5.9, h: 4.4 });
if (fs.existsSync(ticketPath)) s3.addImage({ path: ticketPath, x: 6.75, y: 2.1, w: 6.0, h: 3.7 });
s3.addText("Atomic Mongo CAS locking · Pickup A · Proposed (7:20–7:30 pm) · One-time pickup code (KTR-XXXX) · Below 10 cancels at ₹0", { x: 6.75, y: 5.95, w: 6.0, h: 0.7, fontSize: 11.5, color: MUTED });

// Slide 4
const s4 = pptx.addSlide();
addHeader(s4, 4, "Unit economics, ML forecasts & limitations", "₹9 unit contribution before ₹90 fixed drop cost (break-even 10; 14 at ₹120). ML trained on synthetic data.", "Illustrative quote + synthetic ML");
s4.addShape(pptx.ShapeType.roundRect, { x: 0.55, y: 2.05, w: 6.0, h: 4.7, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s4.addText("Per-bowl model (illustrative)\n• Food incl. packing: ₹44\n• Shared drop fee: ₹5\n• Partner payout: −₹38\n• Variable processing: −₹2\n• Unit contribution: ₹9\n• Break-even (₹90 fixed): 10 bowls\n• 12 bowls: ₹18 | 15 bowls: ₹45\n• 10 prepared, 9 paid (no-show): −₹47", { x: 0.85, y: 2.35, w: 5.4, h: 4.0, fontSize: 13.5, color: INK, lineSpacing: 22 });
s4.addShape(pptx.ShapeType.roundRect, { x: 6.85, y: 2.05, w: 5.9, h: 4.7, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s4.addText("Experimental ML metrics (synthetic data only)\n\nDemand Radar (time-aware 60/20/20 split):\n• Baseline MAE: 3.088\n• RandomForestRegressor MAE: 2.019\n• GradientBoostingRegressor MAE: 1.799 (RMSE 2.171)\n\nBatch Intelligence (time-aware 60/20/20 split):\n• LogisticRegression Brier: 0.0993 (F1 0.797)\n• RandomForestClassifier Brier: 0.0875 (F1 0.803)\n\nNever overrides actual confirmed cutoff threshold.", { x: 7.15, y: 2.35, w: 5.3, h: 4.1, fontSize: 12.5, color: INK, lineSpacing: 19 });

// Slide 5
const s5 = pptx.addSlide();
addHeader(s5, 5, "Pilot execution, scalability & success metrics", "Two-week paired-menu test at one proposed counter. Stop immediately on permission or safety issues.", "Proposed pilot — permissions pending");
if (fs.existsSync(pulsePath)) s5.addImage({ path: pulsePath, x: 0.55, y: 2.1, w: 6.0, h: 4.5 });
s5.addShape(pptx.ShapeType.roundRect, { x: 6.85, y: 2.1, w: 5.9, h: 4.5, fill: { color: "FFFDF9" }, line: { color: "E6DAC9" } });
s5.addText("Scale decision rule\n• Positive aggregate batch contribution after missed pickups\n• No drop in total dinner contribution per student\n• Willing partner & ≥ 90% on-time pickups\n\nSetup budget: ₹3,000 learning expense (₹1,000 signage + ₹1,400 observation shifts + ₹600 contingency)\n\nBiggest unresolved assumption: Real pickup willingness before entering the mess & incremental demand vs full-meal displacement.", { x: 7.15, y: 2.35, w: 5.3, h: 4.0, fontSize: 12.5, color: GREEN, lineSpacing: 20 });

await pptx.writeFile({ fileName: pptxPath });
console.log(`Built ${count}-slide PDF: ${pdfPath}`);
console.log(`Built 5-slide editable PPTX: ${pptxPath}`);
console.log(`Rendered slide previews to: ${PAGES_DIR}`);
