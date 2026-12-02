import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import CreateStaffForm from "@/components/forms/CreateStaffForm";
import { StaffRowActions } from "@/components/forms/StaffRowActions";
import { staffStats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const [staff, stats] = await Promise.all([
    db.select().from(users).where(sql`${users.isSystem} = false`).orderBy(users.username),
    staffStats(),
  ]);
  const statByUser = new Map(stats.map((s) => [s.userId, s]));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Staff</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Create / disable staff · reset passwords · per-staff stats</p>
      </div>

      <CreateStaffForm />

      <div className="hidden overflow-x-auto md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead><TableHead>Username</TableHead><TableHead>Role</TableHead>
              <TableHead>Entries</TableHead><TableHead>Invalid %</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.map((u) => {
              const s = statByUser.get(u.id);
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.displayName}</TableCell>
                  <TableCell>@{u.username}</TableCell>
                  <TableCell><Badge variant={u.role === "admin" ? "default" : "secondary"}>{u.role}</Badge></TableCell>
                  <TableCell>{s?.entries ?? 0}</TableCell>
                  <TableCell>{s ? `${(s.invalidRate * 100).toFixed(0)}%` : "0%"}{s?.suspicious ? <Badge variant="destructive" className="ml-1">Review</Badge> : null}</TableCell>
                  <TableCell>{u.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="destructive">Disabled</Badge>}</TableCell>
                  <TableCell>{u.role === "staff" ? <StaffRowActions userId={u.id} isActive={u.isActive} /> : <span className="text-xs text-[var(--color-wood)]/50">—</span>}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-3 md:hidden">
        {staff.length === 0 && <Card className="p-4 text-[var(--color-wood)]/60">No staff yet</Card>}
        {staff.map((u) => {
          const s = statByUser.get(u.id);
          return (
            <Card key={u.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{u.displayName}</div>
                  <div className="truncate text-xs text-[var(--color-wood)]/60">@{u.username}</div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  <Badge variant={u.role === "admin" ? "default" : "secondary"}>{u.role}</Badge>
                  {u.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="destructive">Disabled</Badge>}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div><div className="text-xs text-[var(--color-wood)]/60">Entries</div><div className="font-semibold">{s?.entries ?? 0}</div></div>
                <div><div className="text-xs text-[var(--color-wood)]/60">Invalid %</div><div className="font-semibold">{s ? `${(s.invalidRate * 100).toFixed(0)}%` : "0%"}</div></div>
                <div><div className="text-xs text-[var(--color-wood)]/60">Status</div><div className="font-semibold">{u.isActive ? "On" : "Off"}</div></div>
              </div>
              {s?.suspicious && <div className="mt-2"><Badge variant="destructive">Unusual pattern — review</Badge></div>}
              {u.role === "staff" && (
                <div className="mt-3 border-t border-[var(--color-wood)]/10 pt-3">
                  <StaffRowActions userId={u.id} isActive={u.isActive} />
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
