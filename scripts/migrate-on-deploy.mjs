// Part of "vercel-build": updates the tables before a production build, because the build reads articles.
// Preview builds never touch the live database. A failed update stops the deployment, so the old site stays up.
import { spawnSync } from "node:child_process";

const { VERCEL_ENV, DATABASE_URL, DATABASE_URL_UNPOOLED } = process.env;
if (VERCEL_ENV !== "production" || !DATABASE_URL) {
  console.log("Tables not updated: this is not a production build with a database.");
} else {
  // Neon advises a direct connection for changes to tables.
  const env = { ...process.env, DATABASE_URL: DATABASE_URL_UNPOOLED || DATABASE_URL };
  process.exit(spawnSync(process.execPath, ["node_modules/drizzle-kit/bin.cjs", "migrate"], { stdio: "inherit", env }).status ?? 1);
}
