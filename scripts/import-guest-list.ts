import ExcelJS from "exceljs";
import { eq, sql } from "drizzle-orm";
import { db } from "../lib/db";
import { auditLog, customers } from "../lib/schema";
import { normalisePhone, mask } from "../lib/phone";
import { phoneHash, encrypt } from "../lib/crypto";
import { parseDateOfBirth } from "../lib/dob";

type CellValue = ExcelJS.CellValue;

interface Guest {
  hash: string;
  e164: string;
  name: string | null;
  dob: string | null;
  visit: string | null;
}

interface Merge {
  id: string;
  hash: string;
  phoneMasked: string;
  patch: {
    firstName?: string | null;
    dateOfBirth?: string | null;
    lastVisitAt?: Date;
  };
  reasons: string[];
}

const pad = (n: number) => String(n).padStart(2, "0");

function text(value: CellValue | undefined | null): string | null {
  if (value == null) return null;
  if (typeof value === "object" && "text" in value) return String(value.text ?? "").trim() || null;
  const s = String(value).trim();
  return s || null;
}

function parseDmy(value: CellValue | undefined | null): string | null {
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (m[3].length === 2) year += year <= 30 ? 2000 : 1900;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: tsx scripts/import-guest-list.ts <file.xlsx> [--execute]");
  const execute = process.argv.includes("--execute");

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("Workbook has no worksheets");

  const headerRow = ws.getRow(4);
  const expected = ["Sr.No", "Guest Name", "Contact No", "Date Of Visit", "Date Of Birth", "Date Of W", "Email Id"];
  for (let i = 0; i < expected.length; i++) {
    const value = text(headerRow.getCell(i + 1).value) ?? "";
    if (value.replace(/\s+/g, " ") !== expected[i]) {
      throw new Error(`Unexpected header at column ${i + 1}: ${value}`);
    }
  }

  let totalRows = 0;
  let invalidPhones = 0;
  let inFileDuplicates = 0;
  let dobCells = 0;
  let dobWithoutYear = 0;
  let visitCells = 0;

  const byHash = new Map<string, Guest>();

  ws.eachRow((row, n) => {
    if (n <= 4 || row.actualCellCount === 0) return;
    totalRows++;

    const rawPhone = row.getCell(3).value;
    const e164 = normalisePhone(rawPhone == null ? "" : String(rawPhone));
    if (!e164) {
      invalidPhones++;
      return;
    }

    const hash = phoneHash(e164);
    const name = text(row.getCell(2).value);
    const dobRaw = row.getCell(5).value;
    const visitRaw = row.getCell(4).value;
    if (dobRaw != null && String(dobRaw).trim()) {
      dobCells++;
      if (typeof dobRaw === "number") dobWithoutYear++;
    }
    if (visitRaw != null && String(visitRaw).trim()) visitCells++;

    const dob = parseDmy(dobRaw);
    const visit = parseDmy(visitRaw);
    const parsedDob = dob ? parseDateOfBirth(dob) : null;

    const first = byHash.get(hash);
    if (first) {
      inFileDuplicates++;
      if (!first.name && name) first.name = name;
      if (!first.dob && parsedDob) first.dob = parsedDob;
      if (!first.visit && visit) first.visit = visit;
      return;
    }
    byHash.set(hash, { hash, e164, name, dob: parsedDob, visit });
  });

  const guests = [...byHash.values()];
  const hashes = guests.map((g) => g.hash);
  const existing = new Map<string, {
    id: string;
    firstName: string | null;
    dateOfBirth: string | null;
    lastVisitAt: Date | null;
    consentStatus: string;
    deletedAt: Date | null;
  }>();

  const existingRows = (
    await db.execute<{
      id: string;
      phone_hash: string;
      first_name: string | null;
      date_of_birth: string | null;
      last_visit_at: string | Date | null;
      consent_status: string;
      deleted_at: string | Date | null;
    }>(sql`
      SELECT id, phone_hash, first_name, date_of_birth, last_visit_at, consent_status, deleted_at
      FROM customers
      WHERE phone_hash IN (SELECT jsonb_array_elements_text(${JSON.stringify(hashes)}::jsonb))
    `)
  ).rows;
  for (const r of existingRows) {
    existing.set(r.phone_hash, {
      id: r.id,
      firstName: r.first_name,
      dateOfBirth: r.date_of_birth,
      lastVisitAt: r.last_visit_at ? new Date(r.last_visit_at) : null,
      consentStatus: r.consent_status,
      deletedAt: r.deleted_at ? new Date(r.deleted_at) : null,
    });
  }

  const newValues: (typeof customers.$inferInsert)[] = [];
  const merges: Merge[] = [];
  const protectedHashes: string[] = [];

  for (const g of guests) {
    const row = existing.get(g.hash);
    if (!row) {
      const visitDate = g.visit ? new Date(`${g.visit}T00:00:00Z`) : null;
      newValues.push({
        phoneHash: g.hash,
        phoneEnc: encrypt(g.e164),
        phoneMasked: mask(g.e164),
        phoneLast4: g.e164.slice(-4),
        firstName: g.name,
        dateOfBirth: g.dob,
        source: "legacy_import",
        baselineVisits: 1,
        consentStatus: "legacy_unverified",
        firstSeenAt: visitDate ?? new Date(),
        lastVisitAt: visitDate,
      });
      continue;
    }

    if (row.deletedAt || row.consentStatus === "opted_out") {
      protectedHashes.push(g.hash);
      continue;
    }

    const patch: Merge["patch"] = {};
    const reasons: string[] = [];
    if (g.name && g.name !== row.firstName) {
      patch.firstName = g.name;
      reasons.push("name");
    }
    if (g.dob && g.dob !== row.dateOfBirth) {
      patch.dateOfBirth = g.dob;
      reasons.push("dob");
    }
    if (g.visit) {
      const visit = new Date(`${g.visit}T00:00:00Z`);
      if (!row.lastVisitAt || visit > row.lastVisitAt) {
        patch.lastVisitAt = visit;
        reasons.push("last_visit");
      }
    }
    if (reasons.length) {
      merges.push({ id: row.id, hash: g.hash, phoneMasked: mask(g.e164), patch, reasons });
    }
  }

  const report = {
    dryRun: !execute,
    workbook: path,
    totalRows,
    invalidPhones,
    inFileDuplicates,
    uniqueNumbers: guests.length,
    dobCells,
    dobWithoutYear,
    dobParsed: guests.filter((g) => g.dob).length,
    visitCells,
    visitDatesParsed: guests.filter((g) => g.visit).length,
    existingInDb: existing.size,
    newToInsert: newValues.length,
    merges: merges.length,
    protected: protectedHashes.length,
    sampleNew: newValues.slice(0, 5).map((v) => ({
      phone: v.phoneMasked,
      name: v.firstName,
      dob: v.dateOfBirth,
      visit: v.lastVisitAt ? v.lastVisitAt.toISOString().slice(0, 10) : null,
    })),
    sampleMerges: merges.slice(0, 10).map((m) => ({ phone: m.phoneMasked, reasons: m.reasons })),
    sampleProtected: protectedHashes.map((h) => mask(guests.find((g) => g.hash === h)!.e164)),
  };

  if (!execute) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(0);
  }

  let inserted = 0;
  await db.transaction(async (tx) => {
    for (let i = 0; i < newValues.length; i += 100) {
      const done = await tx
        .insert(customers)
        .values(newValues.slice(i, i + 100))
        .onConflictDoNothing({ target: customers.phoneHash })
        .returning({ id: customers.id });
      inserted += done.length;
    }
    for (const m of merges) {
      await tx.update(customers).set(m.patch).where(eq(customers.id, m.id));
    }
    await tx.insert(auditLog).values({
      userId: null,
      action: "import_guest_list",
      meta: { ...report, inserted, merged: merges.length },
    });
  });

  console.log(JSON.stringify({ ...report, dryRun: false, inserted, merged: merges.length }, null, 2));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
