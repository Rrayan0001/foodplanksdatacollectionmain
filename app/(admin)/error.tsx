"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-xl font-bold text-[var(--color-primary)]">Something went wrong</h1>
      <p className="text-sm text-[var(--color-wood)]/70">
        We couldn&apos;t load this page. This is usually temporary — try again.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
