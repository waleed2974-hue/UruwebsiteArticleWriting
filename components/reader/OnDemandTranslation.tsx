"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "./i18n";

/** Shown when a translation is not stored yet: asks the server for it, then reloads the page data. */
export function OnDemandTranslation({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const run = useCallback(async () => {
    setFailed(false);
    try {
      const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "article", id }) });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setFailed(true);
    }
  }, [id, router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  if (failed)
    return (
      <div role="alert" className="py-8">
        <p>{t.article.missingFailed}</p>
        <Button variant="solid" className="mt-4" onClick={run}>{t.article.retry}</Button>
      </div>
    );
  return (
    <div className="py-8" role="status">
      <p className="font-semibold">{t.article.missing}</p>
      <p className="text-muted">{t.article.missingHelp}</p>
      <div aria-hidden className="mt-6 animate-pulse space-y-4">
        {[100, 94, 98, 60, 0, 97, 91, 100, 45].map((w, i) => <div key={i} className="h-4 rounded-sm bg-surface" style={{ width: `${w}%` }} />)}
      </div>
    </div>
  );
}
