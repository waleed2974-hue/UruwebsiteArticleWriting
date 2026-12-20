# Decisions

## Where this differs from the spec

| Spec | Built | Why |
|---|---|---|
| Fonts through `next/font` | Self-hosted files with plain `@font-face` (`app/base.css`) | The spec also asks to preload only the current language's font. `next/font` chooses preloads per route, and both languages share one route (`[lang]`), so it would preload both. The build also no longer needs to reach Google Fonts. |
| Public root layout at `(public)/layout.tsx`, home at `(public)/page.tsx` | Both one level down, in `(public)/[lang]/` | A root layout above `[lang]` cannot know the language, so it could not set `lang` and `dir` on `<html>` in static pages. |
| Dashboard pages directly in `(admin)/` | In `(admin)/backstage/` | Two route groups cannot both own `/`. The middleware maps the private host onto this folder. Asking for it on the main host gives a 404. |
| `robots.txt` disallows the dashboard | The private host serves its own `robots.txt` that disallows everything. The public one does not mention it | Naming a private path in a public file reveals it. |
| `gemini-2.0-flash` | `gemini-flash-latest`, changeable with `GEMINI_MODEL` | The spec allows the newest Flash model. This name follows Google's current one. |
| Autosave | Drafts only | Autosaving a published article would put half-finished edits live. |
| Letter spacing setting | English only. Urdu gets word spacing | Letter spacing breaks the joins between Urdu letters. |
| OG images | Drawn with `sharp` (Pango), not `next/og` | `next/og` cannot shape Nastaliq; letters come out disconnected. These images use Noto Nastaliq Urdu. |

## Choices the spec left open

- **Home page.** `/` is the Urdu home and `/en` the English one. `/about`, `/contact`, `/privacy` and `/terms` redirect to `/ur/…`.
- **Database driver.** `pg`, which works with Neon's pooled address and any other PostgreSQL, so tests run against the same code as production.
- **Local database.** `npm run db:local` uses the `embedded-postgres` package.
- **Extra columns and keys.** `comments.translation` caches a comment's translation. Blocked visitors are kept in `settings` under `bannedIpHashes`.
- **Popular posts.** Each day has its own sorted set. The scheduled job merges the last seven into `views:7d`, so old views really drop out. Quiet sites are topped up with all-time views.
- **Sign-in checks live in `authorize()`**, not in the form's action, because Auth.js also accepts sign-ins over HTTP.
- **Unknown addresses and private addresses get the same 404** on the public host.
- **Blocked visitors and honeypot hits** get the normal "received" answer, so they have no reason to try another way.
- **Translation on save.** The text is stored first and translated second, so a failed translation never loses writing. A reviewed translation is never overwritten without asking.
- **Word lookup on touch screens** starts off. When switched on, tap or long-press a word.
- **Pausing speech** stops the voice and resumes from the last word. The browser's own pause does nothing on Android.
- **Paragraph play buttons on phones** appear once the player is open, so the text keeps the full width until then.
- **Accessibility fonts in Urdu.** Atkinson Hyperlegible and OpenDyslexic contain no Urdu letters. The panel says so, and Urdu text stays in Nastaliq.
- **Image uploads** are limited to 4 MB going in (Vercel's request limit is 4.5 MB) and 2 MB after conversion to WebP.
- **Dashboard language** is English.
- **Content Security Policy** allows inline scripts. The pages are cached as static files, so they cannot carry a one-time code, and AdSense needs inline scripts.
- **Saved articles** are listed at the foot of the home page. The spec asked for saving but not for a place to find them.
- **API keys can be entered in the dashboard.** Gemini, Groq and Vercel Blob values are encrypted with AES-256-GCM, using a key derived from `AUTH_SECRET` (or from `DATABASE_URL` when that is not set), and kept in the `settings` table. They take priority over environment variables. Changing `AUTH_SECRET` makes them unreadable, and Settings then asks for them again. Turnstile, Redis, database and sign-in values stay in the environment, because the site needs them before the dashboard can open, or a wrong one could lock the owner out.
- **The original language follows the writing.** If only the other language tab has text, that language becomes the original.
- **Fonts are trimmed** by `scripts/make-fonts.py` to the weights used; the Urdu file shrinks from 239 KB to 120 KB and keeps every Urdu letter. The full file loads only if a letter from another language appears.
- **Urdu headings use one weight.** Size marks importance, as in hand-set Nastaliq, and readers do not download a second large font for it. Bold words inside an article still use it.
- **Cloudflare's robot check on comments** loads only when a reader starts on the comment form.
- **Lighthouse (phone, article pages, local build).** Accessibility, best practices and SEO 100. Performance 98 with a throttled connection (`--throttling-method=devtools`); Lighthouse's default simulated estimate gives 94 in English and about 83 in Urdu, mostly because of the 120 KB Urdu font.
- **Groq model** is `openai/gpt-oss-120b`, because Groq has retired `llama-3.3-70b-versatile`. Translation parts are sent one at a time and wait out short rate limits, to suit free accounts.
- **Scheduled jobs run once a day**, not every 15 minutes and every hour as in the spec, so the site can start on Vercel's free plan. README says how to change this on Pro.
- **IndexNow** (marked optional) is not included.
- **`postcss` is pinned** through `overrides`, because the version Next.js 15 asks for has known vulnerabilities.

## Look

The colours come from Lahore's glazed tiles: cobalt, turquoise and mustard on cool white. Reading length is shown in *nuqtas*, the rhombic dots calligraphers use to measure Nastaliq, one for each minute. The home page opens with the day's title in both scripts.
