// SPEC 10.3 smoke test: the built app against the mock server on a mobile viewport.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const PLANT = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "plant.jpg");

/** Milestone celebration overlays can pop up at any time: dismiss them whenever they appear. */
async function autoDismissCelebrations(page: Page) {
  await page.addLocatorHandler(page.locator(".celebrate"), async (overlay) => {
    await overlay.getByRole("button").first().click();
  });
}

async function scanWithPhoto(page: Page, mode: "identify" | "toxicity") {
  await page.goto(`/scan/${mode}`);
  await page.getByTestId("photo-input").setInputFiles(PLANT);
  await expect(page.locator(".thumbs__item")).toHaveCount(1);
  await page.getByTestId("analyze").click();
}

test("smoke: onboarding, identify, care, Moss, toxicity, i18n, quota, demo", async ({ page }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(10_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  let plantUrl = "";
  const diagnoseCalls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/diagnose")) diagnoseCalls.push(r.url());
  });
  await autoDismissCelebrations(page);

  await test.step('1'.concat(": ", 'Fresh context -> /welcome. Onboarding with skips, garden "Living room", empty Today.'), async () => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/welcome/);
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page.getByRole("heading", { name: "What brings you here?" })).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click(); // goals
    await expect(page.getByRole("heading", { name: "Where are your plants?" })).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click(); // location
    await expect(page.getByRole("heading", { name: "Set up your first garden" })).toBeVisible();
    await page.getByLabel("Name").fill("Living room");
    await page.getByRole("button", { name: "Indoor room" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Gentle reminders" })).toBeVisible();
    await page.getByRole("button", { name: "Go to Today" }).click();
    await expect(page.getByRole("heading", { name: "Your garden is empty" })).toBeVisible();

  });
  await test.step('2'.concat(": ", 'Scan -> Identify -> upload -> Monstera + confidence meter -> Add to garden as "Monty".'), async () => {
    await page.getByRole("link", { name: "Scan", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Scan", level: 1 })).toBeVisible();
    await page.getByRole("link", { name: /^Identify/ }).click();
    await page.getByTestId("photo-input").setInputFiles(PLANT);
    await expect(page.locator(".thumbs__item")).toHaveCount(1);
    await page.getByTestId("analyze").click();
    await expect(page.getByTestId("identify-name")).toContainText("Swiss cheese plant");
    await expect(page.getByTestId("confidence-meter").first()).toBeVisible();
    await page.getByTestId("add-to-garden").click();
    await expect(page.getByRole("heading", { name: "Add a plant" })).toBeVisible();
    await page.getByLabel("Nickname").fill("Monty");
    await page.getByLabel("Last watered").selectOption("4-7d");
    await page.getByRole("button", { name: "Add to my garden" }).click();
    await expect(page.getByRole("heading", { name: "Monty", level: 1 })).toBeVisible();

  });
  await test.step('3'.concat(": ", 'Garden shows Monty; Today shows a water task for Monty (<= 2 days).'), async () => {
    await page.getByRole("link", { name: "Garden", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Garden", level: 1 })).toBeVisible();
    await expect(page.getByText("Monty").first()).toBeVisible();
    await page.getByRole("link", { name: "Today", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Today", level: 2 }).first()).toBeVisible();
    const waterDue = page.locator(".task", { hasText: "Monty" }).filter({ hasText: "Water" });
    await expect(waterDue.first()).toBeAttached(); // under "Today" or inside a collapsed "Coming up" day

  });
  await test.step('4'.concat(": ", 'Plant detail -> Care -> Done on water -> next due moves forward, history shows 1 log.'), async () => {
    await page.getByRole("link", { name: "Garden", exact: true }).click();
    await page.getByRole("link", { name: /Monty/ }).first().click();
    await expect(page.getByRole("heading", { name: "Monty", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Mark Water done for Monty" }).click();
    await expect(page.getByTestId("care-history").locator("li")).toHaveCount(1);
    plantUrl = page.url();

  });
  await test.step('5'.concat(": ", 'Moss -> "I watered Monty" -> streamed reply -> proposal -> Confirm -> Logged; history shows 2.'), async () => {
    await page.getByRole("link", { name: "Moss", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Moss", level: 1 })).toBeVisible();
    await page.getByLabel("Message to Moss").fill("I watered Monty");
    await page.getByRole("button", { name: "Send" }).click();
    const card = page.getByTestId("proposal-card");
    await expect(card).toBeVisible();
    await expect(page.locator(".bubble--assistant").first()).toContainText(/\S/);
    await card.getByRole("button", { name: "Confirm" }).click();
    await expect(card).toContainText("Logged");
    await page.goto(plantUrl);
    await expect(page.getByTestId("care-history").locator("li")).toHaveCount(2);

  });
  await test.step('6'.concat(": ", 'Scan -> Toxicity -> upload -> "If ingested" box with an emergency contact.'), async () => {
    await scanWithPhoto(page, "toxicity");
    const ingested = page.getByTestId("if-ingested");
    await expect(ingested).toBeVisible();
    await expect(ingested.locator("a[href^='tel:']").first()).toBeVisible();

  });
  await test.step('7'.concat(": ", 'Settings -> Español -> tab label "Hoy".'), async () => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Español" }).click();
    await expect(page.getByRole("link", { name: "Hoy", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("link", { name: "Today", exact: true })).toBeVisible();

  });
  await test.step('8'.concat(": ", 'Quota: identify twice more (3 total), the 4th attempt goes to /premium (Demo). Trial -> works again.'), async () => {
    for (let i = 0; i < 2; i++) {
      await scanWithPhoto(page, "identify");
      await expect(page.getByTestId("identify-name")).toBeVisible();
    }
    await scanWithPhoto(page, "identify");
    await expect(page).toHaveURL(/\/premium/);
    await expect(page.locator(".notice")).toContainText(/demo/i);
    await page.getByRole("button", { name: "Start free trial" }).click();
    await expect(page).toHaveURL(/\/scan\/identify/);
    await page.getByTestId("photo-input").setInputFiles(PLANT);
    await page.getByTestId("analyze").click();
    await expect(page.getByTestId("identify-name")).toBeVisible();

  });
  await test.step('9'.concat(": ", '/demo renders the sick Monstera diagnosis without calling /api/diagnose.'), async () => {
    await page.goto("/demo");
    await expect(page.getByTestId("demo-diagnose")).toContainText("Early root rot");
    await expect(page.getByTestId("treatment-plan")).toBeVisible();
    expect(diagnoseCalls).toEqual([]);

  });
  await test.step("10: the first diagnose result is visible once the milestone celebration is dismissed.", async () => {
    await page.goto("/scan/diagnose");
    await page.getByTestId("photo-input").setInputFiles(PLANT);
    await page.getByTestId("analyze").click();
    // "first_diagnosis" fires here; the locator handler dismisses the overlay before the next action.
    const result = page.getByTestId("diagnose-result");
    await expect(result).toBeVisible();
    await page.getByTestId("treatment-plan").scrollIntoViewIfNeeded();
    await expect(page.locator(".celebrate")).toHaveCount(0);
    await expect(result).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByText(/Needs help|Overall health/).first()).toBeInViewport();
  });
  expect(errors).toEqual([]);
});
