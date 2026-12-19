const KEY = "reader-paragraph";
const TOP = 96;

export const blocks = () => [...document.querySelectorAll<HTMLElement>("[data-article] .block")];
export const contentOf = (b: HTMLElement) => b.querySelector<HTMLElement>(".block-content") ?? b;

/** Called before switching language, so the other version opens at the same paragraph. */
export function rememberParagraph() {
  const all = blocks();
  const first = all[0];
  if (!first || first.getBoundingClientRect().top > TOP + 80) return sessionStorage.setItem(KEY, JSON.stringify({ y: scrollY }));
  const i = all.findIndex((b) => b.getBoundingClientRect().bottom > TOP);
  const index = i < 0 ? all.length - 1 : i;
  const r = all[index]!.getBoundingClientRect();
  sessionStorage.setItem(KEY, JSON.stringify({ index, part: Math.max(0, (TOP - r.top) / r.height) }));
}

export function restoreParagraph(): void {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return;
  sessionStorage.removeItem(KEY);
  const p = JSON.parse(raw) as { y?: number; index?: number; part?: number };
  if (p.y !== undefined) {
    scrollTo({ top: p.y, behavior: "instant" });
    return;
  }
  const all = blocks();
  const el = all[Math.min(p.index ?? 0, all.length - 1)];
  if (!el) return;
  const r = el.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top - TOP + r.height * (p.part ?? 0), behavior: "instant" });
}
