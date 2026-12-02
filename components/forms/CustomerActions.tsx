"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setOptedOut, anonymiseCustomer } from "@/app/(admin)/customers/actions";

export default function CustomerActions({ customerId, optedOut }: { customerId: string; optedOut: boolean }) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button" variant="outline" disabled={isPending}
        onClick={() => startTransition(async () => { await setOptedOut(customerId, !optedOut); })}
      >
        {optedOut ? "Mark not opted out" : "Mark opted out"}
      </Button>
      <Button
        type="button" variant="destructive" disabled={isPending}
        onClick={() => {
          if (confirm("Anonymise this customer? Their number and name will be scrubbed. This cannot be undone.")) {
            startTransition(async () => { await anonymiseCustomer(customerId); });
          }
        }}
      >
        Delete / anonymise
      </Button>
    </div>
  );
}
