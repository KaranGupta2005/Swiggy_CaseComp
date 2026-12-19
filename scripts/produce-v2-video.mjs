import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";
import ffmpegPath from "ffmpeg-static";

const ROOT = process.cwd();
const V2_DIR = path.join(ROOT, "FINAL_SUBMISSION_V2");
const VID_DIR = path.join(V2_DIR, "01_Submission");
const EDIT_DIR = path.join(V2_DIR, "02_Editable_Files");
const CHECK_DIR = path.join(V2_DIR, "05_Video_Frames");
const TMP_DIR = path.join(ROOT, "deliverables", "video-v2-tmp");

for (const d of [VID_DIR, EDIT_DIR, CHECK_DIR, TMP_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const BASE_URL = "http://127.0.0.1:3000";

const SCENES = [
  { start: 0, end: 7, title: "01 · THE PROBLEM", text: "You’ve already paid for dinner. What happens when there’s just one bowl you don’t want to eat?" },
  { start: 7, end: 15, title: "02 · MEET KATORI", text: "Meet katori — a calmer way to complete the plate you already have." },
  { start: 15, end: 29, title: "03 · PLATE INTELLIGENCE", text: "Tap what you’d skip. katori pairs diet-safe, budget-capped sides with your rice and rotis." },
  { start: 29, end: 41, title: "04 · MENU RECOGNITION", text: "Scan tonight’s hostel menu — or load the labelled sample — to build an interactive digital thali." },
  { start: 41, end: 53, title: "05 · REVERSE MARKETPLACE", text: "Anonymous cravings gather before kitchens commit, unlocking affordable small-portion offers." },
  { start: 53, end: 67, title: "06 · NINE TO TEN", text: "Review the transparent ₹49 breakdown. The tenth confirmed seat unlocks the consolidated batch." },
  { start: 67, end: 79, title: "07 · FULFILMENT", text: "One sealed kitchen ticket, one counter drop, and one private code per student." },
  { start: 79, end: 86, title: "08 · COMPLETE YOUR PLATE", text: "katori. Complete your plate." }
];

function fmtSrt(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
}

async function waitForUrl(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function waitForImages(page) {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener("load", res, { once: true });
          img.addEventListener("error", res, { once: true });
          setTimeout(res, 5000);
        });
      })
    );
  });
}

async function ensureOverlay(page) {
  await page.evaluate(() => {
    if (!document.getElementById("kv2-cap-wrap")) {
      const wrap = document.createElement("div");
      wrap.id = "kv2-cap-wrap";
      wrap.style.cssText =
        "position:fixed;left:50%;bottom:34px;transform:translateX(-50%);display:flex;align-items:center;gap:16px;" +
        "max-width:1360px;background:rgba(22,22,22,0.88);backdrop-filter:blur(10px);color:#FFFBF6;" +
        "padding:14px 26px;border-radius:999px;z-index:999999;pointer-events:none;" +
        "box-shadow:0 16px 40px rgba(0,0,0,0.28);font-family:'Plus Jakarta Sans',ui-sans-serif,sans-serif;" +
        "transition:opacity 280ms ease;";

      const tag = document.createElement("span");
      tag.id = "kv2-tag";
      tag.style.cssText =
        "background:#F4511E;color:#FFFFFF;font-size:12px;font-weight:800;letter-spacing:0.08em;" +
        "padding:6px 13px;border-radius:999px;white-space:nowrap;flex-shrink:0;";

      const txt = document.createElement("span");
      txt.id = "kv2-text";
      txt.style.cssText = "font-size:20px;font-weight:600;line-height:1.3;white-space:nowrap;";

      wrap.appendChild(tag);
      wrap.appendChild(txt);
      document.body.appendChild(wrap);
    }

    if (!document.getElementById("kv2-cursor")) {
      const dot = document.createElement("div");
      dot.id = "kv2-cursor";
      dot.style.cssText =
        "position:fixed;left:-60px;top:-60px;width:28px;height:28px;border-radius:999px;" +
        "border:3px solid #F4511E;background:rgba(244,81,30,0.2);transform:translate(-50%,-50%);" +
        "z-index:999998;pointer-events:none;transition:left 420ms cubic-bezier(0.22,1,0.36,1),top 420ms cubic-bezier(0.22,1,0.36,1),transform 160ms ease;";
      document.body.appendChild(dot);
    }
  });
}

