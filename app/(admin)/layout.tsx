import { redirect } from "next/navigation";
import { requireAdmin, HttpError } from "@/lib/session";
import AdminNav from "@/components/nav/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  let user;
  try {
    user = await requireAdmin(); // MD + Owner only. Spec §3. Server-side role check.
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) redirect("/login");
    if (e instanceof HttpError && e.status === 403) redirect("/entry"); // staff can't reach admin
    throw e;
  }
  return (
    <div className="flex min-h-[100dvh]">
      <AdminNav userName={user.displayName} />
      <div className="min-w-0 flex-1 pb-24 pt-[calc(env(safe-area-inset-top)+5rem)] lg:pb-8 lg:pt-0">
        <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
