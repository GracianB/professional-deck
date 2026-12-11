import { test, expect } from "@playwright/test";

test.describe("A Day at Boost connected operating flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ecom-ops-studio.html");
    await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
    await page.getByRole("button", { name: "Boost operating system" }).click();
    await expect(page.getByRole("heading", { name: "One connected customer growth system." })).toBeVisible();
  });

  test("launches directly into the Boost experience with a Bangkok schedule", async ({ page }) => {
    await page.goto("/ecom-ops-studio.html?experience=boost");
    await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
    await expect(page.getByRole("heading", { name: "One connected customer growth system." })).toBeVisible();
    await expect(page.getByText(/CHLOE · BANGKOK \/ ICT/)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(18);
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await expect(page.getByRole("heading", { name: "Find and prioritize an opportunity", level: 2 })).toBeVisible();
    await expect(page.getByText("Scenario schedule shown in Bangkok time · ICT (UTC+7)")).toBeVisible();
    await expect(page.getByRole("button", { name: "Exit A Day at Boost" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-experience", "boost");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("runs connected pricing, creative, account copilot and local knowledge examples", async ({ page }) => {
    await page.getByRole("button", { name: /Pricing Intelligence/ }).click();
    await page.getByLabel("Next commercial question").selectOption("model-promo");
    await page.getByRole("button", { name: "Record research question" }).click();
    await expect(page.getByText(/Model the promotion against contribution/).first()).toBeVisible();

    await page.getByRole("button", { name: /Creative Intelligence/ }).click();
    await page.getByRole("button", { name: /Show it in use/ }).click();
    await page.locator("[data-creative-measure]").fill("Qualified product views and contribution");
    await page.getByRole("button", { name: "Save experiment brief" }).click();
    await expect(page.getByText(/Show it in use · measure/).first()).toBeVisible();

    await page.getByRole("button", { name: /Account Manager Copilot/ }).click();
    await page.getByRole("button", { name: "Prepare review brief" }).click();
    await expect(page.locator(".journey-output")).toContainText("CLIENT REVIEW · Forma Studio");

    await page.getByRole("button", { name: /Knowledge Assistant/ }).click();
    await page.getByLabel("Ask about").selectOption("escalation");
    await page.getByRole("button", { name: "Ask the local guide" }).click();
    await expect(page.getByText(/Acknowledge the issue, name an owner/)).toBeVisible();
  });

  test("explains operating recommendations and links real experience to the first 90 days", async ({ page }) => {
    await page.getByRole("button", { name: /Decision Center/ }).click();
    await expect(page.getByText(/scenario capacity 10 item slots today/)).toBeVisible();
    await expect(page.getByText(/Human approval/).first()).toBeVisible();
    await page.getByRole("button", { name: /What I Could Bring/ }).click();
    await expect(page.getByRole("heading", { name: "What I could bring to Boost" })).toBeVisible();
    await page.getByRole("button", { name: /Explore a practical 30 · 60 · 90 day plan/ }).click();
    await expect(page.getByText(/Days 1–30 · Learn/)).toBeVisible();
  });

  test("converts a synthetic prospect into a completed portfolio account", async ({ page }) => {
    await page.getByRole("button", { name: /Sales Pipeline/ }).click();
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Record next step" }).click();
    await expect(page.getByText("Discovery meeting proposed", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: /Client Conversion/ }).click();
    await page.getByRole("button", { name: "Create simulated client" }).click();
    await page.getByRole("button", { name: /Smart Onboarding/ }).click();
    await page.getByRole("button", { name: "Complete onboarding" }).click();
    await expect(page.getByText("1 completed fictional onboarding record(s)")).toBeVisible();
    await page.getByRole("button", { name: "Client portfolio" }).click();
    await expect(page.getByRole("row", { name: /Juniper Home Home & living/ })).toBeVisible();
  });

  test("runs the eight reproducible A Day at Boost decisions and generates a brief", async ({ page }) => {
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    for (let i = 0; i < 8; i++) {
      if (i === 5) await page.locator("[data-day-draft-reviewed]").check();
      const action = i === 7 ? "Generate day report" : "Record my decision and continue";
      await page.getByRole("button", { name: new RegExp(action) }).click();
    }
    await expect(page.getByText("End-of-day executive brief")).toBeVisible();
    await expect(page.locator(".journey-output").last()).toContainText("SYNTHETIC DEMONSTRATION");
    await expect(page.locator(".journey-output").last()).toContainText("external message sent: No");
    await expect(page.locator(".journey-output").last()).toContainText("ACTIONS PENDING");
    await expect(page.locator(".journey-output").last()).toContainText("Simulated impact");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download executive brief" }).click();
    expect((await downloadPromise).suggestedFilename()).toBe("boost-executive-day-brief.md");
  });

  test("records human choices and applies evidence and automation guardrails", async ({ page }) => {
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await page.locator('[data-day-choice="leadId"]').selectOption("harbor-goods");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.locator('[data-day-choice="accountName"]').selectOption("Alba Skincare");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.locator("[data-day-evidence]").fill("20");
    await page.locator('[data-day-choice="incident"]').selectOption("resolve");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await expect(page.getByRole("alert")).toContainText("hold and gather more evidence");
    await page.locator('[data-day-choice="automation"]').selectOption("reject");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.locator('[data-day-choice="growth"]').selectOption("defend");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await expect(page.getByText(/Review the editable draft/)).toBeVisible();
    await page.locator("[data-day-draft-reviewed]").check();
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.locator('[data-day-choice="pipeline"]').selectOption("nurture");
    await page.getByRole("button", { name: /Record my decision/ }).click();
    await page.getByRole("button", { name: /Generate day report/ }).click();
    const report = page.locator(".journey-output").last();
    await expect(report).toContainText("Harbor Goods");
    await expect(report).toContainText("Rejected in simulation · no external action");
    await expect(report).toContainText("Defend margin · −15% spend scenario");
    await expect(report).not.toContainText("Discovery meeting proposed");
    await expect(report).toContainText("external message sent: No");
  });

  test("keeps outreach draft-only and exposes the eighteen shared modules", async ({ page }) => {
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(18);
    await page.getByRole("button", { name: /Outreach Studio/ }).click();
    await page.getByRole("button", { name: "Generate editable draft" }).click();
    await expect(page.locator("#ecosystemDraft")).toContainText("Nothing has been sent");
    await expect(page.getByRole("button", { name: /Send/ })).toHaveCount(0);
  });
});

test.describe("Boost mobile layout", () => {
  test("keeps navigation and the workday within a 390px viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/ecom-ops-studio.html?experience=boost");
    await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(18);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await expect(page.getByRole("heading", { name: "Find and prioritize an opportunity", level: 2 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
