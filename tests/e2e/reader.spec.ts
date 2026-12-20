import { expect, test, type Page } from "@playwright/test";
import { GHAZAL, ip, SHOP, sql, TEA } from "./helpers";

const fontSize = (page: Page) => page.locator(".prose").evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
const openSettings = (page: Page) => page.getByRole("button", { name: "Reading settings" }).click();

test.beforeEach(async ({ context }) => context.setExtraHTTPHeaders(ip()));

test("the language toggle swaps text and direction, keeping settings and place", async ({ page }) => {
  await page.goto(`/ur/articles/${TEA}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("شام کی چائے اور پرانی کتابیں");
  expect(await page.locator(".prose").evaluate((e) => getComputedStyle(e).fontFamily)).toContain("Nastal");
  // The name alone is not enough: the file with the everyday Urdu letters must be the one the browser picks.
  for (const weight of [400, 700]) expect(await page.evaluate((w) => document.fonts.load(`${w} 20px "Noto Nastaliq Urdu"`, "\u0627\u0631\u062f\u0648").then((f) => f.length), weight)).toBe(1);
  await page.evaluate(() => localStorage.setItem("reader-settings", JSON.stringify({ theme: "dark" })));
  await page.reload();
  await page.locator('[data-block="5"]').evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 96));
  let apiCalls = 0;
  page.on("request", (r) => r.url().includes("/api/translate") && apiCalls++);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(`/en/articles/${TEA}`);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Evening Tea and Old Books");
  await expect.poll(() => page.locator('[data-block="5"]').evaluate((e) => Math.abs(e.getBoundingClientRect().top - 96))).toBeLessThan(60);
  expect(apiCalls).toBe(0);
});

test("switching language back and forth is safe where scrollTo returns a promise", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // Newer versions of Chrome do this.
  await page.addInitScript(() => {
    const real = window.scrollTo.bind(window) as (...a: unknown[]) => void;
    window.scrollTo = ((...a: unknown[]) => (real(...a), Promise.resolve())) as typeof window.scrollTo;
  });
  await page.goto(`/ur/articles/${TEA}`);
  for (const [name, title] of [["English", "Evening Tea and Old Books"], ["اردو", "شام کی چائے اور پرانی کتابیں"], ["English", "Evening Tea and Old Books"]] as const) {
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
  expect(errors).toEqual([]);
});

test("Urdu mirrors the layout", async ({ page }) => {
  const railIsRight = async () => {
    const [rail, text] = await Promise.all([page.locator(".rail-end").boundingBox(), page.locator(".prose").boundingBox()]);
    return rail!.x > text!.x;
  };
  await page.goto(`/en/articles/${TEA}`);
  expect(await railIsRight()).toBe(true);
  await page.goto(`/ur/articles/${TEA}`);
  expect(await railIsRight()).toBe(false);
});

test("machine translations say so; originals and reviewed ones do not", async ({ page }) => {
  await page.goto(`/ur/articles/${SHOP}`);
  await expect(page.getByTestId("machine-notice")).toContainText("مشینی ترجمہ");
  await page.goto(`/en/articles/${SHOP}`);
  await expect(page.getByTestId("machine-notice")).toHaveCount(0);
  await page.goto(`/ur/articles/${GHAZAL}`);
  await expect(page.getByTestId("machine-notice")).toHaveCount(0);
});

test("a missing translation is made on request and stored", async ({ page }) => {
  await sql(`insert into articles (slug, original_lang, title_en, body_en, status, published_at) values ('no-urdu-yet','en','Only English','<p>First line.</p><p>Second line.</p>','published', now() - interval '30 days') on conflict do nothing`);
  await page.goto("/ur/articles/no-urdu-yet");
  await expect(page.locator(".prose")).toContainText("Translated: First line.", { timeout: 20_000 });
  await expect(page.getByTestId("machine-notice")).toBeVisible();
  const [row] = await sql<{ body_ur: string; translation_status: string }>("select body_ur, translation_status from articles where slug='no-urdu-yet'");
  expect(row!.translation_status).toBe("machine");
  expect(row!.body_ur).toContain("Second line.");
});

test("font size slider, buttons and shortcut change the text and survive a reload", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  expect(await fontSize(page)).toBe(19);
  await openSettings(page);
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  expect(await fontSize(page)).toBe(40);
  await page.keyboard.press("Home");
  expect(await fontSize(page)).toBe(14);
  await page.getByRole("button", { name: "Make text larger" }).click();
  expect(await fontSize(page)).toBe(15);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+ArrowUp");
  expect(await fontSize(page)).toBe(16);
  await page.reload();
  expect(await fontSize(page)).toBe(16);
});

test("font size also changes the home page, in both languages", async ({ page }) => {
  for (const [path, size] of [["/en", 19], ["/ur", 22]] as const) {
    await page.goto(path);
    await page.evaluate(() => localStorage.removeItem("reader-settings"));
    await page.reload();
    const px = (s: string) => page.locator(s).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
    const parts = ["main article h3", "main article h3 + p", "main nav a"];
    const before = await Promise.all(parts.map(px));
    const menu = await px("header .title");
    await page.locator("header button[aria-haspopup=dialog]").click();
    await page.getByRole("slider").focus();
    await page.keyboard.press("End");
    for (const [i, s] of parts.entries()) expect(await px(s)).toBeCloseTo((before[i]! * 40) / size, 0);
    expect(await px("header .title")).toBe(menu);
    await page.keyboard.press("Home");
    for (const [i, s] of parts.entries()) expect(await px(s)).toBeLessThan(before[i]!);
  }
});

test("every reading setting applies, persists before first paint, and resets", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  await openSettings(page);
  const choose = (group: string, option: string) => page.getByRole("group", { name: group }).getByText(option, { exact: true }).click();
  const css = (p: string) => page.locator(".prose").evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
  const widthBefore = (await page.locator(".prose").boundingBox())!.width;
  await choose("Theme", "Yellow on black");
  await choose("Font", "OpenDyslexic");
  await choose("Line height", "Extra");
  await choose("Letter and word spacing", "Wider");
  await choose("Reading width", "Narrow");
  await choose("Text alignment", "Justify");
  for (const s of ["Reading ruler", "Underline links", "Large cursor", "Reduce motion"]) await page.getByRole("switch", { name: s }).click();
  const check = async () => {
    expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe("rgb(255, 255, 0)");
    expect(await css("font-family")).toContain("OpenDyslexic");
    expect(parseFloat(await css("line-height"))).toBeCloseTo(19 * 2.4, 0);
    expect(parseFloat(await css("letter-spacing"))).toBeGreaterThan(1);
    expect((await page.locator(".prose").boundingBox())!.width).not.toBe(widthBefore);
    expect(await page.locator(".prose p").first().evaluate((e) => getComputedStyle(e).textAlign)).toBe("justify");
    await expect(page.getByTestId("ruler")).toBeVisible();
    expect(await page.evaluate(() => ["underline", "cursor", "motion"].map((k) => document.documentElement.dataset[k]))).toEqual(["on", "on", "on"]);
  };
  await check();
  // The saved theme must be in place when the body first exists, or the page would flash.
  await page.addInitScript(() => {
    new MutationObserver((_m, o) => {
      if (!document.body) return;
      (window as unknown as { early?: string }).early = document.documentElement.dataset.theme;
      o.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { early?: string }).early)).toBe("hc-yellow");
  await check();
  await openSettings(page);
  await page.getByRole("button", { name: "Restore defaults" }).click();
  expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe("rgb(23, 33, 58)");
  await expect(page.getByTestId("ruler")).toHaveCount(0);
});

test("focus mode hides everything but the article, and Escape leaves it", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  await openSettings(page);
  await page.getByRole("switch", { name: "Focus mode" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".site-header")).toBeHidden();
  await expect(page.locator(".rail-end")).toBeHidden();
  await expect(page.locator(".block[data-current]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".site-header")).toBeVisible();
});

test("saving an article lists it on the home page", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.goto("/en");
  await expect(page.getByRole("region", { name: "Saved on this device" }).getByRole("link")).toHaveText("Evening Tea and Old Books");
});

test("search finds Urdu and English, including Arabic letter forms", async ({ page }) => {
  for (const [q, lang, title] of [["bookshop", "en", "The Last Bookshop on the Canal"], ["چائے", "ur", "شام کی چائے اور پرانی کتابیں"], ["كتابيں", "ur", "شام کی چائے اور پرانی کتابیں"]] as const) {
    await page.goto(`/${lang}/search?q=${encodeURIComponent(q)}`);
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  }
  await page.goto("/en/search?q=zzzznothing");
  await expect(page.getByRole("status")).toContainText("Nothing matched");
  expect((await page.goto(`/en/search?q=${encodeURIComponent(`"'\\ & | ! <script>`)}`))!.status()).toBe(200);
});

test("feeds, sitemap, social images and structured data", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const l of ["ur", "en"]) expect(sitemap).toContain(`/${l}/articles/${TEA}`);
  expect(sitemap).toContain('hreflang="ur-PK"');
  expect(await (await request.get("/ur/rss.xml")).text()).toContain("شام کی چائے");
  expect(await (await request.get("/en/rss.xml")).text()).not.toContain("شام کی چائے");
  expect(await (await request.get("/rss.xml")).text()).toContain("Evening Tea");
  expect(await (await request.get("/ads.txt")).text()).toBe("google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n");
  await page.goto(`/ur/articles/${TEA}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `http://localhost:3100/ur/articles/${TEA}`);
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute("href", `http://localhost:3100/en/articles/${TEA}`);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!) as { "@graph": { "@type": string }[] };
  expect(ld["@graph"].map((g) => g["@type"])).toEqual(["Article", "BreadcrumbList"]);
  const og = await request.get((await page.locator('meta[property="og:image"]').getAttribute("content"))!);
  expect(og.headers()["content-type"]).toBe("image/png");
  const fonts = await page.locator('link[rel="preload"][as="font"]').evaluateAll((l) => l.map((x) => x.getAttribute("href")));
  expect(fonts).toHaveLength(1);
  expect(fonts[0]).toMatch(/Nast/);
});

test("a view counts once per session, and the hourly job stores it", async ({ browser, request }) => {
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36", extraHTTPHeaders: ip() });
  const page = await ctx.newPage();
  const posted = page.waitForResponse((r) => r.url().includes("/api/views/"));
  await page.goto(`/en/articles/${GHAZAL}`);
  expect((await posted).status()).toBe(204);
  let more = 0;
  page.on("request", (r) => r.url().includes("/api/views/") && more++);
  await page.reload({ waitUntil: "networkidle" });
  expect(more).toBe(0);
  expect((await request.get("/api/cron/sync-views", { headers: { authorization: "Bearer e2e-cron" } })).ok()).toBe(true);
  const [row] = await sql<{ view_count: number }>("select view_count from articles where slug=$1", [GHAZAL]);
  expect(row!.view_count).toBeGreaterThanOrEqual(1); // other tests open this article too
  await ctx.close();
});
