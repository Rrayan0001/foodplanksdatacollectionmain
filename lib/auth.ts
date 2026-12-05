// Login + lockout/backoff. Spec §11: lockout after 5 failed logins; rate limit /login.
import { and, eq, gt, sql } from "drizzle-orm";
import { db } from "./db";
import { users, loginAttempts, type Role } from "./schema";
import { verifyPassword, hashPassword } from "./password";
import { checkRateLimit } from "./ratelimit";
import { writeAudit } from "./audit";
import { LOGIN_MAX_FAILED, LOGIN_LOCKOUT_MINUTES } from "./constants";
import { getSession } from "./session";

export interface LoginResult {
  ok: boolean;
  error?: string;
  userId?: string;
}

export async function login(usernameRaw: string, password: string, ip: string | null): Promise<LoginResult> {
  const username = usernameRaw.trim().toLowerCase();
  if (!username || !password) return { ok: false, error: "Enter username and password" };

  // Rate limit login attempts per username+IP.
  const rl = await checkRateLimit(`login:${username}:${ip ?? "unknown"}`, 10, 60);
  if (!rl.success) {
    return { ok: false, error: "Too many attempts. Try again shortly." };
  }

  // Lockout after N failed attempts in the lockout window.
  const windowStart = new Date(Date.now() - LOGIN_LOCKOUT_MINUTES * 60 * 1000);
  const [failed] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.username, username),
        eq(loginAttempts.success, false),
        gt(loginAttempts.createdAt, windowStart),
      ),
    );
  if ((failed?.n ?? 0) >= LOGIN_MAX_FAILED) {
    return { ok: false, error: `Account locked. Try again in ${LOGIN_LOCKOUT_MINUTES} minutes.` };
  }

  const rows = await db.select().from(users).where(eq(users.username, username)).limit(1);
  const user = rows[0];

  // Constant-ish work whether or not the user exists (avoid username enumeration).
  const valid = user ? await verifyPassword(user.passwordHash, password) : await dummyVerify(password);

  if (!user || !valid || !user.isActive || user.isSystem) {
    await Promise.all([
      db.insert(loginAttempts).values({ username, ip, success: false }),
      writeAudit(user?.id ?? null, "login_failed", username, null),
    ]);
    return { ok: false, error: "Invalid username or password" };
  }

  // Success: clear recent failures, record success, audit, open session.
  await Promise.all([
    db.delete(loginAttempts).where(and(eq(loginAttempts.username, username), eq(loginAttempts.success, false))),
    db.insert(loginAttempts).values({ username, ip, success: true }),
    db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id)),
    writeAudit(user.id, "login", username, null),
  ]);

  const session = await getSession();
  const now = Date.now();
  session.userId = user.id;
  session.issuedAt = now;
  session.lastSeen = now;
  await session.save();

  return { ok: true, userId: user.id };
}

async function dummyVerify(password: string): Promise<boolean> {
  // Burn similar time for unknown users.
  await verifyPassword("$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", password);
  return false;
}

export async function logout(): Promise<void> {
  const session = await getSession();
  session.destroy();
}

export async function createUser(opts: {
  username: string;
  password: string;
  displayName: string;
  role: Role;
}): Promise<{ id: string }> {
  const passwordHash = await hashPassword(opts.password);
  const [u] = await db
    .insert(users)
    .values({
      username: opts.username.trim().toLowerCase(),
      passwordHash,
      displayName: opts.displayName,
      role: opts.role,
    })
    .returning({ id: users.id });
  return u;
}

export async function resetPassword(userId: string, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

export function validatePasswordStrength(password: string, role: Role): string | null {
  const min = role === "admin" ? 10 : 8;
  if (password.length < min) return `Password must be at least ${min} characters`;
  return null;
}
