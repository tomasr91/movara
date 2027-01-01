ALTER TABLE "user_settings" ADD COLUMN "focus_muscles" jsonb;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "week_minutes" smallint DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "max_reps" smallint DEFAULT 10 NOT NULL;