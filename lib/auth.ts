import "server-only";
import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { allow } from "./ratelimit";
import { clientIp } from "./request";
import { SESSION_COOKIE, secureCookies } from "./session";
import { verifyTurnstile } from "./turnstile";

class RateLimited extends CredentialsSignin {
  code = "rate";
}
class BotCheck extends CredentialsSignin {
  code = "bot";
}

const input = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200), turnstile: z.string().optional() });

// Compared against when the email is wrong, so both cases take the same time.
const DUMMY = bcrypt.hashSync("not-a-real-password", 12);
const passwordHash = () => (process.env.ADMIN_PASSWORD_HASH ?? "").replace(/\\\$/g, "$");
export const ownerEmail = () => (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 7 * 86400 },
  pages: { signIn: "/login" },
  useSecureCookies: secureCookies,
  // No `domain`, so the browser keeps the cookie on the owner's subdomain only.
  cookies: { sessionToken: { name: SESSION_COOKIE, options: { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/" } } },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, turnstile: {} },
      // Every check lives here because Auth.js also exposes this provider over HTTP.
      async authorize(raw, request) {
        const ip = clientIp(request.headers);
        if (!(await allow("login", ip))) throw new RateLimited();
        const parsed = input.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password, turnstile } = parsed.data;
        if (!(await verifyTurnstile(turnstile, ip))) throw new BotCheck();
        const known = ownerEmail() !== "" && email === ownerEmail() && passwordHash() !== "";
        const ok = await bcrypt.compare(password, known ? passwordHash() : DUMMY);
        return known && ok ? { id: "owner", email } : null;
      },
    }),
  ],
});
