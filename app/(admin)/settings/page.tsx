import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { dailyStats } from "@/lib/schema";
import { getSettings } from "@/lib/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VisitWindowForm, ConsentTextForm, DailyStatsForm, QrToken, RetentionMonthsForm } from "@/components/forms/SettingsForms";
import { ToggleSetting } from "@/components/forms/ToggleSetting";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [s, recentStats] = await Promise.all([
    getSettings([
      "visit_window_hours", "consent_text", "import_locked", "staff_self_count",
      "qr_enabled", "qr_token", "retention_months",
    ]),
    db.select().from(dailyStats).orderBy(desc(dailyStats.statDate)).limit(10),
  ]);
  const visitWindow = s.visit_window_hours;
  const consentText = s.consent_text;
  const importLocked = s.import_locked;
  const staffSelf = s.staff_self_count;
  const qrEnabled = s.qr_enabled;
  const qrToken = s.qr_token;
  const retentionMonths = s.retention_months;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[var(--color-primary)]">Settings</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Visit window · consent text · daily stats · QR · locks</p>
      </div>

      <Card><CardHeader><CardTitle>Visit window</CardTitle><CardDescription>Repeat entries inside this window are ignored for counting. Default 6 hours.</CardDescription></CardHeader>
        <CardContent><VisitWindowForm current={Number(visitWindow ?? "6")} /></CardContent></Card>

      <Card><CardHeader><CardTitle>Consent text</CardTitle><CardDescription>Shown on the staff form and table/bill card. Link to /privacy.</CardDescription></CardHeader>
        <CardContent><ConsentTextForm current={consentText ?? ""} /></CardContent></Card>

      <Card><CardHeader><CardTitle>Daily bills / covers</CardTitle><CardDescription>Retention denominator → capture rate. Spec §4.2 / §8.3.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <DailyStatsForm />
          {recentStats.length > 0 && (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Bills</TableHead><TableHead>Covers</TableHead></TableRow></TableHeader>
              <TableBody>{recentStats.map((s) => (
                <TableRow key={s.statDate}><TableCell>{s.statDate}</TableCell><TableCell>{s.totalBills ?? "—"}</TableCell><TableCell>{s.totalCovers ?? "—"}</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          )}
        </CardContent></Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Staff self count</CardTitle><CardDescription>Optional: staff see their own entry count today. Off = total secrecy.</CardDescription></CardHeader>
          <CardContent><ToggleSetting settingKey="staff_self_count" value={staffSelf === "1"} onLabel="On" offLabel="Off" /></CardContent></Card>

        <Card><CardHeader><CardTitle>Guest QR self-entry</CardTitle><CardDescription>Guests scan a QR to enter their own number.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <ToggleSetting settingKey="qr_enabled" value={qrEnabled !== "0"} onLabel="On" offLabel="Off" />
            {qrEnabled !== "0" && <QrToken token={qrToken ?? ""} appUrl={appUrl} />}
          </CardContent></Card>

        <Card><CardHeader><CardTitle>Import lock</CardTitle><CardDescription>Lock the one-time legacy import. Re-enable here to run again.</CardDescription></CardHeader>
          <CardContent><ToggleSetting settingKey="import_locked" value={importLocked === "1"} onLabel="Locked" offLabel="Unlocked" /></CardContent></Card>

        <Card><CardHeader><CardTitle>Data retention</CardTitle><CardDescription>Anonymise customers with no visit for N+ months (monthly cron). Default 24.</CardDescription></CardHeader>
          <CardContent><RetentionMonthsForm current={Number(retentionMonths ?? "24")} /></CardContent></Card>
      </div>
    </div>
  );
}
