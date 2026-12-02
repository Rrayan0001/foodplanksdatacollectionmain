"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ExportButtons() {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function downloadFull() {
    setErr(null);
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ full: true, password }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setErr(j.error ?? "Export failed");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `foodplanks-full-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    setPassword("");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Masked export</CardTitle><CardDescription>CSV with masked numbers. Audited.</CardDescription></CardHeader>
        <CardContent>
          <a href="/api/export?masked=1" className="block"><Button type="button" className="w-full sm:w-auto">Download masked CSV</Button></a>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Full-number export</CardTitle><CardDescription>Re-enter your admin password. Audited.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="export-pw">Admin password</Label>
            <Input id="export-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <Button type="button" variant="destructive" className="w-full sm:w-auto" onClick={downloadFull} disabled={!password}>Download full CSV</Button>
          {err && <p className="text-sm text-[var(--color-error)]">{err}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
