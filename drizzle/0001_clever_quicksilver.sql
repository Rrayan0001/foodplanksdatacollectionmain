CREATE TABLE "birthday_reminders" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"reminder_date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "birthday_reminders" ADD CONSTRAINT "birthday_reminders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "birthday_reminders_customer_date_idx" ON "birthday_reminders" USING btree ("customer_id","reminder_date");--> statement-breakpoint
CREATE INDEX "idx_birthday_reminders_due" ON "birthday_reminders" USING btree ("reminder_date","notified_at");