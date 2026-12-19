import { expect, test } from "vitest";
import { withoutCopy, writtenIn } from "@/lib/original";

test("the original is the chosen language unless only the other has text", () => {
  expect(writtenIn({ originalLang: "ur", bodyUr: "", bodyEn: "<p>Hi</p>" })).toBe("en");
  expect(writtenIn({ originalLang: "ur", bodyUr: "<p></p>", bodyEn: "<p>Hi</p>" })).toBe("en");
  expect(writtenIn({ originalLang: "en", bodyUr: "<p>سلام</p>", bodyEn: "<p>&nbsp;</p>" })).toBe("ur");
  expect(writtenIn({ originalLang: "ur", bodyUr: "<p>سلام</p>", bodyEn: "<p>Hi</p>" })).toBe("ur");
  expect(writtenIn({ originalLang: "ur", bodyUr: "", bodyEn: "" })).toBe("ur");
  // The same English pasted into both tabs.
  expect(writtenIn({ originalLang: "ur", bodyUr: "<p>Hi</p>", bodyEn: "<p>Hi</p>" })).toBe("en");
  expect(writtenIn({ originalLang: "en", bodyUr: "<p>سلام OGRA</p>", bodyEn: "<p>Hi</p>" })).toBe("en");
});

test("a copy in the other tab counts as a missing translation; real translations are left alone", () => {
  const a = { originalLang: "ur" as const, titleUr: "Hi", titleEn: "Hi", excerptUr: "", excerptEn: "", bodyUr: "<p>Hi</p>", bodyEn: "<p>Hi</p>", translationStatus: "reviewed" as const };
  expect(withoutCopy(a)).toMatchObject({ originalLang: "en", titleUr: "", titleEn: "Hi", bodyUr: "", bodyEn: "<p>Hi</p>", translationStatus: "none" });
  const real = { ...a, bodyUr: "<p>سلام</p>" };
  expect(withoutCopy(real)).toBe(real);
});
