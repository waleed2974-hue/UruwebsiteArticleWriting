// Used by "BUILD AND RUN.bat": sets up on first use, then builds and runs the site on this computer.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { parse } from "dotenv";
import { escapeForEnvFile, hashPassword, passwordProblem, prompter } from "./password.mjs";
import { startPostgres } from "./pg.mjs";
import { stopEarlierCopy } from "./replace-running.mjs";

const PORT = 3000;
const DB_PORT = 54329;
const LOCAL_DB = `postgresql://postgres:postgres@localhost:${DB_PORT}/articles`;
const SITE = `http://localhost:${PORT}`;
const OWNER = `http://admin.localhost:${PORT}`;

const busy = (port) =>
  new Promise((ok) => {
    const s = createConnection({ port, host: "localhost" });
    s.on("connect", () => { s.destroy(); ok(true); });
    s.on("error", () => ok(false));
  });
const run = (title, args) => {
  console.log(`\n=== ${title}`);
  return new Promise((ok, no) => spawn(process.execPath, args, { stdio: "inherit" }).on("exit", (c) => (c ? no(new Error(`${title}: failed.`)) : ok())));
};

async function firstRun() {
  console.log("First run. Choose how you will sign in to the dashboard.\n");
  const p = prompter();
  let email = "";
  while (!/^\S+@\S+\.\S+$/.test(email)) email = (await p.ask("Your email: ")).trim();
  let password = "";
  for (;;) {
    password = await p.ask("Choose a password (12 characters or more; it stays hidden as you type): ", true);
    const problem = passwordProblem(password);
    if (!problem) break;
    console.log(problem);
  }
  p.close();
  const secret = () => randomBytes(32).toString("base64");
  const values = {
    DATABASE_URL: LOCAL_DB, AUTH_SECRET: secret(), ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: escapeForEnvFile(await hashPassword(password)),
    ADMIN_HOST: `admin.localhost:${PORT}`, IP_HASH_SALT: secret(), CRON_SECRET: secret(), NEXT_PUBLIC_SITE_URL: SITE,
  };
  const text = readFileSync(".env.example", "utf8").replace(/^([A-Z_]+)=.*$/gm, (line, key) => (key in values ? `${key}=${values[key]}` : line.replace(/\s+#.*$/, "")));
  writeFileSync(".env.local", text);
  console.log("Saved in .env.local. Add your Gemini key in the dashboard, under Settings.");
}

let pg;
let server;
const stop = async (code) => {
  server?.kill();
  await pg?.stop().catch(() => {});
  process.exit(code);
};
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));

try {
  if ((await busy(PORT)) && stopEarlierCopy(PORT)) {
    console.log("Replacing the copy of the site that was already running. You can close its window.");
    for (let i = 0; i < 100 && ((await busy(PORT)) || (await busy(DB_PORT))); i++) await new Promise((r) => setTimeout(r, 200));
  }
  if (await busy(PORT)) throw new Error(`Something is already running on ${SITE}. Close that window first, then try again.`);
  if (!existsSync(".env.local")) await firstRun();
  const env = parse(readFileSync(".env.local"));

  let fresh = false;
  if (env.DATABASE_URL === LOCAL_DB && !(await busy(DB_PORT))) {
    console.log("\n=== Starting the database");
    pg = await startPostgres({ dir: ".data/pg", port: DB_PORT, persistent: true });
    fresh = pg.fresh;
  }
  await run("Updating the tables", ["node_modules/drizzle-kit/bin.cjs", "migrate"]);
  if (fresh) await run("Adding sample articles", ["node_modules/tsx/dist/cli.mjs", "scripts/seed.ts"]);
  await run("Preparing fonts", ["scripts/prepare-assets.mjs"]);
  await run("Building the site (about a minute)", ["node_modules/next/dist/bin/next", "build"]);

  console.log("\n=== Starting the site");
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "inherit" });
  server.on("exit", (c) => void stop(c ?? 0));
  while (!(await busy(PORT))) await new Promise((r) => setTimeout(r, 300));
  console.log(`\nSite:       ${SITE}\nDashboard:  ${OWNER}\n\nKeep this window open. Press Ctrl+C to stop the site.\n`);
  if (process.platform === "win32" && !process.env.NO_BROWSER) for (const url of [SITE, OWNER]) spawn("cmd", ["/c", "start", "", url], { stdio: "ignore" });
} catch (e) {
  console.error(`\n${e.message}`);
  await stop(1);
}
