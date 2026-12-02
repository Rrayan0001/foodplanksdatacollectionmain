"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setStaffActiveAction, resetPasswordAction } from "@/app/(admin)/staff/actions";

export function StaffRowActions({ userId, isActive }: { userId: string; isActive: boolean }) {
  const [pw, setPw] = useState("");
  const [isPending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" disabled={isPending}
        onClick={() => startTransition(async () => { await setStaffActiveAction(userId, !isActive); })}>
        {isActive ? "Disable" : "Enable"}
      </Button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          type="password" placeholder="new password" value={pw} onChange={(e) => setPw(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-md border border-[var(--color-wood)]/30 bg-white px-3 text-base" minLength={8}
          autoCapitalize="none" autoComplete="new-password"
        />
        <Button type="button" variant="outline" size="sm" disabled={isPending || pw.length < 8}
          onClick={() => startTransition(async () => { await resetPasswordAction(userId, pw); setPw(""); })}>
          Reset
        </Button>
      </div>
    </div>
  );
}
