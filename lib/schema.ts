// Drizzle schema. Mirrors spec §6 SQL exactly, plus extra tables for
// rate limiting (§11) and login lockout (§11). Neon Postgres.
import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  bigserial,
  jsonb,
  date,
  inet,
  check,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const ROLES = ["staff", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").unique().notNull(),
    passwordHash: text("password_hash").notNull(), // argon2id
    displayName: text("display_name").notNull(),
    role: text("role").notNull().$type<Role>(),
    isActive: boolean("is_active").notNull().default(true),
    isSystem: boolean("is_system").notNull().default(false), // e.g. QR guest account
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("users_role_check", sql`${t.role} IN ('staff','admin')`)],
);

export const CUSTOMER_SOURCES = ["legacy_import", "portal"] as const;
export type CustomerSource = (typeof CUSTOMER_SOURCES)[number];

export const CONSENT_STATUSES = ["legacy_unverified", "notice_given", "opted_out"] as const;
export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phoneHash: text("phone_hash").unique().notNull(), // HMAC-SHA256(e164, PEPPER)
    phoneEnc: text("phone_enc").notNull(), // AES-256-GCM(e164)
    phoneMasked: text("phone_masked").notNull(), // '99759853xx'
    phoneLast4: text("phone_last4").notNull().default(""), // last 4 digits for admin last-4 search (§8.4)
    firstName: text("first_name"),
    dateOfBirth: date("date_of_birth"),
    source: text("source").notNull().$type<CustomerSource>(),
    baselineVisits: integer("baseline_visits").notNull().default(0), // 1 for legacy
    consentStatus: text("consent_status").notNull().default("notice_given").$type<ConsentStatus>(),
    consentAt: timestamp("consent_at", { withTimezone: true }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastVisitAt: timestamp("last_visit_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }), // soft delete / anonymise
  },
  (t) => [
    check("customers_source_check", sql`${t.source} IN ('legacy_import','portal')`),
    check(
      "customers_consent_check",
      sql`${t.consentStatus} IN ('legacy_unverified','notice_given','opted_out')`,
    ),
    uniqueIndex("customers_phone_hash_idx").on(t.phoneHash),
  ],
);

export const birthdayReminders = pgTable(
  "birthday_reminders",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    reminderDate: date("reminder_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("birthday_reminders_customer_date_idx").on(t.customerId, t.reminderDate),
    index("idx_birthday_reminders_due").on(t.reminderDate, t.notifiedAt),
  ],
);

export const VISIT_CHANNELS = ["staff", "qr"] as const;

export const visits = pgTable(
  "visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull().defaultNow(),
    capturedBy: uuid("captured_by")
      .notNull()
      .references(() => users.id),
    channel: text("channel").notNull().default("staff").$type<(typeof VISIT_CHANNELS)[number]>(),
    tableNo: text("table_no"),
    partySize: integer("party_size"),
  },
  (t) => [
    check("visits_channel_check", sql`${t.channel} IN ('staff','qr')`),
    check("visits_party_check", sql`${t.partySize} IS NULL OR (${t.partySize} BETWEEN 1 AND 50)`),
    index("idx_visits_customer").on(t.customerId, t.visitedAt.desc()),
    index("idx_visits_date").on(t.visitedAt),
    index("idx_visits_staff").on(t.capturedBy, t.visitedAt),
  ],
);

export const ENTRY_OUTCOMES = [
  "new_customer",
  "new_visit",
  "duplicate_in_window",
  "invalid",
  "rate_limited",
] as const;
export type EntryOutcome = (typeof ENTRY_OUTCOMES)[number];

export const entryAttempts = pgTable(
  "entry_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").references(() => users.id),
    phoneHash: text("phone_hash"),
    outcome: text("outcome").notNull().$type<EntryOutcome>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("entry_attempts_outcome_check", sql`${t.outcome} IN ('new_customer','new_visit','duplicate_in_window','invalid','rate_limited')`),
    index("idx_entry_attempts_user").on(t.userId, t.createdAt),
  ],
);

export const dailyStats = pgTable("daily_stats", {
  statDate: date("stat_date").primaryKey(),
  totalBills: integer("total_bills"),
  totalCovers: integer("total_covers"),
  updatedBy: uuid("updated_by").references(() => users.id),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").references(() => users.id),
    action: text("action").notNull(), // 'login','reveal_phone','export_csv','import','delete_customer', ...
    targetId: text("target_id"),
    meta: jsonb("meta"),
    ip: inet("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_audit_created").on(t.createdAt.desc())],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Extra (spec §11 allows DB-table rate limiting).
export const rateLimit = pgTable("rate_limit", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    username: text("username").notNull(),
    ip: inet("ip"),
    success: boolean("success").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_login_attempts_user").on(t.username, t.createdAt)],
);
