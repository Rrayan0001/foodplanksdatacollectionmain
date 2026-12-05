// Session + role checks. Spec §5 iron-session + §11:
// HTTP-only, Secure, SameSite=Lax; 12h staff; 2h idle admin; role checks on server.
// Session cookie holds ONLY a userId; role/active are re-read from DB each request.
import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { users, type Role } from "./schema";
import { STAFF_SESSION_HOURS, ADMIN_IDLE_MINUTES } from "./constants";
import { getSessionOptions, type SessionData } from "./session-config";

export { SESSION_COOKIE, getSessionOptions, type SessionData } from "./session-config";

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), getSessionOptions());
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  isActive: boolean;
  isSystem: boolean;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Every page render and server action calls requireUser, and each call was a
// fresh `SELECT users` round-trip (~250ms to a remote Neon region). Cache the
// validated user in-process for a short window so navigation/actions don't pay
// it on every request. Writes that change a user invalidate this cache.
const USER_TTL_MS = 30_000;
const userCache = new Map<string, { user: AuthUser | null; expires: number }>();

export function invalidateUserCache(userId?: string): void {
  if (userId) userCache.delete(userId);
  else userCache.clear();
}

async function loadUser(userId: string): Promise<AuthUser | null> {
  const hit = userCache.get(userId);
  if (hit && hit.expires > Date.now()) return hit.user;

  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const u = rows[0];
  let user: AuthUser | null = null;
  if (u && u.isActive && !u.isSystem) {
    user = {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      isActive: u.isActive,
      isSystem: u.isSystem,
    };
  }
  userCache.set(userId, { user, expires: Date.now() + USER_TTL_MS });
  return user;
}

// Load + validate the session against the DB. Throws 401/403. Spec §11.
export async function requireUser(): Promise<AuthUser> {
  const session = await getSession();
  const userId = session.userId;
  if (!userId) throw new HttpError(401, "Not authenticated");

  // Admin idle timeout (2h). Staff 12h handled by cookie ttl + issuedAt check.
  const lastSeen = session.lastSeen ?? session.issuedAt ?? 0;

  const u = await loadUser(userId);
  if (!u) throw new HttpError(401, "Not authenticated");

  const idleLimitMs = ADMIN_IDLE_MINUTES * 60 * 1000;
  if (u.role === "admin" && lastSeen && Date.now() - lastSeen > idleLimitMs) {
    throw new HttpError(401, "Session idle timeout");
  }
  const staffLimitMs = STAFF_SESSION_HOURS * 60 * 60 * 1000;
  if (session.issuedAt && Date.now() - session.issuedAt > staffLimitMs) {
    throw new HttpError(401, "Session expired");
  }

  return u;
}

// Any signed-in user (staff or admin).
export async function requireStaffOrAdmin(): Promise<AuthUser> {
  return requireUser();
}

// Admin-only. Spec §3: only MD + Owner. Role checked on server. 403 otherwise.
export async function requireAdmin(): Promise<AuthUser> {
  const u = await requireUser();
  if (u.role !== "admin") throw new HttpError(403, "Forbidden");
  return u;
}
