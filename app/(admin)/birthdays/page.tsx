import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import BirthdayRevealButton from "@/components/forms/BirthdayRevealButton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getBirthdayCaptureCount, getPendingBirthdays } from "@/lib/birthdays";
import { BIRTHDAY_LOOKAHEAD_DAYS } from "@/lib/dob";
import { markBirthdayReminderDone, refreshBirthdayReminders } from "./actions";

export const dynamic = "force-dynamic";

export default async function BirthdaysPage() {
  const [pending, captured] = await Promise.all([
    getPendingBirthdays(),
    getBirthdayCaptureCount(),
  ]);
  const due = pending.filter((p) => !p.done);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--color-primary)]">Birthdays</h1>
          <p className="text-sm text-[var(--color-wood)]/70">
            Upcoming guest birthdays in the next {BIRTHDAY_LOOKAHEAD_DAYS} days · internal reminders only, no messages are sent
          </p>
        </div>
        <form action={refreshBirthdayReminders}>
          <Button type="submit" variant="outline" size="sm">Refresh reminders</Button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-wood)]/60">Due reminders</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-primary)]">{due.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-wood)]/60">Birthdays on file</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-primary)]">{captured.toLocaleString()}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-wood)]/60">Lookahead</div>
          <div className="mt-1 text-2xl font-bold text-[var(--color-primary)]">{BIRTHDAY_LOOKAHEAD_DAYS} days</div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming birthdays</CardTitle>
          <CardDescription>Shown as soon as a date of birth is saved. Mark a reminder done after you have handled it.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Guest</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {due.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-[var(--color-wood)]/60">No birthdays in the next {BIRTHDAY_LOOKAHEAD_DAYS} days</TableCell></TableRow>
                ) : due.map((r) => (
                  <TableRow key={r.customerId}>
                    <TableCell>
                      <div className="font-medium">{fmt(r.reminderDate)}</div>
                      <div className="text-xs text-[var(--color-wood)]/60">{dueLabel(r.daysAway)}</div>
                    </TableCell>
                    <TableCell>{r.firstName ?? <span className="text-[var(--color-wood)]/50">No name</span>}</TableCell>
                    <TableCell>
                      <div className="font-mono text-xs">{r.phoneMasked}</div>
                      <BirthdayRevealButton customerId={r.customerId} />
                    </TableCell>
                    <TableCell><DoneButton customerId={r.customerId} reminderDate={r.reminderDate} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {due.length === 0 ? (
              <p className="text-sm text-[var(--color-wood)]/60">No birthdays in the next {BIRTHDAY_LOOKAHEAD_DAYS} days</p>
            ) : due.map((r) => (
              <div key={r.customerId} className="rounded-lg border border-[var(--color-wood)]/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{r.firstName ?? "No name"}</span>
                  <Badge variant={r.daysAway === 0 ? "success" : "secondary"}>{dueLabel(r.daysAway)}</Badge>
                </div>
                <div className="mt-1 text-xs text-[var(--color-wood)]/70">{fmt(r.reminderDate)} · {r.phoneMasked}</div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <BirthdayRevealButton customerId={r.customerId} />
                  <DoneButton customerId={r.customerId} reminderDate={r.reminderDate} />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DoneButton({ customerId, reminderDate }: { customerId: string; reminderDate: string }) {
  return (
    <form action={markBirthdayReminderDone.bind(null, customerId, reminderDate)}>
      <Button type="submit" variant="outline" size="sm">Mark done</Button>
    </form>
  );
}

function dueLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

function fmt(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
