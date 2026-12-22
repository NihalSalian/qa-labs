// @ts-check
const { test, expect } = require("@playwright/test");
const path = require("path");
const { pathToFileURL } = require("url");

const APP_URL = pathToFileURL(path.resolve(__dirname, "../index.html")).href;

test.describe("QALab Release Gate E2E", () => {
  test("detects critical defects on buggy build and blocks release (NO-GO)", async ({ page }) => {
    await page.goto(APP_URL);
    await page.getByRole("button", { name: "Run All Tests" }).click();

    await expect(page.locator("#runnerProgressLabel")).toContainText("Done", { timeout: 15000 });
    await page.getByRole("tab", { name: "Overview & Gate" }).click();
    await expect(page.locator("#gateStatus")).toHaveText("NO-GO");
    await expect(page.locator("#bugCountBadge")).not.toHaveText("0");
  });

  test("turns GO FOR RELEASE when switched to patched build v2.4.1", async ({ page }) => {
    await page.goto(APP_URL);
    await page.getByRole("tab", { name: "Live Test Lab" }).click();
    await page.locator("#btnBuildFixed").click();
    await page.locator("#btnRunSuite").click();

    await expect(page.locator("#runnerProgressLabel")).toContainText("12/12 passed", { timeout: 15000 });
    await page.getByRole("tab", { name: "Overview & Gate" }).click();
    await expect(page.locator("#gateStatus")).toHaveText("GO FOR RELEASE");
  });

  test("validates mock API contract schema, SLA, and security headers", async ({ page }) => {
    await page.goto(APP_URL);
    await page.getByRole("tab", { name: "Live Test Lab" }).click();
    await page.locator("#btnBuildFixed").click();
    await page.getByRole("tab", { name: "API Contract Studio" }).click();
    await page.locator("#btnSendApi").click();

    await expect(page.locator("#apiStatusTag")).toContainText("HTTP 200");
    await expect(page.locator("#apiAssertionResults .sb-fail")).toHaveCount(0);
  });
});
