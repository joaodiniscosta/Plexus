import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const lease = (rent) => ({
  name: "lease.txt",
  mimeType: "text/plain",
  buffer: Buffer.from(`The rent is ${rent} euros a month, for three years.`),
});
const choose = (page, file) => page.locator("input[type=file]").first().setInputFiles(file);
const says = (page, words) => expect(page.getByRole("heading", { level: 2, name: words, exact: true })).toBeVisible();

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("data-stage", "done", { timeout: 15000 });
});

test.afterEach(({ page }) => expect(page.errors).toEqual([]));

test("a file is registered, found again, and noticed when it changes", async ({ page }) => {
  await choose(page, lease(650));
  await says(page, "Not registered yet");
  await page.getByRole("textbox", { name: /Public note/ }).fill("Lease of the flat");
  await page.getByRole("button", { name: "Register this file" }).click();
  await says(page, "Registered");

  await page.reload();
  await choose(page, lease(650));
  await says(page, "The same file");
  await expect(page.locator(".panel")).toContainText("Lease of the flat");

  await choose(page, lease(560)); // the same name, and two digits the other way round
  await says(page, "Not the same file");
  await expect(page.locator(".panel")).toContainText(/\d+ of the 64 marks are different/);
});

test("changing one character of the text changes the verdict", async ({ page }) => {
  const text = page.getByRole("textbox", { name: "Change this text and watch the disc" });
  await expect(page.locator(".verdict")).toContainText("Same as the rental agreement");
  await text.fill("The rent is 651 euros a month.");
  await expect(page.locator(".verdict")).toContainText("Not the registered text any more");
  await text.fill("The rent is 650 euros a month.");
  await expect(page.locator(".verdict")).toContainText("Same as the rental agreement");
});

test("the certificate opens, and is saved as a file that needs nothing else", async ({ page }) => {
  await page.getByRole("button", { name: "Certificate", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Certificate of registration" });
  await expect(sheet).toBeVisible();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    sheet.getByRole("button", { name: "Save the certificate" }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/^plexus-[0-9a-f]{12}\.html$/);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("the ring turns the page from dark to light", async ({ page }) => {
  const ring = page.getByRole("switch", { name: "Light page" });
  const before = await ring.getAttribute("aria-checked");
  await ring.press("Enter");
  await expect(ring).not.toHaveAttribute("aria-checked", before);
});

for (const colorScheme of ["light", "dark"]) {
  test(`nothing is wider than the screen, and all of it is accessible in the ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-stage", "done", { timeout: 15000 });
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.6) {
        scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 150));
      }
    });
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}
