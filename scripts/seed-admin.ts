// Seed administrator(s), QR system user and default settings. Spec §12 scripts/seed-admin.ts.
// Usage: npx tsx scripts/seed-admin.ts
// Env: ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_DISPLAY_NAME (repeat with _2 for second admin)
import { eq, sql } from "drizzle-orm";
import { db } from "../lib/db";
import { users } from "../lib/schema";
import { hashPassword } from "../lib/password";
import { SETTING_DEFAULTS } from "../lib/settings";
import { randomBytes } from "node:crypto";

async function upsertUser(username: string, password: string, displayName: string, role: "admin" | "staff", isSystem = false) {
  const existing = await db.select().from(users).where(eq(users.username, username)).limit(1);
  const passwordHash = await hashPassword(password);
  if (existing.length) {
    await db.update(users).set({ passwordHash, displayName, role, isActive: true, isSystem }).where(eq(users.id, existing[0].id));
    console.log(`Updated user ${username}`);
  } else {
    await db.insert(users).values({ username, passwordHash, displayName, role, isSystem });
    console.log(`Created user ${username}`);
  }
}

async function main() {
  const u1 = process.env.ADMIN_USERNAME || "admin";
  const p1 = process.env.ADMIN_PASSWORD;
  if (!p1) throw new Error("Set ADMIN_PASSWORD (min 10 chars) before seeding");
  if (p1.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters");
  await upsertUser(u1, p1, process.env.ADMIN_DISPLAY_NAME || "MD", "admin");

  const u2 = process.env.ADMIN_USERNAME_2;
  const p2 = process.env.ADMIN_PASSWORD_2;
  if (u2 && p2) {
    if (p2.length < 10) throw new Error("ADMIN_PASSWORD_2 must be at least 10 characters");
    await upsertUser(u2, p2, process.env.ADMIN_DISPLAY_NAME_2 || "Owner", "admin");
  }

  // System user for QR self-entry (no login). Spec §8.6 + visits.captured_by NOT NULL.
  await upsertUser("__qr_system__", randomBytes(24).toString("hex"), "Guest QR", "staff", true);

  // Default settings.
  const defaults = { ...SETTING_DEFAULTS, qr_token: randomBytes(18).toString("base64url") };

  for (const [key, value] of Object.entries(defaults)) {
    await db.execute(sql`
      INSERT INTO settings (key, value) VALUES (${key}, ${value})
      ON CONFLICT (key) DO NOTHING
    `);
  }
  console.log("Settings seeded. QR token generated:", defaults.qr_token);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
