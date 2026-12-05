// Settings table helpers (key/value). Spec §6 'settings' + §4.1 visit window.
import { eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./schema";
import { DEFAULT_CONSENT_TEXT, DEFAULT_VISIT_WINDOW_HOURS } from "./constants";

// Settings change rarely and are read on nearly every page/action. Cache them
// in-process so we don't pay a full DB round-trip (200-300ms to Neon) per read.
// Writes invalidate the entry immediately; the TTL is only a safety net.
const SETTING_TTL_MS = 60_000;
const settingCache = new Map<string, { value: string | null; expires: number }>();

export async function getSetting(key: string): Promise<string | null> {
  const hit = settingCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;

  const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  const value = rows[0]?.value ?? null;
  settingCache.set(key, { value, expires: Date.now() + SETTING_TTL_MS });
  return value;
}

// Batch read: resolves several settings with a single query for cache misses.
// Avoids firing N parallel connections (and N round-trips) on pages that read many keys.
export async function getSettings(keys: string[]): Promise<Record<string, string | null>> {
  const now = Date.now();
  const out: Record<string, string | null> = {};
  const missing: string[] = [];
  for (const k of keys) {
    const hit = settingCache.get(k);
    if (hit && hit.expires > now) out[k] = hit.value;
    else missing.push(k);
  }
  if (missing.length > 0) {
    const rows = await db.select().from(settings).where(inArray(settings.key, missing));
    const map = new Map(rows.map((r) => [r.key, r.value]));
    for (const k of missing) {
      const value = map.get(k) ?? null;
      out[k] = value;
      settingCache.set(k, { value, expires: now + SETTING_TTL_MS });
    }
  }
  return out;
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
  settingCache.set(key, { value, expires: Date.now() + SETTING_TTL_MS });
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
