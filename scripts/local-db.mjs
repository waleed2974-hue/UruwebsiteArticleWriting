// npm run db:local: a PostgreSQL server for development, so no Neon account is needed to try the site.
import { startPostgres } from "./pg.mjs";

const pg = await startPostgres({ dir: ".data/pg", port: 54329, persistent: true });
console.log(`Database running. Put this in .env.local:\n\nDATABASE_URL=${pg.url}\n\nLeave this window open. Press Ctrl+C to stop.`);
setInterval(() => {}, 1 << 30);
