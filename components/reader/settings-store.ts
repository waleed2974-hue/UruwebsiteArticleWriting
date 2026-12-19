"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

export type ReaderSettings = {
  size: number | null; // null = the default for the current language
  font: "default" | "atkinson" | "dyslexic" | "system";
  line: "compact" | "normal" | "relaxed" | "extra";
  spacing: "normal" | "wide" | "wider";
  width: "narrow" | "medium" | "wide";
  theme: "light" | "sepia" | "dark" | "hc-yellow" | "hc-white";
  align: "start" | "justify";
  ruler: boolean;
  focus: boolean;
  motion: boolean | null; // null = follow the system
  underline: boolean;
  cursor: boolean;
  lookup: boolean | null; // null = on where there is a mouse
};

export const DEFAULTS: ReaderSettings = { size: null, font: "default", line: "normal", spacing: "normal", width: "medium", theme: "light", align: "start", ruler: false, focus: false, motion: null, underline: false, cursor: false, lookup: null };
export const MIN_SIZE = 14;
export const MAX_SIZE = 40;
export const defaultSize = (lang: string) => (lang === "ur" ? 22 : 19);

const KEY = "reader-settings";
const listeners = new Set<() => void>();
let current: ReaderSettings | null = null;

declare global {
  interface Window { __applyReader?: (s: Partial<ReaderSettings>) => void }
}

function read(): ReaderSettings {
  if (current) return current;
  try {
    current = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ReaderSettings>) };
  } catch {
    current = DEFAULTS;
  }
  return current;
}

export function updateSettings(patch: Partial<ReaderSettings>) {
  current = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Private windows may refuse storage; the setting still applies to this page.
  }
  window.__applyReader?.(current);
  listeners.forEach((l) => l());
}

export const applyCurrent = () => window.__applyReader?.(read());
export const getSettingsNow = read;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useReaderSettings = () => useSyncExternalStore(subscribe, read, () => DEFAULTS);

/** True when motion should be avoided, from the reader's choice or the system's. */
export const reducedMotion = () => read().motion ?? matchMedia("(prefers-reduced-motion: reduce)").matches;

export function announce(message: string) {
  const el = document.getElementById("live");
  if (!el) return;
  el.textContent = "";
  requestAnimationFrame(() => (el.textContent = message));
}

/** Also used by the keyboard shortcuts. */
export function changeSize(delta: number, lang: "ur" | "en", current: ReaderSettings) {
  const size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, (current.size ?? defaultSize(lang)) + delta));
  updateSettings({ size });
  return size;
}

export function useLookupOn() {
  const s = useReaderSettings();
  const [mouse, setMouse] = useState(false);
  useEffect(() => setMouse(matchMedia("(hover: hover) and (pointer: fine)").matches), []);
  return s.lookup ?? mouse;
}
