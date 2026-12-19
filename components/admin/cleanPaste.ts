/** Word and Google Docs paste their own fonts, sizes and wrappers. Keep only the structure. */
export function cleanPaste(html: string): string {
  const doc = new DOMParser().parseFromString(html.replace(/<!--[\s\S]*?-->/g, ""), "text/html");
  doc.querySelectorAll("style, script, meta, link, title, xml").forEach((n) => n.remove());
  doc.body.querySelectorAll<HTMLElement>("*").forEach((el) => {
    // Google Docs marks bold and italic with styles, and wraps everything in a fake <b>.
    const bold = /^(bold|[6-9]00)$/.test(el.style.fontWeight);
    const italic = el.style.fontStyle === "italic";
    const fake = el.tagName === "B" && el.style.fontWeight === "normal";
    [...el.attributes].forEach((a) => !["href", "src", "alt", "dir"].includes(a.name) && el.removeAttribute(a.name));
    if (el.tagName === "SPAN") {
      for (const t of [bold && "strong", italic && "em"]) {
        if (!t) continue;
        const w = doc.createElement(t);
        w.append(...el.childNodes);
        el.append(w);
      }
    }
    if (fake || el.tagName === "SPAN" || el.tagName === "FONT" || el.tagName.includes(":")) el.replaceWith(...el.childNodes);
  });
  doc.body.querySelectorAll("p").forEach((p) => !p.textContent?.trim() && !p.querySelector("img") && p.remove());
  return doc.body.innerHTML;
}
