# Daily Urdu and English articles

A reading site in Urdu and English, with a private dashboard on its own subdomain.

- Public site: `yourdomain.com`
- Dashboard: `admin.yourdomain.com` (nothing on the public site links to it or mentions it)

Design decisions, and the places where this differs from the build spec, are in [DECISIONS.md](DECISIONS.md).

## 1. Run it on your computer

You need Node.js 22 or newer.

**The quick way, on Windows:** double-click `BUILD AND RUN.bat`. The first time, it installs everything, asks you for an email and password for the dashboard, creates a local database and adds sample articles. Every time, it builds the site, starts it and opens both pages. Double-click it again after changing code or `.env.local`.

**By hand:**

1. Install: `npm i`
2. Copy `.env.example` to `.env.local`.
3. Start a database. Either paste a Neon connection string into `DATABASE_URL`, or run `npm run db:local` in a second terminal and paste the address it prints. That runs a real PostgreSQL inside this folder, with no account.
4. Fill in `AUTH_SECRET` and `ADMIN_EMAIL`, set `ADMIN_HOST=admin.localhost:3000`, and set `ADMIN_PASSWORD_HASH` (next section).
5. Create the tables: `npm run db:migrate`. (`npm run db:push` also works on a throwaway database, but do not use both on the same one.)
6. Add sample articles: `npm run db:seed`
7. Start: `npm run dev`
8. Open http://localhost:3000 and http://admin.localhost:3000

Without other keys, everything works except machine translation, AI word explanations and image upload. Without Redis, view counts and rate limits are kept in memory and reset on restart.

## 2. Choose the password

The simplest way needs no variables: open the private setup link once (`/setup#…` on the dashboard address) and choose an email and password there. The hash is kept in the database. To make a new link, replace `SETUP_LINK_SHA256` in `lib/owner.ts` with the SHA-256 of a new random text; to start again, delete the `owner` row from `settings`.

Values in the environment take priority over it. For Vercel, save a password of 12 characters or more as `ADMIN_PASSWORD`, with the type **Secret**. To keep only a hash instead, which is safer, set `ADMIN_PASSWORD_HASH`:

```
npm run hash-password
```

Type a password of 12 characters or more. The script prints two versions:

- For `.env.local`, every `$` is written as `\$`. Next.js would otherwise read `$2b` as a variable, and sign-in would always fail.
- For Vercel, the plain hash.

## 3. Get the keys

| Key | Where |
|---|---|
| `GEMINI_API_KEY` (or enter it in the dashboard, Settings, API keys) | [Google AI Studio](https://aistudio.google.com/apikey) |
| `GROQ_API_KEY` (optional backup) | [Groq console](https://console.groq.com/keys) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare dashboard, Turnstile. Add both `yourdomain.com` and `admin.yourdomain.com` as hostnames |
| `DATABASE_URL` | Vercel project, Storage, Neon. Use the pooled address |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Vercel project, Storage, Upstash for Redis. `KV_REST_API_URL` and `KV_REST_API_TOKEN` also work |
| `BLOB_READ_WRITE_TOKEN` (or in Settings) | Vercel project, Storage, Blob (public store) |
| `AUTH_SECRET`, `CRON_SECRET`, `IP_HASH_SALT` | Make three different random values with `openssl rand -base64 32` |

For the dashboard, only `DATABASE_URL` and `ADMIN_HOST` are required, plus a sign-in (section 2). Without `AUTH_SECRET`, sessions are signed with a key made from `DATABASE_URL`. In production, comments are refused until the Turnstile keys are set; sign-in works without them, limited to five attempts in 15 minutes.

Free AI tiers may use what you send to improve their models. Check the terms if you translate unpublished work.

## 4. Deploy to Vercel

1. Create the project (`vercel`), then add the storage above.
2. Add every variable from `.env.example`. Set `ADMIN_HOST` to `admin.yourdomain.com` and `NEXT_PUBLIC_SITE_URL` to `https://yourdomain.com`.
3. The tables are created and updated by each production deployment (`vercel-build` in `package.json`), so connect the database before you deploy.
4. Under Settings, Domains, add both `yourdomain.com` and `admin.yourdomain.com` to the **same** project.
5. Deploy: `vercel --prod`

**Scheduled jobs run once a day**, because Vercel's free Hobby plan rejects anything more frequent. Scheduled articles go live between 5 and 6 am Pakistan time, and view counts are saved just after midnight. **Publish** always works at once. On Vercel Pro, open `vercel.json` and set `/api/cron/publish` to `*/15 * * * *` and `/api/cron/sync-views` to `0 * * * *`.

## 5. Turn on AdSense

1. Put the site live on its real domain with real articles, then apply to AdSense. The site check passes through the `google-adsense-account` tag once a client ID is set.
2. Set `NEXT_PUBLIC_ADSENSE_CLIENT`. `ads.txt` is written from it at build time.
3. In the dashboard, open Settings, then paste the client ID and each slot ID.
4. In AdSense, under Privacy & messaging, turn on Google's consent message for the EEA, UK and Switzerland. For the phone ad at the bottom of the screen, turn on Anchor ads under Auto ads, and leave the other automatic formats off.
5. **Move the project to Vercel Pro.** Hobby is for non-commercial use, and Vercel counts ads as commercial.
6. Set `NEXT_PUBLIC_ADS_ENABLED=true` and redeploy.

## 6. Publish every day

1. Dashboard, **Write an article**. Choose the original language, then write. Drafts save themselves every 10 seconds.
2. Press **Translate now**. The other language opens in its own tab.
3. Read the translation and correct it. Any change marks it as reviewed, which removes the "Machine translated" notice.
4. Add a cover image and describe it.
5. Press **Publish**, or set a publish time and press **Schedule**.

If you skip step 2, the site translates the article when you save or publish it. Edits to a published article go live only when you press **Update**.

## Checks

| Command | What it does |
|---|---|
| `npm run lint`, `npm run typecheck`, `npm test` | Code style, types, unit tests |
| `npx playwright install chromium`, then `npm run test:e2e` | Browser tests against a production build with a throwaway database: reader, dashboard, accessibility, privacy of the dashboard, ads. It replaces `.next`, so stop `npm run dev` first |
| `npm run analyze` | Shows what each page's JavaScript contains |
