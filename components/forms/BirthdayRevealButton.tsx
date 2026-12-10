"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { revealBirthdayPhone } from "@/app/(admin)/birthdays/actions";

export default function BirthdayRevealButton({ reminderId }: { reminderId: number }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (phone) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-[var(--color-wood)]/10 px-2 py-1 font-mono text-sm">{phone}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigator.clipboard?.writeText(phone).catch(() => {})}
        >
          Copy
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setPhone(null)}>Hide</Button>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const res = await revealBirthdayPhone(reminderId);
            if (res.ok && res.phone) setPhone(res.phone);
            else setErr(res.error ?? "Failed");
          })
        }
      >
        {isPending ? "…" : "Reveal number"}
      </Button>
      {err && <p className="text-xs text-[var(--color-error)]">{err}</p>}
    </div>
  );
}
