"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateSettingAction } from "@/app/(admin)/settings/actions";

export function ToggleSetting({ settingKey, value, onLabel, offLabel }: { settingKey: string; value: boolean; onLabel: string; offLabel: string }) {
  const [isPending, startTransition] = useTransition();
  const [err, setErr] = useState(false);
  return (
    <div className="space-y-1">
      <Button type="button" variant={value ? "default" : "outline"} size="sm" disabled={isPending}
        onClick={() => startTransition(async () => {
          setErr(false);
          const r = await updateSettingAction(settingKey, value ? "0" : "1");
          if (!r.ok) setErr(true);
        })}>
        {value ? onLabel : offLabel}
      </Button>
      {err && <p className="text-xs text-[var(--color-error)]">Could not save. Try again.</p>}
    </div>
  );
}
