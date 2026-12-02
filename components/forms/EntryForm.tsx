"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { formatDisplay } from "@/lib/phone";
import { submitEntry, type EntryResult } from "@/app/(staff)/entry/actions";
import { enqueue, readQueue, removeQueued, queueLength } from "@/lib/offline-queue";

interface Props {
  consentText: string;
}

const FIELD_NAMES = ["phone", "table", "party", "name"] as const;

export default function EntryForm({ consentText }: Props) {
  const phoneRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [table, setTable] = useState("");
  const [party, setParty] = useState("");
  const [name, setName] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [queued, setQueued] = useState(0);
  const [isPending, startTransition] = useTransition();

  const flash = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 2500);
  }, []);

  const clearForm = useCallback(() => {
    setPhone("");
    setConsent(false);
    setTable("");
    setParty("");
    setName("");
    requestAnimationFrame(() => phoneRef.current?.focus());
  }, []);

  const fields = useCallback((): Record<string, string> => {
    return { phone, table, party, name, consent: consent ? "on" : "" };
  }, [phone, table, party, name, consent]);

  const send = useCallback(
    async (f: Record<string, string>): Promise<EntryResult> => {
      const fd = new FormData();
      for (const k of [...FIELD_NAMES, "consent"] as const) fd.set(k, f[k] ?? "");
      return submitEntry(fd);
    },
    [],
  );

  // Flush offline queue when back online.
  const flushQueue = useCallback(async () => {
    const items = readQueue();
    for (const item of items) {
      try {
        const res = await send(item.fields);
        if (res.ok) {
          removeQueued(item.id);
          setQueued(queueLength());
        } else {
          // Validation error won't fix itself; drop it so queue can't jam.
          removeQueued(item.id);
          setQueued(queueLength());
        }
      } catch {
        break; // still offline
      }
    }
  }, [send]);

  useEffect(() => {
    setQueued(queueLength());
    const onOnline = () => flushQueue();
    window.addEventListener("online", onOnline);
    const t = setInterval(flushQueue, 15000);
    if (navigator.onLine) flushQueue();
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(t);
    };
  }, [flushQueue]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const f = fields();

    if (f.phone.replace(/\D/g, "").length < 10) {
      flash("err", "Enter a valid 10-digit mobile number");
      return;
    }
    if (!consent) {
      flash("err", "Please confirm the guest agreed");
      return;
    }

    // Offline: queue + retry.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueue(f);
      setQueued(queueLength());
      flash("ok", "Offline — queued, will save when back online");
      clearForm();
      return;
    }

    startTransition(async () => {
      try {
        const res = await send(f);
        if (res.ok) {
          flash("ok", res.message ?? "Saved ✓");
          clearForm();
          flushQueue();
        } else {
          flash("err", res.error ?? "Please check the number");
        }
      } catch {
        // Network drop mid-submit: queue + retry.
        enqueue(f);
        setQueued(queueLength());
        flash("ok", "Offline — queued, will save when back online");
        clearForm();
      }
    });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="phone">Guest mobile number</Label>
          <Input
            id="phone"
            ref={phoneRef}
            name="phone"
            value={phone}
            onChange={(e) => setPhone(formatDisplay(e.target.value))}
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            placeholder="99759 85300"
            className="text-2xl font-semibold tracking-wide"
            maxLength={11}
            enterKeyHint="next"
            spellCheck={false}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="table">Table <span className="text-[var(--color-wood)]/50">(optional)</span></Label>
            <Input id="table" name="table" value={table} onChange={(e) => setTable(e.target.value)} inputMode="numeric" autoComplete="off" maxLength={20} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="party">Party size <span className="text-[var(--color-wood)]/50">(optional)</span></Label>
            <Input id="party" name="party" value={party} onChange={(e) => setParty(e.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="off" maxLength={2} min={1} max={50} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Guest first name <span className="text-[var(--color-wood)]/50">(optional)</span></Label>
          <Input id="name" name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={80} />
        </div>

        {/* Consent notice. Spec §10.1. */}
        <label className="flex items-start gap-3 rounded-lg border border-[var(--color-wood)]/20 bg-white p-3 text-sm">
          <Checkbox
            name="consent"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5"
            required
          />
          <span className="leading-snug">
            {consentText}{" "}
            <a href="/privacy" target="_blank" className="underline" onClick={(e) => e.stopPropagation()}>Privacy</a>
          </span>
        </label>

        <Button type="submit" size="lg" className="w-full text-lg" disabled={isPending}>
          {isPending ? "Saving…" : "Save"}
        </Button>
      </form>

      {/* Success / error toast. Staff only ever see identical 'Saved ✓'. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-50 flex justify-center px-4">
        {toast && (
          <div
            role="status"
            className={`rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${
              toast.type === "ok" ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-error)] text-white"
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>

      {queued > 0 && (
        <p className="text-center text-xs text-[var(--color-wood)]/60">{queued} entr{queued === 1 ? "y" : "ies"} queued offline</p>
      )}
    </div>
  );
}
