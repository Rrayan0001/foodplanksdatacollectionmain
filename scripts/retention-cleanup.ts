// Standalone retention cleanup. Spec §10.5 + §12 scripts/retention-cleanup.ts.
// Run monthly: `npx tsx scripts/retention-cleanup.ts`
import { runRetentionCleanup } from "../lib/retention";

async function main() {
  const result = await runRetentionCleanup();
  console.log(`Retention cleanup: anonymised ${result.anonymised} customer(s) (no visit for ${result.months}+ months).`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
