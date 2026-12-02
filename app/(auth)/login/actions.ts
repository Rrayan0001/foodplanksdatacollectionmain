"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { login, logout } from "@/lib/auth";
import { clientIp } from "@/lib/audit";

const LoginSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

export async function loginAction(formData: FormData): Promise<void> {
  const parsed = LoginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  const next = (formData.get("next") as string) || "";

  if (!parsed.success) redirect("/login?error=invalid");

  const ip = await clientIp();
  const result = await login(parsed.data.username, parsed.data.password, ip);

  if (!result.ok) {
    redirect(`/login?error=${encodeURIComponent(result.error ?? "Invalid username or password")}`);
  }

  // safe relative redirect only
  const dest = next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  if (dest) redirect(dest);
  // role-based landing resolved on /
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect("/login");
}
