import { expect, test } from "@playwright/test";
import { sql, TEA } from "./helpers";

test.beforeAll(async ({ request }) => {
  const slots = Object.fromEntries(["left-rail", "right-rail", "in-article", "below-article", "mobile-anchor"].map((s, i) => [s, { id: String(1000 + i), on: true }]));
  await sql("insert into settings (key, value) values ('slots', $1) on conflict (key) do update set value = excluded.value", [JSON.stringify(slots)]);
  // Publishing anything refreshes the cached pages, which were built before the slots existed.
  await sql(`insert into articles (slug, original_lang, title_en, body_en, status, publish_at) values ('refresh-' || gen_random_uuid(),'en','Refresh','<p>x</p>','scheduled', now() - interval '60 days')`);
  expect((await request.get("/api/cron/publish", { headers: { authorization: "Bearer e2e-cron" } })).ok()).toBe(true);
});
test.beforeEach(({ context }) => context.route(/googlesyndication|doubleclick|google\.com/, (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" })));

for (const lang of ["ur", "en"])
  test(`slots are placed and labelled, with no layout shift (${lang})`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number };
      w.cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.cls += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(`/${lang}/articles/${TEA}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("ad").filter({ visible: true })).toHaveCount(4);
    await expect(page.getByTestId("ad").first()).toContainText(lang === "ur" ? "اشتہار" : "Advertisement");
    const box = async (s: string) => (await page.locator(s).boundingBox())!;
    const [ads, text, rail] = [await box(".rail-ads"), await box(".prose"), await box(".rail-end")];
    expect(lang === "en" ? ads.x < text.x && text.x < rail.x : ads.x > text.x && text.x > rail.x).toBe(true);
    // Third paragraph, then the ad.
    expect(await page.locator(".prose .ad").evaluate((ad) => ad.previousElementSibling!.getAttribute("data-block"))).toBe("2");
    await page.locator(".ad-below").scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => (window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle?.length)).toBe(4);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1);
  });

test("phones get in-content ads only; focus mode keeps just the in-article ad", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/en/articles/${TEA}`);
  await expect(page.getByTestId("ad").filter({ visible: true })).toHaveCount(2);
  await page.evaluate(() => localStorage.setItem("reader-settings", JSON.stringify({ focus: true })));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(page.getByTestId("ad").filter({ visible: true })).toHaveCount(1);
});
