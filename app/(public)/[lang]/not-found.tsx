"use client";
import Link from "next/link";
import { useI18n } from "@/components/reader/i18n";
import { Button } from "@/components/ui/button";
import { homePath } from "@/lib/lang";

export default function NotFound() {
  const { lang, t } = useI18n();
  return (
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-2xl px-4 py-24">
      <h1 className="text-3xl font-semibold rtl:leading-loose">{t.notFound.title}</h1>
      <p className="mt-4 text-muted">{t.notFound.body}</p>
      <div className="mt-8"><Button asChild variant="solid"><Link href={homePath(lang)}>{t.notFound.home}</Link></Button></div>
    </main>
  );
}
