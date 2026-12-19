import { expect, test } from "@playwright/test";
import { OWNER, TEA } from "./helpers";

const FORBIDDEN = /admin|dashboard|log[\s-]?in\b|backstage/i;

for (const path of ["/", "/en", `/ur/articles/${TEA}`, `/en/articles/${TEA}`, "/en/search?q=tea", "/en/category/poetry", "/ur/about", "/en/contact", "/en/privacy", "/en/terms", "/en/nothing-here", "/robots.txt", "/sitemap.xml", "/rss.xml"])
  test(`no private words in HTML or scripts: ${path}`, async ({ page, request }) => {
    const res = await request.get(path);
    const html = await res.text();
    expect(html.match(FORBIDDEN)?.[0]).toBeUndefined();
    const scripts = new Set([...html.matchAll(/\/_next\/static\/[^"'\\ )]+\.(?:js|css)/g)].map((m) => m[0]));
    if (html.startsWith("<!DOCTYPE html")) {
      page.on("request", (r) => r.url().includes("/_next/static/") && scripts.add(new URL(r.url()).pathname));
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(scripts.size).toBeGreaterThan(3);
    }
    for (const s of scripts) {
      const hit = FORBIDDEN.exec(await (await request.get(s)).text());
      expect(hit && `${s}: ${hit.input.slice(Math.max(0, hit.index - 60), hit.index + 60)}`).toBeNull();
    }
  });

test("private paths on the main host answer exactly like paths that do not exist", async ({ request }) => {
  for (const p of ["/admin", "/dashboard", "/backstage", "/backstage/login", "/login", "/settings", "/api/auth/session", "/api/auth/signin", "/(admin)", "/%28admin%29/login", "/nonsense"]) {
    const r = await request.get(p, { maxRedirects: 0 });
    expect(r.status(), p).toBe(404);
  }
});

test("the owner's host sends signed-out visitors to sign in, and is never indexed", async ({ page }) => {
  for (const p of ["/", "/articles", "/settings", "/backstage"]) {
    await page.goto(OWNER + p);
    await expect(page).toHaveURL(`${OWNER}/login`);
  }
  const res = await page.goto(`${OWNER}/login`);
  expect(res!.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  const robots = await page.goto(`${OWNER}/robots.txt`);
  expect(await robots!.text()).toContain("Disallow: /");
});

test("cron and mutation routes refuse strangers", async ({ request }) => {
  expect((await request.get("/api/cron/publish")).status()).toBe(401);
  expect((await request.get("/api/cron/sync-views", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
  for (const p of ["/api/comments", "/api/translate", "/api/explain", "/api/views/00000000-0000-4000-8000-000000000000"]) {
    expect((await request.post(p, { data: {} })).status(), p).toBe(403);
    expect((await request.post(p, { data: {}, headers: { origin: "https://evil.example" } })).status(), p).toBe(403);
  }
});

test("sign-in stops after five wrong passwords", async ({ browser }) => {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "10.99.99.99" } });
  const page = await ctx.newPage();
  await page.goto(`${OWNER}/login`);
  for (let i = 1; i <= 6; i++) {
    await expect(page.locator('input[name="turnstile"]')).not.toHaveValue("", { timeout: 20_000 });
    await page.getByLabel("Email").fill("owner@example.com");
    await page.getByLabel("Password").fill(`wrong-${i}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").first()).toHaveText(i <= 5 ? /wrong/ : /Too many attempts/);
    await page.reload();
  }
  await ctx.close();
});
