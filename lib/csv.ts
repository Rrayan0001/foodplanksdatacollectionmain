// Minimal robust CSV parser: quotes, escaped quotes (""), CRLF, BOM. No deps.
export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;
  const pushField = () => { row.push(field); field = ""; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"') { inQuotes = true; i++; continue; }
    if (ch === ",") { pushField(); i++; continue; }
    if (ch === "\r") { i++; continue; }
    if (ch === "\n") { pushRow(); i++; continue; }
    field += ch; i++;
  }
  // last field/row if any content
  if (field.length > 0 || row.length > 0) pushRow();
  // drop fully-empty trailing rows
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

// Map parsed CSV to records keyed by header. Returns { header, records }.
export function csvToRecords(text: string): { header: string[]; records: Record<string, string>[] } {
  const rows = parseCsv(text);
  if (rows.length === 0) return { header: [], records: [] };
  const header = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    header.forEach((h, idx) => { rec[h] = (r[idx] ?? "").trim(); });
    return rec;
  });
  return { header, records };
}

// Normalise a header so "Mobile Number", "mobile_number" and "Mobile-Number"
// all compare equal. Real-world Excel exports use spaces/casing freely.
function normaliseHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

// Find a column key from a set of candidates (case/space/underscore-insensitive).
export function findColumn(header: string[], candidates: string[]): string | null {
  const normalised = header.map(normaliseHeader);
  for (const c of candidates) {
    const idx = normalised.indexOf(normaliseHeader(c));
    if (idx >= 0) return header[idx];
  }
  return null;
}
