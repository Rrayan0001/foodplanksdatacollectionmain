import type { Metadata } from "next";
import { APP_NAME, RESTAURANT } from "@/lib/constants";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: `Privacy · ${APP_NAME}` };

// Short privacy notice. Spec §10.3. Linked from guest consent text.
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-[var(--color-primary)]">Privacy notice</h1>
      <p className="mt-1 text-sm text-[var(--color-wood)]/70">How {RESTAURANT.name} handles your data · simple version</p>

      <Card className="mt-6"><CardContent className="space-y-5 pt-5 text-sm leading-relaxed">
        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">Who we are</h2>
          <p>{RESTAURANT.name}, {RESTAURANT.address}. This notice covers our customer visit &amp; retention tracking.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">What we collect &amp; why</h2>
          <p>If you agree, we save your <strong>mobile number</strong> (and optionally your first name and date of birth). We use your date of birth only to show administrators an internal birthday reminder; we do not send birthday messages or offers automatically. We use your number to <strong>recognise returning guests, improve our service and occasionally send offers</strong>. We do not send marketing SMS/WhatsApp without separate explicit marketing consent. We store the number securely (encrypted); staff cannot see visit counts.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">Consent</h2>
          <p>We only collect your number with your consent, and we tell you why at the point of collection: <em>&ldquo;Can we save your mobile number? We use it to recognise returning guests, improve our service and occasionally send offers. You can ask us to delete it anytime.&rdquo;</em></p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">How long we keep it</h2>
          <p>We keep your number for <strong>24 months after your last visit</strong>, then delete/anonymise it. You can ask us to delete it anytime.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">Who can access it</h2>
          <p>Only authorised administrators (the restaurant&apos;s Managing Director and Owner) can see counts and full numbers. Customer numbers are stored encrypted and never shown to staff.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">Your rights</h2>
          <p>You can ask us to <strong>delete, correct or opt out</strong> your number at any time. Marking a number opted-out means we won&apos;t contact you or count new visits, and we keep only a flag to ensure it isn&apos;t re-added.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">How to request deletion</h2>
          <p>Contact us at <strong>data.privacy@foodplanks.in</strong> or call <strong>+91 80 0000 0000</strong>, or ask any staff member at the restaurant. We&apos;ll action it promptly.</p>
        </section>

        <section>
          <h2 className="font-[var(--font-heading)] text-lg font-semibold">Grievance contact</h2>
          <p>For complaints about data handling, contact our grievance officer at <strong>grievance@foodplanks.in</strong>. You may also escalate to India&apos;s Data Protection Board under the Digital Personal Data Protection Act, 2023.</p>
        </section>

        <p className="text-xs text-[var(--color-wood)]/50">This notice is informational, not legal advice. Food Planks recommends a lawyer review its full compliance posture.</p>
      </CardContent></Card>

      <p className="mt-6 text-sm"><a href="/login" className="underline">← Back to sign in</a></p>
    </main>
  );
}
