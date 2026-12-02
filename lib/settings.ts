// Settings table helpers (key/value). Spec §6 'settings' + §4.1 visit window.
import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./schema";
import { DEFAULT_CONSENT_TEXT, DEFAULT_VISIT_WINDOW_HOURS } from "./constants";

export async function getSetting(key: string): Promise<string | null> {
  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

export async function getSettingNumber(key: string, fallback: number): Promise<number> {
  const v = await getSetting(key);
  if (v == null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getVisitWindowHours(): Promise<number> {
  return getSettingNumber("visit_window_hours", DEFAULT_VISIT_WINDOW_HOURS);
}

export async function getConsentText(): Promise<string> {
  return (await getSetting("consent_text")) ?? DEFAULT_CONSENT_TEXT;
}

// Defaults seeded into settings. INSERT ... ON CONFLICT DO NOTHING.
export const SETTING_DEFAULTS: Record<string, string> = {
  visit_window_hours: String(DEFAULT_VISIT_WINDOW_HOURS),
  consent_text: DEFAULT_CONSENT_TEXT,
  import_locked: "0",
  staff_self_count: "0", // optional staff own-entry count; §3. Disable => total secrecy.
  qr_enabled: "1",
  retention_months: "24",
  qr_token: "", // generated at seed time
};
