import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { adminHost, authSecret, SESSION_COOKIE, secureCookies } from "@/lib/session";

const INTERNAL = "/backstage";
const NOINDEX = "noindex, nofollow";

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const { pathname } = req.nextUrl;
  // Public pages use no Server Actions. Next.js forwards an action it cannot find on a page back to itself,
  // which loops for ever across our two hosts, so those requests end here.
  if (req.headers.has("x-action-forwarded") || (host !== adminHost() && req.headers.has("next-action"))) return new NextResponse(null, { status: 404 });
  return host === adminHost() ? admin(req, host, pathname) : site(req, pathname);
}

function site(req: NextRequest, pathname: string) {
  const first = pathname.split("/")[1] ?? "";
  if (pathname === "/") return NextResponse.rewrite(new URL("/ur", req.url));
  if (first === "ur" || first === "en") return NextResponse.next();
  if (first === "api" && !pathname.startsWith("/api/auth")) return NextResponse.next();
  if (/^\/((rss|sitemap)\.xml|robots\.txt|about|contact|privacy|terms)$/.test(pathname)) return NextResponse.next();
  // Private paths and nonsense paths get the very same 404, so nothing is revealed.
  return NextResponse.rewrite(new URL("/ur/not/found", req.url));
}

async function admin(req: NextRequest, host: string, pathname: string) {
  const headers = { "X-Robots-Tag": NOINDEX };
  if (pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { ...headers, "Content-Type": "text/plain" } });
  if (pathname.startsWith("/api/auth/")) return NextResponse.next({ headers });
  if (pathname.startsWith("/api/")) return new NextResponse(null, { status: 404, headers });
  // Convenience redirect only. Every page and action checks the session again itself.
  const token = await getToken({ req, secret: authSecret(), cookieName: SESSION_COOKIE, secureCookie: secureCookies, salt: SESSION_COOKIE }).catch(() => null);
  if (!token && pathname !== "/login" && pathname !== "/setup") {
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0] ?? "http";
    return NextResponse.redirect(new URL("/login", `${proto}://${host}`), { headers });
  }
  const url = req.nextUrl.clone();
  url.pathname = `${INTERNAL}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url, { headers });
}

export const config = { matcher: ["/((?!_next/|_vercel/|fonts/|covers/|icon.svg|ads.txt).*)"] };
