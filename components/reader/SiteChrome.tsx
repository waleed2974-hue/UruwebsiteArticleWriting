import Link from "next/link";
import { getMessages, type Lang } from "@/lib/i18n";
import type { SiteSettings } from "@/lib/settingsSchema";
import { HeaderTools } from "./HeaderTools";

export function SiteHeader({ name }: { name: string }) {
  return (
    <header className="site-header mx-auto flex w-full max-w-[96rem] flex-wrap items-center justify-between gap-x-4 px-4 py-3 md:px-6">
      <HeaderTools name={name} />
    </header>
  );
}

const SOCIAL = { facebook: "Facebook", x: "X", instagram: "Instagram", youtube: "YouTube" } as const;

export function SiteFooter({ lang, settings }: { lang: Lang; settings: SiteSettings }) {
  const t = getMessages(lang);
  const link = "inline-flex min-h-11 items-center hover:underline";
  const social = (Object.keys(SOCIAL) as (keyof typeof SOCIAL)[]).filter((k) => settings.social[k]);
  return (
    <footer className="site-footer mt-auto bg-surface">
      <div className="mx-auto max-w-[96rem] px-4 pb-24 pt-8 md:px-6">
        <p className="text-lg font-semibold">{lang === "ur" ? settings.siteNameUr : settings.siteNameEn}</p>
        <p className="text-muted">{lang === "ur" ? settings.taglineUr : settings.taglineEn}</p>
        <nav aria-label={t.nav.footer} className="mt-3 flex flex-wrap gap-x-6">
          {(["about", "contact", "privacy", "terms"] as const).map((p) => <Link key={p} href={`/${lang}/${p}`} className={link}>{t.nav[p]}</Link>)}
          <a href={`/${lang}/rss.xml`} className={link}>{t.nav.rss}</a>
          {social.map((k) => <a key={k} href={settings.social[k]} rel="noopener" className={link} lang="en">{SOCIAL[k]}</a>)}
        </nav>
      </div>
    </footer>
  );
}
