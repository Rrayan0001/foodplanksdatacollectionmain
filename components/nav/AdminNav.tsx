"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/constants";
import { logoutAction } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ui/theme-toggle";
import {
  LayoutDashboard, Users, UserCog, Upload, FileBarChart, Settings, ScrollText, ClipboardPlus, Cake, MoreHorizontal, X,
} from "lucide-react";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/capture", label: "Capture", icon: ClipboardPlus },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/birthdays", label: "Birthdays", icon: Cake },
  { href: "/import", label: "Import", icon: Upload },
  { href: "/staff", label: "Staff", icon: UserCog },
  { href: "/reports", label: "Reports", icon: FileBarChart },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/audit", label: "Audit", icon: ScrollText },
];

// Mobile bottom nav keeps the 4 most-used + More. Spec §9.2.
const MOBILE_PRIMARY = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/capture", label: "Capture", icon: ClipboardPlus },
  { href: "/customers", label: "Guests", icon: Users },
  { href: "/reports", label: "Reports", icon: FileBarChart },
];
const MOBILE_MORE = NAV.filter((n) => !MOBILE_PRIMARY.some((m) => m.href === n.href));

export default function AdminNav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {/* Laptop sidebar. Spec §9.2 >=1024px. */}
      <aside className="hidden w-60 shrink-0 border-r border-[var(--color-wood)]/15 bg-white p-4 lg:block">
        <div className="mb-6 px-2 font-[var(--font-heading)] text-lg font-bold text-[var(--color-primary)]">{APP_NAME}</div>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive(n.href) ? "bg-[var(--color-accent)]/15 text-[var(--color-active)]" : "text-[var(--color-wood)] hover:bg-[var(--color-wood)]/10"
              }`}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 border-t border-[var(--color-wood)]/10 pt-4">
          <p className="px-2 text-xs text-[var(--color-wood)]/60">{userName}</p>
          <div className="mt-2 flex items-center gap-2 px-2">
            <ThemeToggle />
            <form action={logoutAction} className="flex-1">
              <Button type="submit" variant="outline" size="sm" className="w-full">Logout</Button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="safe-pt fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 border-b border-[var(--color-wood)]/15 bg-white px-4 pb-3 lg:hidden">
        <span className="min-w-0 flex-1 truncate font-[var(--font-heading)] font-semibold text-[var(--color-primary)]">{APP_NAME}</span>
        <div className="flex items-center gap-2">
          <span className="hidden max-w-[7rem] truncate text-xs text-[var(--color-wood)]/60 sm:inline">{userName}</span>
          <ThemeToggle />
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">Logout</Button>
          </form>
        </div>
      </header>

      {/* Sticky bottom nav on phones. Spec §9.2 <640px. */}
      <nav className="safe-pb fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--color-wood)]/15 bg-white lg:hidden">
        {MOBILE_PRIMARY.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={isActive(n.href) ? "page" : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
              isActive(n.href) ? "text-[var(--color-active)]" : "text-[var(--color-wood)]/75"
            }`}
          >
            <n.icon className="h-5 w-5" strokeWidth={isActive(n.href) ? 2.4 : 1.8} /> {n.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
            moreOpen || MOBILE_MORE.some((n) => isActive(n.href)) ? "text-[var(--color-active)]" : "text-[var(--color-wood)]/75"
          }`}
        >
          <MoreHorizontal className="h-5 w-5" /> More
        </button>
      </nav>

      {moreOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMoreOpen(false)} aria-hidden />
          <div role="menu" className="safe-pb fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-50 mx-3 max-w-md rounded-xl border border-[var(--color-wood)]/15 bg-white p-2 shadow-xl lg:hidden">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="font-[var(--font-heading)] text-sm font-semibold text-[var(--color-primary)]">More</span>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu" className="tap -m-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-wood)]/70 hover:bg-[var(--color-wood)]/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {MOBILE_MORE.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(n.href) ? "page" : undefined}
                className={`flex min-h-[48px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                  isActive(n.href) ? "bg-[var(--color-accent)]/15 text-[var(--color-active)]" : "text-[var(--color-wood)] hover:bg-[var(--color-wood)]/10"
                }`}
              >
                <n.icon className="h-4 w-4" /> {n.label}
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
