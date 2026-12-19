import { parse, NodeType, type HTMLElement } from "node-html-parser";
import { sanitizeHtml } from "./sanitize";

export type Block = { html: string; text: string; tag: string };

/** Splits sanitized HTML into its top-level blocks so ads, highlighting and reading can address one paragraph at a time. */
export function toBlocks(html: string): Block[] {
  const root = parse(sanitizeHtml(html));
  const out: Block[] = [];
  for (const n of root.childNodes) {
    if (n.nodeType === NodeType.TEXT_NODE) {
      const t = n.rawText.trim();
      if (t) out.push({ html: `<p>${t}</p>`, text: n.text.trim(), tag: "p" });
    } else if (n.nodeType === NodeType.ELEMENT_NODE) {
      const el = n as HTMLElement;
      const text = el.text.replace(/\s+/g, " ").trim();
      const tag = el.rawTagName.toLowerCase();
      if (!text && tag !== "hr" && !el.querySelector("img") && tag !== "img") continue;
      out.push({ html: el.outerHTML, text, tag });
    }
  }
  return out;
}
