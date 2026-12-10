"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDisplay } from "@/lib/phone";
import { todayIst } from "@/lib/dob";
import { submitQrEntry } from "@/app/q/[token]/actions";

export default function QrEntryForm({ token, consentText }: { token: string; consentText: string }) {
  const [phone, setPhone] = useState("");
  const [table, setTable] = useState("");
  const [party, setParty] = useState("");
  const [name, setName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="rounded-xl bg-[var(--color-success)]/10 p-6 text-center">
        <p className="text-xl">Saved ✓</p>
        <p className="mt-1 text-sm text-[var(--color-wood)]/70">Thank you!</p>
        <Button type="button" variant="outline" className="mt-4" onClick={() => { setDone(false); setPhone(""); setName(""); setParty(""); setTable(""); setDateOfBirth(""); }}>Add another</Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setErr(null);
        const fd = new FormData();
        fd.set("phone", phone); fd.set("table", table); fd.set("party", party); fd.set("name", name); fd.set("date_of_birth", dateOfBirth); fd.set("consent", "on");
        startTransition(async () => {
          const res = await submitQrEntry(token, fd);
          if (res.ok) setDone(true);
          else setErr(res.error ?? "Please check your number");
        });
      }}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="phone">Your mobile number</Label>
        <Input id="phone" value={phone} onChange={(e) => setPhone(formatDisplay(e.target.value))} inputMode="numeric" autoComplete="tel" enterKeyHint="next" placeholder="99759 85300" maxLength={11} required className="text-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label htmlFor="table">Table (optional)</Label><Input id="table" value={table} onChange={(e) => setTable(e.target.value)} inputMode="numeric" /></div>
        <div className="space-y-2"><Label htmlFor="party">Party size (optional)</Label><Input id="party" value={party} onChange={(e) => setParty(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={2} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="name">First name (optional)</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></div>
      <div className="space-y-2"><Label htmlFor="date_of_birth">Date of birth (optional)</Label><Input id="date_of_birth" type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} min="1900-01-01" max={todayIst()} autoComplete="bday" /></div>
      <p className="text-xs leading-relaxed text-[var(--color-wood)]/70">
        {consentText} <a href="/privacy" target="_blank" className="underline">Privacy</a>
      </p>
      {err && <p className="text-sm text-[var(--color-error)]">{err}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={isPending}>{isPending ? "Saving…" : "Save my number"}</Button>
    </form>
  );
}
