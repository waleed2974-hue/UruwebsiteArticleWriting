"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/admin/actions";
import { cn } from "@/lib/utils";

const LINKS = [["/", "Overview"], ["/articles", "Articles"], ["/comments", "Comments"], ["/categories", "Categories"], ["/media", "Media"], ["/settings", "Settings"]] as const;

// Plain links load a full page, so the browser's "unsaved changes" warning always works.
export function Shell({ pending, children }: { pending: number; children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="min-h-dvh">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent focus:p-3 focus:text-on-accent">Skip to content</a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-1 px-4 py-2">
          <nav aria-label="Dashboard" className="flex grow flex-wrap">
            {LINKS.map(([href, label]) => {
              const on = href === "/" ? path === "/" || path === "/backstage" : path.includes(href);
              return (
                <a key={href} href={href} aria-current={on ? "page" : undefined} className={cn("inline-flex min-h-11 items-center gap-2 rounded px-3", on ? "bg-accent text-on-accent" : "hover:bg-bg")}>
                  {label}
                  {href === "/comments" && pending > 0 && <span className="rounded-full bg-mark px-2 text-sm text-ink">{pending}<span className="sr-only"> waiting</span></span>}
                </a>
              );
            })}
          </nav>
          <form action={logout}><Button type="submit">Sign out</Button></form>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-[90rem] px-4 py-8">{children}</main>
    </div>
  );
}
