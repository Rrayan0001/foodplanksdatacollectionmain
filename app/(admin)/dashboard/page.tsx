import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  getKpis, entriesPerDay, newVsReturningPerDay, visitFrequency,
  retentionCohorts, busiestWeekdays, busiestHours, captureRate, staffStats,
} from "@/lib/queries";
import {
  EntriesPerDayChart, NewVsReturningChart, FrequencyChart, WeekdayChart, HourChart, CaptureRateChart,
} from "@/components/charts/Charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

function pct(n: number): string { return `${(n * 100).toFixed(1)}%`; }

export default async function DashboardPage() {
  const [kpis, entries90, newRet, freq, cohorts, weekdays, hours, capture, staff] = await Promise.all([
    getKpis(),
    entriesPerDay(90),
    newVsReturningPerDay(30),
    visitFrequency(),
    retentionCohorts(),
    busiestWeekdays(),
    busiestHours(),
    captureRate(30),
    staffStats(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Dashboard</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Customer visits &amp; retention · Food Planks</p>
      </div>

      {/* KPI cards. Spec §8.3. */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Total customers" value={kpis.totalCustomers.toLocaleString()} />
        <Kpi label="Legacy customers" value={kpis.legacyTotal.toLocaleString()} />
        <Kpi label="Legacy returned" value={kpis.legacyReturned.toLocaleString()} hint={pct(kpis.legacyReturnRate)} />
        <Kpi label="New guests (portal)" value={kpis.portalNew.toLocaleString()} />
        <Kpi label="Repeat guests" value={kpis.repeatGuests.toLocaleString()} />
        <Kpi label="Overall return rate" value={pct(kpis.overallReturnRate)} />
        <Kpi label="Today's entries" value={kpis.todayEntries.toLocaleString()} />
        <Kpi label="Legacy not seen" value={kpis.legacyNotSeen.toLocaleString()} />
      </div>

      {/* Headline metric. Spec §8.3 legacy return rate. */}
      <Card>
        <CardHeader>
          <CardTitle>Legacy return rate</CardTitle>
          <CardDescription>% of the imported base seen again since launch — your headline metric</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold text-[var(--color-primary)]">{pct(kpis.legacyReturnRate)}</div>
          <div className="mt-1 text-sm text-[var(--color-wood)]/70">{kpis.legacyReturned.toLocaleString()} of {kpis.legacyTotal.toLocaleString()} imported guests returned</div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Entries per day" desc="Last 90 days">
          <EntriesPerDayChart data={entries90} />
        </ChartCard>
        <ChartCard title="New vs returning guests per day" desc="Last 30 days">
          <NewVsReturningChart data={newRet} />
        </ChartCard>
        <ChartCard title="Visit frequency distribution" desc="1, 2, 3, 4, 5+ visits">
          <FrequencyChart data={freq} />
        </ChartCard>
        <ChartCard title="Busiest weekdays" desc="Entries by day of week">
          <WeekdayChart data={weekdays} />
        </ChartCard>
        <ChartCard title="Busiest hours" desc="Entries by hour (Asia/Kolkata)">
          <HourChart data={hours} />
        </ChartCard>
        <ChartCard title="Capture rate" desc="Entries ÷ daily bills (set in Settings)">
          <CaptureRateChart data={capture} />
        </ChartCard>
      </div>

      {/* Retention cohorts. Spec §8.3 + reference §13. */}
      <Card>
        <CardHeader>
          <CardTitle>Retention cohorts</CardTitle>
          <CardDescription>Of guests first seen in week W, % returned within 14 / 30 / 60 days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Cohort (week)</TableHead><TableHead>Size</TableHead><TableHead>14d</TableHead><TableHead>30d</TableHead><TableHead>60d</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {cohorts.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-[var(--color-wood)]/60">No data yet</TableCell></TableRow>
                ) : cohorts.map((c) => (
                  <TableRow key={c.cohort}>
                    <TableCell>{c.cohort}</TableCell>
                    <TableCell>{c.cohortSize}</TableCell>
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

      {/* Per-staff table + fraud flags. Spec §8.3. Admin only (this page is admin). */}
      <Card>
        <CardHeader>
          <CardTitle>Per-staff activity</CardTitle>
          <CardDescription>Entries · duplicate % · invalid % · entries/hour. Flags unusual patterns.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff</TableHead><TableHead>Entries</TableHead><TableHead>Attempts</TableHead>
                  <TableHead>Duplicate %</TableHead><TableHead>Invalid %</TableHead><TableHead>Entries/hour</TableHead><TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-[var(--color-wood)]/60">No staff activity yet</TableCell></TableRow>
                ) : staff.map((s) => (
                  <TableRow key={s.userId}>
                    <TableCell className="font-medium">{s.displayName}<span className="block text-xs text-[var(--color-wood)]/50">@{s.username}</span></TableCell>
                    <TableCell>{s.entries}</TableCell>
                    <TableCell>{s.totalAttempts}</TableCell>
                    <TableCell>{pct(s.duplicateRate)}</TableCell>
                    <TableCell className={s.invalidRate >= 0.4 ? "font-semibold text-[var(--color-error)]" : ""}>{pct(s.invalidRate)}</TableCell>
                    <TableCell>{s.entriesPerHour.toFixed(1)}</TableCell>
                    <TableCell>{s.suspicious && <Badge variant="destructive">Review</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-3 md:hidden">
            {staff.length === 0 ? (
              <p className="text-sm text-[var(--color-wood)]/60">No staff activity yet</p>
            ) : staff.map((s) => (
              <div key={s.userId} className="rounded-lg border border-[var(--color-wood)]/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold">{s.displayName}<span className="ml-1 text-xs font-normal text-[var(--color-wood)]/50">@{s.username}</span></span>
                  {s.suspicious && <Badge variant="destructive">Review</Badge>}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
                  <div><div className="text-xs text-[var(--color-wood)]/60">Entries</div><div className="font-semibold">{s.entries}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">Dup %</div><div className="font-semibold">{pct(s.duplicateRate)}</div></div>
                  <div><div className="text-xs text-[var(--color-wood)]/60">Invalid %</div><div className={`font-semibold ${s.invalidRate >= 0.4 ? "text-[var(--color-error)]" : ""}`}>{pct(s.invalidRate)}</div></div>
                </div>
                <div className="mt-2 flex gap-4 text-xs text-[var(--color-wood)]/60">
                  <span>Attempts {s.totalAttempts}</span>
                  <span>{s.entriesPerHour.toFixed(1)} entries/hour</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-wood)]/60">{label}</div>
      <div className="mt-1 text-2xl font-bold text-[var(--color-primary)]">{value}</div>
      {hint && <div className="text-xs text-[var(--color-wood)]/60">{hint}</div>}
    </Card>
  );
}

function ChartCard({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{desc}</CardDescription></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
