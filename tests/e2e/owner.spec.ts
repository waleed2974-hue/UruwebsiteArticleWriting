import { expect, test } from "@playwright/test";
import { ip, OWNER, runCron, SHOP, signIn, sql, TEA } from "./helpers";

test("comment: pending, approved in the dashboard, then visible to everyone", async ({ browser }) => {
  const ctx = await browser.newContext({ extraHTTPHeaders: ip() });
  const reader = await ctx.newPage();
  await reader.goto(`/en/articles/${TEA}`);
  const form = reader.getByRole("form", { name: "Write a comment" });
  await form.getByLabel("Name").fill("Sana");
  await form.getByLabel("Comment", { exact: true }).fill("بہت خوب <b>x</b> https://example.com/a");
  await expect(async () => {
    await form.getByRole("button", { name: "Post comment" }).click();
    await expect(reader.getByText("Awaiting approval")).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 25_000 });
  await reader.reload();
  await expect(reader.getByText("Awaiting approval")).toBeVisible();

  const other = await browser.newPage();
  await other.goto(`/en/articles/${TEA}`);
  await expect(other.getByText("بہت خوب")).toHaveCount(0);

  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/comments`);
  const item = owner.getByTestId("queue-item").filter({ hasText: "Sana" });
  await item.getByRole("button", { name: "Approve" }).click();
  await expect(item).toHaveCount(0);

  await other.reload();
  const shown = other.getByTestId("comment").filter({ hasText: "Sana" });
  await expect(shown).toContainText("<b>x</b>");
  await expect(shown.getByRole("link")).toHaveAttribute("rel", "nofollow ugc noopener");
  expect(await shown.locator("p[dir=auto]").evaluate((e) => getComputedStyle(e).direction)).toBe("rtl");
  await shown.getByRole("button", { name: "Translate" }).click();
  await expect(shown).toContainText("Translated");
  await reader.reload();
  await expect(reader.getByText("Awaiting approval")).toHaveCount(0);
  await ctx.close();
});

test("comments: honeypot, missing robot check, and rate limit", async ({ request }) => {
  const [a] = await sql<{ id: string }>("select id from articles where slug=$1", [SHOP]);
  const headers = { origin: "http://localhost:3100", ...ip() };
  const post = (extra: object) => request.post("/api/comments", { headers, data: { articleId: a!.id, name: "Bot", body: "spam", ...extra } });
  expect((await post({ website: "http://spam" })).status()).toBe(201);
  expect((await post({})).status()).toBe(403);
  expect((await post({ name: "x", turnstile: "t" })).status()).toBe(400);
  const codes: number[] = [];
  for (let i = 0; i < 4; i++) codes.push((await post({ turnstile: "XXXX.DUMMY.TOKEN.XXXX", name: "Limit" })).status());
  expect(codes).toEqual([201, 201, 201, 429]);
  expect(await sql("select 1 from comments where name='Bot'")).toHaveLength(0);
  const [row] = await sql<{ ip_hash: string }>("select ip_hash from comments where name='Limit' limit 1");
  expect(row!.ip_hash).toMatch(/^[0-9a-f]{64}$/);
});

test("write, translate, edit, schedule, and publish by cron", async ({ browser, page }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/articles/new`);
  await owner.getByLabel("Title").fill("بارش کی پہلی شام");
  const body = owner.getByRole("textbox", { name: "Urdu article text" });
  expect(await body.evaluate((e) => [getComputedStyle(e).direction, getComputedStyle(e).fontFamily])).toEqual(["rtl", expect.stringContaining("Nastal")]);
  await body.click();
  await owner.keyboard.type("بارش شروع ہوئی۔");
  await expect(owner.getByTestId("preview").locator(".prose")).toContainText("بارش شروع ہوئی");

  await owner.getByRole("button", { name: "Translate now" }).click();
  await expect(owner.getByRole("tab", { name: "English version (machine)" })).toHaveAttribute("data-state", "active");
  await owner.getByLabel("Title").fill("First Evening of Rain");
  await expect(owner.getByRole("tab", { name: "English version (reviewed)" })).toBeVisible();
  await expect(owner.getByLabel("Web address")).toHaveValue("first-evening-of-rain");

  await owner.getByLabel("Cover image address").fill("/covers/tea.webp");
  await owner.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(owner.getByText("Describe the cover image")).toBeVisible();
  await owner.getByLabel(/Cover description/).fill("Tiles");

  await owner.getByLabel(/Publish time/).fill("2099-01-01T09:00");
  await owner.getByRole("button", { name: "Schedule" }).click();
  await expect(owner.getByText(/Scheduled for/)).toBeVisible();
  const url = "/en/articles/first-evening-of-rain";
  expect((await page.goto(url))!.status()).toBe(404);
  expect((await runCron(page)).ok()).toBe(true);
  expect((await page.goto(url))!.status()).toBe(404);

  await sql("update articles set publish_at = now() - interval '1 minute' where slug='first-evening-of-rain'");
  expect(await (await runCron(page)).json()).toEqual({ published: ["first-evening-of-rain"] });
  expect((await page.goto(url))!.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("First Evening of Rain");
  await expect(page.getByTestId("machine-notice")).toHaveCount(0);
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "First Evening of Rain" })).toBeVisible();
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("first-evening-of-rain");
});

