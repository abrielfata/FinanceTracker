ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "report_email_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_report_period" text;
