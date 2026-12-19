import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiUnavailable } from "@/lib/ai";
import { chunkHtml, stripFences, translateArticle, translateHtml } from "@/lib/translate";

const gemini = (text: string) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });
const groq = (content: string) => Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "g");
  vi.stubEnv("GROQ_API_KEY", "q");
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("translate", () => {
  it("uses Gemini, strips code fences and sanitizes the result", async () => {
    fetchMock.mockImplementation(async () => gemini("```html\n<p>سلام</p><script>x</script>\n```"));
    expect(await translateHtml("<p>Hello</p>", "en", "ur")).toBe("<p>سلام</p>");
    expect(String(fetchMock.mock.calls[0]![0])).toContain("generativelanguage");
    expect(String(fetchMock.mock.calls[0]![0])).not.toContain("key=");
  });
  it("falls back to Groq when Gemini fails", async () => {
    fetchMock.mockImplementation(async (u) => (String(u).includes("groq") ? groq("<p>سلام</p>") : new Response("", { status: 429 })));
    expect(await translateHtml("<p>Hello</p>", "en", "ur")).toBe("<p>سلام</p>");
  });
  it("treats a cut-off answer as a failure, never as a translation", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    fetchMock.mockImplementation(async () => Response.json({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "<p>half" }] } }] }));
    await expect(translateHtml("<p>Hello</p>", "en", "ur")).rejects.toThrow(AiUnavailable);
  });
  it("says so when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    await expect(translateHtml("<p>Hello</p>", "en", "ur")).rejects.toThrow("No AI key");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("translates every part and leaves an empty excerpt empty", async () => {
    fetchMock.mockImplementation(async () => gemini("<p>x</p>"));
    expect(await translateArticle({ title: "T", excerpt: "", body: "<p>b</p>" }, "en", "ur")).toEqual({ title: "x", excerpt: "", body: "<p>x</p>" });
  });
});

it("chunkHtml cuts between blocks and loses nothing", () => {
  const html = Array.from({ length: 30 }, (_, i) => `<p>${i} ${"a".repeat(500)}</p>`).join("");
  const parts = chunkHtml(html, 2000);
  expect(parts.length).toBeGreaterThan(5);
  expect(parts.join("")).toBe(html);
  expect(parts.every((p) => p.startsWith("<p>") && p.endsWith("</p>"))).toBe(true);
});
it("stripFences leaves plain answers alone", () => expect(stripFences("<p>a</p>")).toBe("<p>a</p>"));

it("waits out Groq's short limit, and explains a retired model", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429, headers: { "retry-after": "0.01" } })).mockResolvedValueOnce(groq("<p>سلام</p>"));
  expect(await translateHtml("<p>Hi</p>", "en", "ur")).toBe("<p>سلام</p>");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  fetchMock.mockResolvedValueOnce(new Response("{}", { status: 404 }));
  await expect(translateHtml("<p>Hi</p>", "en", "ur")).rejects.toThrow(/no longer offers the model/);
});

it("never cuts a list in half", () => {
  const li = `<li><p>${"a".repeat(50)}</p></li>`;
  const html = `<p>One<br>line</p><ul>${li.repeat(4)}</ul><p>End</p>`;
  const parts = chunkHtml(html, 100);
  expect(parts).toEqual(["<p>One<br>line</p>", `<ul>${li.repeat(4)}</ul>`, "<p>End</p>"]);
});
