import { test, expect } from "@playwright/test";

test.describe("A Day at Boost connected operating flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ecom-ops-studio.html");
    await page.getByRole("button", { name: "Boost operating system" }).click();
    await expect(page.getByRole("heading", { name: "One connected customer growth system." })).toBeVisible();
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
    await expect(page.getByText("Juniper Home").first()).toBeVisible();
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
    await expect(page.getByText(/hold and gather more evidence/)).toBeVisible();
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

  test("keeps outreach draft-only and exposes the twelve shared modules", async ({ page }) => {
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(12);
    await page.getByRole("button", { name: /Outreach Studio/ }).click();
    await page.getByRole("button", { name: "Generate editable draft" }).click();
    await expect(page.locator("#ecosystemDraft")).toContainText("Nothing has been sent");
    await expect(page.getByRole("button", { name: /Send/ })).toHaveCount(0);
  });
});
