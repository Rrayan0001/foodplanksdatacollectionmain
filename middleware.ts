// Middleware. Spec §11: redirect unauthenticated to /login; security headers;
// admin 2h idle timeout; noindex. Role checks are enforced again server-side
// in every action/route (never only in UI/middleware).
import { NextResponse, type NextRequest } from "next/server";
import { sealData, unsealData } from "iron-session";
import {
  SESSION_COOKIE,
  getSessionOptions,
  type SessionData,
} from "./lib/session-config";
import { ADMIN_IDLE_MINUTES, STAFF_SESSION_HOURS } from "./lib/constants";

const PUBLIC_PATHS = [
  "/login",
  "/privacy",
  "/api/health",
  "/api/cron", // Vercel cron calls without a session (protected by CRON_SECRET in route)
  "/q", // QR guest self-entry
  "/robots.txt",
  "/manifest.webmanifest",
  "/icons",
  "/sw.js",
  "/favicon.ico",
];

const ADMIN_PREFIXES = [
  "/dashboard",
  "/customers",
  "/birthdays",
  "/import",
  "/staff",
  "/reports",
  "/settings",
  "/audit",
  "/api/export",
  "/api/qr",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "."));
}

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function securityHeaders(res: NextResponse): NextResponse {
  const h = res.headers;
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "same-origin");
  h.set("X-Robots-Tag", "noindex, nofollow");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  if (process.env.NODE_ENV === "production") {
    h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  // CSP: no external scripts; Next needs 'unsafe-inline' for its bootstrap in app router.
  h.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  );
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const opts = getSessionOptions();
  const password = opts.password;
  const ttl = opts.ttl ?? STAFF_SESSION_HOURS * 60 * 60;

  let res = NextResponse.next();
  res = securityHeaders(res);

  // Static assets + public routes.
  if (pathname.startsWith("/_next") || isPublic(pathname)) return res;

  const sealed = req.cookies.get(SESSION_COOKIE)?.value;
  let session: SessionData | null = null;
  if (sealed) {
    try {
      session = await unsealData<SessionData>(sealed, { password, ttl });
    } catch {
      session = null;
    }
  }

  const authed = !!session?.userId;

  if (!authed) {
    if (pathname.startsWith("/api/")) {
      return securityHeaders(new NextResponse(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }));
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return securityHeaders(NextResponse.redirect(url));
  }

  // Admin idle timeout (2h). Server-side requireAdmin re-checks.
  // (Role verification against DB happens in server code; middleware can't hit DB on edge.)
  if (isAdminPath(pathname)) {
    const lastSeen = session?.lastSeen ?? session?.issuedAt ?? 0;
    if (lastSeen && Date.now() - lastSeen > ADMIN_IDLE_MINUTES * 60 * 1000) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("reason", "idle");
      const out = securityHeaders(NextResponse.redirect(url));
      out.cookies.delete(SESSION_COOKIE);
      return out;
    }
  }

  // Sliding renewal: bump lastSeen, but only every few minutes. Re-sealing on
  // every request adds a Set-Cookie to all responses (no caching, extra crypto).
  const RENEW_MS = 5 * 60 * 1000;
  const lastSeen = session?.lastSeen ?? 0;
  if (session && (!lastSeen || Date.now() - lastSeen > RENEW_MS)) {
    try {
      const updated: SessionData = { ...session, lastSeen: Date.now() };
      const resealed = await sealData(updated, { password, ttl });
      res.cookies.set(SESSION_COOKIE, resealed, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: ttl - 60,
      });
    } catch {
      // ignore resealing errors
    }
  }

  return res;
}

export const config = {
  matcher: [
    // Everything except Next internals and static files.
    "/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|robots.txt).*)",
  ],
};
