import { getSetting } from "@/lib/settings";
import ImportForm from "@/components/forms/ImportForm";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const locked = (await getSetting("import_locked")) === "1";
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Legacy import</h1>
        <p className="text-sm text-[var(--color-wood)]/70">One-time import of existing customer numbers (baseline 1 visit each).</p>
      </div>
      <ImportForm locked={locked} />
    </div>
  );
}
