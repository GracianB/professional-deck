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
      const action = i === 7 ? "Generate day report" : "Record decision and continue";
      await page.getByRole("button", { name: new RegExp(action) }).click();
    }
    await expect(page.getByText("End-of-day executive brief")).toBeVisible();
    await expect(page.locator(".journey-output").last()).toContainText("SYNTHETIC DEMONSTRATION");
    await expect(page.locator(".journey-output").last()).toContainText("external message sent: No");
  });

  test("keeps outreach draft-only and exposes the twelve shared modules", async ({ page }) => {
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(12);
    await page.getByRole("button", { name: /Outreach Studio/ }).click();
    await page.getByRole("button", { name: "Generate editable draft" }).click();
    await expect(page.locator("#ecosystemDraft")).toContainText("Nothing has been sent");
    await expect(page.getByRole("button", { name: /Send/ })).toHaveCount(0);
  });
});
