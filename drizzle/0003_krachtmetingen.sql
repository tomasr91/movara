CREATE TABLE "strength_tests" (
	"profile_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"kg" numeric(6, 2) NOT NULL,
	CONSTRAINT "strength_tests_profile_id_exercise_id_local_date_pk" PRIMARY KEY("profile_id","exercise_id","local_date"),
	CONSTRAINT "strength_tests_ck" CHECK ("strength_tests"."kg" > 0)
);
--> statement-breakpoint
ALTER TABLE "strength_tests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "strength_tests" ADD CONSTRAINT "strength_tests_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "strength_tests" ADD CONSTRAINT "strength_tests_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "strength_tests_exercise_idx" ON "strength_tests" USING btree ("exercise_id");