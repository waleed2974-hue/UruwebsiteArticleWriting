import "server-only";
import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { allowLogin } from "./loginLimit";
import { getOwner, same } from "./owner";
import { clientIp } from "./request";
import { authSecret, SESSION_COOKIE, secureCookies } from "./session";
import { turnstileOn, verifyTurnstile } from "./turnstile";

class RateLimited extends CredentialsSignin {
  code = "rate";
}
class BotCheck extends CredentialsSignin {
  code = "bot";
}

const input = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200), turnstile: z.string().optional() });

// Compared against when the email is wrong, so both cases take the same time.
const DUMMY = bcrypt.hashSync("not-a-real-password", 12);
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: authSecret(),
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
        if (!(await allowLogin(ip))) throw new RateLimited();
        const parsed = input.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password, turnstile } = parsed.data;
        // Optional here: attempts are limited and the password is long. Comments still need it in production.
        if (turnstileOn() && !(await verifyTurnstile(turnstile, ip))) throw new BotCheck();
        const owner = await getOwner();
        const ok = owner?.plain ? same(password, owner.plain) : await bcrypt.compare(password, owner?.hash ?? DUMMY);
        return owner && ok && email === owner.email ? { id: "owner", email } : null;
      },
    }),
  ],
});
