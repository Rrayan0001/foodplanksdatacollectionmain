"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAdmin, HttpError } from "@/lib/session";
import { db } from "@/lib/db";
import { birthdayReminders, customers } from "@/lib/schema";
import { decrypt } from "@/lib/crypto";
import { writeAudit } from "@/lib/audit";

// Reveal full number. Admin only; every reveal written to audit log. Spec §4.3.
export async function revealPhone(customerId: string): Promise<{ ok: boolean; phone?: string; error?: string }> {
  try {
    const admin = await requireAdmin();
    const [c] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
    if (!c || c.deletedAt) return { ok: false, error: "Not found" };
    let phone: string;
    try {
      phone = decrypt(c.phoneEnc);
    } catch {
      return { ok: false, error: "Number not recoverable" };
    }
    await writeAudit(admin.id, "reveal_phone", customerId, null);
    return { ok: true, phone };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Failed" };
  }
}

// Opt out: keep hash + flag so the number is not re-added. Spec §8.7.
// Opt back IN never fabricates consent for legacy numbers (§0.2 / §10):
// legacy rows return to `legacy_unverified`, portal rows to `notice_given`.
export async function setOptedOut(customerId: string, optedOut: boolean): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdmin();
    const [c] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
    if (!c) return { ok: false, error: "Not found" };

    if (optedOut) {
      await db.update(customers).set({ consentStatus: "opted_out", dateOfBirth: null }).where(eq(customers.id, customerId));
      await db.delete(birthdayReminders).where(eq(birthdayReminders.customerId, customerId));
    } else {
      if (c.deletedAt) return { ok: false, error: "Anonymised customer cannot be restored" };
      const consentStatus = c.source === "legacy_import" ? "legacy_unverified" : "notice_given";
      await db.update(customers).set({ consentStatus }).where(eq(customers.id, customerId));
    }
    await writeAudit(admin.id, optedOut ? "opt_out" : "opt_in", customerId, null);
    revalidatePath(`/customers/${customerId}`);
    revalidatePath("/customers");
    revalidatePath("/birthdays");
    return { ok: true };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Failed" };
  }
}

// Delete (anonymise). Scrub number + masked display + name; keep phone_hash
// with opted_out so the number cannot be silently re-added. Spec §8.7.
export async function anonymiseCustomer(customerId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdmin();
    await db
      .update(customers)
      .set({
        phoneEnc: "",
        phoneMasked: "xxxxxxxxxx",
        phoneLast4: "",
        firstName: null,
        dateOfBirth: null,
        consentStatus: "opted_out",
        deletedAt: new Date(),
      })
      .where(eq(customers.id, customerId));
    await writeAudit(admin.id, "delete_customer", customerId, null);
    revalidatePath(`/customers/${customerId}`);
    revalidatePath("/customers");
    revalidatePath("/birthdays");
    return { ok: true };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message };
    return { ok: false, error: "Failed" };
  }
}
