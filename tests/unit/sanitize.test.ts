import { describe, expect, it } from "vitest";
import { toBlocks } from "@/lib/articleBody";
import { sanitizeHtml } from "@/lib/sanitize";

describe("sanitizeHtml", () => {
  it("removes scripts, handlers, frames and dangerous addresses", () => {
    const out = sanitizeHtml(`<p onclick="x()">a</p><script>alert(1)</script><iframe src="https://e.com"></iframe><a href="javascript:alert(1)">b</a><img src="x" onerror="x()"><svg onload="x()"></svg><a href="//evil.example">c</a>`);
    expect(out).not.toMatch(/script|onclick|onerror|onload|iframe|svg|evil/i);
    expect(out).toContain("<p>a</p>");
  });
  it("keeps alignment but no other styling", () => {
    expect(sanitizeHtml(`<p style="text-align:center;color:red;position:fixed">a</p><p style="color:red">b</p>`)).toBe(`<p style="text-align: center">a</p><p>b</p>`);
  });
  it("keeps Urdu text, direction and language", () => {
    const html = `<p dir="rtl" lang="ur">شام کی چائے</p>`;
    expect(sanitizeHtml(html)).toBe(html);
  });
  it("turns h1 into h2, because the page owns the only h1", () => {
    expect(sanitizeHtml("<h1>T</h1>")).toBe("<h2>T</h2>");
  });
  it("gives images an alt attribute", () => {
    expect(sanitizeHtml(`<img src="https://a.com/b.webp">`)).toContain(`alt=""`);
  });
  it("is stable when run twice", () => {
    const once = sanitizeHtml(`<p>a &amp; b <a href="https://x.com">l</a></p>`);
    expect(sanitizeHtml(once)).toBe(once);
  });
});

describe("toBlocks", () => {
  it("splits top-level elements, drops empty ones and wraps loose text", () => {
    const b = toBlocks("<p>One &amp; two</p><p></p><h2>H</h2>loose<ul><li>x</li></ul>");
    expect(b.map((x) => x.tag)).toEqual(["p", "h2", "p", "ul"]);
    expect(b[0]!.text).toBe("One & two");
  });
});
