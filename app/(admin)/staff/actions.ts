"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin, invalidateUserCache } from "@/lib/session";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { createUser, resetPassword, validatePasswordStrength } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";

const CreateSchema = z.object({
  username: z.string().trim().toLowerCase().min(3).max(100).regex(/^[a-z0-9_.-]+$/, "lowercase letters, numbers, _ . -"),
  displayName: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(200),
});

export async function createStaffAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const parsed = CreateSchema.safeParse({
    username: formData.get("username"),
    displayName: formData.get("displayName"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const strength = validatePasswordStrength(parsed.data.password, "staff");
  if (strength) return { ok: false, error: strength };

  // username unique check
  const existing = await db.select().from(users).where(eq(users.username, parsed.data.username)).limit(1);
  if (existing.length) return { ok: false, error: "Username already taken" };

  const u = await createUser({ username: parsed.data.username, password: parsed.data.password, displayName: parsed.data.displayName, role: "staff" });
  invalidateUserCache(u.id);
  await writeAudit(admin.id, "create_staff", u.id, { username: parsed.data.username });
  revalidatePath("/staff");
  return { ok: true };
}

export async function setStaffActiveAction(userId: string, isActive: boolean): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  await db.update(users).set({ isActive }).where(eq(users.id, userId));
  invalidateUserCache(userId);
  await writeAudit(admin.id, isActive ? "enable_staff" : "disable_staff", userId, null);
  revalidatePath("/staff");
  return { ok: true };
}

export async function resetPasswordAction(userId: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const strength = validatePasswordStrength(newPassword, "staff");
  if (strength) return { ok: false, error: strength };
  await resetPassword(userId, newPassword);
  invalidateUserCache(userId);
  await writeAudit(admin.id, "reset_password", userId, null);
  revalidatePath("/staff");
  return { ok: true };
}

// Small admin-only read for per-staff counts (reuses entry data).
export async function staffEntryCounts(): Promise<{ userId: string; entries: number }[]> {
  await requireAdmin();
  const res = await db.execute<{ user_id: string; entries: number }>(sql`
    SELECT captured_by AS user_id, count(*)::int entries FROM visits GROUP BY captured_by
  `);
  return (res.rows as { user_id: string; entries: number }[]).map((r) => ({ userId: r.user_id, entries: r.entries }));
}
