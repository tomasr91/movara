# Datamodel

PostgreSQL. De definitie staat in [`src/db/schema.ts`](../src/db/schema.ts), de SQL in [`drizzle/`](../drizzle).

## ERD

```mermaid
erDiagram
  user_profiles ||--|| user_settings : heeft
  user_profiles ||--o{ user_goals : "uitkomstdoelen"
  user_profiles ||--o{ activity_goals : "terugkerende doelen"
  user_profiles ||--o{ activities : doet
  activity_types ||--o{ activities : typeert
  activity_sources ||--o{ activities : levert
  activities ||--o| activity_metrics : "gemeten waarden"
  activities ||--o| workouts : "detail bij kracht"
  user_profiles ||--o{ daily_movement : stappen

  workout_plans ||--o{ workout_plan_exercises : bevat
  exercises ||--o{ workout_plan_exercises : ""
  workout_plans |o--o{ workouts : "bron (kopie)"
  workouts ||--o{ workout_exercises : bevat
  exercises ||--o{ workout_exercises : ""
  workout_exercises ||--o{ workout_sets : bevat
  exercises ||--o{ exercise_muscle_groups : traint
  muscle_groups ||--o{ exercise_muscle_groups : ""
  activities ||--o{ personal_records : "behaald in"
  exercises |o--o{ personal_records : ""

  foods ||--o{ meal_items : ""
  meals ||--o{ meal_items : bevat
  foods |o--o{ meal_entries : "bron (kopie)"
  user_profiles ||--o{ meal_entries : eet
  user_profiles ||--o{ daily_nutrition : "doel per dag"
  user_profiles ||--o{ food_favorites : ""

  user_profiles ||--o{ body_weights : ""
  user_profiles ||--o{ body_measurements : ""
  user_profiles ||--o{ progress_photos : ""
  user_profiles ||--o{ recovery_logs : ""
  user_profiles ||--o{ sleep_records : ""
  user_profiles ||--o{ strength_tests : ""
  exercises ||--o{ strength_tests : "krachtmeting"

  coach_insights |o--o{ coach_recommendations : "leidt tot"
  coach_recommendations ||--o{ coach_evaluations : "wordt beoordeeld"
  user_profiles ||--o{ coach_messages : ""
```

## Afwegingen

| Eis | Oplossing |
|---|---|
| Kracht is activiteit én training | Een afgeronde `workout` heeft altijd precies één `activity`. Alle sportstatistieken lezen `activities`, setdetails komen uit `workouts`. |
| Schemawijziging raakt geschiedenis niet | Bij het starten worden naam, doelen en oefeningen gekopieerd naar `workouts` en `workout_exercises`. |
| Productwijziging raakt geschiedenis niet | `meal_entries` bewaart de berekende voedingswaarden op het moment van invoer. |
| Doelwijziging raakt geschiedenis niet | `daily_nutrition` legt vast welk doel op die dag gold. |
| Geen dubbele registraties | Uniek op (`source_id`, `external_id`). Overlap tussen bronnen krijgt `duplicate_of` en telt niet mee tot je kiest. |
| Verwijderen zonder verlies | `activities.deleted_at`. Een verwijderde import komt bij een volgende sync niet terug. |
| Ruw en berekend gescheiden | Bronwaarden in `activity_metrics.raw`. Tempo, volume, 1RM en gemiddelden worden berekend in `src/lib/domain`. Alleen `personal_records` is een afgeleide tabel, en die wordt volledig herbouwd uit de ruwe data. |
| Tijdzones | `started_at` is `timestamptz`; `local_date` is de kalenderdag op de plek van de activiteit. |
| Stappen tellen niet dubbel | Stappen staan in `daily_movement`, los van `activities`. |
| Demo-data gescheiden | Eigen profiel met `is_demo = true`. Elke query filtert op profiel. |

## Beveiliging

Alle tabellen hebben row level security aan, zonder policies. De Data API van Supabase kan er dus niet bij. De app verbindt server-side als eigenaar van de tabellen.

`user_settings.quick_foods` bewaart de snelknoppen op Home als lijst van product, naam en gram. Leeg betekent de beginstand uit `src/lib/domain/quick-foods.ts`.

Trainingsschema's zijn sinds 26 december 2026 uit de app gehaald, misschien voor later. De tabellen `workout_plans` en `workout_plan_exercises` en de gegevens erin blijven staan. De schermen en acties staan nog in commit 3c2c630.

Een training starten kan sinds dezelfde dag ook niet meer in de app; sets komen uit COMMIT. `finishWorkout` en de actieve stand van het sessiescherm blijven alleen om een training die nog openstond af te ronden.

Analyse is sinds 26 december 2026 één pagina (spierfiguur met aandacht per spiergroep, `src/lib/domain/muscle-attention.ts`). Lichaam is een eigen pagina. Home toont hetzelfde figuur over de laatste 7 dagen, standaard met cardio en kracht samen en met de cijfers alleen bij ingedrukt houden (`src/components/muscle-week.tsx`). De coachtip op Home stelt een training voor die aanvult wat in die dagen weinig aandacht kreeg (`src/lib/domain/week-tip.ts`), behalve als de coach juist rust aanraadt. De pagina's Kracht, Spiergroepen, Hardlopen, Herstel en Weekrapport staan nog in commit f28ac08.

Activiteiten is sinds dezelfde dag één pagina: de kalender, het gemiddelde aantal sportmomenten per week van deze en vorige maand, en een trend over 6 maanden in cardio en kracht (`monthTrend` in `src/lib/domain/activity-stats.ts`). De lijst met filters, het sportdashboard, de pagina per sport, de trainingenlijst en de oefeningenbibliotheek staan nog in de geschiedenis, voor het laatst in de commit "Spierfiguur op Home: niets ingedrukt is cardio en kracht samen".
