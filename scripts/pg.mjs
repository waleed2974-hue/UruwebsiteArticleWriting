import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

/** A real PostgreSQL server kept inside the project folder, for development and tests. */
export async function startPostgres({ dir, port, persistent }) {
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port, persistent, initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {}, onError: (e) => e && console.error(String(e)) });
  const fresh = !existsSync(`${dir}/PG_VERSION`);
  if (fresh) await pg.initialise();
  await pg.start();
  if (fresh) await pg.createDatabase("articles");
  return { url: `postgresql://postgres:postgres@localhost:${port}/articles`, fresh, stop: () => pg.stop() };
}
