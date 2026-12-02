"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, HttpError } from "@/lib/session";
import { db } from "@/lib/db";
import { customers } from "@/lib/schema";
import { normalisePhone, mask } from "@/lib/phone";
import { phoneHash, encrypt } from "@/lib/crypto";
import { getSetting, setSetting } from "@/lib/settings";
import { writeAudit } from "@/lib/audit";
import { csvToRecords, findColumn } from "@/lib/csv";

export interface ImportReport {
  ok: boolean;
  error?: string;
  totalRows: number;
  imported: number;
  invalid: number;
  duplicates: number;
  inFileDuplicates: number;
  conflicts: number;
}

const BATCH = 1000;

// One-time legacy CSV import. Spec §7.1. Admin only. Locked after success.
export async function importLegacyCsv(formData: FormData): Promise<ImportReport> {
  const empty = { totalRows: 0, imported: 0, invalid: 0, duplicates: 0, inFileDuplicates: 0, conflicts: 0 };
  try {
    const admin = await requireAdmin();

    if ((await getSetting("import_locked")) === "1") {
      return { ok: false, error: "Import is locked. Re-enable it in Settings.", ...empty };
    }

    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "Upload a CSV file", ...empty };
    const text = await file.text();

    const { header, records } = csvToRecords(text);
    const phoneCol = findColumn(header, ["phone", "mobile", "number", "phone_number", "mobile_number", "contact"]);
    const nameCol = findColumn(header, ["name", "first_name", "guest_name", "customer_name"]);
    const lastVisitCol = findColumn(header, ["last_visit_date", "last_visit", "last_seen"]);

    if (!phoneCol) return { ok: false, error: "CSV must have a 'phone' column", ...empty };

    const totalRows = records.length;
    let invalid = 0;

    // Normalise -> drop invalid.
    type Prepared = {
      phoneHash: string; phoneEnc: string; phoneMasked: string; phoneLast4: string;
      firstName: string | null; lastVisitAt: string | null;
    };
    const valid: { e164: string; prepared: Prepared }[] = [];
    for (const rec of records) {
      const e164 = normalisePhone(rec[phoneCol] ?? "");
      if (!e164) { invalid++; continue; }
      const lvRaw = lastVisitCol ? rec[lastVisitCol] : "";
      const lv = lvRaw ? new Date(lvRaw) : null;
      const lastVisitAt = lv && !isNaN(lv.getTime()) ? lv.toISOString() : null;
      valid.push({
        e164,
        prepared: {
          phoneHash: phoneHash(e164),
          phoneEnc: encrypt(e164),
          phoneMasked: mask(e164),
          phoneLast4: e164.slice(-4),
          firstName: nameCol ? (rec[nameCol] || null) : null,
          lastVisitAt,
        },
      });
    }

    // De-duplicate within the file (by phone_hash).
    const seen = new Set<string>();
    const unique: Prepared[] = [];
    for (const v of valid) {
      if (seen.has(v.prepared.phoneHash)) continue;
      seen.add(v.prepared.phoneHash);
      unique.push(v.prepared);
    }
    const inFileDuplicates = valid.length - unique.length;

    // Bulk insert in batches of 1000 with ON CONFLICT (phone_hash) DO NOTHING.
    let imported = 0;
    for (let i = 0; i < unique.length; i += BATCH) {
      const batch = unique.slice(i, i + BATCH);
      const inserted = await db
        .insert(customers)
        .values(
          batch.map((p) => ({
            phoneHash: p.phoneHash,
            phoneEnc: p.phoneEnc,
            phoneMasked: p.phoneMasked,
            phoneLast4: p.phoneLast4,
            firstName: p.firstName,
            source: "legacy_import" as const,
            baselineVisits: 1,
            consentStatus: "legacy_unverified" as const,
            consentAt: null,
            lastVisitAt: p.lastVisitAt ? new Date(p.lastVisitAt) : null,
            firstSeenAt: p.lastVisitAt ? new Date(p.lastVisitAt) : new Date(),
          })),
        )
        .onConflictDoNothing({ target: customers.phoneHash })
        .returning({ id: customers.id });
      imported += inserted.length;
    }

    const conflicts = unique.length - imported;
    const duplicates = inFileDuplicates + conflicts;

    await writeAudit(admin.id, "import", null, { totalRows, imported, invalid, duplicates, inFileDuplicates, conflicts });
    // Lock after a real import (not an empty/invalid file). Re-enable in Settings. §7.1.6.
    if (imported + conflicts > 0) await setSetting("import_locked", "1");

    revalidatePath("/import");
    revalidatePath("/dashboard");
    return { ok: true, totalRows, imported, invalid, duplicates, inFileDuplicates, conflicts };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, error: e.message, ...empty };
    return { ok: false, error: e instanceof Error ? e.message : "Import failed", ...empty };
  }
}
