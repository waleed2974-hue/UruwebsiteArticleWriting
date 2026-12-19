"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Reserves its full height before anything loads, so the page never jumps.
 * Renders nothing when ads are disabled or the slot has no ID.
 */
export function AdSlot({ client, slotId, format, minHeight, width, label, className }: { client: string; slotId: string; format: "rectangle" | "vertical" | "fluid" | "auto"; minHeight: number; width?: number; label: string; className?: string }) {
  const ref = useRef<HTMLModElement>(null);
  const [near, setNear] = useState(false);
  const pushed = useRef(false);
  const enabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true" && Boolean(client && slotId);

  useEffect(() => {
    if (!enabled || !ref.current) return;
    // Slots hidden at this screen size never intersect, so they never request an ad.
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      setNear(true);
      io.disconnect();
    }, { rootMargin: "600px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [enabled]);

  useEffect(() => {
    if (!near || pushed.current) return;
    pushed.current = true;
    const w = window as unknown as { adsbygoogle?: unknown[] };
    try {
      (w.adsbygoogle ??= []).push({});
    } catch {
      // Google's script throws for slots it cannot fill. An empty ad must never break the article.
    }
  }, [near]);

  if (!enabled) return null;
  return (
    <div className={cn("ad", className)} data-testid="ad">
      <p className="pb-1 text-center text-xs text-muted">{label}</p>
      <div style={{ minHeight, maxWidth: width, marginInline: "auto" }} className="overflow-hidden bg-surface">
        <ins
          ref={ref}
          className="adsbygoogle"
          style={width ? { display: "block", width, height: minHeight } : { display: "block", minHeight, textAlign: "center" }}
          data-ad-client={client}
          data-ad-slot={slotId}
          data-ad-format={width ? undefined : format}
          data-ad-layout={format === "fluid" ? "in-article" : undefined}
          data-full-width-responsive={format === "auto" ? "true" : undefined}
        />
      </div>
    </div>
  );
}
