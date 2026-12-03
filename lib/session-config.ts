// Edge-safe session configuration. No DB / next/headers imports.
import type { SessionOptions } from "iron-session";
import { STAFF_SESSION_HOURS } from "./constants";

export const SESSION_COOKIE = "fp_session";

export interface SessionData {
  userId?: string;
  issuedAt?: number; // ms epoch
  lastSeen?: number; // ms epoch
}

// Built lazily: importing this module at build time must not require secrets.
export function getSessionOptions(): SessionOptions {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be 32+ random bytes");
  return {
    cookieName: SESSION_COOKIE,
    password: s,
    ttl: STAFF_SESSION_HOURS * 60 * 60,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  };
}
