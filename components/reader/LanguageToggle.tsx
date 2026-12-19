"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { homePath, LANGS } from "@/lib/lang";
import { cn } from "@/lib/utils";
import { useI18n } from "./i18n";
import { rememberParagraph } from "./position";

const NAMES = { ur: "اردو", en: "English" } as const;

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, t } = useI18n();
  const rest = usePathname().replace(/^\/(ur|en)(?=\/|$)/, "").replace(/^\/$/, "");
  const onArticle = rest.startsWith("/articles/");
  return (
    <div role="group" aria-label={t.lang.label} dir="ltr" className={cn("inline-flex overflow-hidden rounded border border-accent", className)}>
      {LANGS.map((l) => (
        <Link
          key={l}
          href={rest ? `/${l}${rest}` : homePath(l)}
          hrefLang={l}
          lang={l}
          scroll={!onArticle}
          aria-current={l === lang ? "true" : undefined}
          onClick={onArticle ? rememberParagraph : undefined}
          className={cn("inline-flex min-h-11 min-w-16 items-center justify-center px-3 focus-visible:-outline-offset-4", l === lang ? "bg-accent text-on-accent focus-visible:outline-on-accent" : "text-accent hover:bg-surface")}
        >
          {NAMES[l]}
        </Link>
      ))}
    </div>
  );
}
