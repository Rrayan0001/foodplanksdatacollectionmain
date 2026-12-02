import { APP_NAME } from "@/lib/constants";
import ThemeToggle from "@/components/ui/theme-toggle";
import { logoutAction } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui/button";

export default function StaffTopBar({ name }: { name: string }) {
  return (
    <header className="safe-pt sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-[var(--color-wood)]/15 bg-white px-4 pb-3">
      <span className="truncate font-[var(--font-heading)] font-semibold text-[var(--color-primary)]">{APP_NAME}</span>
      <div className="flex items-center gap-2">
        <span className="max-w-[9rem] truncate text-sm text-[var(--color-wood)]/70">{name}</span>
        <ThemeToggle />
        <form action={logoutAction} className="hidden lg:block">
          <Button type="submit" variant="outline" size="sm">Logout</Button>
        </form>
      </div>
    </header>
  );
}
