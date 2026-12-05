"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setStaffActiveAction, resetPasswordAction } from "@/app/(admin)/staff/actions";

export function StaffRowActions({ userId, isActive }: { userId: string; isActive: boolean }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={isPending}
          onClick={() => startTransition(async () => {
            setMsg(null);
            const r = await setStaffActiveAction(userId, !isActive);
            if (!r.ok) setMsg({ ok: false, text: "Could not update status" });
          })}>
          {isActive ? "Disable" : "Enable"}
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <input
            type="password" placeholder="new password" value={pw} onChange={(e) => setPw(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-md border border-[var(--color-wood)]/30 bg-white px-3 text-base" minLength={8}
            autoCapitalize="none" autoComplete="new-password"
          />
          <Button type="button" variant="outline" size="sm" disabled={isPending || pw.length < 8}
            onClick={() => startTransition(async () => {
              setMsg(null);
              const r = await resetPasswordAction(userId, pw);
              if (r.ok) { setPw(""); setMsg({ ok: true, text: "Password updated" }); }
              else setMsg({ ok: false, text: r.error ?? "Could not reset password" });
            })}>
            Reset
          </Button>
        </div>
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>{msg.text}</p>}
    </div>
  );
}
