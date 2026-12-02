import { notFound } from "next/navigation";
import { getSetting, getConsentText } from "@/lib/settings";
import { APP_NAME } from "@/lib/constants";
import QrEntryForm from "@/components/forms/QrEntryForm";

export const dynamic = "force-dynamic";

// Optional guest self-entry via QR on the table. Spec §8.6.
export default async function QrPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if ((await getSetting("qr_enabled")) === "0") notFound();
  const expected = await getSetting("qr_token");
  if (!expected || token !== expected) notFound();
  const consentText = await getConsentText();

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <h1 className="font-[var(--font-heading)] text-2xl font-bold text-[var(--color-primary)]">{APP_NAME}</h1>
        <p className="mt-1 text-sm text-[var(--color-wood)]/70">Save your number to recognise you next time</p>
      </div>
      <QrEntryForm token={token} consentText={consentText} />
      <p className="mt-4 text-center text-xs text-[var(--color-wood)]/50">
        We use your number to recognise returning guests. <a href="/privacy" className="underline">Privacy</a>
      </p>
    </main>
  );
}
