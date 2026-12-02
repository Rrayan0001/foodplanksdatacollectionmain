"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { logoutAction } from "@/app/(auth)/login/actions";
import { ClipboardPlus, ShieldCheck, LogOut } from "lucide-react";

export default function StaffBottomNav() {
  const pathname = usePathname();
  const isCapture = pathname.startsWith("/entry");

  return (
    <nav className="safe-pb fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-[var(--color-wood)]/15 bg-white lg:hidden">
      <Link
        href="/entry"
        aria-current={isCapture ? "page" : undefined}
        className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
          isCapture ? "text-[var(--color-active)]" : "text-[var(--color-wood)]/75"
        }`}
      >
        <ClipboardPlus className="h-5 w-5" strokeWidth={isCapture ? 2.4 : 1.8} /> Capture
      </Link>
      <a
        href="/privacy"
        target="_blank"
        rel="noopener"
        className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-[var(--color-wood)]/75 transition-colors"
      >
        <ShieldCheck className="h-5 w-5" strokeWidth={1.8} /> Privacy
      </a>
      <form action={logoutAction} className="contents">
        <button
          type="submit"
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium text-[var(--color-wood)]/75 transition-colors"
        >
          <LogOut className="h-5 w-5" strokeWidth={1.8} /> Logout
        </button>
      </form>
    </nav>
  );
}
