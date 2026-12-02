CREATE EXTENSION IF NOT EXISTS pgcrypto;
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"target_id" text,
	"meta" jsonb,
	"ip" "inet",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_hash" text NOT NULL,
	"phone_enc" text NOT NULL,
	"phone_masked" text NOT NULL,
	"phone_last4" text DEFAULT '' NOT NULL,
	"first_name" text,
	"source" text NOT NULL,
	"baseline_visits" integer DEFAULT 0 NOT NULL,
	"consent_status" text DEFAULT 'notice_given' NOT NULL,
	"consent_at" timestamp with time zone,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_visit_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "customers_phone_hash_unique" UNIQUE("phone_hash"),
	CONSTRAINT "customers_source_check" CHECK ("customers"."source" IN ('legacy_import','portal')),
	CONSTRAINT "customers_consent_check" CHECK ("customers"."consent_status" IN ('legacy_unverified','notice_given','opted_out'))
);
--> statement-breakpoint
CREATE TABLE "daily_stats" (
	"stat_date" date PRIMARY KEY NOT NULL,
	"total_bills" integer,
	"total_covers" integer,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "entry_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"phone_hash" text,
	"outcome" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entry_attempts_outcome_check" CHECK ("entry_attempts"."outcome" IN ('new_customer','new_visit','duplicate_in_window','invalid','rate_limited'))
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"ip" "inet",
	"success" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"role" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_role_check" CHECK ("users"."role" IN ('staff','admin'))
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"visited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"captured_by" uuid NOT NULL,
	"channel" text DEFAULT 'staff' NOT NULL,
	"table_no" text,
	"party_size" integer,
	CONSTRAINT "visits_channel_check" CHECK ("visits"."channel" IN ('staff','qr')),
	CONSTRAINT "visits_party_check" CHECK ("visits"."party_size" IS NULL OR ("visits"."party_size" BETWEEN 1 AND 50))
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_stats" ADD CONSTRAINT "daily_stats_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_attempts" ADD CONSTRAINT "entry_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_captured_by_users_id_fk" FOREIGN KEY ("captured_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audit_created" ON "audit_log" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "customers_phone_hash_idx" ON "customers" USING btree ("phone_hash");--> statement-breakpoint
CREATE INDEX "idx_entry_attempts_user" ON "entry_attempts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_login_attempts_user" ON "login_attempts" USING btree ("username","created_at");--> statement-breakpoint
CREATE INDEX "idx_visits_customer" ON "visits" USING btree ("customer_id","visited_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_visits_date" ON "visits" USING btree ("visited_at");--> statement-breakpoint
CREATE INDEX "idx_visits_staff" ON "visits" USING btree ("captured_by","visited_at");--> statement-breakpoint
INSERT INTO settings (key, value) VALUES ('visit_window_hours','6'), ('consent_text','Can we save your mobile number? We use it to recognise returning guests, improve our service and occasionally send offers. You can ask us to delete it anytime.'), ('import_locked','0'), ('staff_self_count','0'), ('qr_enabled','1'), ('retention_months','24'), ('qr_token','');