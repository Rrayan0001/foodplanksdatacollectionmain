"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setOptedOut, anonymiseCustomer } from "@/app/(admin)/customers/actions";

export default function CustomerActions({ customerId, optedOut }: { customerId: string; optedOut: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button" variant="outline" disabled={isPending}
          onClick={() => startTransition(async () => {
            setMsg(null);
            const r = await setOptedOut(customerId, !optedOut);
            if (!r.ok) setMsg({ ok: false, text: r.error ?? "Could not update" });
          })}
        >
          {optedOut ? "Mark not opted out" : "Mark opted out"}
        </Button>
        <Button
          type="button" variant="destructive" disabled={isPending}
          onClick={() => {
            if (confirm("Anonymise this customer? Their number and name will be scrubbed. This cannot be undone.")) {
              startTransition(async () => {
                setMsg(null);
                const r = await anonymiseCustomer(customerId);
                setMsg(r.ok ? { ok: true, text: "Customer anonymised" } : { ok: false, text: r.error ?? "Could not anonymise" });
              });
            }
          }}
        >
          Delete / anonymise
        </Button>
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>{msg.text}</p>}
    </div>
  );
}
