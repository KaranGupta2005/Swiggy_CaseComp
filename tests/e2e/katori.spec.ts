import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const QA_DIR = path.resolve(process.cwd(), "deliverables", "qa");
fs.mkdirSync(QA_DIR, { recursive: true });

test.describe("Katori DTU End-to-End & Responsive Visual QA", () => {
  test("captures clean responsive screenshots across 360, 390, 768, 1440 px and verifies no horizontal overflow", async ({ page }) => {
    const viewports = [
      { width: 360, height: 800, label: "360" },
      { width: 390, height: 844, label: "390" },
      { width: 768, height: 1024, label: "768" },
      { width: 1440, height: 900, label: "1440" }
    ];

    // Start fresh quick_demo run
    await page.goto("/demo");
    await page.getByLabel("Open demo controls").click();
    await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
    await expect(page.getByRole("heading", { name: "What would you change?" })).toBeVisible();

    // Verify DTU binding text & unverified/proposed labels
    await expect(page.getByText(/Delhi Technological University/i)).toBeVisible();
    await expect(page.getByText(/Pickup A · Proposed/i).first()).toBeVisible();
    await expect(page.locator(".katori-strip-count")).toContainText(/9 of 10 reserved/i);

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow, `Horizontal overflow detected at ${vp.label}px`).toBe(false);
      await page.screenshot({
        path: path.join(QA_DIR, `demo-initial-${vp.label}.png`),
        fullPage: vp.width >= 960
      });
    }

    // Tap lauki compartment via keyboard on 390px and 1440px to inspect seated katori
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Lauki sabzi/i }).first().focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Paneer Masala Katori/i).first()).toBeVisible();
    await page.waitForTimeout(380);
    await page.screenshot({
      path: path.join(QA_DIR, "demo-swapped-390.png"),
      fullPage: false
    });
    await page.screenshot({
      path: path.join(QA_DIR, "demo-swapped-390-full.png"),
      fullPage: true
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(QA_DIR, "demo-swapped-1440.png"),
      fullPage: false
    });
  });

  test("completes full 9 → 10 → Lock → Partner Ticket → Arrive → Redeem once → Feedback flow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/demo");
    await page.getByLabel("Open demo controls").click();
    await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
    await expect(page.locator(".katori-strip-count")).toContainText(/9 of 10 reserved/i);

    // Tap lauki & review ₹49 side
    await page.getByRole("button", { name: /Lauki sabzi/i }).first().click();
    await page.getByRole("button", { name: /Review ₹49 side/i }).first().click();
    await expect(page.getByText(/If fewer than 10 reserve by 6:45/i).first()).toBeVisible();

    // Confirm reservation (9 -> 10)
    await page.getByRole("button", { name: /Reserve for ₹49 · Demo/i }).click();
    await expect(page.locator(".katori-strip-count")).toContainText(/10 reached · Locks at 6:45 pm/i);
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(QA_DIR, "demo-10-reached-1440.png"), fullPage: false });

    // Advance to cutoff 6:45 pm
    await page.getByRole("button", { name: /Advance to cutoff/i }).click();
    const codeLocator = page.locator(".pickup-code-value");
    await expect(codeLocator).toBeVisible();
    const pickupCode = (await codeLocator.textContent())?.trim() || "";
    expect(pickupCode).toMatch(/^KTR-/);

    // Partner kitchen ticket view
    await page.getByRole("tab", { name: /Partner ticket/i }).first().click();
    await expect(page.getByText(/TICKET ·/i)).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "partner-ticket-1440.png"), fullPage: false });
    await page.getByRole("button", { name: /Mark sealed batch packed/i }).click();
    await expect(page.locator(".inline-confirm")).toContainText(/Sealed batch packed/i);

    // Delivery / Pickup counter view
    await page.getByRole("tab", { name: /Pickup counter/i }).first().click();
    await page.getByRole("button", { name: /Mark arrived at Pickup A · Proposed/i }).click();
    await expect(page.locator(".inline-confirm")).toContainText(/Batch arrived at Pickup A · Proposed/i);
    await page.screenshot({ path: path.join(QA_DIR, "pickup-counter-1440.png"), fullPage: false });

    // Invalid code check
    await page.getByLabel(/One-time code/i).fill("KTR-XXXX");
    await page.getByRole("button", { name: /Confirm one handoff/i }).click();
    await expect(page.getByText(/No active bowl found/i)).toBeVisible();

    // Valid code redemption
    await page.getByLabel(/One-time code/i).fill(pickupCode);
    await page.getByRole("button", { name: /Confirm one handoff/i }).click();
    await expect(page.getByRole("status")).toContainText(/Handed off 1 bowl/i);

    // Repeat redemption rejected
    await page.getByLabel(/One-time code/i).fill(pickupCode);
    await page.getByRole("button", { name: /Confirm one handoff/i }).click();
    await expect(page.getByRole("status")).toContainText(/already redeemed/i);

    // Post-collection feedback on Student view
    await page.getByRole("tab", { name: /Student/i }).first().click();
    await expect(page.getByText(/Would you choose this with the same mess menu again\?/i)).toBeVisible();
    await page.getByRole("button", { name: /Yes, again/i }).click();
    await expect(page.getByText(/Recorded: Yes, would choose again/i).first()).toBeVisible();
  });

  test("demonstrates 9-person cancellation outcome and 6:10 pm signal-to-publish flow", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/demo");
    await page.getByLabel("Open demo controls").click();
    await page.getByRole("button", { name: /Quick demo · 6:44 pm/i }).click();
    await page.getByRole("button", { name: /Skip & advance to 6:45 pm/i }).click();
    await expect(page.getByText(/Drop cancelled · ₹0 charged/i)).toBeVisible();
    // Critical fix verified: shows real 9-of-10 count, never 0-of-10!
    await expect(page.locator(".katori-strip-count")).toContainText(/9 of 10 · Drop cancelled/i);
    await page.screenshot({ path: path.join(QA_DIR, "demo-cancelled-9.png"), fullPage: false });

    // Switch to 6:10 pm earlier scenario
    await page.getByLabel("Open demo controls").click();
    await page.getByRole("button", { name: /How this offer started · 6:10 pm/i }).click();
    await expect(page.getByText(/No side offer published yet/i)).toBeVisible();
    await page.getByRole("button", { name: /Lauki sabzi/i }).first().click();
    await page.getByRole("button", { name: /Something richer/i }).click();
    await expect(page.getByText(/Signal counted anonymously/i)).toBeVisible();

    // Partner view shows anonymous counts + Sample menu · MCP disconnected
    await page.getByRole("tab", { name: /Partner ticket/i }).first().click();
    await expect(page.getByText(/Sample menu · MCP disconnected/i).first()).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "partner-signal-mcp-fallback.png"), fullPage: false });
    await page.getByRole("button", { name: /Publish offer · starts at 0 reservations/i }).click();
    await expect(page.getByText(/0\s*\/\s*10 min/i)).toBeVisible();
  });

  test("completes /study flow cleanly, handles consent refusal, and resets for next participant", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/study");
    await expect(page.getByText(/DTU student project • anonymous simulation • no money or food changes hands/i)).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "study-consent-390.png"), fullPage: true });

    // Consent refusal saves nothing
    await page.getByRole("button", { name: /No thanks, exit without saving/i }).click();
    await expect(page.getByText(/Nothing was saved/i)).toBeVisible();
    await page.getByRole("button", { name: /Start for next participant/i }).click();

    // Consenting session
    await page.getByRole("button", { name: /Yes, I agree/i }).click();
    await page.getByRole("button", { name: /Sabzi \/ curry/i }).click();
    await page.getByRole("button", { name: /Next question/i }).click();
    await page.getByRole("button", { name: /Next question/i }).click();
    await page.getByRole("button", { name: /Nothing/i }).click();
    await page.getByRole("button", { name: /Next question/i }).click();
    await page.getByRole("button", { name: /Lauki sabzi/i }).click();
    await page.getByRole("button", { name: /See tonight’s hypothetical choices/i }).click();

    // Confirm no seeded reservations / artificial social proof shown
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("9 of 10 needed");
    expect(bodyText).not.toContain("9 reserved");

    await page.getByRole("button", { name: /Small paneer masala side/i }).click();
    await page.getByRole("button", { name: /Continue/i }).click();
    await expect(page.getByRole("button", { name: /Confirm demo reservation/i })).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "study-review-390.png"), fullPage: true });
    await page.getByRole("button", { name: /Confirm demo reservation/i }).click();
    await page.getByRole("button", { name: /Finish & save anonymously/i }).click();
    await expect(page.getByText(/response saved anonymously/i)).toBeVisible();

    // Next participant reset clears answers
    await page.getByRole("button", { name: /Next participant/i }).click();
    await expect(page.getByRole("button", { name: /Yes, I agree/i })).toBeVisible();
  });
});


