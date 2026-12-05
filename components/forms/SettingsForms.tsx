"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateSettingAction, upsertDailyStatsAction, regenerateQrTokenAction } from "@/app/(admin)/settings/actions";

export function VisitWindowForm({ current }: { current: number }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("visitWindow"));
        startTransition(async () => {
          const r = await updateSettingAction("visit_window_hours", v);
          setMsg(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: "Enter a whole number of hours (1–168)" });
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="visitWindow">Visit window (hours)</Label>
        <Input id="visitWindow" name="visitWindow" type="number" min={1} max={168} defaultValue={current} className="w-32" />
      </div>
      <Button type="submit" disabled={isPending}>Save</Button>
      {msg && <p className={`w-full text-sm ${msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>{msg.text}</p>}
    </form>
  );
}

export function ConsentTextForm({ current }: { current: string }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("consentText"));
        startTransition(async () => {
          const r = await updateSettingAction("consent_text", v);
          setMsg(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: "Consent text cannot be empty (max 1000 chars)" });
        });
      }}
    >
      <Label htmlFor="consentText">Consent text (shown on staff form + table card)</Label>
      <Textarea id="consentText" name="consentText" defaultValue={current} rows={3} />
      <Button type="submit" disabled={isPending}>Save</Button>
      {msg && <p className={`text-sm ${msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>{msg.text}</p>}
    </form>
  );
}

export function DailyStatsForm() {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const form = e.currentTarget;
        startTransition(async () => {
          const res = await upsertDailyStatsAction(fd);
          setMsg(res.ok ? "Saved" : res.error ?? "Failed");
          if (res.ok) form.reset();
        });
      }}
    >
      <div className="space-y-1"><Label htmlFor="statDate">Date</Label><Input id="statDate" name="statDate" type="date" required /></div>
      <div className="space-y-1"><Label htmlFor="totalBills">Total bills</Label><Input id="totalBills" name="totalBills" type="number" min={0} /></div>
      <div className="space-y-1"><Label htmlFor="totalCovers">Total covers</Label><Input id="totalCovers" name="totalCovers" type="number" min={0} /></div>
      <div className="flex items-end gap-2"><Button type="submit" disabled={isPending} className="w-full">Save</Button></div>
      {msg && <p className="text-sm text-[var(--color-wood)]/70 sm:col-span-4">{msg}</p>}
    </form>
  );
}

export function RetentionMonthsForm({ current }: { current: number }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault();
      const v = String(new FormData(e.currentTarget).get("retentionMonths"));
      startTransition(async () => {
        const r = await updateSettingAction("retention_months", v);
        setMsg(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: "Enter a whole number of months (1–120)" });
      });
    }}>
      <div className="space-y-1">
        <Label htmlFor="retentionMonths">Months</Label>
        <Input id="retentionMonths" name="retentionMonths" type="number" min={1} max={120} defaultValue={current} className="w-28" />
      </div>
      <Button type="submit" disabled={isPending}>Save</Button>
      {msg && <p className={`w-full text-sm ${msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>{msg.text}</p>}
    </form>
  );
}

export function QrToken({ token, appUrl }: { token: string; appUrl: string }) {
  const [isPending, startTransition] = useTransition();
  const [cur, setCur] = useState(token);
  const url = `${appUrl}/q/${cur}`;
  return (
    <div className="space-y-3">
      {/* Cache-bust on token change so the printed QR matches the URL shown. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/qr?t=${encodeURIComponent(cur)}`} alt="Guest QR code" width={180} height={180} className="rounded-lg border border-[var(--color-wood)]/15 bg-white p-2" />
      <div className="break-all rounded-lg bg-[var(--color-wood)]/5 p-3 font-mono text-sm">{url}</div>
      <Button type="button" variant="outline" size="sm" disabled={isPending}
        onClick={() => startTransition(async () => { const r = await regenerateQrTokenAction(); if (r.token) setCur(r.token); })}>
        Regenerate token
      </Button>
    </div>
  );
}
