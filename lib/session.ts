// Shared with middleware, so nothing here may import Node-only code.
export const adminHost = () => (process.env.ADMIN_HOST || "admin.localhost:3000").trim().toLowerCase();
/** Signs sessions. The database address holds a long random password, so it serves when AUTH_SECRET is not set. */
export const authSecret = () => process.env.AUTH_SECRET || (process.env.DATABASE_URL ? `site-auth:${process.env.DATABASE_URL}` : undefined);
const isLocal = adminHost().split(":")[0]!.endsWith("localhost");
export const secureCookies = process.env.NODE_ENV === "production" && !isLocal;
export const SESSION_COOKIE = secureCookies ? "__Secure-site.session" : "site.session";
