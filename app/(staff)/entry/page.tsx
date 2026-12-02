import { redirect } from "next/navigation";
import { requireStaffOrAdmin, HttpError } from "@/lib/session";
import { getConsentText, getSetting } from "@/lib/settings";
import EntryForm from "@/components/forms/EntryForm";
import { getMyTodayCount } from "./actions";

export const dynamic = "force-dynamic";

export default async function EntryPage() {
  try {
    await requireStaffOrAdmin();
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) redirect("/login");
    throw e;
  }
  const [consentText, selfCountEnabled] = await Promise.all([
    getConsentText(),
    getSetting("staff_self_count"),
  ]);
  const myToday = selfCountEnabled === "1" ? await getMyTodayCount() : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Capture guest</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Save a guest&apos;s mobile number, with their consent.</p>
      </div>
      <EntryForm consentText={consentText} />
      {myToday !== null && (
        <p className="text-center text-sm text-[var(--color-wood)]/70">Your entries today: <strong>{myToday}</strong></p>
      )}
    </div>
  );
}
