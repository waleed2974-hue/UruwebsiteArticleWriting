import { describe, expect, it } from "vitest";
import { normalizeWord } from "@/lib/dictionary";
import { detectLang } from "@/lib/lang";
import { readingMinutes } from "@/lib/readingTime";
import { slugify } from "@/lib/slug";

describe("readingMinutes", () => {
  it("is at least one minute", () => expect(readingMinutes("")).toBe(1));
  it("counts words, not tags", () => {
    expect(readingMinutes(`<p>${"word ".repeat(200)}</p>`)).toBe(1);
    expect(readingMinutes(`<p>${"word ".repeat(201)}</p>`)).toBe(2);
  });
  it("counts Urdu words", () => expect(readingMinutes(`<p>${"کتاب ".repeat(450)}</p>`)).toBe(3));
});

it("slugify makes plain web addresses", () => {
  expect(slugify("  The Café’s Last Letter! ")).toBe("the-cafes-last-letter");
  expect(slugify("شام")).toBe("");
});
it("normalizeWord trims punctuation and vowel marks", () => {
  expect(normalizeWord("“Evening,”")).toBe("evening");
  expect(normalizeWord("کِتاب۔")).toBe("کتاب");
});
it("detectLang recognises Urdu script", () => {
  expect(detectLang("بہت خوب")).toBe("ur");
  expect(detectLang("Lovely")).toBe("en");
});
