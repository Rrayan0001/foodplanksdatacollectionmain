"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { importLegacyCsv, type ImportReport } from "@/app/(admin)/import/actions";

export default function ImportForm({ locked }: { locked: boolean }) {
  const [report, setReport] = useState<ImportReport | null>(null);
  const [isPending, startTransition] = useTransition();

  if (locked) {
    return (
      <Card className="p-5">
        <CardTitle>Import locked</CardTitle>
        <CardDescription className="mt-1">Legacy import already ran. Re-enable it in <a href="/settings" className="underline">Settings</a> to run again.</CardDescription>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import legacy customers</CardTitle>
        <CardDescription>
          CSV with a <code>phone</code> column (required); optional <code>name</code>, <code>last_visit_date</code>.
          Invalid rows are dropped, duplicates removed, batched inserts of 1,000. Imported as
          <code> legacy_import</code>, baseline 1 visit, <code>legacy_unverified</code> consent.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(async () => setReport(await importLegacyCsv(fd)));
          }}
          className="space-y-3"
        >
          <input
            type="file" name="file" accept=".csv,text/csv" required
            className="block w-full cursor-pointer rounded-lg border border-dashed border-[var(--color-wood)]/30 bg-[var(--color-wood)]/5 p-4 text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[var(--color-wood)]/10 file:px-3 file:py-2 file:text-sm"
          />
          <Button type="submit" className="w-full sm:w-auto" disabled={isPending}>{isPending ? "Importing…" : "Import CSV"}</Button>
        </form>

        {report && (
          <div className={`rounded-lg border p-4 text-sm ${report.ok ? "border-[var(--color-success)]/30 bg-[var(--color-success)]/10" : "border-[var(--color-error)]/30 bg-[var(--color-error)]/10"}`}>
            {report.ok ? (
              <>
                <p className="font-semibold text-[var(--color-success)]">Import complete</p>
                <ul className="mt-2 space-y-1">
                  <li>Total rows: <strong>{report.totalRows}</strong></li>
                  <li>Imported: <strong>{report.imported}</strong></li>
                  <li>Invalid (dropped): <strong>{report.invalid}</strong></li>
                  <li>Duplicates: <strong>{report.duplicates}</strong> (in-file {report.inFileDuplicates} · already-existing {report.conflicts})</li>
                </ul>
                <p className="mt-2 text-[var(--color-wood)]/70">Page is now locked. Re-enable in Settings to import again.</p>
              </>
            ) : (
              <p className="text-[var(--color-error)]">{report.error}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