async function setScene(page, scene) {
  await ensureOverlay(page);
  await page.evaluate(({ title, text }) => {
    const tag = document.getElementById("kv2-tag");
    const txt = document.getElementById("kv2-text");
    const wrap = document.getElementById("kv2-cap-wrap");
    if (tag) tag.textContent = title;
    if (txt) txt.textContent = text;
    if (wrap) wrap.style.opacity = "1";
  }, scene);
}

async function moveCursorTo(page, locator) {
  await ensureOverlay(page);
  const box = await locator.boundingBox();
  if (box) {
    await page.evaluate(({ x, y }) => {
      const c = document.getElementById("kv2-cursor");
      if (c) {
        c.style.left = `${x}px`;
        c.style.top = `${y}px`;
      }
    }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await page.waitForTimeout(480);
  }
}

async function clickSmooth(page, locator) {
  await moveCursorTo(page, locator);
  await locator.click();
}

async function showTitleCard(page, htmlBody) {
  await page.setContent(htmlBody, { waitUntil: "load" });
  await page.waitForTimeout(200);
}

function toDataUri(relPath, mime) {
  const full = path.join(ROOT, relPath);
  return fs.existsSync(full)
    ? `data:${mime};base64,${fs.readFileSync(full).toString("base64")}`
    : "";
}

const fontSans = toDataUri("apps/web/src/app/fonts/PlusJakartaSans.ttf", "font/ttf");
const thaliWebp = toDataUri("apps/web/public/images/thali-round.webp", "image/webp");
const paneerJpg = toDataUri("apps/web/public/images/paneer-masala.jpg", "image/jpeg");
const dalJpg = toDataUri("apps/web/public/images/dal-makhani.jpg", "image/jpeg");
const choleJpg = toDataUri("apps/web/public/images/chole.jpg", "image/jpeg");

const OPENING_CARD_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8" />
<style>
  @font-face { font-family:"Plus Jakarta Sans"; src:url("${fontSans}") format("truetype"); font-weight:200 800; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body {
    width:1920px; height:1080px; overflow:hidden;
    font-family:"Plus Jakarta Sans",sans-serif;
    background: radial-gradient(circle at 22% 18%, rgba(255,246,236,0.82), transparent 52%),
                linear-gradient(155deg,#FFE5D4 0%,#FBD3BA 58%,#F4C09E 100%);
    display:grid; grid-template-columns: 1.05fr 0.95fr; align-items:center; padding: 0 110px;
    color:#161616;
  }
  .eyebrow { font-size:20px; font-weight:800; letter-spacing:0.12em; color:#C83C00; text-transform:uppercase; margin-bottom:20px; animation:up 700ms ease both; }
  h1 { font-size:84px; line-height:1.03; letter-spacing:-0.04em; font-weight:800; animation:up 800ms 120ms ease both; }
  p { margin-top:26px; font-size:30px; line-height:1.38; color:#453126; max-width:680px; animation:up 850ms 240ms ease both; }
  .thali-wrap { display:flex; justify-content:center; align-items:center; position:relative; animation:zoom 1100ms cubic-bezier(0.22,1,0.36,1) both; }
  .thali { width:690px; height:690px; object-fit:contain; filter:drop-shadow(0 40px 58px rgba(128,56,20,0.32)); }
  .pill { position:absolute; left:24%; top:42%; background:#FFFFFF; padding:12px 26px; border-radius:999px; font-size:28px; font-weight:800; box-shadow:0 14px 30px rgba(22,22,22,0.22); }
  .pill span { color:#C83C00; }
  @keyframes up { from { opacity:0; transform:translateY(22px);} to { opacity:1; transform:translateY(0);} }
  @keyframes zoom { from { opacity:0; transform:scale(0.9);} to { opacity:1; transform:scale(1);} }
</style></head>
<body>
  <div>
    <div class="eyebrow">Delhi Technological University · Hostel Dinner</div>
    <h1>Why pay for dinner twice?</h1>
    <p>You already paid for rice, rotis, and dal. When one bowl misses the mark, keep your plate — swap just one side.</p>
  </div>
  <div class="thali-wrap">
    <img class="thali" src="${thaliWebp}" />
    <div class="pill">Lauki <span>✓</span></div>
  </div>
</body></html>`;

const CLOSING_CARD_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8" />
<style>
  @font-face { font-family:"Plus Jakarta Sans"; src:url("${fontSans}") format("truetype"); font-weight:200 800; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body {
    width:1920px; height:1080px; overflow:hidden;
    font-family:"Plus Jakarta Sans",sans-serif;
    background:#161616; color:#FFFBF6;
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:36px;
  }
  .bowls { display:flex; gap:28px; animation:up 800ms ease both; }
  .bowls img { width:260px; height:174px; border-radius:18px; object-fit:cover; box-shadow:0 20px 44px rgba(0,0,0,0.45); }
  .brand { display:flex; align-items:center; gap:20px; animation:up 850ms 120ms ease both; }
  .word { font-size:96px; font-weight:800; letter-spacing:-0.045em; line-height:1; }
  .tag { font-size:40px; font-weight:700; color:#F4511E; letter-spacing:-0.02em; animation:up 900ms 220ms ease both; }
  .foot { font-size:20px; color:#A89C91; margin-top:10px; animation:up 900ms 320ms ease both; }
  @keyframes up { from { opacity:0; transform:translateY(18px);} to { opacity:1; transform:translateY(0);} }
</style></head>
<body>
  <div class="bowls">
    <img src="${paneerJpg}" />
    <img src="${dalJpg}" />
    <img src="${choleJpg}" />
  </div>
  <div class="brand">
    <svg width="86" height="86" viewBox="0 0 32 32" fill="none">
      <path d="M11.5 11.5 C10.3 9.5, 12.7 7.8, 11.5 5.8" stroke="#F4511E" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M16 11 C14.8 8.8, 17.2 7.1, 16 4.8" stroke="#F4511E" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M20.5 11.5 C19.3 9.5, 21.7 7.8, 20.5 5.8" stroke="#F4511E" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M3.5 15.2 H28.5 C28.5 22.8, 23.6 27.6, 16 27.6 C8.4 27.6, 3.5 22.8, 3.5 15.2 Z" fill="#C83C00"/>
    </svg>
    <span class="word">katori</span>
  </div>
  <div class="tag">Complete your plate.</div>
  <div class="foot">Swiggy Food for Thought Challenge 2.0 · Delhi Technological University · Local Prototype Demo</div>
</body></html>`;

async function main() {
  // Start API + production web server inside same process
  const api = spawn(process.execPath, [path.resolve("apps/api/dist/server.js")], {
    stdio: "inherit",
    env: { ...process.env, PORT: "4000", HOST: "127.0.0.1" }
  });
  const web = spawn(
    process.execPath,
    [path.resolve("node_modules/next/dist/bin/next"), "start", "-p", "3000", "-H", "127.0.0.1"],
    { cwd: path.resolve("apps/web"), stdio: "inherit" }
  );

  let browser;
  try {
    const apiOk = await waitForUrl("http://127.0.0.1:4000/api/health", 25000);
    const webOk = await waitForUrl(`${BASE_URL}/demo`, 25000);
    if (!apiOk || !webOk) {
      throw new Error(`Servers failed to start: api=${apiOk}, web=${webOk}`);
    }

    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: TMP_DIR, size: { width: 1920, height: 1080 } }
    });
    const page = await ctx.newPage();

    // SCENE 1 — Cinematic Peach Opening Card (~7s)
    await showTitleCard(page, OPENING_CARD_HTML);
    await page.waitForTimeout(6600);

    // SCENE 2 — The Reveal: Redesigned v2 Split Hero (~8s)
    await page.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
    await page.waitForSelector(".v2-thali-photo", { timeout: 15000 });
    await waitForImages(page);
    await setScene(page, SCENES[1]);
    await page.waitForTimeout(3500);
    // Reset cleanly to fresh 6:44 pm quick demo (9/10)
    await page.getByRole("button", { name: /Open demo controls/i }).click();
    await page.waitForSelector(".drawer-panel", { timeout: 4000 });
    await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
    await page.waitForTimeout(2600);

    // SCENE 3 — Interactive Thali & Plate Intelligence (~14s)
    await setScene(page, SCENES[2]);
    await clickSmooth(page, page.getByRole("button", { name: "Rotis", exact: true }));
    await page.waitForTimeout(1000);
    await clickSmooth(page, page.getByRole("button", { name: "Lauki", exact: true }));
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollBy({ top: 1020, behavior: "smooth" }));
    await page.waitForTimeout(2400);
    await waitForImages(page);
    const whyBtn = page.getByRole("button", { name: "Why this?" }).first();
    if (await whyBtn.isVisible()) {
      await clickSmooth(page, whyBtn);
      await page.waitForTimeout(2800);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    await page.waitForTimeout(1000);

    // SCENE 4 — AI Menu Recognition (/scan) (~12s)
    await page.goto(`${BASE_URL}/scan`, { waitUntil: "networkidle" });
    await waitForImages(page);
    await setScene(page, SCENES[3]);
    await page.waitForTimeout(1800);
    await clickSmooth(page, page.getByRole("button", { name: /Try included sample hostel menu/i }));
    await page.waitForTimeout(3600);
    await clickSmooth(page, page.getByRole("button", { name: /Build interactive thali from Dinner/i }));
    await page.waitForURL(/\/demo/, { timeout: 10000 });
    await waitForImages(page);
    await page.waitForTimeout(2400);

    // SCENE 5 — Reverse Marketplace (/marketplace) (~12s)
    await page.goto(`${BASE_URL}/marketplace`, { waitUntil: "networkidle" });
    await waitForImages(page);
    await setScene(page, SCENES[4]);
    await page.waitForTimeout(3200);
    await clickSmooth(page, page.getByRole("tab", { name: /Partner demand screen/i }));
    await page.waitForTimeout(3200);
    await clickSmooth(page, page.getByRole("tab", { name: /Student view/i }));
    await page.waitForTimeout(2200);

    // SCENE 6 — Nine to Ten Signature Moment (~14s)
    await page.goto(`${BASE_URL}/demo`, { waitUntil: "networkidle" });
    await page.waitForSelector(".v2-thali-photo", { timeout: 15000 });
    await waitForImages(page);
    // Guarantee clean 9/10 open state
    await page.getByRole("button", { name: /Open demo controls/i }).click();
    await page.waitForSelector(".drawer-panel", { timeout: 4000 });
    await page.getByRole("button", { name: /Start fresh isolated run/i }).click();
    await page.waitForTimeout(700);
    await setScene(page, SCENES[5]);
    await page.waitForTimeout(1400);
    await clickSmooth(page, page.getByRole("button", { name: /Review ₹\d+ side/i }).first());
    await page.waitForSelector(".v2-sheet-panel", { timeout: 5000 });
    await page.waitForTimeout(2200);
    await clickSmooth(page, page.getByRole("button", { name: /Reserve for ₹\d+/i }));
    await page.waitForSelector(".v2-bowl-count.confirmed", { timeout: 10000 });
    await page.waitForTimeout(3200);
    await clickSmooth(page, page.getByRole("button", { name: /Advance to cutoff/i }));
    await page.waitForSelector(".v2-code-panel", { timeout: 10000 });
    const pickupCode = ((await page.locator(".v2-code-value").textContent()) || "").trim();
    await page.waitForTimeout(2400);

    // SCENE 7 — Kitchen Ticket & Counter Pickup (~12s)
    await setScene(page, SCENES[6]);
    await clickSmooth(page, page.getByRole("button", { name: /Open kitchen ticket/i }));
    await page.waitForSelector(".kitchen-ticket", { timeout: 5000 });
    await page.waitForTimeout(2400);
    await clickSmooth(page, page.getByRole("button", { name: /Mark sealed batch packed/i }));
    await page.waitForTimeout(1800);
    await page.getByRole("button", { name: /Open demo controls/i }).click();
    await page.waitForSelector(".drawer-panel", { timeout: 4000 });
    await page.getByRole("button", { name: "Delivery", exact: true }).click();
    await page.waitForTimeout(1400);
    const arriveBtn = page.getByRole("button", { name: /Mark arrived at Pickup A/i });
    if (await arriveBtn.isVisible()) {
      await clickSmooth(page, arriveBtn);
      await page.waitForTimeout(1400);
    }
    if (pickupCode) {
      await page.getByLabel(/One-time code/i).fill(pickupCode);
      await clickSmooth(page, page.getByRole("button", { name: /Confirm one handoff/i }));
      await page.waitForTimeout(2600);
    }

    // SCENE 8 — Cinematic Dark Closing Card (~7s)
    await showTitleCard(page, CLOSING_CARD_HTML);
    await page.waitForTimeout(6600);

    const rawWebm = await page.video()?.path();
    await ctx.close();
    await browser.close();
    browser = null;

    if (!rawWebm || !fs.existsSync(rawWebm)) {
      throw new Error("Playwright did not produce a raw WebM recording.");
    }

    const finalMp4 = path.join(VID_DIR, "Katori_AI_Product_Demo_V2.mp4");
    const ff = spawnSync(
      ffmpegPath,
      [
        "-y",
        "-i", rawWebm,
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "21",
        "-pix_fmt", "yuv420p",
        "-r", "30",
        "-movflags", "+faststart",
        "-an",
        finalMp4
      ],
      { stdio: "inherit" }
    );
    if (ff.status !== 0) {
      throw new Error(`ffmpeg failed with status ${ff.status}`);
    }

    // Extract 4 verification key-frames from the final MP4
    for (const [label, ts] of [
      ["frame_01_opening.png", "00:00:03"],
      ["frame_02_hero.png", "00:00:11"],
      ["frame_03_checkout_or_lock.png", "00:00:59"],
      ["frame_04_closing.png", "00:01:22"]
    ]) {
      spawnSync(ffmpegPath, ["-y", "-ss", ts, "-i", finalMp4, "-frames:v", "1", path.join(CHECK_DIR, label)]);
    }

    // Write SRT subtitles + timestamped voiceover script
    const srt = SCENES.map((s, i) => `${i + 1}\n${fmtSrt(s.start)} --> ${fmtSrt(s.end)}\n${s.text}\n`).join("\n");
    fs.writeFileSync(path.join(EDIT_DIR, "Katori_AI_Subtitles_V2.srt"), srt, "utf8");

    const vo = [
      "katori — Cinematic Product Demonstration Narration Script (V2)",
      "Institution: Delhi Technological University (DTU · Hostel dinner)",
      "Note: Exported with burned-in captions at 1920x1080 30fps H.264; no synthetic voice track embedded. Record warm Indian-English narration against these timestamps or attach the SRT.",
      "",
      ...SCENES.map((s) => `[${String(s.start).padStart(2, "0")}–${String(s.end).padStart(2, "0")}s] ${s.title}\n"${s.text}"\n`)
    ].join("\n");
    fs.writeFileSync(path.join(EDIT_DIR, "Katori_AI_Voiceover_V2.txt"), vo, "utf8");

    // Clean temp raw video folder
    fs.rmSync(TMP_DIR, { recursive: true, force: true });

    const sizeMb = (fs.statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`SUCCESS! Exported ${finalMp4} (${sizeMb} MB)`);
  } finally {
    if (browser) await browser.close();
    api.kill("SIGTERM");
    web.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("V2 video production failed:", err);
  process.exit(1);
});
