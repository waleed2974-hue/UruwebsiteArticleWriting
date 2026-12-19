"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { homePath } from "@/lib/lang";
import { useI18n } from "./i18n";
import { LanguageToggle } from "./LanguageToggle";
import { SettingsPanel } from "./SettingsPanel";

export function HeaderTools({ name }: { name: string }) {
  const { lang, t } = useI18n();
  return (
    <>
      <Link href={homePath(lang)} lang={lang} className="title inline-flex min-h-12 items-center gap-3 text-2xl font-semibold">
        <span aria-hidden className="nuqta text-nuqta" />{name}
      </Link>
      <div className="flex items-center gap-1">
        <Button asChild><Link href={`/${lang}/search`} aria-label={t.nav.search}><Search aria-hidden /></Link></Button>
        {/* Article pages carry these two in their own toolbar. */}
        <div className="header-tools flex items-center max-sm:[&_[role=group]_a]:min-w-11 max-sm:[&_[role=group]_a]:px-2 sm:gap-1"><SettingsPanel /><LanguageToggle /></div>
      </div>
    </>
  );
}
