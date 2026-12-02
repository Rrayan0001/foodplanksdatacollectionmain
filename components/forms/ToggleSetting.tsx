"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateSettingAction } from "@/app/(admin)/settings/actions";

export function ToggleSetting({ settingKey, value, onLabel, offLabel }: { settingKey: string; value: boolean; onLabel: string; offLabel: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button type="button" variant={value ? "default" : "outline"} size="sm" disabled={isPending}
      onClick={() => startTransition(async () => { await updateSettingAction(settingKey, value ? "0" : "1"); })}>
      {value ? onLabel : offLabel}
    </Button>
  );
}
