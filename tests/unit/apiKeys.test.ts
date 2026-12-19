import { expect, it, vi } from "vitest";
import { API_FIELDS, decrypt, encrypt } from "@/lib/apiKeys";

it("keys are sealed, and only open unchanged with the same secret", () => {
  vi.stubEnv("AUTH_SECRET", "one");
  const sealed = encrypt("gsk_abcdef");
  expect(sealed).not.toContain("gsk_");
  expect(encrypt("gsk_abcdef")).not.toBe(sealed);
  expect(decrypt(sealed)).toBe("gsk_abcdef");
  const b = Buffer.from(sealed, "base64");
  b[b.length - 1]! ^= 1;
  expect(decrypt(b.toString("base64"))).toBeNull();
  vi.stubEnv("AUTH_SECRET", "two");
  expect(decrypt(sealed)).toBeNull();
  vi.unstubAllEnvs();
});

it("a model name cannot change the address that is called", () => {
  expect(API_FIELDS.GEMINI_MODEL.pattern.test("../files?x=1")).toBe(false);
  expect(API_FIELDS.GROQ_MODEL.pattern.test("openai/gpt-oss-120b")).toBe(true);
});
