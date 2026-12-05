"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/forms/PasswordInput";
import { Card, CardContent } from "@/components/ui/card";
import { createStaffAction } from "@/app/(admin)/staff/actions";

export default function CreateStaffForm() {
  const [msg, setMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  return (
    <Card className="p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const form = e.currentTarget;
          startTransition(async () => {
            const res = await createStaffAction(fd);
            if (res.ok) { setMsg("Staff created"); form.reset(); }
            else setMsg(res.error ?? "Failed");
          });
        }}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1"><Label htmlFor="username">Username</Label><Input id="username" name="username" required autoCapitalize="none" /></div>
        <div className="space-y-1"><Label htmlFor="displayName">Display name</Label><Input id="displayName" name="displayName" required /></div>
        <div className="space-y-1"><Label htmlFor="password">Password</Label><PasswordInput id="password" name="password" required minLength={8} /></div>
        <div className="flex items-end"><Button type="submit" className="w-full" disabled={isPending}>Add staff</Button></div>
      </form>
      {msg && <p className="mt-2 text-sm text-[var(--color-wood)]/70">{msg}</p>}
      <CardContent className="p-0" />
    </Card>
  );
}
