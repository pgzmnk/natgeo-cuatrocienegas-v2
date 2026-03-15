import { test as base, Page } from "@playwright/test";

/**
 * Extended page fixture with helpers for this project.
 */
export const test = base.extend<{
  desktopPage: Page;
}>({
  desktopPage: async ({ browser }, use) => {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect } from "@playwright/test";

/**
 * Wait for a given number of animation frames.
 */
export async function waitForFrames(page: Page, frames = 3): Promise<void> {
  for (let i = 0; i < frames; i++) {
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    );
  }
}

/**
 * Scroll the page using Lenis if available, falling back to native scrollTo.
 */
export async function smoothScrollTo(
  page: Page,
  target: number
): Promise<void> {
  await page.evaluate((y) => {
    const w = window as unknown as {
      lenis?: { scrollTo: (target: number, opts?: object) => void };
    };
    if (w.lenis) {
      w.lenis.scrollTo(y, { immediate: true });
    } else {
      window.scrollTo({ top: y, behavior: "instant" });
    }
  }, target);
  // Give GSAP ScrollTrigger time to react
  await page.waitForTimeout(300);
}
