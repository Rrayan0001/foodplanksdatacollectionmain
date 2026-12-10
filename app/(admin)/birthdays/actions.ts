"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin, HttpError } from "@/lib/session";
import { db } from "@/lib/db";
import { birthdayReminders, customers } from "@/lib/schema";
import { decrypt } from "@/lib/crypto";
import { writeAudit } from "@/lib/audit";
import { generateBirthdayReminders } from "@/lib/birthdays";

export async function markBirthdayReminderDone(id: number): Promise<void> {
  await requireAdmin();
  await db
    .update(birthdayReminders)
    .set({ notifiedAt: new Date() })
    .where(eq(birthdayReminders.id, id));
  revalidatePath("/birthdays");
}

export async function revealBirthdayPhone(
  reminderId: number,
): Promise<{ ok: boolean; phone?: string; error?: string }> {
  try {
    const admin = await requireAdmin();
    const [row] = await db
      .select({
        customerId: customers.id,
        phoneEnc: customers.phoneEnc,
        deletedAt: customers.deletedAt,
        consentStatus: customers.consentStatus,
      })
      .from(birthdayReminders)
      .innerJoin(customers, eq(customers.id, birthdayReminders.customerId))
      .where(eq(birthdayReminders.id, reminderId))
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
    await writeAudit(admin.id, "reveal_phone", row.customerId, {
      source: "birthday_reminder",
      reminderId,
    });
    return { ok: true, phone };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Failed" };
  }
}

export async function refreshBirthdayReminders(): Promise<void> {
  await requireAdmin();
  await generateBirthdayReminders();
  revalidatePath("/birthdays");
}