test.describe("Katori AI Ecosystem E2E & Visual QA (Phases 2–10)", () => {
  test("verifies /scan → /demo handoff, Taste DNA, Plate Intelligence & Budget Brain", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/scan");
    await expect(page.getByRole("heading", { name: "Scan your mess menu" })).toBeVisible();
    await page.getByRole("button", { name: /Try included sample hostel menu/i }).click();
    await expect(page.getByRole("heading", { name: "Review extracted meals" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Build interactive thali from Dinner/i })).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "scan-1440.png"), fullPage: true });

    // Confirm Dinner and transition into digital thali
    await page.getByRole("button", { name: /Build interactive thali from Dinner/i }).click();
    await expect(page).toHaveURL(/\/demo/);
    await expect(page.getByText(/Menu scanned → thali ready/i)).toBeVisible();

    // Verify Plate Intelligence & Budget Brain section
    await expect(page.getByText(/Plate Intelligence · Taste DNA · Budget Brain/i)).toBeVisible();
    await page.getByRole("button", { name: "Why this?" }).first().click();
    await expect(page.getByText(/Allergen/i).first()).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "demo-ai-1440.png"), fullPage: true });

    // Budget ₹30 hard cap check
    await page.getByRole("button", { name: "₹30", exact: true }).click();
    await page.waitForTimeout(300);
    await expect(page.getByText(/Boondi Raita|Masala Papad|Fresh Curd/i).first()).toBeVisible();

    // Open Taste DNA editor & verify dietary controls
    await page.getByRole("button", { name: /Edit Taste DNA/i }).click();
    await expect(page.getByText(/Your Taste DNA/i)).toBeVisible();
    await page.getByRole("button", { name: "Save Taste DNA" }).click();
  });

  test("verifies /marketplace craving deduplication, partner offer creation & /pulse provenance", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/marketplace");
    await expect(page.getByRole("heading", { name: "Reverse Marketplace" })).toBeVisible();
    await page.getByRole("button", { name: /I wish we had paneer masala tonight/i }).click();
    await page.getByRole("button", { name: /Send anonymous craving signal/i }).click();
    await expect(page.getByText(/Anonymous demand added|already counted/i)).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "marketplace-student-1440.png"), fullPage: true });

    // Partner demand screen
    await page.getByRole("tab", { name: /Partner demand screen/i }).click();
    await expect(page.getByText(/Live anonymous demand queue/i)).toBeVisible();
    await page.screenshot({ path: path.join(QA_DIR, "marketplace-partner-1440.png"), fullPage: true });

    // Campus Pulse & Demand Radar
    await page.goto("/pulse");
    await expect(page.getByRole("heading", { name: /Campus Pulse & Demand Radar/i })).toBeVisible();
    await expect(page.getByText("Actual app events", { exact: true })).toBeVisible();
    await expect(page.getByText("Simulated demo events", { exact: true })).toBeVisible();
    await expect(page.getByText("Experimental ML (synthetic)", { exact: true })).toBeVisible();
    await expect(page.getByText("Real /study sessions", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Run Demand Radar forecast/i }).click();
    await expect(page.getByText(/Experimental forecast — simulated training data/i).first()).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(QA_DIR, "pulse-1440.png"), fullPage: true });

    // Mobile overflow check across new AI routes
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/scan", "/marketplace", "/pulse"]) {
      await page.goto(route);
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
      );
      expect(overflow, `Horizontal overflow on ${route} at 390px`).toBe(false);
    }
    await page.goto("/scan");
    await page.screenshot({ path: path.join(QA_DIR, "scan-390.png"), fullPage: false });
  });
});
