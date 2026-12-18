import { test, expect } from "@playwright/test";
import { calculateUnitEconomics, compareSpendScenarios } from "../../ecom-ops-studio/domain/economics.js";

test("keeps contribution scenarios deterministic and explicit about fixed costs", () => {
  const assumptions = { spend: 25000, revenue: 85500, grossMargin: 0.54, agencyFee: 3500 };
  expect(calculateUnitEconomics(assumptions).contributionBeforeFixedCosts).toBe(17670);
  expect(compareSpendScenarios(assumptions).map((scenario) => scenario.contributionBeforeFixedCosts))
    .toEqual([21420, 17670, 12670]);
});

test.describe("A Day at Boost connected operating flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ecom-ops-studio.html?experience=boost");
    await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
    await expect(page.getByRole("heading", { name: "Good operations feel personal." })).toBeVisible();
    await page.getByRole("button", { name: "Explore freely" }).click();
    await expect(page.getByRole("heading", { name: "One connected customer growth system." })).toBeVisible();
  });

  test("opens with a personal entry and carries the 90-second choices into the business", async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem("boost-experience-state-v1"));
    const externalRequests = [];
    page.on("request", request => { if (!request.url().startsWith("http://127.0.0.1")) externalRequests.push(request.url()); });
    await page.goto("/ecom-ops-studio.html?experience=boost");
    await expect(page.locator("html")).toHaveAttribute("data-app-ready", "true");
    await expect(page.getByRole("heading", { name: "Good operations feel personal." })).toBeVisible();
    await expect(page.locator(".sidebar")).toBeHidden();
    await expect(page.getByRole("heading", { name: "One connected customer growth system." })).toHaveCount(0);
    await page.getByRole("button", { name: "Meet me in 90 seconds" }).click();
    await expect(page.getByRole("heading", { name: "Start with the client." })).toBeVisible();
    await page.locator('[data-quick-choice="response"][value="call"]').check();
    await page.getByRole("button", { name: /Record choice and continue/ }).click();
    await page.locator('[data-quick-choice="growth"][value="defend"]').check();
    await page.getByRole("button", { name: /Record choice and continue/ }).click();
    await page.locator('[data-quick-choice="automation"][value="reject"]').check();
    await page.getByRole("button", { name: /Finish the introduction/ }).click();
    await expect(page.getByText(/Forma Studio · call · \+9 trust/)).toBeVisible();
    await page.getByRole("button", { name: "Try the five-minute workday" }).click();
    await expect(page.getByRole("heading", { name: "Find and prioritize an opportunity", level: 2 })).toBeVisible();
    await expect(page.locator(".day-scoreboard")).toContainText("+€3,750 vs starting model");
    await expect(page.getByText("Bangkok time · ICT (UTC+7) · fictional operating day")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-experience", "boost");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(externalRequests).toEqual([]);
  });

  test("keeps the Bangkok hospitality note optional and independent", async ({ page }) => {
    await page.getByRole("button", { name: "Welcome" }).click();
    await page.getByRole("button", { name: /A small note from Bangkok/ }).click();
    await expect(page.getByText(/One month in Thailand made me more attentive/)).toBeVisible();
    await expect(page.getByText(/remain independent/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Good operations feel personal." })).toBeVisible();
  });

  test("persists only synthetic scenario state across reload and resumes the same decision", async ({ page }) => {
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await page.getByRole("button", { name: /Record the decision and continue/ }).click();
    await expect(page.getByRole("heading", { name: "A client is worried", level: 2 })).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem("boost-experience-state-v1"));
    expect(saved).toContain('"version":1');
    await page.reload();
    await expect(page.getByRole("heading", { name: "A client is worried", level: 2 })).toBeVisible();
    await expect(page.getByText("Client relationship")).toBeVisible();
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
    await expect(page.getByText("Evidence used").first()).toBeVisible();
    await expect(page.getByText("Trade-off \/ risk").first()).toBeVisible();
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
    await page.getByRole("button", { name: "Client book" }).click();
    await expect(page.getByRole("row", { name: /Juniper Home Home & living/ })).toBeVisible();
  });

  test("runs the ten reproducible A Day decisions through conversion, onboarding and the executive brief", async ({ page }) => {
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    for (let i = 0; i < 10; i++) {
      if (i === 1) await page.locator('[data-day-choice="clientResponse"][value="call"]').check();
      if (i === 3) await page.locator('[data-day-choice="automation"][value="approve"]').check();
      if (i === 4) await page.locator('[data-day-choice="growth"]').selectOption("defend");
      if (i === 5) await page.locator("[data-day-draft-reviewed]").check();
      const action = i === 9 ? "Generate the executive brief" : "Record the decision and continue";
      await page.getByRole("button", { name: new RegExp(action) }).click();
    }
    await expect(page.getByText("End-of-day executive brief")).toBeVisible();
    await expect(page.locator(".journey-output").last()).toContainText("SYNTHETIC DEMONSTRATION");
    await expect(page.locator(".journey-output").last()).toContainText("external message sent: No");
    await expect(page.locator(".journey-output").last()).toContainText("ACTIONS PENDING");
    await expect(page.locator(".journey-output").last()).toContainText("Simulated impact");
    await expect(page.locator(".journey-output").last()).toContainText("relationship signal 64 → 83/100");
    await expect(page.locator(".journey-output").last()).toContainText("onboarding");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download executive brief" }).click();
    expect((await downloadPromise).suggestedFilename()).toBe("boost-executive-day-brief.md");
    await page.getByRole("button", { name: "Client book" }).click();
    await expect(page.getByRole("row", { name: /Juniper Home Home & living/ })).toBeVisible();
  });

  test("records human choices and applies evidence and automation guardrails", async ({ page }) => {
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await page.locator('[data-day-choice="leadId"]').selectOption("harbor-goods");
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.locator('[data-day-choice="accountName"]').selectOption("Alba Skincare");
    await page.locator('[data-day-choice="clientResponse"][value="wait"]').check();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.locator("[data-day-evidence]").fill("20");
    await page.locator('[data-day-choice="incident"]').selectOption("resolve");
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await expect(page.getByRole("alert")).toContainText("hold and gather more evidence");
    await page.locator('[data-day-choice="automation"][value="reject"]').check();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.locator('[data-day-choice="growth"]').selectOption("defend");
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await expect(page.getByText(/Review the editable draft/)).toBeVisible();
    await page.locator("[data-day-draft-reviewed]").check();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.locator('[data-day-choice="pipeline"]').selectOption("nurture");
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.getByRole("button", { name: /Record the decision/ }).click();
    await page.getByRole("button", { name: /Generate the executive brief/ }).click();
    const report = page.locator(".journey-output").last();
    await expect(report).toContainText("Harbor Goods");
    await expect(report).toContainText("Rejected in simulation · no external action");
    await expect(report).toContainText("Defend margin · −15% spend scenario");
    await expect(report).toContainText("relationship signal 64 → 57/100 (-7)");
    await expect(report).toContainText("No simulated onboarding start recorded");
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
    await expect(page.getByRole("heading", { name: "Good operations feel personal." })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Explore freely" }).click();
    await expect(page.getByRole("navigation", { name: "Boost operating modules" }).getByRole("button")).toHaveCount(18);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Start A Day at Boost" }).click();
    await expect(page.getByRole("heading", { name: "Find and prioritize an opportunity", level: 2 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });

  test("supports keyboard focus and retains a single meaningful page heading", async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem("boost-experience-state-v1"));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ecom-ops-studio.html?experience=boost");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.locator("body").press("Tab");
    const focusStyle = await page.evaluate(() => ({ tag: document.activeElement.tagName, outline: getComputedStyle(document.activeElement).outlineStyle }));
    expect(["BUTTON", "A"]).toContain(focusStyle.tag);
    expect(focusStyle.outline).not.toBe("none");
  });
});
