import { z } from "zod";
import { define, normalizeWord } from "@/lib/dictionary";
import { allow } from "@/lib/ratelimit";
import { clientIp, fail, json } from "@/lib/request";
import { readWord, saveWord } from "@/lib/wordCache";

const input = z.object({ word: z.string().min(1).max(60).transform(normalizeWord).refine((w) => /\p{L}/u.test(w)), lang: z.enum(["ur", "en"]) });

export async function GET(req: Request) {
  const parsed = input.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return fail("invalid", 400);
  const { word, lang } = parsed.data;
  try {
    const cached = await readWord(word, lang);
    if (cached.definitions) return json(cached);
    if (!(await allow("dictionary", clientIp(req.headers)))) return fail("rate", 429);
    const definitions = await define(word, lang);
    await saveWord(word, lang, { definitions });
    return json({ ...cached, definitions });
  } catch (e) {
    console.error("dictionary", (e as Error).message);
    return fail("unavailable", 503);
  }
}
