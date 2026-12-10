"use server";

import { eq } from "drizzle-orm";
import { getSetting } from "@/lib/settings";
import { checkRateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/audit";
import { safeEqual } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { logAttempt, EntrySchema, submitEntryCore, SAVED_MESSAGE } from "@/lib/visits";
import { normalisePhone } from "@/lib/phone";
import { parseDateOfBirth } from "@/lib/dob";

const QR_SYSTEM_USERNAME = "__qr_system__";

const QrSchema = EntrySchema;

export interface QrResult { ok: boolean; message?: string; error?: string }

async function getQrSystemUserId(): Promise<string | null> {
  const [u] = await db.select().from(users).where(eq(users.username, QR_SYSTEM_USERNAME)).limit(1);
  return u?.id ?? null;
}

// Public guest self-entry via QR. Spec §8.6. Optional OTP omitted in v1.
export async function submitQrEntry(token: string, formData: FormData): Promise<QrResult> {
  // Validate token + feature flag.
  if ((await getSetting("qr_enabled")) === "0") return { ok: false, error: "QR entry is disabled" };
  const expected = await getSetting("qr_token");
  if (!expected || !safeEqual(token, expected)) return { ok: false, error: "Invalid QR code" };

  // Rate limit by IP *and* by token. The IP can be spoofed, so a per-token
  // ceiling ensures a leaked/printed QR can't be used to flood the database.
  const ip = (await clientIp()) ?? "unknown";
  const [byIp, byToken] = await Promise.all([
    checkRateLimit(`qr:${ip}`, 10, 60),
    checkRateLimit(`qr:token:${token}`, 60, 60),
  ]);
  if (!byIp.success || !byToken.success) {
    const sys = await getQrSystemUserId();
    await logAttempt(sys, null, "rate_limited");
    return { ok: false, error: "Too many attempts. Please slow down." };
  }

  const parsed = QrSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid 10-digit mobile number" };
  if (parsed.data.consent !== true) return { ok: false, error: "Please confirm you agree" };

  const e164 = normalisePhone(parsed.data.phone);
  if (!e164) {
    const sys = await getQrSystemUserId();
    await logAttempt(sys, null, "invalid");
    return { ok: false, error: "Enter a valid 10-digit mobile number" };
  }

  const sys = await getQrSystemUserId();
  if (!sys) return { ok: false, error: "QR entry not configured" };

  await submitEntryCore(sys, "qr", {
    phone: e164,
    table: parsed.data.table ?? null,
    party: parsed.data.party ?? null,
    name: parsed.data.name ?? null,
    dateOfBirth: parseDateOfBirth(parsed.data.date_of_birth) ?? null,
  });

  return { ok: true, message: SAVED_MESSAGE };
}
