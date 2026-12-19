import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allow, LIMITS, toMs } from "@/lib/ratelimit";
import { memoryStore } from "@/lib/redis";
import { hashIp, isBot, sameOrigin } from "@/lib/request";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("allow (without Redis)", () => {
  it("stops after the limit and recovers after the window", async () => {
    const [max, window] = LIMITS.comment;
    for (let i = 0; i < max; i++) expect(await allow("comment", "a")).toBe(true);
    expect(await allow("comment", "a")).toBe(false);
    expect(await allow("comment", "b")).toBe(true);
    vi.advanceTimersByTime(toMs(window) + 1);
    expect(await allow("comment", "a")).toBe(true);
  });
  it("keeps separate counts per limiter", async () => {
    for (let i = 0; i < 5; i++) await allow("login", "c");
    expect(await allow("login", "c")).toBe(false);
    expect(await allow("translate", "c")).toBe(true);
  });
});

it("memoryStore ranks and merges like Redis", async () => {
  const s = memoryStore();
  await s.zincr("d1", "a");
  await s.zincr("d2", "a");
  await s.zincr("d2", "b");
  await s.zunion("week", ["d1", "d2"]);
  expect(await s.ztop("week", 5)).toEqual([{ member: "a", score: 2 }, { member: "b", score: 1 }]);
  await s.incr("n");
  expect(await s.take("n")).toBe(1);
  expect(await s.get("n")).toBe(0);
});

describe("request helpers", () => {
  it("accepts only the same origin", () => {
    const h = (o?: string) => new Headers({ host: "a.com", ...(o && { origin: o }) });
    expect(sameOrigin(h("https://a.com"))).toBe(true);
    expect(sameOrigin(h("https://b.com"))).toBe(false);
    expect(sameOrigin(h())).toBe(false);
  });
  it("hashes addresses with a salt", () => {
    vi.stubEnv("IP_HASH_SALT", "one");
    const a = hashIp("1.2.3.4");
    vi.stubEnv("IP_HASH_SALT", "two");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hashIp("1.2.3.4")).not.toBe(a);
    vi.unstubAllEnvs();
  });
  it("spots crawlers", () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537")).toBe(false);
  });
});
