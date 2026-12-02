import { retentionCohorts, getKpis } from "@/lib/queries";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ExportButtons from "@/components/forms/ExportButtons";

export const dynamic = "force-dynamic";

function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

export default async function ReportsPage() {
  const [kpis, cohorts] = await Promise.all([getKpis(), retentionCohorts()]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Reports</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Retention cohorts &amp; exports</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Headline</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4 text-sm">
          <Stat label="Legacy return rate" value={pct(kpis.legacyReturnRate)} />
          <Stat label="Overall return rate" value={pct(kpis.overallReturnRate)} />
          <Stat label="Legacy returned" value={`${kpis.legacyReturned}/${kpis.legacyTotal}`} />
          <Stat label="Repeat guests" value={kpis.repeatGuests.toLocaleString()} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Retention cohorts</CardTitle><CardDescription>Weekly cohorts · returned within 14/30/60 days</CardDescription></CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader><TableRow><TableHead>Cohort</TableHead><TableHead>Size</TableHead><TableHead>14d</TableHead><TableHead>30d</TableHead><TableHead>60d</TableHead></TableRow></TableHeader>
              <TableBody>
                {cohorts.length === 0 ? <TableRow><TableCell colSpan={5} className="text-[var(--color-wood)]/60">No data yet</TableCell></TableRow> : cohorts.map((c) => (
                  <TableRow key={c.cohort}>
                    <TableCell>{c.cohort}</TableCell><TableCell>{c.cohortSize}</TableCell>
                    <TableCell>{c.cohortSize ? pct(c.returned14d / c.cohortSize) : "—"}</TableCell>
                    <TableCell>{c.cohortSize ? pct(c.returned30d / c.cohortSize) : "—"}</TableCell>
                    <TableCell>{c.cohortSize ? pct(c.returned60d / c.cohortSize) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {cohorts.length === 0 ? (
              <p className="text-sm text-[var(--color-wood)]/60">No data yet</p>
            ) : cohorts.map((c) => (
              <div key={c.cohort} className="rounded-lg border border-[var(--color-wood)]/15 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{c.cohort}</span>
                  <span className="text-sm text-[var(--color-wood)]/70">size {c.cohortSize}</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
                  <div><div className="text-xs text-[var(--color-wood)]/60">14d</div><div className="font-semibold">{c.cohortSize ? pct(c.returned14d / c.cohortSize) : "—"}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">30d</div><div className="font-semibold">{c.cohortSize ? pct(c.returned30d / c.cohortSize) : "—"}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">60d</div><div className="font-semibold">{c.cohortSize ? pct(c.returned60d / c.cohortSize) : "—"}</div></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <ExportButtons />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-[var(--color-wood)]/5 p-3"><div className="text-xs uppercase tracking-wide text-[var(--color-wood)]/60">{label}</div><div className="mt-1 text-lg font-bold">{value}</div></div>;
}
