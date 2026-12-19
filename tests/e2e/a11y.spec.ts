import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { GHAZAL, TEA } from "./helpers";

const scan = async (page: import("@playwright/test").Page) => {
  const { violations } = await new AxeBuilder({ page }).exclude('[data-testid="turnstile"]').analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
};
const pages = { home: "/", "home en": "/en", "article ur": `/ur/articles/${TEA}`, "article en": `/en/articles/${GHAZAL}`, search: "/en/search?q=tea", category: "/ur/category/stories", about: "/en/about", missing: "/en/nothing-here" };

for (const [name, path] of Object.entries(pages))
  test(`no accessibility violations: ${name}`, async ({ page }) => {
    await page.goto(path);
    expect(await scan(page)).toEqual([]);
  });

for (const theme of ["sepia", "dark", "hc-yellow", "hc-white"])
  test(`no accessibility violations: ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("reader-settings", JSON.stringify({ theme: t })), theme);
    for (const p of ["/", `/en/articles/${TEA}`]) {
      await page.goto(p);
      expect(await scan(page)).toEqual([]);
    }
  });

test("no accessibility violations with the settings panel open", async ({ page }) => {
  await page.goto(`/ur/articles/${TEA}`);
  await page.getByRole("button", { name: "مطالعے کی ترتیبات" }).click();
  await expect(page.getByRole("slider")).toBeVisible();
  expect(await scan(page)).toEqual([]);
});

test("controls are at least 44 by 44 pixels", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/en/articles/${TEA}`);
    const small = await page.locator("button:visible, nav a:visible, [role=toolbar] a:visible, input:visible").evaluateAll((els) =>
      els.filter((e) => e.isConnected).map((e) => ({ r: e.getBoundingClientRect(), s: e.outerHTML.slice(0, 100) })).filter(({ r }) => r.width < 44 || r.height < 44).map(({ r, s }) => `${r.width}x${r.height} ${s}`));
    expect(small).toEqual([]);
  }
});

test("no sideways scrolling on a phone, or at 200% text", async ({ page }) => {
  for (const [width, size] of [[390, 0], [360, 40], [720, 38]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.evaluate((s) => localStorage.setItem("reader-settings", JSON.stringify(s ? { size: s } : {})), size);
    for (const p of ["/", "/en", `/ur/articles/${TEA}`, `/en/articles/${TEA}`]) {
      await page.goto(p);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${p} at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test("keyboard: skip link comes first and one h1 per page", async ({ page }) => {
  await page.goto(`/en/articles/${TEA}`);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  expect(await page.locator("h1").count()).toBe(1);
});
