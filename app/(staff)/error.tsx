"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function StaffError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-4 py-16 text-center">
      <h1 className="text-lg font-bold text-[var(--color-primary)]">Something went wrong</h1>
      <p className="text-sm text-[var(--color-wood)]/70">Please try again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
