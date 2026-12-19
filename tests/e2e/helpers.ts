import { expect, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";

export const OWNER = "http://admin.localhost:3100";
export const TEA = "evening-tea-and-old-books";
export const SHOP = "the-last-bookshop-on-the-canal";
export const GHAZAL = "how-to-listen-to-a-ghazal";

export async function sql<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    return (await c.query(text, values)).rows as T[];
  } finally {
    await c.end();
  }
}

let n = 10;
/** Rate limits are per address, so each test context gets its own. */
export const ip = () => ({ "x-real-ip": `10.${process.pid % 250}.${Math.floor(Math.random() * 250)}.${n++}` });

export async function signIn(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ extraHTTPHeaders: ip() });
  const page = await ctx.newPage();
  await page.goto(`${OWNER}/`);
  await expect(page).toHaveURL(`${OWNER}/login`);
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await expect(page.locator('input[name="turnstile"]')).not.toHaveValue("", { timeout: 20_000 });
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  return page;
}

export const runCron = (page: Page) => page.request.get("/api/cron/publish", { headers: { authorization: "Bearer e2e-cron" } });
