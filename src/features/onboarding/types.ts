import type {
  ActivityLevel,
  ExperienceLevel,
  Locale,
  PrimaryGoal,
  Sex,
  TrainingPlace,
  UnitSystem,
} from '@prisma/client';
import type { SecondGoal } from '@/lib/goals';
import type { GoalAdvice } from './goal-advice-schema';

export interface OnboardingData {
  name: string;
  sex: Sex | null;
  birthdate: string; // yyyy-mm-dd
  heightCm: number;
  currentWeightKg: number;
  primaryGoal: PrimaryGoal | null;
  /** Segundo objetivo (fuerza o rendimiento), si eligió dos que se llevan. */
  secondaryGoal: SecondGoal | null;
  targetWeightKg: number | null;
  weeklyRateKg: number | null;
  experienceLevel: ExperienceLevel | null;
  daysAvailable: number;
  sessionMinutes: number;
  trainingPlace: TrainingPlace | null;
  equipment: string[];
  activityLevel: ActivityLevel | null;
  /** Grupos musculares a priorizar (slugs, ver coach-profile/schema.ts). */
  musclePriorities: string[];
  /** Qué priorizar en su deporte (slugs, ver coach-profile/schema.ts SPORT_FOCUS). */
  sportFocus: string[];
  /** Ejercicios que prefiere evitar (tags libres). */
  dislikedExercises: string[];
  /** Estilo de split preferido (slug, ver coach-profile/schema.ts ROUTINE_STYLE). */
  routineStyle: string | null;
  /** Si hace deporte: qué es prioridad (slug, ver coach-profile/schema.ts SPORT_PRIORITY). */
  sportPriority: string | null;
  mealsPerDay: number;
  dietaryPrefs: string[];
  excludedFoods: string[];
  allergies: string[];
  injuries: string;
  trainingExperienceNote: string;
  unitSystem: UnitSystem;
  locale: Locale;
  /** Lo que la IA recomendó mirando las fotos (si pidió el análisis). */
  advice: GoalAdvice | null;
  /** Fotos del físico (opcionales). */
  photos: string[];
  /** ¿Practica algún deporte además del gimnasio? */
  doesSport: boolean;
  sport: {
    name: string;
    level: string;
    sessionsPerWeek: number;
    sessionDays: number[];
    goal: string;
  };
  /** Próxima competencia (opcional). */
  competition: { name: string; date: string; priority: string };
}

/** Objetivos que necesitan un peso meta. */
export const GOALS_WITH_TARGET_WEIGHT: PrimaryGoal[] = ['LOSE_FAT', 'GAIN_MUSCLE', 'RECOMP'];
