"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin, HttpError } from "@/lib/session";
import { db } from "@/lib/db";
import { birthdayReminders, customers } from "@/lib/schema";
import { decrypt } from "@/lib/crypto";
import { writeAudit } from "@/lib/audit";
import { generateBirthdayReminders } from "@/lib/birthdays";

export async function markBirthdayReminderDone(
  customerId: string,
  reminderDate: string,
): Promise<void> {
  await requireAdmin();
  await db
    .insert(birthdayReminders)
    .values({ customerId, reminderDate, notifiedAt: new Date() })
    .onConflictDoUpdate({
      target: [birthdayReminders.customerId, birthdayReminders.reminderDate],
      set: { notifiedAt: new Date() },
    });
  revalidatePath("/birthdays");
}

export async function refreshBirthdayReminders(): Promise<void> {
  await requireAdmin();
  await generateBirthdayReminders();
  revalidatePath("/birthdays");
}

export async function revealBirthdayPhone(
  customerId: string,
): Promise<{ ok: boolean; phone?: string; error?: string }> {
  try {
    const admin = await requireAdmin();
    const [row] = await db
      .select({
        id: customers.id,
        phoneEnc: customers.phoneEnc,
        deletedAt: customers.deletedAt,
        consentStatus: customers.consentStatus,
      })
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1);

    if (!row || row.deletedAt || row.consentStatus === "opted_out") {
      return { ok: false, error: "Not found" };
    }

    let phone: string;
    try {
      phone = decrypt(row.phoneEnc);
    } catch {
      return { ok: false, error: "Number not recoverable" };
    }
    await writeAudit(admin.id, "reveal_phone", row.id, { source: "birthday_reminder" });
    return { ok: true, phone };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Failed" };
  }
}
