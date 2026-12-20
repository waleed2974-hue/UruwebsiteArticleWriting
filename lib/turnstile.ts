import "server-only";

export const turnstileOn = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

/** Without keys the check is skipped, except in Vercel production where it fails closed. */
export async function verifyTurnstile(token: string | null | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.VERCEL_ENV === "production") console.error("TURNSTILE_SECRET_KEY is missing: refusing the request");
    return process.env.VERCEL_ENV !== "production";
  }
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    return ((await res.json()) as { success: boolean }).success === true;
  } catch {
    return false;
  }
}
