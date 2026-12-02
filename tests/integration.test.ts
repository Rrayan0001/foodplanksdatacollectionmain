import { describe, it, expect, beforeAll, afterAll } from "vitest";

// Integration tests for spec §15. Run with a migrated test database:
//   TEST_DATABASE_URL=postgresql://... PHONE_HASH_PEPPER=... PHONE_ENC_KEY=... \
//     AUTH_SECRET=... npx vitest run tests/integration.test.ts
// Skipped entirely unless TEST_DATABASE_URL is set (unit tests need no DB).
const TEST_DB = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB)("counting + double-tap against a real Neon/Postgres DB (spec §15)", () => {
  let db: typeof import("../lib/db").db;
  let sql: typeof import("drizzle-orm").sql;
  let eq: typeof import("drizzle-orm").eq;
  let recordVisit: typeof import("../lib/visits").recordVisit;
  let schema: typeof import("../lib/schema");
  let crypto: typeof import("../lib/crypto");
  let staffId: string;
  const suffix = Math.random().toString(36).slice(2, 8);
  const phones = [`+91990000${suffix.slice(0, 4)}`, `+91880000${suffix.slice(0, 4)}`, `+91770000${suffix.slice(0, 4)}`];

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DB!;
    ({ db } = await import("../lib/db"));
    ({ sql, eq } = await import("drizzle-orm"));
    ({ recordVisit } = await import("../lib/visits"));
    schema = await import("../lib/schema");
    crypto = await import("../lib/crypto");
    const { hashPassword } = await import("../lib/password");
    const [u] = await db
      .insert(schema.users)
      .values({
        username: `test_staff_${suffix}`,
        passwordHash: await hashPassword("test-password-123"),
        displayName: "Test Staff",
        role: "staff",
      })
      .returning({ id: schema.users.id });
    staffId = u.id;
    await db
      .insert(schema.settings)
      .values({ key: "visit_window_hours", value: "6" })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: "6" } });
  });

  afterAll(async () => {
    if (!db) return;
    for (const p of phones) {
      const hash = crypto.phoneHash(p);
      await db.delete(schema.entryAttempts).where(eq(schema.entryAttempts.phoneHash, hash));
      await db.delete(schema.customers).where(eq(schema.customers.phoneHash, hash));
    }
    await db.delete(schema.users).where(eq(schema.users.id, staffId));
  });

  it("new -> 1, duplicate in window ignored, next day -> 2", async () => {
    const out1 = await recordVisit({ userId: staffId, channel: "staff", e164: phones[0] });
    expect(out1).toBe("new_customer");
    const out2 = await recordVisit({ userId: staffId, channel: "staff", e164: phones[0] });
    expect(out2).toBe("duplicate_in_window");

    const [c] = await db.select().from(schema.customers).where(eq(schema.customers.phoneHash, crypto.phoneHash(phones[0])));
    expect(c.baselineVisits + (await countVisits(c.id))).toBe(1);

    // Age the last visit past the 6h window.
    await db.execute(sql`UPDATE visits SET visited_at = now() - interval '7 hours' WHERE customer_id = ${c.id}`);
    const out3 = await recordVisit({ userId: staffId, channel: "staff", e164: phones[0] });
    expect(out3).toBe("new_visit");
    expect(c.baselineVisits + (await countVisits(c.id))).toBe(2);
  });

  it("double-tap creates exactly one visit (advisory lock)", async () => {
    await Promise.all([
      recordVisit({ userId: staffId, channel: "staff", e164: phones[1] }),
      recordVisit({ userId: staffId, channel: "staff", e164: phones[1] }),
    ]);
    const [c] = await db.select().from(schema.customers).where(eq(schema.customers.phoneHash, crypto.phoneHash(phones[1])));
    expect(await countVisits(c.id)).toBe(1);
  });

  it("opted-out number is not recorded", async () => {
    await recordVisit({ userId: staffId, channel: "staff", e164: phones[2] });
    const [c] = await db.select().from(schema.customers).where(eq(schema.customers.phoneHash, crypto.phoneHash(phones[2])));
    await db.update(schema.customers).set({ consentStatus: "opted_out" }).where(eq(schema.customers.id, c.id));
    await db.execute(sql`UPDATE visits SET visited_at = now() - interval '7 hours' WHERE customer_id = ${c.id}`);
    const out = await recordVisit({ userId: staffId, channel: "staff", e164: phones[2] });
    expect(out).toBe("duplicate_in_window");
    expect(await countVisits(c.id)).toBe(1);
  });

  async function countVisits(customerId: string): Promise<number> {
    const rows = (await db.execute<{ n: number }>(sql`SELECT count(*)::int n FROM visits WHERE customer_id=${customerId}`)).rows as { n: number }[];
    return rows[0]?.n ?? 0;
  }
});
