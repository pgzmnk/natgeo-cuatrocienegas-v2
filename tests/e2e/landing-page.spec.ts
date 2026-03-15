import { test, expect } from "@playwright/test";

const LANDING_URL = "/en";

test.describe("Landing page — Desktop", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("all sections render", async ({ page }) => {
    await page.goto(LANDING_URL);
    await page.waitForLoadState("networkidle");

    // At least one slice section should be present in the DOM
    const sections = page.locator("[data-slice-type]");
    await expect(sections.first()).toBeVisible();
    expect(await sections.count()).toBeGreaterThan(0);
  });

  test("scroll does not crash", async ({ page }) => {
    await page.goto(LANDING_URL);
    await page.waitForLoadState("networkidle");

    // Scroll via Lenis if available, fall back to native scroll
    await page.evaluate(async () => {
      const lenis = (window as unknown as { lenis?: { scrollTo: (target: number, opts?: object) => void } }).lenis;
      if (lenis) {
        await new Promise<void>((resolve) => {
          lenis.scrollTo(document.body.scrollHeight, {
            onComplete: () => resolve(),
          });
          // Safety timeout
          setTimeout(resolve, 5000);
        });
      } else {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    });

    // Page should still be alive and not blank
    const body = page.locator("body");
    await expect(body).toBeVisible();
  });

  test("ScrollTrigger animations fire (GSAP defined)", async ({ page }) => {
    await page.goto(LANDING_URL);
    await page.waitForLoadState("networkidle");

    const gsapDefined = await page.evaluate(() => {
      return typeof (window as unknown as { gsap?: unknown }).gsap !== "undefined";
    });
    expect(gsapDefined).toBe(true);
  });
});

test.describe("Landing page — Mobile", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("all sections render", async ({ page }) => {
    await page.goto(LANDING_URL);
    await page.waitForLoadState("networkidle");

    const sections = page.locator("[data-slice-type]");
    await expect(sections.first()).toBeVisible();
    expect(await sections.count()).toBeGreaterThan(0);
  });

  test("scroll does not crash", async ({ page }) => {
    await page.goto(LANDING_URL);
    await page.waitForLoadState("networkidle");

    await page.evaluate(async () => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      await new Promise((resolve) => setTimeout(resolve, 2000));
    });

    const body = page.locator("body");
    await expect(body).toBeVisible();
  });
});