test("an article written only in the English tab publishes, with English as the original", async ({ browser, page }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/articles/new`);
  await owner.getByLabel("Title").fill("Same Title Twice");
  await owner.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(owner.getByText("Not published yet. Write the article.")).toBeVisible();
  await owner.getByRole("tab", { name: /English version/ }).click();
  await owner.getByLabel("Title").fill("Same Title Twice");
  await owner.getByRole("textbox", { name: "English article text" }).click();
  await owner.keyboard.type("Only English was written here.");
  await expect(owner.getByRole("tab", { name: "English version (original)" })).toBeVisible();
  await owner.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(owner.getByText("Published", { exact: true }).first()).toBeVisible();
  const [row] = await sql<{ original_lang: string; status: string }>("select original_lang, status from articles where slug='same-title-twice'");
  expect(row).toEqual({ original_lang: "en", status: "published" });
  expect((await page.goto("/en/articles/same-title-twice"))!.status()).toBe(200);
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Same Title Twice" }).first()).toBeVisible();
});

test("switching to Urdu translates an article whose Urdu tab only repeats the English", async ({ page }) => {
  await sql("insert into articles (slug, original_lang, title_ur, title_en, body_ur, body_en, translation_status, status, published_at) values ('copied','ur','Copied','Copied','<p>Copied words.</p>','<p>Copied words.</p>','reviewed','published', now() - interval '91 days')");
  await page.goto("/en/articles/copied");
  await expect(page.locator(".prose")).toHaveText("Copied words.");
  await page.getByRole("link", { name: "اردو", exact: true }).click();
  await expect(page.locator(".prose")).toContainText("Translated: Copied words.");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  expect((await sql("select original_lang, translation_status, body_en from articles where slug='copied'"))[0]).toEqual({ original_lang: "en", translation_status: "machine", body_en: "<p>Copied words.</p>" });
});

test("English pasted into both tabs is translated to Urdu", async ({ browser, page }) => {
  await sql("insert into articles (slug, original_lang, title_ur, title_en, body_ur, body_en, translation_status, status, published_at) values ('both-tabs','ur','Both Tabs','Both Tabs','<p>Same words.</p>','<p>Same words.</p>','reviewed','published', now() - interval '90 days')");
  const [row] = await sql<{ id: string }>("select id from articles where slug='both-tabs'");
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/articles/${row!.id}/edit`);
  await owner.getByRole("button", { name: "Translate now" }).click();
  await expect(owner.getByText("Urdu version ready")).toBeVisible();
  await expect(owner.getByRole("textbox", { name: "Urdu article text" })).toContainText("Translated: Same words.");
  await owner.getByRole("button", { name: "Update", exact: true }).click();
  await expect(owner.getByText("Published", { exact: true }).last()).toBeVisible();
  await expect.poll(async () => (await sql("select original_lang, translation_status from articles where slug='both-tabs'"))[0]).toEqual({ original_lang: "en", translation_status: "machine" });
  await page.goto("/ur/articles/both-tabs");
  await expect(page.locator(".prose")).toContainText("Translated: Same words.");
});

