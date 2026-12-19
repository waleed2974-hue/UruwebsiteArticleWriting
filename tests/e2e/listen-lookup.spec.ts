import { expect, test, type Page } from "@playwright/test";
import { ip, sql, TEA } from "./helpers";

test.beforeEach(async ({ context }) => context.setExtraHTTPHeaders(ip()));

// Headless browsers have no voices, so a small fake stands in for the speech engine.
const fakeSpeech = (lang: string | null) => `(() => {
  const spoken = (window.spoken = []);
  const voices = ${lang ? `[{ name: "Fake one", voiceURI: "one", lang: "${lang}", localService: true }, { name: "Fake two", voiceURI: "two", lang: "${lang}", localService: true }]` : "[]"};
  let active = null;
  const synth = Object.assign(new EventTarget(), { getVoices: () => voices, pause() {}, resume() {}, cancel() { active = null; }, speak(u) { active = u; spoken.push({ text: u.text, rate: u.rate, voice: u.voice && u.voice.voiceURI }); } });
  window.finish = () => { const u = active; active = null; u.onend && u.onend({}); };
  window.boundary = (i, n) => active.onboundary({ name: "word", charIndex: i, charLength: n });
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
})()`;
type W = { spoken: { text: string; rate: number; voice: string }[]; finish: () => void; boundary: (i: number, n: number) => void };
const spoken = (page: Page) => page.evaluate(() => (window as unknown as W).spoken);

test("listening reads paragraph by paragraph, with highlight, speed, voice and resume", async ({ page }) => {
  await page.addInitScript(fakeSpeech("en-GB"));
  await page.goto(`/en/articles/${TEA}`);
  await page.getByRole("button", { name: "Listen" }).click();
  const player = page.getByTestId("player");
  await expect(player.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.locator('[data-block="0"][data-reading]')).toBeVisible();
  const text0 = await page.locator('[data-block="0"] .block-content').textContent();
  expect((await spoken(page))[0]!.text).toBe(text0);

  await page.evaluate(() => (window as unknown as W).boundary(3, 6));
  expect(await page.evaluate(() => [...(CSS.highlights.get("spoken") as unknown as Set<Range>)].map((r) => r.toString()))).toEqual(["Sunday"]);
  await player.getByRole("button", { name: "Pause" }).click();
  await player.getByRole("button", { name: "Play", exact: true }).click();
  expect((await spoken(page)).at(-1)!.text).toBe(text0!.slice(3));

  await page.evaluate(() => (window as unknown as W).finish());
  await expect(page.locator('[data-block="1"][data-reading]')).toBeVisible();
  await player.getByLabel("Speed").selectOption("1.5");
  await player.getByLabel("Voice").selectOption("two");
  expect((await spoken(page)).at(-1)).toMatchObject({ rate: 1.5, voice: "two" });

  await player.getByRole("button", { name: "Next paragraph" }).click();
  await expect(page.locator('[data-block="2"][data-reading]')).toBeVisible();
  await player.getByRole("button", { name: "Previous paragraph" }).click();
  await expect(page.locator('[data-block="1"][data-reading]')).toBeVisible();
  await page.getByRole("button", { name: "Read from paragraph 5" }).click();
  await expect(page.locator('[data-block="4"][data-reading]')).toBeVisible();
  await player.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator("[data-reading]")).toHaveCount(0);
});

test("with no Urdu voice the player says so and offers English", async ({ page }) => {
  await page.addInitScript(fakeSpeech(null));
  await page.goto(`/ur/articles/${TEA}`);
  await page.getByRole("button", { name: "سنیں", exact: true }).click();
  const player = page.getByTestId("player");
  await expect(player).toContainText("اردو آواز موجود نہیں");
  await player.getByRole("link", { name: "انگریزی میں جائیں" }).click();
  await expect(page).toHaveURL(`/en/articles/${TEA}`);
});

const wordPoint = (page: Page, block: number, word: string) =>
  page.locator(`[data-block="${block}"] .block-content`).evaluate((el, w) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = n.textContent!.indexOf(w);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + w.length);
      const b = r.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }
    throw new Error("word not found");
  }, word);

test("hovering a word shows its meaning, and the result is not fetched twice", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  await page.locator('[data-block="0"]').evaluate((e) => e.scrollIntoView({ block: "center" }));
  let calls = 0;
  page.on("request", (r) => r.url().includes("/api/dictionary") && calls++);
  const hover = async () => {
    const p = await wordPoint(page, 0, "market");
    await page.mouse.move(p.x - 1, p.y);
    await page.mouse.move(p.x, p.y);
  };
  await hover();
  const pop = page.getByTestId("word-popover");
  await expect(pop).toContainText("Mock definition");
  await expect(pop).toContainText("ترجمہ");
  const link = pop.getByRole("link", { name: /Search on Google/ });
  await expect(link).toHaveAttribute("href", "https://www.google.com/search?q=define%20market");
  await expect(link).toHaveAttribute("target", "_blank");
  await page.mouse.move(5, 5);
  await expect(pop).toHaveCount(0);
  await hover();
  await expect(pop).toContainText("Mock definition");
  expect(calls).toBe(1);
  expect((await sql("select 1 from word_lookup_cache where word='market'")).length).toBe(1);
});

test("word meanings: keyboard, Urdu, AI fallback, and the off switch", async ({ page }) => {
  await sql(`insert into articles (slug, original_lang, title_en, body_en, title_ur, body_ur, status, published_at) values ('rare-words','en','Rare','<p>An unfindable thing.</p>','نایاب','<p>ایک کتاب ہے۔</p>','published', now() - interval '40 days') on conflict do nothing`);
  const pop = page.getByTestId("word-popover");
  const select = (word: string) => page.locator('[data-block="0"] p').evaluate((p, w) => {
    const n = p.firstChild!;
    const i = n.textContent!.indexOf(w);
    getSelection()!.setBaseAndExtent(n, i, n, i + w.length);
  }, word);
  await page.goto("/en/articles/rare-words");
  await expect(page.getByRole("button", { name: "Word meanings" })).toHaveAttribute("aria-pressed", "true");
  await select("unfindable");
  await page.keyboard.press("d");
  await expect(pop).toContainText("Mock explanation");
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);

  await page.goto("/ur/articles/rare-words");
  const toggle = page.getByRole("button", { name: "الفاظ کے معنی" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await select("کتاب");
  await page.keyboard.press("d");
  await expect(pop).toContainText("mock Urdu definition");
  await expect(pop.getByRole("link")).toHaveAttribute("href", `https://www.google.com/search?q=${encodeURIComponent("کتاب معنی")}`);
  await page.keyboard.press("Escape");

  await toggle.click();
  await select("کتاب");
  await page.keyboard.press("d");
  await page.waitForTimeout(300);
  await expect(pop).toHaveCount(0);
});

test("on a touch screen, word meanings start off and work by tap once on", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, extraHTTPHeaders: ip() });
  const page = await ctx.newPage();
  await page.goto(`/en/articles/${TEA}`);
  const toggle = page.getByRole("button", { name: "Word meanings" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.tap();
  await page.locator('[data-block="0"]').evaluate((e) => e.scrollIntoView({ block: "center" }));
  const p = await wordPoint(page, 0, "pavement");
  await page.touchscreen.tap(p.x, p.y);
  await expect(page.getByTestId("word-popover")).toContainText("Mock definition");
  await ctx.close();
});
