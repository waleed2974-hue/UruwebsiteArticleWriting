// npm run test:e2e: starts a throwaway database, builds the site, runs Playwright, then repeats the ad checks with ads on.
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import { escapeForEnvFile } from "./password.mjs";
import { startPostgres } from "./pg.mjs";

const PORT = 3100;
const only = process.argv[2]; // "main" or "ads"
const extra = process.argv.slice(3);
const password = "e2e-test-password";

rmSync(".data/pg-e2e", { recursive: true, force: true });
const pg = await startPostgres({ dir: ".data/pg-e2e", port: 54330, persistent: false });
const env = {
  ...process.env,
  DATABASE_URL: pg.url, AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret", ADMIN_EMAIL: "owner@example.com", ADMIN_PASSWORD_HASH: escapeForEnvFile(bcrypt.hashSync(password, 8)), E2E_PASSWORD: password,
  ADMIN_HOST: `admin.localhost:${PORT}`, NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`, CRON_SECRET: "e2e-cron", IP_HASH_SALT: "e2e", GEMINI_API_KEY: "mock", GROQ_API_KEY: "", BLOB_READ_WRITE_TOKEN: "",
  UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-0000000000000000",
  // Cloudflare's published test keys, which always pass.
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  NEXT_TELEMETRY_DISABLED: "1", NEXT_DIST_DIR: ".next-e2e",
};
const bin = { next: "node_modules/next/dist/bin/next", playwright: "node_modules/@playwright/test/cli.js", drizzle: "node_modules/drizzle-kit/bin.cjs", tsx: "node_modules/tsx/dist/cli.mjs" };
const run = (args, e = env) =>
  new Promise((ok, no) => spawn(process.execPath, args, { env: e, stdio: "inherit" }).on("exit", (c) => (c ? no(new Error(`${args.join(" ")} exited with ${c}`)) : ok())));

async function suite(name, e) {
  await run(["scripts/prepare-assets.mjs"], e);
  await run([bin.next, "build"], e);
  // Vercel's functions cannot require() an ES module, so the tested server may not either.
  const server = spawn(process.execPath, [bin.next, "start", "-p", String(PORT)], { env: { ...e, NODE_OPTIONS: `--no-experimental-require-module --import=${pathToFileURL("tests/e2e/mock-fetch.mjs")}` }, stdio: ["ignore", "inherit", "inherit"] });
  try {
    for (let i = 0; ; i++) {
      if (await fetch(`http://localhost:${PORT}/robots.txt`).then((r) => r.ok, () => false)) break;
      if (i > 120) throw new Error("The server did not start");
      await new Promise((r) => setTimeout(r, 250));
    }
    await run([bin.playwright, "test", "--project", name, ...extra], e);
  } finally {
    server.kill();
  }
}

let code = 0;
try {
  await run([bin.drizzle, "migrate"]);
  await run([bin.tsx, "scripts/seed.ts"]);
  if (only !== "ads") await suite("main", { ...env, NEXT_PUBLIC_ADS_ENABLED: "false" });
  if (only !== "main") await suite("ads", { ...env, NEXT_PUBLIC_ADS_ENABLED: "true" });
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  await pg.stop();
  rmSync(".next-e2e", { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  await run(["scripts/prepare-assets.mjs"], process.env); // puts public/ads.txt back
}
process.exit(code);
