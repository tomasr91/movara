import type { Category } from "@/lib/domain/types";

type Seed = {
  slug: string; name: string; category: Category; icon: string;
  distance?: boolean; elevation?: boolean; pace?: "min_km" | "km_h" | "min_100m"; daily?: boolean;
};

export const ACTIVITY_TYPES: Seed[] = [
  { slug: "krachttraining", name: "Krachttraining", category: "strength", icon: "strength" },
  { slug: "fitness", name: "Fitness", category: "strength", icon: "strength" },
  { slug: "gewichtstraining", name: "Gewichtstraining", category: "strength", icon: "strength" },
  { slug: "thuisfitness", name: "Thuisfitness", category: "strength", icon: "home" },
  { slug: "hardlopen", name: "Hardlopen", category: "run", icon: "run", distance: true, elevation: true, pace: "min_km" },
  { slug: "trailrunning", name: "Trailrunning", category: "run", icon: "mountain", distance: true, elevation: true, pace: "min_km" },
  { slug: "wandelen", name: "Wandelen", category: "walk", icon: "walk", distance: true, elevation: true, pace: "km_h" },
  { slug: "lange-wandeling", name: "Lange wandeling", category: "walk", icon: "walk", distance: true, elevation: true, pace: "km_h" },
  { slug: "hiken", name: "Hiken", category: "walk", icon: "hike", distance: true, elevation: true, pace: "km_h" },
  { slug: "bergwandelen", name: "Bergwandelen", category: "walk", icon: "mountain", distance: true, elevation: true, pace: "km_h" },
  { slug: "dagelijkse-beweging", name: "Dagelijkse beweging", category: "walk", icon: "walk", distance: true, pace: "km_h", daily: true },
  { slug: "fietsen", name: "Fietsen", category: "ride", icon: "bike", distance: true, elevation: true, pace: "km_h" },
  { slug: "woon-werk-elektrisch", name: "Elektrisch naar werk", category: "ride", icon: "bike", distance: true, pace: "km_h", daily: true },
  { slug: "mountainbiken", name: "Mountainbiken", category: "ride", icon: "bike", distance: true, elevation: true, pace: "km_h" },
  { slug: "zwemmen", name: "Zwemmen", category: "swim", icon: "swim", distance: true, pace: "min_100m" },
  { slug: "voetbal", name: "Voetbal", category: "other", icon: "ball" },
  { slug: "tennis", name: "Tennis", category: "other", icon: "racket" },
  { slug: "padel", name: "Padel", category: "other", icon: "racket" },
  { slug: "basketbal", name: "Basketbal", category: "other", icon: "ball" },
  { slug: "hockey", name: "Hockey", category: "other", icon: "ball" },
  { slug: "yoga", name: "Yoga", category: "other", icon: "yoga" },
  { slug: "groepsles", name: "Groepsles", category: "other", icon: "group" },
  { slug: "overig", name: "Overige sport", category: "other", icon: "activity" },
];
