import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLog, users } from "@/lib/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const { action } = await searchParams;

  let q = db
    .select({
      id: auditLog.id, action: auditLog.action, targetId: auditLog.targetId, meta: auditLog.meta,
      ip: auditLog.ip, createdAt: auditLog.createdAt, userName: users.displayName, username: users.username,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.userId))
    .$dynamic();

  if (action) q = q.where(eq(auditLog.action, action));
  const rows = await q.orderBy(desc(auditLog.createdAt)).limit(500);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Audit log</h1>
        <p className="text-sm text-[var(--color-wood)]/70">login · reveal · export · import · delete · settings · staff</p>
      </div>
      <Card><CardContent className="p-0">
        <div className="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Target</TableHead><TableHead>IP</TableHead><TableHead>Meta</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.length === 0 ? <TableRow><TableCell colSpan={6} className="p-4 text-[var(--color-wood)]/60">No audit entries</TableCell></TableRow> : rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(r.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{r.userName ?? r.username ?? "—"}</TableCell>
                  <TableCell><Badge variant="secondary">{r.action}</Badge></TableCell>
                  <TableCell className="text-xs">{r.targetId ?? "—"}</TableCell>
                  <TableCell className="text-xs">{r.ip ?? "—"}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-[var(--color-wood)]/60">{r.meta ? JSON.stringify(r.meta) : ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="space-y-3 p-4 md:hidden">
          {rows.length === 0 ? <p className="text-sm text-[var(--color-wood)]/60">No audit entries</p> : rows.map((r) => (
            <div key={r.id} className="rounded-lg border border-[var(--color-wood)]/15 p-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">{r.action}</Badge>
                <span className="truncate text-xs text-[var(--color-wood)]/60">{r.userName ?? r.username ?? "—"}</span>
              </div>
              <div className="mt-1.5 text-xs text-[var(--color-wood)]/70">{new Date(r.createdAt).toLocaleString()}</div>
              {(r.targetId || r.ip) && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--color-wood)]/60">
                  {r.targetId && <span className="break-all">target {r.targetId}</span>}
                  {r.ip && <span>ip {r.ip}</span>}
                </div>
              )}
              {r.meta ? <div className="mt-1 break-all text-xs text-[var(--color-wood)]/50">{JSON.stringify(r.meta)}</div> : null}
            </div>
          ))}
        </div>
      </CardContent></Card>
    </div>
  );
}
