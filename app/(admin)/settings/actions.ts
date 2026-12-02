"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { dailyStats } from "@/lib/schema";
import { setSetting } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";
import { randomBytes } from "node:crypto";

export async function updateSettingAction(key: string, value: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  // guard keys
  const allowed = new Set([
    "visit_window_hours", "consent_text", "import_locked", "staff_self_count",
    "qr_enabled", "retention_months", "qr_token",
  ]);
  if (!allowed.has(key)) return { ok: false };

  // Server-side validation — client min/max attributes are not security.
  if (key === "visit_window_hours" || key === "retention_months") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > (key === "visit_window_hours" ? 168 : 120)) return { ok: false };
  } else if (key === "consent_text") {
    if (!value.trim() || value.length > 1000) return { ok: false };
  } else if (key === "qr_token") {
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(value)) return { ok: false };
  } else if (!["0", "1"].includes(value)) {
    return { ok: false };
  }

  await setSetting(key, value);
  await writeAudit(admin.id, "update_setting", key, { value });
  revalidatePath("/settings");
  return { ok: true };
}

export async function regenerateQrTokenAction(): Promise<{ ok: boolean; token?: string }> {
  const admin = await requireAdmin();
  const token = randomBytes(18).toString("base64url");
  await setSetting("qr_token", token);
  await writeAudit(admin.id, "regenerate_qr_token", null, null);
  revalidatePath("/settings");
  return { ok: true, token };
}

// Daily bills/covers for retention denominator. Spec §4.2 weakness 5 + §8.3 capture rate.
export async function upsertDailyStatsAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const statDate = String(formData.get("statDate") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(statDate)) return { ok: false, error: "Valid date required" };

  const totalBillsRaw = String(formData.get("totalBills") ?? "").trim();
  const totalCoversRaw = String(formData.get("totalCovers") ?? "").trim();
  const totalBills = totalBillsRaw === "" ? null : Math.max(0, parseInt(totalBillsRaw, 10));
  const totalCovers = totalCoversRaw === "" ? null : Math.max(0, parseInt(totalCoversRaw, 10));
  if (totalBills != null && isNaN(totalBills)) return { ok: false, error: "Bills must be a number" };
  if (totalCovers != null && isNaN(totalCovers)) return { ok: false, error: "Covers must be a number" };

  await db
    .insert(dailyStats)
    .values({ statDate, totalBills, totalCovers, updatedBy: admin.id })
    .onConflictDoUpdate({ target: dailyStats.statDate, set: { totalBills, totalCovers, updatedBy: admin.id } });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true };
}
