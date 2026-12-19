"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/lib/admin/actions";

/** Runs a server action, keeping its busy state and any error for display. */
export function useRun() {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      setError("");
      try {
        const r = await fn();
        if (r.ok) after?.();
        else setError(r.error);
      } catch {
        setError("That did not work. You may have been signed out: reload the page and try again.");
      }
    });
  return { busy, error, setError, run };
}