test("drafts save themselves, stay private, and warn before leaving", async ({ browser, page }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/articles/new`);
  await owner.getByLabel("Original language").selectOption("en");
  await owner.getByLabel("Title").fill("Quiet Draft");
  await expect(owner.getByText("unsaved changes")).toBeVisible();
  await expect(owner.getByText(/Draft saved at/)).toBeVisible({ timeout: 15_000 });
  await expect(owner).toHaveURL(/\/articles\/[0-9a-f-]{36}\/edit$/);
  expect((await page.goto("/en/articles/quiet-draft"))!.status()).toBe(404);
  await owner.reload();
  await expect(owner.getByLabel("Title")).toHaveValue("Quiet Draft");
  await owner.getByLabel("Title").fill("Quiet Draft, changed");
  const warned = owner.waitForEvent("dialog");
  void owner.getByRole("link", { name: "Settings" }).click().catch(() => {});
  const dialog = await warned;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
});

test("pasting from Word and Google Docs keeps structure only", async ({ browser }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/articles/new`);
  const body = owner.getByRole("textbox", { name: "Urdu article text" });
  await body.click();
  await body.evaluate((el) => {
    const d = new DataTransfer();
    d.setData("text/html", `<style>p{color:red}</style><b style="font-weight:normal" id="docs-internal"><p class="MsoNormal" style="font-family:Calibri;margin:0"><span style="font-size:20pt;font-weight:700">Bold</span><o:p></o:p> plain</p></b>`);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
  });
  await expect(body.locator("strong")).toHaveText("Bold");
  const html = await body.innerHTML();
  expect(html).not.toMatch(/Mso|Calibri|font-size|o:p/);
});

test("settings and categories change the public site", async ({ browser, page }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/settings`);
  await owner.getByLabel("Contact email").fill("hello@example.com");
  await owner.getByRole("button", { name: "Save settings" }).click();
  await expect(owner.getByText("Settings saved")).toBeVisible();
  await page.goto("/en/contact");
  await expect(page.getByRole("link", { name: "hello@example.com" })).toBeVisible();

  await owner.goto(`${OWNER}/categories`);
  const blank = owner.locator("form").filter({ has: owner.getByRole("button", { name: "Add category" }) });
  await blank.getByLabel("Urdu name").fill("سفر");
  await blank.getByLabel("English name").fill("Travel");
  await blank.getByRole("button", { name: "Add category" }).click();
  await expect(owner.getByRole("button", { name: "Delete Travel" })).toBeVisible();
  expect((await page.goto("/en/category/travel"))!.status()).toBe(200);
  for (const p of ["/articles", "/media", "/articles?status=draft&q=%25"]) expect((await owner.goto(OWNER + p))!.status()).toBe(200);
});

test("API keys: checked, stored encrypted, never sent back, removable", async ({ browser }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/settings`);
  const row = owner.locator("form").filter({ has: owner.getByLabel("Groq API key", { exact: true }) });
  const input = row.getByLabel("Groq API key", { exact: true });
  await expect(row).toContainText("Not set");
  await input.fill("gsk_refused_0000000000");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Not saved. The service refused");
  const key = "gsk_secret_1234567890wxyz";
  await input.fill(key);
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Groq API key works and is saved");
  await expect(row).toContainText("Saved here, ends in wxyz");
  await row.getByRole("button", { name: /Test/ }).click();
  await expect(row.getByRole("status")).toHaveText("Groq API key works");
  expect(await (await owner.reload())!.text()).not.toContain(key.slice(0, -4));
  const [saved] = await sql<{ value: object }>("select value from settings where key='apiKeys'");
  expect(JSON.stringify(saved!.value)).toContain("GROQ_API_KEY");
  expect(JSON.stringify(saved!.value)).not.toContain("gsk_");
  owner.on("dialog", (d) => d.accept());
  await row.getByRole("button", { name: /Remove/ }).click();
  await expect(row).toContainText("Not set");
});

test("a server action without a session does nothing", async ({ browser, playwright }) => {
  const owner = await signIn(browser);
  await owner.goto(`${OWNER}/settings`);
  const sent = owner.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]));
  await owner.getByRole("button", { name: "Save settings" }).click();
  const req = await sent;
  await expect(owner.getByText("Settings saved")).toBeVisible();
  // Same call, no cookie, sent to the public host and to the owner's host.
  const anon = await playwright.request.newContext();
  for (const [host, path] of [["localhost:3100", "/en"], ["admin.localhost:3100", "/login"]] as const) {
    const r = await anon.post(`http://localhost:3100${path}`, { headers: { host, origin: `http://${host}`, "next-action": req.headers()["next-action"]!, "content-type": "text/plain;charset=UTF-8" }, data: req.postData()!.replace("Rozana Reader", "HACKED"), maxRedirects: 0 });
    expect(await r.text()).not.toContain('"ok":true');
    expect(r.status(), `${host} must refuse`).toBeGreaterThanOrEqual(host.startsWith("admin") ? 400 : 404);
  }
  expect(await sql("select 1 from settings where value::text like '%HACKED%'")).toHaveLength(0);
});
