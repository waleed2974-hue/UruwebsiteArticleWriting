"use client";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/reader/i18n";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useI18n();
  return (
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-2xl px-4 py-24">
      <h1 className="text-3xl font-semibold rtl:leading-loose">{t.error.title}</h1>
      <p className="mt-4 text-muted">{t.error.body}</p>
      <Button variant="solid" className="mt-8" onClick={reset}>{t.article.retry}</Button>
    </main>
  );
}
