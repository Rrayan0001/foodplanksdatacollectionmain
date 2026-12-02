import { redirect } from "next/navigation";
import { requireStaffOrAdmin, HttpError } from "@/lib/session";
import StaffTopBar from "@/components/nav/StaffTopBar";
import StaffBottomNav from "@/components/nav/StaffBottomNav";

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  let user;
  try {
    user = await requireStaffOrAdmin();
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) redirect("/login");
    throw e;
  }
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <StaffTopBar name={user.displayName} />
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-8 pt-5 sm:pt-6">{children}</main>
      <div className="h-20 shrink-0 lg:h-0" aria-hidden />
      <StaffBottomNav />
    </div>
  );
}
