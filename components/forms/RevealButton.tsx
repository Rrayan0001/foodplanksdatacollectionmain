"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { revealPhone } from "@/app/(admin)/customers/actions";

// Admin reveal. Every reveal audited server-side. Spec §4.3.
export default function RevealButton({ customerId }: { customerId: string }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (phone) {
    return (
      <div className="flex items-center gap-2">
        <span className="rounded bg-[var(--color-wood)]/10 px-2 py-1 font-mono text-sm">{phone}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => setPhone(null)}>Hide</Button>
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
            const res = await revealPhone(customerId);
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
