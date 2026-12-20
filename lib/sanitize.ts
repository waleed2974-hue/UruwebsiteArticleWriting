import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";

// jsdom stays at 26: newer ones load ES modules with require(), which Vercel's functions refuse.
const DOMPurify = createDOMPurify(new JSDOM("").window);

const ALLOWED_TAGS = ["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li", "blockquote", "code", "pre", "hr", "img", "figure", "figcaption", "span", "sub", "sup"];
const ALLOWED_ATTR = ["href", "src", "alt", "title", "width", "height", "dir", "lang", "style", "start"];

let hooked = false;
function hook() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
    if (data.attrName !== "style") return;
    const align = /text-align:\s*(left|right|center|justify|start|end)/i.exec(data.attrValue)?.[1];
    if (align) data.attrValue = `text-align: ${align.toLowerCase()}`;
    else data.keepAttr = false;
  });
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.nodeName === "A" && /^https?:/i.test(node.getAttribute("href") ?? "")) node.setAttribute("rel", "noopener");
    if (node.nodeName === "IMG") {
      node.setAttribute("loading", "lazy");
      if (!node.hasAttribute("alt")) node.setAttribute("alt", "");
    }
  });
}

/** Sanitizes article HTML. Runs on save and again on render. The page owns the only h1.
 *  The address rule applies to every attribute not listed as URI-safe, so plain ones are named there. */
export function sanitizeHtml(html: string): string {
  hook();
  const demoted = html.replace(/<(\/?)h1(?=[\s>])/gi, "<$1h2");
  return DOMPurify.sanitize(demoted, { ALLOWED_TAGS, ALLOWED_ATTR, ADD_URI_SAFE_ATTR: ["dir", "lang", "width", "height", "start"], ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/(?!\/)|#)/i });
}
