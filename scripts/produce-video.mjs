import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";
import ffmpegPath from "ffmpeg-static";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "FINAL_SUBMISSION");
const SHOT_DIR = path.join(OUT_DIR, "03_Product_Screenshots");
const VID_DIR = path.join(OUT_DIR, "01_Submission");
const EDIT_DIR = path.join(OUT_DIR, "02_Editable_Files");
const TMP_DIR = path.join(ROOT, "deliverables", "video-tmp-1080");

for (const d of [SHOT_DIR, VID_DIR, EDIT_DIR, TMP_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const BASE_URL = process.env.KATORI_DEMO_URL || "http://127.0.0.1:3000";

const SCENES = [
  { start: 0, end: 8, title: "01 · THE PROBLEM", text: "You’ve already paid for dinner. But what happens when there’s just one thing on your plate you don’t want to eat?" },
  { start: 8, end: 15, title: "02 · MEET KATORI AI", text: "Meet Katori AI — a smarter way to complete the meal you already have." },
  { start: 15, end: 27, title: "03 · AI MENU RECOGNITION", text: "Upload your hostel menu (or try the labelled sample), review the dishes, and convert it into an interactive digital thali." },
  { start: 27, end: 39, title: "04 · PERSONALISATION", text: "Choose what you’d like to change. Taste DNA and Budget Brain find complementary dishes that match your preferences and budget." },
  { start: 39, end: 51, title: "05 · REVERSE MARKETPLACE", text: "When students share a craving, nearby kitchens can respond with affordable, small-portion offers." },
  { start: 51, end: 64, title: "06 · NINE TO TEN", text: "One more reservation completes the batch. Ten individual portions can now travel together in one coordinated delivery." },
  { start: 64, end: 76, title: "07 · FULFILMENT", text: "Students collect their own portions, kitchens prepare against confirmed demand, and one delivery serves multiple customers." },
  { start: 76, end: 82, title: "08 · FAILURE PROTECTION", text: "And if the minimum isn’t reached, the batch is cancelled without charging the student." },
  { start: 82, end: 90, title: "09 · KATORI AI", text: "Katori AI. Complete your plate." }
];

function fmtSrt(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

async function ensureOverlay(page) {
  await page.evaluate(() => {
    if (!document.getElementById("katori-cap")) {
      const wrap = document.createElement("div");
      wrap.id = "katori-cap";
      wrap.style.cssText =
        "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:1180px;width:calc(100% - 120px);" +
        "background:rgba(28,28,28,0.92);color:#FFFBF6;padding:14px 26px;border-radius:14px;" +
        "font:600 22px/1.38 'Plus Jakarta Sans',ui-sans-serif,sans-serif;text-align:center;" +
        "z-index:999999;pointer-events:none;box-shadow:0 12px 34px rgba(0,0,0,0.28);";
      document.body.appendChild(wrap);
    }
    if (!document.getElementById("katori-scene-badge")) {
      const tag = document.createElement("div");
      tag.id = "katori-scene-badge";
      tag.style.cssText =
        "position:fixed;left:28px;bottom:28px;background:#FF5200;color:#FFFBF6;padding:7px 14px;border-radius:999px;" +
        "font:800 13px/1 'Plus Jakarta Sans',ui-sans-serif,sans-serif;letter-spacing:0.06em;" +
        "z-index:999999;pointer-events:none;box-shadow:0 6px 18px rgba(255,82,0,0.32);display:none;";
      document.body.appendChild(tag);
    }
    if (!document.getElementById("katori-cursor")) {
      const dot = document.createElement("div");
      dot.id = "katori-cursor";
      dot.style.cssText =
        "position:fixed;left:-50px;top:-50px;width:26px;height:26px;border-radius:999px;" +
        "border:3px solid #FF5200;background:rgba(255,82,0,0.18);transform:translate(-50%,-50%);" +
        "z-index:999998;pointer-events:none;transition:left 280ms cubic-bezier(0.22,1,0.36,1),top 280ms cubic-bezier(0.22,1,0.36,1),transform 140ms ease;";
      document.body.appendChild(dot);
    }
  });
}

async function setScene(page, scene) {
  await ensureOverlay(page);
  await page.evaluate(({ text, title }) => {
    const cap = document.getElementById("katori-cap");
    if (cap) cap.textContent = text;
    const badge = document.getElementById("katori-scene-badge");
    if (badge) {
      badge.textContent = title;
      badge.style.display = "block";
    }
  }, scene);
}

async function toggleOverlay(page, show) {
  await page.evaluate((visible) => {
    for (const id of ["katori-cap", "katori-scene-badge", "katori-cursor"]) {
      const el = document.getElementById(id);
      if (el) el.style.display = visible ? "block" : "none";
    }
  }, show);
}

async function clickSmooth(page, locator) {
  await ensureOverlay(page);
  const box = await locator.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => {
      const c = document.getElementById("katori-cursor");
      if (c) { c.style.left = `${x}px`; c.style.top = `${y}px`; }
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await page.waitForTimeout(320);
  }
  await locator.click();
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // First: 7-viewport responsive overflow QA + clean 9 named screenshots (ZERO overlays!)
  const qaCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const qaPage = await qaCtx.newPage();

  const viewports = [
    [360, 800],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1366, 768],
    [1440, 900],
    [1920, 1080]
  ];
  await qaPage.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
  await qaPage.getByLabel("Open demo controls").click();
  await qaPage.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
  await qaPage.waitForTimeout(400);

  const overflowReport = [];
  for (const [w, h] of viewports) {
    await qaPage.setViewportSize({ width: w, height: h });
    await qaPage.waitForTimeout(180);
    const hasOverflow = await qaPage.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    overflowReport.push({ viewport: `${w}x${h}`, overflow: hasOverflow });
    if (hasOverflow) {
      throw new Error(`Horizontal overflow detected at ${w}x${h}`);
    }
  }
  console.log("7-viewport responsive audit PASSED:", overflowReport.map((r) => r.viewport).join(", "));

  // Capture clean 03_Product_Screenshots at 1440x900
  await qaPage.setViewportSize({ width: 1440, height: 900 });
  await qaPage.waitForTimeout(250);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Home.png"), fullPage: false });

  await qaPage.getByRole("button", { name: /Lauki sabzi/i }).first().click();
  await qaPage.waitForTimeout(400);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Interactive_Thali.png"), fullPage: false });

  await qaPage.evaluate(() => window.scrollBy({ top: 560, behavior: "instant" }));
  await qaPage.waitForTimeout(250);
  await qaPage.getByRole("button", { name: "Why this?" }).first().click();
  await qaPage.waitForTimeout(200);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Recommendations.png"), fullPage: false });
  await qaPage.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

  // Reservation 9 -> 10
  await qaPage.getByRole("button", { name: /Review ₹49 side/i }).first().click();
  await qaPage.getByRole("button", { name: /Reserve for ₹49 · Demo/i }).click();
  await qaPage.waitForTimeout(450);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Reservation.png"), fullPage: false });

  // Lock -> Partner ticket
  await qaPage.getByRole("button", { name: /Advance to cutoff/i }).click();
  const code = ((await qaPage.locator(".pickup-code-value").textContent()) || "").trim();
  await qaPage.getByRole("tab", { name: /Partner ticket/i }).first().click();
  await qaPage.waitForTimeout(250);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Restaurant.png"), fullPage: false });
  await qaPage.getByRole("button", { name: /Mark sealed batch packed/i }).click();

  // Delivery / Arrival / Collection
  await qaPage.getByRole("tab", { name: /Pickup counter/i }).first().click();
  await qaPage.getByRole("button", { name: /Mark arrived at Pickup A · Proposed/i }).click();
  await qaPage.waitForTimeout(250);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Delivery.png"), fullPage: false });

  await qaPage.getByLabel(/One-time code/i).fill(code);
  await qaPage.getByRole("button", { name: /Confirm one handoff/i }).click();
  await qaPage.waitForTimeout(250);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Collection.png"), fullPage: false });

  // Menu scanner
  await qaPage.goto(`${BASE_URL}/scan`, { waitUntil: "networkidle" });
  await qaPage.getByRole("button", { name: /Try included sample hostel menu/i }).click();
  await qaPage.waitForTimeout(300);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Menu_Scanner.png"), fullPage: false });

  // Marketplace
  await qaPage.goto(`${BASE_URL}/marketplace`, { waitUntil: "networkidle" });
  await qaPage.waitForTimeout(300);
  await qaPage.screenshot({ path: path.join(SHOT_DIR, "Marketplace.png"), fullPage: false });

  await qaCtx.close();

  // Second: 1920x1080 16:9 professional product demonstration video recording
  const vidCtx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: TMP_DIR, size: { width: 1920, height: 1080 } }
  });
  const page = await vidCtx.newPage();

  // Scene 1: Problem (00-08s)
  await page.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
  await page.getByLabel("Open demo controls").click();
  await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
  await setScene(page, SCENES[0]);
  await page.waitForTimeout(5500);

  // Scene 2: Reveal (08-15s)
  await setScene(page, SCENES[1]);
  await page.waitForTimeout(4500);

  // Scene 3: AI Menu Recognition (15-27s)
  await page.goto(`${BASE_URL}/scan`, { waitUntil: "networkidle" });
  await setScene(page, SCENES[2]);
  await page.waitForTimeout(2200);
  await clickSmooth(page, page.getByRole("button", { name: /Try included sample hostel menu/i }));
  await page.waitForTimeout(3000);
  await clickSmooth(page, page.getByRole("button", { name: /Build interactive thali from Dinner/i }));
  await page.waitForURL(/\/demo/);
  await page.waitForTimeout(2200);

  // Scene 4: Personalisation (27-39s)
  await page.getByLabel("Open demo controls").click();
  await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
  await setScene(page, SCENES[3]);
  await clickSmooth(page, page.getByRole("button", { name: /Lauki sabzi/i }).first());
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.scrollBy({ top: 580, behavior: "smooth" }));
  await page.waitForTimeout(2200);
  await clickSmooth(page, page.getByRole("button", { name: "Why this?" }).first());
  await page.waitForTimeout(2600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));

  // Scene 5: Demand-first Marketplace (39-51s)
  await page.goto(`${BASE_URL}/marketplace`, { waitUntil: "networkidle" });
  await setScene(page, SCENES[4]);
  await page.waitForTimeout(2600);
  await clickSmooth(page, page.getByRole("tab", { name: /Partner demand screen/i }));
  await page.waitForTimeout(2800);
  await clickSmooth(page, page.getByRole("tab", { name: /Student view/i }));
  await page.waitForTimeout(2000);

  // Scene 6: Signature 9 -> 10 Moment (51-64s)
  await page.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
  await setScene(page, SCENES[5]);
  await clickSmooth(page, page.getByRole("button", { name: /Lauki sabzi/i }).first());
  await page.waitForTimeout(1000);
  await clickSmooth(page, page.getByRole("button", { name: /Review ₹49 side/i }).first());
  await page.waitForTimeout(1400);
  await clickSmooth(page, page.getByRole("button", { name: /Reserve for ₹49 · Demo/i }));
  await page.waitForTimeout(3600);
  await clickSmooth(page, page.getByRole("button", { name: /Advance to cutoff/i }));
  const vidCode = ((await page.locator(".pickup-code-value").textContent()) || "").trim();
  await page.waitForTimeout(2200);

  // Scene 7: Fulfilment (64-76s)
  await setScene(page, SCENES[6]);
  await clickSmooth(page, page.getByRole("tab", { name: /Partner ticket/i }).first());
  await page.waitForTimeout(2200);
  await clickSmooth(page, page.getByRole("button", { name: /Mark sealed batch packed/i }));
  await page.waitForTimeout(1600);
  await clickSmooth(page, page.getByRole("tab", { name: /Pickup counter/i }).first());
  await page.waitForTimeout(1400);
  await clickSmooth(page, page.getByRole("button", { name: /Mark arrived at Pickup A · Proposed/i }));
  await page.waitForTimeout(1400);
  await page.getByLabel(/One-time code/i).fill(vidCode);
  await clickSmooth(page, page.getByRole("button", { name: /Confirm one handoff/i }));
  await page.waitForTimeout(2400);

  // Scene 8: Failure Protection (76-82s)
  await clickSmooth(page, page.getByLabel("Open demo controls"));
  await clickSmooth(page, page.getByRole("button", { name: /Quick demo · 6:44 pm/i }));
  await setScene(page, SCENES[7]);
  await page.waitForTimeout(1200);
  await clickSmooth(page, page.getByRole("button", { name: /Skip & advance to 6:45 pm/i }));
  await page.waitForTimeout(3800);

  // Scene 9: Closing (82-90s)
  await clickSmooth(page, page.getByLabel("Open demo controls"));
  await clickSmooth(page, page.getByRole("button", { name: /Quick demo · 6:44 pm/i }));
  await clickSmooth(page, page.getByRole("button", { name: /Lauki sabzi/i }).first());
  await toggleOverlay(page, true);
  await setScene(page, SCENES[8]);
  await page.waitForTimeout(4800);

  const rawWebm = await page.video()?.path();
  await vidCtx.close();
  await browser.close();

  // Save deliverables copy + transcode to 1920x1080 30fps H.264 yuv420p MP4 with faststart!
  const deliverableWebm = path.join(ROOT, "deliverables", "katori-walkthrough.webm");
  const finalMp4 = path.join(VID_DIR, "Katori_AI_Product_Demo.mp4");
  if (rawWebm && fs.existsSync(rawWebm)) {
    fs.copyFileSync(rawWebm, deliverableWebm);
    if (ffmpegPath) {
      const ff = spawnSync(
        ffmpegPath,
        [
          "-y",
          "-i", rawWebm,
          "-c:v", "libx264",
          "-preset", "medium",
          "-crf", "22",
          "-pix_fmt", "yuv420p",
          "-r", "30",
          "-movflags", "+faststart",
          "-an",
          finalMp4
        ],
        { stdio: "inherit" }
      );
      if (ff.status !== 0) {
        console.warn("ffmpeg transcode returned status", ff.status);
      } else {
        console.log(`Exported H.264 1920x1080 30fps MP4: ${finalMp4}`);
      }
    }
  }
  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  // Write SRT & timestamped Voiceover script
  const srt = SCENES.map((s, i) => `${i + 1}\n${fmtSrt(s.start)} --> ${fmtSrt(s.end)}\n${s.text}\n`).join("\n");
  fs.writeFileSync(path.join(EDIT_DIR, "Katori_AI_Subtitles.srt"), srt, "utf8");
  fs.writeFileSync(path.join(ROOT, "deliverables", "katori-walkthrough.srt"), srt, "utf8");

  const vo = [
    "KATORI AI — Product Demonstration Narration Script (Target 85–90s)",
    "Institution: Delhi Technological University (DTU · Hostel dinner)",
    "Note: Video exported with burned-in captions & no synthetic voice track; record warm Indian-English voiceover against timestamps below or upload with SRT.",
    "",
    ...SCENES.map((s) => `[${String(s.start).padStart(2, "0")}–${String(s.end).padStart(2, "0")}s] ${s.title}\n"${s.text}"\n`)
  ].join("\n");
  fs.writeFileSync(path.join(EDIT_DIR, "Katori_AI_Voiceover.txt"), vo, "utf8");

  console.log("Captured all 9 screenshots in FINAL_SUBMISSION/03_Product_Screenshots/");
  console.log("Saved SRT and Voiceover script in FINAL_SUBMISSION/02_Editable_Files/");
}

main().catch((err) => {
  console.error("Video production failed:", err);
  process.exit(1);
});

