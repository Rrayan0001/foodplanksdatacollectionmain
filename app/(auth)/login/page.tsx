import type { Metadata } from "next";
import { APP_NAME, RESTAURANT } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/forms/PasswordInput";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ThemeToggle from "@/components/ui/theme-toggle";
import { loginAction } from "./actions";

export const metadata: Metadata = { title: `Sign in · ${APP_NAME}` };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; reason?: string }>;
}) {
  const sp = await searchParams;
  const error = sp.error ?? (sp.reason === "idle" ? "Session timed out for inactivity. Please sign in again." : undefined);
  return (
    <main className="wood-grain relative flex min-h-[100dvh] items-center justify-center px-4 py-10">
      <div className="absolute right-4" style={{ top: "calc(env(safe-area-inset-top) + 1rem)" }}>
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="font-[var(--font-heading)] text-2xl font-bold tracking-tight text-[var(--color-primary)]">{APP_NAME}</h1>
          <p className="mt-1 text-sm text-[var(--color-wood)]/70">Customer Visit &amp; Retention Portal</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>{RESTAURANT.name} staff &amp; management</CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div role="alert" className="mb-4 rounded-lg border border-[var(--color-error)]/30 bg-[var(--color-error)]/10 px-3 py-2 text-sm text-[var(--color-error)]">
                {error}
              </div>
            )}
            <form action={loginAction} className="space-y-4">
              <input type="hidden" name="next" value={sp.next ?? ""} />
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input id="username" name="username" autoComplete="username" autoCapitalize="none" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput id="password" name="password" autoComplete="current-password" required />
              </div>
              <Button type="submit" size="lg" className="w-full">Sign in</Button>
            </form>
          </CardContent>
        </Card>
        <p className="mt-4 text-center text-xs text-[var(--color-wood)]/60">
          Authorised staff only. <a href="/privacy" className="underline">Privacy</a>
        </p>
      </div>
    </main>
  );
}
