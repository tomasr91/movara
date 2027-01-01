ALTER TABLE "body_weights" ADD COLUMN "lean_kg" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "body_weights" ADD COLUMN "bone_kg" numeric(4, 2);--> statement-breakpoint
ALTER TABLE "body_weights" ADD COLUMN "water_kg" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "body_weights" ADD COLUMN "bmr_kcal" smallint;