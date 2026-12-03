import { getConsentText, getSetting } from "@/lib/settings";
import EntryForm from "@/components/forms/EntryForm";
import { getMyTodayCount } from "@/app/(staff)/entry/actions";

export const dynamic = "force-dynamic";

export default async function CapturePage() {
  const [consentText, selfCountEnabled] = await Promise.all([
    getConsentText(),
    getSetting("staff_self_count"),
  ]);
  const myToday = selfCountEnabled === "1" ? await getMyTodayCount() : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[var(--color-primary)]">Capture guest</h1>
        <p className="text-sm text-[var(--color-wood)]/70">Save a guest&apos;s mobile number. Providing the number counts as consent.</p>
      </div>
      <EntryForm consentText={consentText} />
      {myToday !== null && (
        <p className="text-center text-sm text-[var(--color-wood)]/70">Your entries today: <strong>{myToday}</strong></p>
      )}
    </div>
  );
}
