import { apiValues } from "./apiKeys";

const TIMEOUT = 50_000;
export const DEFAULT_MODELS = { gemini: "gemini-flash-latest", groq: "openai/gpt-oss-120b" };

/** Says what the owner can do about it, because this text is shown in the dashboard. */
const problem = (service: string, status: number, model: string) =>
  status === 404 ? `${service} no longer offers the model ${model}. Enter another one in Settings`
  : status === 401 || status === 403 ? `${service} refused the API key. Check it in Settings`
  : status === 429 ? `${service}'s usage limit is reached. Try again later`
  : `${service} answered with error ${status}`;

async function gemini(prompt: string, maxTokens: number, key: string, model: string): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: maxTokens } }),
    signal: AbortSignal.timeout(TIMEOUT),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(problem("Gemini", res.status, model));
  const data = (await res.json()) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const c = data.candidates?.[0];
  if (c?.finishReason === "MAX_TOKENS") throw new Error("Gemini output was cut off");
  const text = (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  if (!text.trim()) throw new Error("Gemini returned no text");
  return text;
}

/** A free Groq account allows about 8,000 tokens a minute, so long articles have to wait their turn. */
async function groqFetch(body: string, key: string, wait: boolean): Promise<Response> {
  for (let tries = 1; ; tries++) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body,
      signal: AbortSignal.timeout(TIMEOUT),
      cache: "no-store",
    });
    const seconds = Number(res.headers.get("retry-after"));
    if (res.status !== 429 || !wait || tries >= 4 || !(seconds > 0 && seconds <= 60)) return res;
    await new Promise((ok) => setTimeout(ok, seconds * 1000 + 500));
  }
}

async function groq(prompt: string, maxTokens: number, key: string, model: string, wait: boolean): Promise<string> {
  // Thinking first adds cost and nothing to a translation.
  const effort = model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};
  const res = await groqFetch(JSON.stringify({ model, temperature: 0.3, max_completion_tokens: maxTokens, ...effort, messages: [{ role: "user", content: prompt }] }), key, wait);
  if (!res.ok) throw new Error(problem("Groq", res.status, model));
  const data = (await res.json()) as { choices?: { finish_reason?: string; message?: { content?: string } }[] };
  const c = data.choices?.[0];
  if (c?.finish_reason === "length") throw new Error("Groq output was cut off");
  if (!c?.message?.content?.trim()) throw new Error("Groq returned no text");
  return c.message.content;
}

export class AiUnavailable extends Error {}

/** Gemini first, Groq if Gemini is missing or fails. `wait` sits out short rate limits. */
export async function generate(prompt: string, maxTokens = 2048, wait = false): Promise<string> {
  const errors: string[] = [];
  const v = await apiValues();
  for (const [key, model, run] of [[v.GEMINI_API_KEY, v.GEMINI_MODEL || DEFAULT_MODELS.gemini, gemini], [v.GROQ_API_KEY, v.GROQ_MODEL || DEFAULT_MODELS.groq, groq]] as const) {
    if (!key) continue;
    try {
      return await run(prompt, maxTokens, key, model, wait);
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  throw new AiUnavailable(errors.length ? errors.join("; ") : "No AI key is configured");
}
