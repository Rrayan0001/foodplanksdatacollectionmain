// Command-line legacy CSV import. Spec §7.1 + §12 scripts/import-legacy.ts.
// Usage: npx tsx scripts/import-legacy.ts ./customers.csv
// Alternative: import via /import in the admin UI (audited, locked after success).
import { readFile } from "node:fs/promises";
import { db } from "../lib/db";
import { customers } from "../lib/schema";
import { normalisePhone, mask } from "../lib/phone";
import { phoneHash, encrypt } from "../lib/crypto";
import { csvToRecords, findColumn } from "../lib/csv";

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: npx tsx scripts/import-legacy.ts <file.csv>");
  const text = await readFile(path, "utf8");
  const { header, records } = csvToRecords(text);
  const phoneCol = findColumn(header, ["phone", "mobile", "number", "phone_number", "mobile_number", "contact"]);
  const nameCol = findColumn(header, ["name", "first_name", "guest_name", "customer_name"]);
  const lastVisitCol = findColumn(header, ["last_visit_date", "last_visit", "last_seen"]);
  if (!phoneCol) throw new Error("CSV must have a 'phone' column");

  let invalid = 0;
  const seen = new Set<string>();
  const values: (typeof customers.$inferInsert)[] = [];

  for (const rec of records) {
    const e164 = normalisePhone(rec[phoneCol] ?? "");
    if (!e164) { invalid++; continue; }
    const hash = phoneHash(e164);
    if (seen.has(hash)) continue;
    seen.add(hash);
    const lvRaw = lastVisitCol ? rec[lastVisitCol] : "";
    const lv = lvRaw ? new Date(lvRaw) : null;
    const lastVisitAt = lv && !isNaN(lv.getTime()) ? lv : null;
    values.push({
      phoneHash: hash,
      phoneEnc: encrypt(e164),
      phoneMasked: mask(e164),
      phoneLast4: e164.slice(-4),
      firstName: nameCol ? rec[nameCol] || null : null,
      source: "legacy_import",
      baselineVisits: 1,
      consentStatus: "legacy_unverified",
      firstSeenAt: lastVisitAt ?? new Date(),
      lastVisitAt,
    });
  }

  let imported = 0;
  for (let i = 0; i < values.length; i += 1000) {
    const batch = values.slice(i, i + 1000);
    const inserted = await db
      .insert(customers)
      .values(batch)
      .onConflictDoNothing({ target: customers.phoneHash })
      .returning({ id: customers.id });
    imported += inserted.length;
  }

  console.log(JSON.stringify({
    totalRows: records.length, imported, invalid,
    inFileDuplicates: records.length - invalid - values.length,
    conflicts: values.length - imported,
  }, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
