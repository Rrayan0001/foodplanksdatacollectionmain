import Link from "next/link";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { phoneHash } from "@/lib/crypto";
import { normalisePhone, last4 } from "@/lib/phone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

interface CustomerRow {
  id: string; phone_masked: string; total_visits: number; source: string;
  first_seen_at: string; last_visit_at: string | null; consent_status: string; first_name: string | null;
}

async function searchCustomers(params: Record<string, string | undefined>): Promise<CustomerRow[]> {
  const q = (params.q ?? "").trim();
  const filter = params.filter ?? "";
  const source = params.source ?? "";

  const conditions: SQL[] = [sql`c.deleted_at IS NULL`];

  if (q) {
    const e164 = normalisePhone(q);
    const digits = q.replace(/\D/g, "");
    const l4 = last4(q);
    if (e164) {
      conditions.push(sql`c.phone_hash = ${phoneHash(e164)}`); // full number -> hash match
    } else if (l4 && digits.length >= 4 && digits.length < 10) {
      conditions.push(sql`c.phone_last4 = ${l4}`); // last-4-digit search
    } else {
      conditions.push(sql`(c.phone_masked ILIKE ${"%" + q + "%"} OR c.first_name ILIKE ${"%" + q + "%"})`);
    }
  }

  if (source === "legacy") conditions.push(sql`c.source='legacy_import'`);
  if (source === "portal") conditions.push(sql`c.source='portal'`);

  if (filter === "legacy_returned") conditions.push(sql`c.source='legacy_import' AND EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=c.id)`);
  if (filter === "legacy_not_seen") conditions.push(sql`c.source='legacy_import' AND NOT EXISTS (SELECT 1 FROM visits v WHERE v.customer_id=c.id)`);
  if (filter === "2plus") conditions.push(sql`c.baseline_visits + COALESCE((SELECT count(*) FROM visits v WHERE v.customer_id=c.id),0) >= 2`);
  if (filter === "3plus") conditions.push(sql`c.baseline_visits + COALESCE((SELECT count(*) FROM visits v WHERE v.customer_id=c.id),0) >= 3`);

  if (params.from) conditions.push(sql`c.last_visit_at >= ${params.from}`);
  if (params.to) conditions.push(sql`c.last_visit_at < (${params.to})::date + interval '1 day'`);

  let where = conditions[0];
  for (let i = 1; i < conditions.length; i++) where = sql`${where} AND ${conditions[i]}`;

  const query = sql`
    SELECT c.id, c.phone_masked, c.source, c.consent_status, c.first_name,
           c.first_seen_at::text, c.last_visit_at::text,
           (c.baseline_visits + COALESCE((SELECT count(*) FROM visits v WHERE v.customer_id=c.id),0))::int AS total_visits
    FROM customers c
    WHERE ${where}
    ORDER BY total_visits DESC, c.last_visit_at DESC NULLS LAST
    LIMIT 500`;

  const res = await db.execute(query);
  return res.rows as unknown as CustomerRow[];
}

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const rows = await searchCustomers(params);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Customers</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Masked numbers · visit counts · {rows.length} shown</p>
      </div>

      <Card className="p-4">
        <form className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
          <Input name="q" defaultValue={params.q ?? ""} placeholder="Last 4 digits or full number" autoComplete="off" />
          <select name="source" defaultValue={params.source ?? ""} className="h-12 rounded-lg border border-[var(--color-wood)]/30 bg-white px-3 text-base">
            <option value="">All sources</option>
            <option value="legacy">Legacy</option>
            <option value="portal">Portal</option>
          </select>
          <select name="filter" defaultValue={params.filter ?? ""} className="h-12 rounded-lg border border-[var(--color-wood)]/30 bg-white px-3 text-base">
            <option value="">All</option>
            <option value="legacy_returned">Legacy returned</option>
            <option value="legacy_not_seen">Legacy not seen</option>
            <option value="2plus">2+ visits</option>
            <option value="3plus">3+ visits</option>
          </select>
          <Input type="date" name="from" defaultValue={params.from ?? ""} aria-label="Last visit from" />
          <Input type="date" name="to" defaultValue={params.to ?? ""} aria-label="Last visit to" />
          <div className="flex gap-2"><Button type="submit" className="w-full">Search</Button></div>
        </form>
      </Card>

      <div className="hidden overflow-x-auto lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead><TableHead>Count</TableHead><TableHead>Source</TableHead>
              <TableHead>First seen</TableHead><TableHead>Last visit</TableHead><TableHead>Consent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? <TableRow><TableCell colSpan={6} className="text-[var(--color-wood)]/60">No customers</TableCell></TableRow> : rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Link href={`/customers/${c.id}`} className="font-medium underline-offset-2 hover:underline">{c.phone_masked}</Link>{c.first_name ? <span className="block text-xs text-[var(--color-wood)]/50">{c.first_name}</span> : null}</TableCell>
                <TableCell className="font-semibold">{c.total_visits}</TableCell>
                <TableCell><Badge variant={c.source === "legacy_import" ? "warning" : "secondary"}>{c.source === "legacy_import" ? "Legacy" : "Portal"}</Badge></TableCell>
                <TableCell className="text-xs">{fmt(c.first_seen_at)}</TableCell>
                <TableCell className="text-xs">{fmt(c.last_visit_at)}</TableCell>
                <TableCell><ConsentBadge s={c.consent_status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-3 lg:hidden">
        {rows.length === 0 ? <Card className="p-4 text-[var(--color-wood)]/60">No customers</Card> : rows.map((c) => (
          <Link key={c.id} href={`/customers/${c.id}`}>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{c.phone_masked}</span>
                <span className="rounded-full bg-[var(--color-wood)]/10 px-2 py-0.5 text-sm font-bold">{c.total_visits}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--color-wood)]/60">
                <Badge variant={c.source === "legacy_import" ? "warning" : "secondary"}>{c.source === "legacy_import" ? "Legacy" : "Portal"}</Badge>
                <span>last {fmt(c.last_visit_at)}</span>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function fmt(d: string | null): string { return d ? new Date(d).toLocaleDateString() : "—"; }

function ConsentBadge({ s }: { s: string }) {
  if (s === "opted_out") return <Badge variant="destructive">Opted out</Badge>;
  if (s === "legacy_unverified") return <Badge variant="warning">Unverified</Badge>;
  return <Badge variant="success">Notice given</Badge>;
}
