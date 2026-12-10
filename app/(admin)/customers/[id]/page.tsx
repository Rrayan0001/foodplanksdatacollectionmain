import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { customers, visits, users } from "@/lib/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import RevealButton from "@/components/forms/RevealButton";
import CustomerActions from "@/components/forms/CustomerActions";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [c] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  if (!c) notFound();

  const [{ total }] = (
    await db.execute<{ total: number }>(sql`
      SELECT (${c.baselineVisits} + COUNT(v.id))::int AS total FROM visits v WHERE v.customer_id=${id}
    `)
  ).rows as { total: number }[];

  const timeline = await db
    .select({
      id: visits.id, visitedAt: visits.visitedAt, channel: visits.channel, tableNo: visits.tableNo,
      partySize: visits.partySize, staffName: users.displayName, staffUsername: users.username,
    })
    .from(visits)
    .leftJoin(users, eq(users.id, visits.capturedBy))
    .where(eq(visits.customerId, id))
    .orderBy(desc(visits.visitedAt));

  return (
    <div className="space-y-5">
      <Link href="/customers"><Button variant="outline" size="sm">← Customers</Button></Link>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="font-mono text-lg">{c.phoneMasked} – {total}</CardTitle>
              <CardDescription>{c.firstName ?? "No name"} · {c.source === "legacy_import" ? "Legacy" : "Portal"} · baseline {c.baselineVisits}</CardDescription>
            </div>
            <div className="flex flex-col items-end gap-2">
              {c.consentStatus === "opted_out" ? <Badge variant="destructive">Opted out</Badge>
                : c.consentStatus === "legacy_unverified" ? <Badge variant="warning">Legacy unverified</Badge>
                : <Badge variant="success">Notice given</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-sm">
            <Field label="Date of birth" value={c.dateOfBirth ?? "—"} />
            <Field label="First seen" value={fmt(c.firstSeenAt)} />
            <Field label="Last visit" value={fmt(c.lastVisitAt)} />
            <Field label="Consent at" value={fmt(c.consentAt)} />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <RevealButton customerId={c.id} />
            <CustomerActions customerId={c.id} optedOut={c.consentStatus === "opted_out"} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Visit timeline</CardTitle><CardDescription>{timeline.length} portal visit{timeline.length === 1 ? "" : "s"}</CardDescription></CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Channel</TableHead><TableHead>Table</TableHead><TableHead>Party</TableHead><TableHead>Captured by</TableHead></TableRow></TableHeader>
              <TableBody>
                {timeline.length === 0 ? <TableRow><TableCell colSpan={5} className="text-[var(--color-wood)]/60">No portal visits yet{c.baselineVisits ? " (legacy baseline counts as 1)" : ""}</TableCell></TableRow> : timeline.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="text-xs">{new Date(v.visitedAt).toLocaleString()}</TableCell>
                    <TableCell><Badge variant={v.channel === "qr" ? "warning" : "secondary"}>{v.channel}</Badge></TableCell>
                    <TableCell>{v.tableNo ?? "—"}</TableCell>
                    <TableCell>{v.partySize ?? "—"}</TableCell>
                    <TableCell>{v.staffName ?? v.staffUsername ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--color-wood)]/60">No portal visits yet{c.baselineVisits ? " (legacy baseline counts as 1)" : ""}</p>
            ) : timeline.map((v) => (
              <div key={v.id} className="rounded-lg border border-[var(--color-wood)]/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium">{new Date(v.visitedAt).toLocaleString()}</span>
                  <Badge variant={v.channel === "qr" ? "warning" : "secondary"}>{v.channel}</Badge>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
                  <div><div className="text-xs text-[var(--color-wood)]/60">Table</div><div className="font-semibold">{v.tableNo ?? "—"}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">Party</div><div className="font-semibold">{v.partySize ?? "—"}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">By</div><div className="truncate font-semibold">{v.staffName ?? v.staffUsername ?? "—"}</div></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <div><div className="text-xs uppercase tracking-wide text-[var(--color-wood)]/50">{label}</div><div>{value}</div></div>;
}
function fmt(d: Date | string | null): string { return d ? new Date(d).toLocaleString() : "—"; }
