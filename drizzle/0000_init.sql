CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"type_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"external_id" text,
	"title" text,
	"started_at" timestamp with time zone NOT NULL,
	"timezone" text NOT NULL,
	"local_date" date NOT NULL,
	"duration_s" integer NOT NULL,
	"distance_m" integer,
	"notes" text,
	"counts_as_sport" boolean DEFAULT true NOT NULL,
	"duplicate_of" uuid,
	"duplicate_reviewed" boolean DEFAULT false NOT NULL,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_duration_ck" CHECK ("activities"."duration_s" > 0 and "activities"."duration_s" <= 172800),
	CONSTRAINT "activities_distance_ck" CHECK ("activities"."distance_m" is null or ("activities"."distance_m" >= 0 and "activities"."distance_m" <= 1000000))
);
--> statement-breakpoint
ALTER TABLE "activities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activity_goals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"category" text,
	"metric" text NOT NULL,
	"period" text NOT NULL,
	"target" numeric(8, 1) NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_goals_metric_ck" CHECK ("activity_goals"."metric" in ('count','distance_km','hours')),
	CONSTRAINT "activity_goals_period_ck" CHECK ("activity_goals"."period" in ('week','month','year')),
	CONSTRAINT "activity_goals_target_ck" CHECK ("activity_goals"."target" > 0)
);
--> statement-breakpoint
ALTER TABLE "activity_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activity_metrics" (
	"activity_id" uuid PRIMARY KEY NOT NULL,
	"avg_hr" smallint,
	"max_hr" smallint,
	"calories" integer,
	"elevation_m" integer,
	"splits" jsonb,
	"route" jsonb,
	"raw" jsonb,
	CONSTRAINT "activity_metrics_hr_ck" CHECK (("activity_metrics"."avg_hr" is null or "activity_metrics"."avg_hr" between 25 and 250) and ("activity_metrics"."max_hr" is null or "activity_metrics"."max_hr" between 25 and 250))
);
--> statement-breakpoint
ALTER TABLE "activity_metrics" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activity_sources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'idle' NOT NULL,
	"last_sync_at" timestamp with time zone,
	"last_result" text,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_sources_kind_ck" CHECK ("activity_sources"."kind" in ('manual','workout','file','garmin','apple_health','health_connect','api')),
	CONSTRAINT "activity_sources_status_ck" CHECK ("activity_sources"."status" in ('idle','syncing','ok','error'))
);
--> statement-breakpoint
ALTER TABLE "activity_sources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "activity_types" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"icon" text DEFAULT 'activity' NOT NULL,
	"has_distance" boolean DEFAULT false NOT NULL,
	"has_elevation" boolean DEFAULT false NOT NULL,
	"pace_unit" text,
	"is_daily_movement" boolean DEFAULT false NOT NULL,
	"sort_order" smallint DEFAULT 100 NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "activity_types_slug_uq" UNIQUE NULLS NOT DISTINCT("profile_id","slug"),
	CONSTRAINT "activity_types_category_ck" CHECK ("activity_types"."category" in ('strength','run','walk','ride','swim','other')),
	CONSTRAINT "activity_types_pace_ck" CHECK ("activity_types"."pace_unit" is null or "activity_types"."pace_unit" in ('min_km','km_h','min_100m'))
);
--> statement-breakpoint
ALTER TABLE "activity_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "body_measurements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"kind" text NOT NULL,
	"value_cm" numeric(5, 1) NOT NULL,
	CONSTRAINT "body_measurements_ck" CHECK ("body_measurements"."value_cm" between 5 and 300)
);
--> statement-breakpoint
ALTER TABLE "body_measurements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "body_weights" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"weight_kg" numeric(5, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "body_weights_ck" CHECK ("body_weights"."weight_kg" between 25 and 350)
);
--> statement-breakpoint
ALTER TABLE "body_weights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coach_evaluations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"recommendation_id" uuid NOT NULL,
	"evaluated_on" date NOT NULL,
	"value" numeric(10, 2),
	"outcome" text NOT NULL,
	"note" text,
	CONSTRAINT "coach_evaluations_outcome_ck" CHECK ("coach_evaluations"."outcome" in ('improved','unchanged','worse','unknown'))
);
--> statement-breakpoint
ALTER TABLE "coach_evaluations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coach_insights" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"key" text NOT NULL,
	"origin" text DEFAULT 'rules' NOT NULL,
	"tone" text NOT NULL,
	"priority" smallint NOT NULL,
	"topic" text NOT NULL,
	"title" text NOT NULL,
	"observation" text NOT NULL,
	"evidence" jsonb NOT NULL,
	"cause" text NOT NULL,
	"confidence" text NOT NULL,
	"confidence_reason" text NOT NULL,
	"next_step" text NOT NULL,
	"metric" text,
	"generated_on" date NOT NULL,
	"dismissed_at" timestamp with time zone,
	CONSTRAINT "coach_insights_origin_ck" CHECK ("coach_insights"."origin" in ('rules','ai')),
	CONSTRAINT "coach_insights_tone_ck" CHECK ("coach_insights"."tone" in ('attention','positive','neutral')),
	CONSTRAINT "coach_insights_confidence_ck" CHECK ("coach_insights"."confidence" in ('low','medium','high'))
);
--> statement-breakpoint
ALTER TABLE "coach_insights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coach_messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"origin" text DEFAULT 'ai' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coach_messages_role_ck" CHECK ("coach_messages"."role" in ('user','assistant'))
);
--> statement-breakpoint
ALTER TABLE "coach_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "coach_recommendations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"insight_id" uuid,
	"title" text NOT NULL,
	"action" text NOT NULL,
	"metric" text,
	"baseline" numeric(10, 2),
	"started_on" date NOT NULL,
	"evaluate_on" date NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	CONSTRAINT "coach_recommendations_status_ck" CHECK ("coach_recommendations"."status" in ('open','evaluated','stopped'))
);
--> statement-breakpoint
ALTER TABLE "coach_recommendations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_movement" (
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"steps" integer NOT NULL,
	CONSTRAINT "daily_movement_profile_id_local_date_pk" PRIMARY KEY("profile_id","local_date")
);
--> statement-breakpoint
ALTER TABLE "daily_movement" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_nutrition" (
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"protein_goal_g" smallint NOT NULL,
	"calorie_goal" smallint,
	CONSTRAINT "daily_nutrition_profile_id_local_date_pk" PRIMARY KEY("profile_id","local_date")
);
--> statement-breakpoint
ALTER TABLE "daily_nutrition" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercise_muscle_groups" (
	"exercise_id" uuid NOT NULL,
	"muscle_id" text NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "exercise_muscle_groups_exercise_id_muscle_id_pk" PRIMARY KEY("exercise_id","muscle_id"),
	CONSTRAINT "exercise_muscle_groups_role_ck" CHECK ("exercise_muscle_groups"."role" in ('primary','secondary'))
);
--> statement-breakpoint
ALTER TABLE "exercise_muscle_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"equipment" text NOT NULL,
	"is_compound" boolean DEFAULT false NOT NULL,
	"load_type" text DEFAULT 'weight' NOT NULL,
	"increment_kg" numeric(4, 2) DEFAULT 2.5 NOT NULL,
	"instructions" text[] DEFAULT '{}'::text[] NOT NULL,
	"alternatives" text[] DEFAULT '{}'::text[] NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "exercises_slug_uq" UNIQUE NULLS NOT DISTINCT("profile_id","slug"),
	CONSTRAINT "exercises_load_ck" CHECK ("exercises"."load_type" in ('weight','bodyweight'))
);
--> statement-breakpoint
ALTER TABLE "exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "food_favorites" (
	"profile_id" uuid NOT NULL,
	"food_id" uuid NOT NULL,
	CONSTRAINT "food_favorites_profile_id_food_id_pk" PRIMARY KEY("profile_id","food_id")
);
--> statement-breakpoint
ALTER TABLE "food_favorites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid,
	"slug" text,
	"name" text NOT NULL,
	"protein" numeric(5, 1) NOT NULL,
	"kcal" numeric(6, 1),
	"carbs" numeric(5, 1),
	"fat" numeric(5, 1),
	"serving_g" numeric(6, 1),
	"serving_label" text,
	"archived_at" timestamp with time zone,
	CONSTRAINT "foods_protein_ck" CHECK ("foods"."protein" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "foods" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "meal_entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"food_id" uuid,
	"name" text NOT NULL,
	"grams" numeric(6, 1),
	"protein" numeric(6, 1) NOT NULL,
	"kcal" numeric(7, 1),
	"carbs" numeric(6, 1),
	"fat" numeric(6, 1),
	"origin" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meal_entries_values_ck" CHECK ("meal_entries"."protein" between 0 and 1000)
);
--> statement-breakpoint
ALTER TABLE "meal_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "meal_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"meal_id" uuid NOT NULL,
	"food_id" uuid NOT NULL,
	"grams" numeric(6, 1) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "meal_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "meals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "meals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "muscle_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort_order" smallint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "muscle_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "personal_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"exercise_id" uuid,
	"activity_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"value" numeric(10, 2) NOT NULL,
	"previous_value" numeric(10, 2),
	"achieved_on" date NOT NULL,
	"detail" text
);
--> statement-breakpoint
ALTER TABLE "personal_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "progress_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"pose" text DEFAULT 'front' NOT NULL,
	"mime" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "progress_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recovery_logs" (
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"fatigue" smallint,
	"soreness" smallint,
	"recovery" smallint,
	"resting_hr" smallint,
	"hrv_ms" smallint,
	CONSTRAINT "recovery_logs_profile_id_local_date_pk" PRIMARY KEY("profile_id","local_date"),
	CONSTRAINT "recovery_logs_scale_ck" CHECK (("recovery_logs"."fatigue" is null or "recovery_logs"."fatigue" between 1 and 5) and ("recovery_logs"."soreness" is null or "recovery_logs"."soreness" between 1 and 5) and ("recovery_logs"."recovery" is null or "recovery_logs"."recovery" between 1 and 5))
);
--> statement-breakpoint
ALTER TABLE "recovery_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sleep_records" (
	"profile_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"minutes" smallint NOT NULL,
	"quality" smallint,
	CONSTRAINT "sleep_records_profile_id_local_date_pk" PRIMARY KEY("profile_id","local_date"),
	CONSTRAINT "sleep_records_ck" CHECK ("sleep_records"."minutes" between 0 and 1440 and ("sleep_records"."quality" is null or "sleep_records"."quality" between 1 and 5))
);
--> statement-breakpoint
ALTER TABLE "sleep_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_goals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"exercise_id" uuid,
	"target" numeric(10, 2) NOT NULL,
	"start_value" numeric(10, 2),
	"distance_m" integer,
	"deadline" date,
	"achieved_on" date,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_goals_kind_ck" CHECK ("user_goals"."kind" in ('body_weight','lift_1rm','run_distance','run_pace')),
	CONSTRAINT "user_goals_target_ck" CHECK ("user_goals"."target" > 0)
);
--> statement-breakpoint
ALTER TABLE "user_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"birth_year" smallint,
	"height_cm" numeric(5, 1),
	"primary_goal" text DEFAULT 'muscle' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_goal_ck" CHECK ("user_profiles"."primary_goal" in ('muscle','strength','fat_loss','maintain','endurance'))
);
--> statement-breakpoint
ALTER TABLE "user_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_settings" (
	"profile_id" uuid PRIMARY KEY NOT NULL,
	"timezone" text DEFAULT 'Europe/Amsterdam' NOT NULL,
	"walk_min_minutes" smallint DEFAULT 20 NOT NULL,
	"walk_min_km" numeric(4, 1) DEFAULT 1.5 NOT NULL,
	"long_walk_km" numeric(4, 1) DEFAULT 8 NOT NULL,
	"protein_mode" text DEFAULT 'auto' NOT NULL,
	"protein_per_kg" numeric(3, 2),
	"protein_manual_g" smallint,
	"track_calories" boolean DEFAULT false NOT NULL,
	"calorie_goal" smallint,
	"default_rest_seconds" smallint DEFAULT 120 NOT NULL,
	"ai_enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_protein_ck" CHECK ("user_settings"."protein_mode" in ('auto','manual'))
);
--> statement-breakpoint
ALTER TABLE "user_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workout_exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workout_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"replaced_exercise_id" uuid,
	"position" smallint NOT NULL,
	"skipped" boolean DEFAULT false NOT NULL,
	"target_sets" smallint,
	"rep_min" smallint,
	"rep_max" smallint,
	"target_rir" smallint,
	"target_weight_kg" numeric(6, 2),
	"rest_seconds" smallint,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "workout_exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workout_plan_exercises" (
	"id" uuid PRIMARY KEY NOT NULL,
	"plan_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"sets" smallint DEFAULT 3 NOT NULL,
	"rep_min" smallint DEFAULT 8 NOT NULL,
	"rep_max" smallint DEFAULT 12 NOT NULL,
	"target_rir" smallint,
	"target_weight_kg" numeric(6, 2),
	"rest_seconds" smallint,
	CONSTRAINT "workout_plan_exercises_reps_ck" CHECK ("workout_plan_exercises"."rep_min" between 1 and 100 and "workout_plan_exercises"."rep_max" between "workout_plan_exercises"."rep_min" and 100),
	CONSTRAINT "workout_plan_exercises_sets_ck" CHECK ("workout_plan_exercises"."sets" between 1 and 20)
);
--> statement-breakpoint
ALTER TABLE "workout_plan_exercises" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workout_plans" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"name" text NOT NULL,
	"weekdays" smallint[] DEFAULT '{}'::smallint[] NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workout_plans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workout_exercise_id" uuid NOT NULL,
	"set_number" smallint NOT NULL,
	"weight_kg" numeric(6, 2) DEFAULT 0 NOT NULL,
	"reps" smallint NOT NULL,
	"rir" smallint,
	"is_warmup" boolean DEFAULT false NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"notes" text,
	CONSTRAINT "workout_sets_values_ck" CHECK ("workout_sets"."weight_kg" between 0 and 1000 and "workout_sets"."reps" between 0 and 500 and ("workout_sets"."rir" is null or "workout_sets"."rir" between 0 and 10))
);
--> statement-breakpoint
ALTER TABLE "workout_sets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workouts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"profile_id" uuid NOT NULL,
	"activity_id" uuid,
	"plan_id" uuid,
	"name" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"paused_at" timestamp with time zone,
	"paused_seconds" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"revision" integer DEFAULT 0 NOT NULL,
	"sync_client" text,
	CONSTRAINT "workouts_status_ck" CHECK ("workouts"."status" in ('active','completed')),
	CONSTRAINT "workouts_completed_ck" CHECK ("workouts"."status" <> 'completed' or ("workouts"."activity_id" is not null and "workouts"."finished_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "workouts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_type_id_activity_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."activity_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_source_id_activity_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."activity_sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_goals" ADD CONSTRAINT "activity_goals_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_metrics" ADD CONSTRAINT "activity_metrics_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sources" ADD CONSTRAINT "activity_sources_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_types" ADD CONSTRAINT "activity_types_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_weights" ADD CONSTRAINT "body_weights_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_evaluations" ADD CONSTRAINT "coach_evaluations_recommendation_id_coach_recommendations_id_fk" FOREIGN KEY ("recommendation_id") REFERENCES "public"."coach_recommendations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_insights" ADD CONSTRAINT "coach_insights_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_recommendations" ADD CONSTRAINT "coach_recommendations_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coach_recommendations" ADD CONSTRAINT "coach_recommendations_insight_id_coach_insights_id_fk" FOREIGN KEY ("insight_id") REFERENCES "public"."coach_insights"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_movement" ADD CONSTRAINT "daily_movement_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_nutrition" ADD CONSTRAINT "daily_nutrition_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_muscle_groups" ADD CONSTRAINT "exercise_muscle_groups_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_muscle_groups" ADD CONSTRAINT "exercise_muscle_groups_muscle_id_muscle_groups_id_fk" FOREIGN KEY ("muscle_id") REFERENCES "public"."muscle_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_favorites" ADD CONSTRAINT "food_favorites_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_favorites" ADD CONSTRAINT "food_favorites_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foods" ADD CONSTRAINT "foods_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_items" ADD CONSTRAINT "meal_items_meal_id_meals_id_fk" FOREIGN KEY ("meal_id") REFERENCES "public"."meals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_items" ADD CONSTRAINT "meal_items_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meals" ADD CONSTRAINT "meals_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_records" ADD CONSTRAINT "personal_records_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_records" ADD CONSTRAINT "personal_records_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_records" ADD CONSTRAINT "personal_records_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progress_photos" ADD CONSTRAINT "progress_photos_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recovery_logs" ADD CONSTRAINT "recovery_logs_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleep_records" ADD CONSTRAINT "sleep_records_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_goals" ADD CONSTRAINT "user_goals_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_goals" ADD CONSTRAINT "user_goals_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD CONSTRAINT "workout_exercises_replaced_exercise_id_exercises_id_fk" FOREIGN KEY ("replaced_exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_plan_exercises" ADD CONSTRAINT "workout_plan_exercises_plan_id_workout_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_plan_exercises" ADD CONSTRAINT "workout_plan_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_plans" ADD CONSTRAINT "workout_plans_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_sets" ADD CONSTRAINT "workout_sets_workout_exercise_id_workout_exercises_id_fk" FOREIGN KEY ("workout_exercise_id") REFERENCES "public"."workout_exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_profile_id_user_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_plan_id_workout_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "activities_external_uq" ON "activities" USING btree ("source_id","external_id");--> statement-breakpoint
CREATE INDEX "activities_profile_date_idx" ON "activities" USING btree ("profile_id","local_date") WHERE "activities"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "activities_type_idx" ON "activities" USING btree ("type_id");--> statement-breakpoint
CREATE INDEX "activities_duplicate_idx" ON "activities" USING btree ("duplicate_of") WHERE "activities"."duplicate_of" is not null;--> statement-breakpoint
CREATE INDEX "activity_goals_profile_idx" ON "activity_goals" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_sources_kind_uq" ON "activity_sources" USING btree ("profile_id","kind");--> statement-breakpoint
CREATE INDEX "activity_types_profile_idx" ON "activity_types" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "body_measurements_day_uq" ON "body_measurements" USING btree ("profile_id","kind","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "body_weights_day_uq" ON "body_weights" USING btree ("profile_id","local_date");--> statement-breakpoint
CREATE INDEX "coach_evaluations_recommendation_idx" ON "coach_evaluations" USING btree ("recommendation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "coach_insights_day_uq" ON "coach_insights" USING btree ("profile_id","key","generated_on");--> statement-breakpoint
CREATE INDEX "coach_messages_profile_idx" ON "coach_messages" USING btree ("profile_id","created_at");--> statement-breakpoint
CREATE INDEX "coach_recommendations_profile_idx" ON "coach_recommendations" USING btree ("profile_id","status");--> statement-breakpoint
CREATE INDEX "coach_recommendations_insight_idx" ON "coach_recommendations" USING btree ("insight_id");--> statement-breakpoint
CREATE INDEX "exercise_muscle_groups_muscle_idx" ON "exercise_muscle_groups" USING btree ("muscle_id");--> statement-breakpoint
CREATE INDEX "exercises_profile_idx" ON "exercises" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "food_favorites_food_idx" ON "food_favorites" USING btree ("food_id");--> statement-breakpoint
CREATE UNIQUE INDEX "foods_slug_uq" ON "foods" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "foods_profile_idx" ON "foods" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "meal_entries_profile_date_idx" ON "meal_entries" USING btree ("profile_id","local_date");--> statement-breakpoint
CREATE INDEX "meal_entries_food_idx" ON "meal_entries" USING btree ("food_id");--> statement-breakpoint
CREATE INDEX "meal_items_meal_idx" ON "meal_items" USING btree ("meal_id");--> statement-breakpoint
CREATE INDEX "meal_items_food_idx" ON "meal_items" USING btree ("food_id");--> statement-breakpoint
CREATE INDEX "meals_profile_idx" ON "meals" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "personal_records_profile_idx" ON "personal_records" USING btree ("profile_id","achieved_on");--> statement-breakpoint
CREATE INDEX "personal_records_exercise_idx" ON "personal_records" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "personal_records_activity_idx" ON "personal_records" USING btree ("activity_id");--> statement-breakpoint
CREATE INDEX "progress_photos_profile_idx" ON "progress_photos" USING btree ("profile_id","local_date");--> statement-breakpoint
CREATE INDEX "user_goals_profile_idx" ON "user_goals" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "user_goals_exercise_idx" ON "user_goals" USING btree ("exercise_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_is_demo_uq" ON "user_profiles" USING btree ("is_demo");--> statement-breakpoint
CREATE INDEX "workout_exercises_workout_idx" ON "workout_exercises" USING btree ("workout_id");--> statement-breakpoint
CREATE INDEX "workout_exercises_exercise_idx" ON "workout_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "workout_exercises_replaced_idx" ON "workout_exercises" USING btree ("replaced_exercise_id");--> statement-breakpoint
CREATE INDEX "workout_plan_exercises_plan_idx" ON "workout_plan_exercises" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "workout_plan_exercises_exercise_idx" ON "workout_plan_exercises" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "workout_plans_profile_idx" ON "workout_plans" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workout_sets_number_uq" ON "workout_sets" USING btree ("workout_exercise_id","set_number");--> statement-breakpoint
CREATE UNIQUE INDEX "workouts_activity_uq" ON "workouts" USING btree ("activity_id");--> statement-breakpoint
CREATE INDEX "workouts_plan_idx" ON "workouts" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workouts_one_active_uq" ON "workouts" USING btree ("profile_id") WHERE "workouts"."status" = 'active';--> statement-breakpoint
CREATE INDEX "workouts_profile_idx" ON "workouts" USING btree ("profile_id","started_at");