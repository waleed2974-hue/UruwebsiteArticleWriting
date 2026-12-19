/** Marks text with the CSS Custom Highlight API, so the article's markup is never changed. */
export function highlight(name: "spoken" | "lookup", range: Range | null) {
  if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
  if (range) CSS.highlights.set(name, new Highlight(range));
  else CSS.highlights.delete(name);
}

/** Range covering characters [start, end) of an element's textContent. */
export function textRange(root: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let pos = 0;
  let started = false;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const len = n.textContent?.length ?? 0;
    if (!started && start < pos + len) {
      range.setStart(n, start - pos);
      started = true;
    }
    if (started && end <= pos + len) {
      range.setEnd(n, end - pos);
      return range;
    }
    pos += len;
  }
  return null;
}

const CHAR = /[\p{L}\p{M}\p{N}'’\u200C-]/u;

/** The word around a caret position, or null when the caret is not on a word. */
export function wordAt(node: Node, offset: number): { range: Range; word: string } | null {
  if (node.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent ?? "";
  let a = Math.min(offset, text.length);
  let b = a;
  while (a > 0 && CHAR.test(text[a - 1]!)) a--;
  while (b < text.length && CHAR.test(text[b]!)) b++;
  const word = text.slice(a, b);
  if (!/\p{L}/u.test(word)) return null;
  const range = document.createRange();
  range.setStart(node, a);
  range.setEnd(node, b);
  return { range, word };
}

type CaretDoc = Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };

export function wordAtPoint(x: number, y: number) {
  const d = document as CaretDoc;
  const p = d.caretPositionFromPoint?.(x, y);
  const r = p ? null : d.caretRangeFromPoint?.(x, y);
  const hit = p ? wordAt(p.offsetNode, p.offset) : r ? wordAt(r.startContainer, r.startOffset) : null;
  if (!hit) return null;
  // The caret snaps to the nearest text, so check that the pointer is really over the word.
  const over = [...hit.range.getClientRects()].some((c) => x >= c.left - 2 && x <= c.right + 2 && y >= c.top - 2 && y <= c.bottom + 2);
  return over ? hit : null;
}

export function sentenceAround(block: string, word: string) {
  return (block.split(/(?<=[.!?۔؟])\s+/).find((s) => s.includes(word)) ?? block).trim().slice(0, 500);
}
