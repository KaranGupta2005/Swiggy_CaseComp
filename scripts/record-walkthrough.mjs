import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const OUT_DIR = path.resolve(process.cwd(), "deliverables");
const VIDEO_TMP_DIR = path.join(OUT_DIR, "video-tmp");
fs.mkdirSync(VIDEO_TMP_DIR, { recursive: true });

const BASE_URL = process.env.KATORI_DEMO_URL || "http://127.0.0.1:3000";

const CAPTIONS = [
  { start: 0, end: 11, text: "Katori AI starts with tonight’s mess menu. Scan a photo or try our labelled sample menu to extract dinner." },
  { start: 11, end: 22, text: "Review extracted dishes, confirm Dinner, and generate an interactive digital thali." },
  { start: 22, end: 34, text: "Tap lauki sabzi to keep your rice and rotis. Plate Intelligence & Taste DNA suggest a ₹49 side with real explanations." },
  { start: 34, end: 47, text: "In the Reverse Marketplace, students share anonymous cravings and compare offers from three fictional kitchens." },
  { start: 47, end: 60, text: "At 6:44 pm with nine confirmed, reserving #10 fills the final green bowl and unlocks one batch at cutoff." },
  { start: 60, end: 76, text: "The kitchen gets one sealed ticket for 10 labelled bowls, dropped at Pickup A · Proposed. One-time code verifies handoff." },
  { start: 76, end: 88, text: "Campus Pulse separates real app events, demo runs, experimental synthetic ML forecasts, and genuine /study counts." }
];

function fmtSrtTime(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

async function installOverlay(page) {
  await page.evaluate(() => {
    if (document.getElementById("katori-cap-bar")) return;
    const bar = document.createElement("div");
    bar.id = "katori-cap-bar";
    bar.style.cssText =
      "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:960px;width:calc(100% - 72px);" +
      "background:rgba(35,28,23,0.92);color:#FFF9F0;padding:12px 20px;border-radius:12px;" +
      "font:600 17px/1.35 ui-sans-serif,-apple-system,sans-serif;text-align:center;" +
      "z-index:999999;pointer-events:none;box-shadow:0 8px 28px rgba(0,0,0,0.28);";
    document.body.appendChild(bar);

    const cursor = document.createElement("div");
    cursor.id = "katori-cursor";
    cursor.style.cssText =
      "position:fixed;left:-40px;top:-40px;width:22px;height:22px;border-radius:999px;" +
      "border:3px solid #FF5200;background:rgba(255,82,0,0.2);transform:translate(-50%,-50%);" +
      "z-index:999998;pointer-events:none;transition:left 260ms cubic-bezier(0.22,1,0.36,1),top 260ms cubic-bezier(0.22,1,0.36,1);";
    document.body.appendChild(cursor);
  });
}

async function setCaption(page, text) {
  await installOverlay(page);
  await page.evaluate((t) => {
    const bar = document.getElementById("katori-cap-bar");
    if (bar) bar.textContent = t;
  }, text);
}

async function moveCursorAndClick(page, locator) {
  await installOverlay(page);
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
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: VIDEO_TMP_DIR, size: { width: 1440, height: 900 } }
  });
  const page = await context.newPage();

  // 1. /scan — Sample hostel menu -> Review -> Build interactive thali
  await page.goto(`${BASE_URL}/scan`, { waitUntil: "networkidle" });
  await setCaption(page, CAPTIONS[0].text);
  await page.waitForTimeout(2600);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Try included sample hostel menu/i }));
  await page.waitForTimeout(2800);

  await setCaption(page, CAPTIONS[1].text);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Build interactive thali from Dinner/i }));
  await page.waitForURL(/\/demo/);
  await page.waitForTimeout(2200);

  // 2. Quick demo (9/10) + swap lauki + Plate Intelligence
  await page.getByLabel("Open demo controls").click();
  await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
  await setCaption(page, CAPTIONS[2].text);
  await page.waitForTimeout(1600);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Lauki sabzi/i }).first());
  await page.waitForTimeout(2400);
  // Save clean tray + receipt hero screenshot without captions
  await page.evaluate(() => {
    const b = document.getElementById("katori-cap-bar");
    const c = document.getElementById("katori-cursor");
    if (b) b.style.display = "none";
    if (c) c.style.display = "none";
  });
  await page.screenshot({ path: path.join(OUT_DIR, "katori-tray-and-receipt.png"), fullPage: false });
  await page.evaluate(() => {
    const b = document.getElementById("katori-cap-bar");
    const c = document.getElementById("katori-cursor");
    if (b) b.style.display = "block";
    if (c) c.style.display = "block";
  });
  await page.evaluate(() => window.scrollBy({ top: 560, behavior: "smooth" }));
  await page.waitForTimeout(2400);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));

  // 3. Reverse Marketplace craving -> offers
  await page.goto(`${BASE_URL}/marketplace`, { waitUntil: "networkidle" });
  await setCaption(page, CAPTIONS[3].text);
  await page.waitForTimeout(2400);
  await moveCursorAndClick(page, page.getByRole("tab", { name: /Partner demand screen/i }));
  await page.waitForTimeout(2800);

  // 4. Back to /demo -> Reserve #10 -> Cutoff
  await page.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
  await setCaption(page, CAPTIONS[4].text);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Lauki sabzi/i }).first());
  await page.waitForTimeout(900);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Review ₹49 side/i }).first());
  await page.waitForTimeout(1100);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Reserve for ₹49 · Demo/i }));
  await page.waitForTimeout(3000);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Advance to cutoff/i }));
  const code = ((await page.locator(".pickup-code-value").textContent()) || "").trim();
  await page.waitForTimeout(2200);

  // 5. Partner ticket -> Pack -> Pickup A -> Redeem
  await setCaption(page, CAPTIONS[5].text);
  await moveCursorAndClick(page, page.getByRole("tab", { name: /Partner ticket/i }).first());
  await page.waitForTimeout(2400);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Mark sealed batch packed/i }));
  await page.waitForTimeout(1600);
  await moveCursorAndClick(page, page.getByRole("tab", { name: /Pickup counter/i }).first());
  await page.waitForTimeout(1400);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Mark arrived at Pickup A · Proposed/i }));
  await page.waitForTimeout(1400);
  await page.getByLabel(/One-time code/i).fill(code);
  await moveCursorAndClick(page, page.getByRole("button", { name: /Confirm one handoff/i }));
  await page.waitForTimeout(2800);

  // 6. Campus Pulse & experimental Demand Radar
  await page.goto(`${BASE_URL}/pulse`, { waitUntil: "networkidle" });
  await setCaption(page, CAPTIONS[6].text);
  await page.waitForTimeout(4500);

  const videoPath = await page.video()?.path();
  await context.close();
  await browser.close();

  const destWebm = path.join(OUT_DIR, "katori-walkthrough.webm");
  if (videoPath && fs.existsSync(videoPath)) {
    fs.copyFileSync(videoPath, destWebm);
  }
  fs.rmSync(VIDEO_TMP_DIR, { recursive: true, force: true });

  const srt = CAPTIONS.map(
    (c, i) => `${i + 1}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text}\n`
  ).join("\n");
  fs.writeFileSync(path.join(OUT_DIR, "katori-walkthrough.srt"), srt, "utf8");

  console.log(`Saved walkthrough WebM: ${destWebm}`);
  console.log(`Saved captions SRT: ${path.join(OUT_DIR, "katori-walkthrough.srt")}`);
}

main().catch((err) => {
  console.error("Walkthrough recording failed:", err);
  process.exit(1);
});
