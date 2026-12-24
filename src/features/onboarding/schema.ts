import { z } from 'zod';
import { photoPayloadSchema } from '@/lib/image/photo-payload';
import { MUSCLE_PRIORITIES, ROUTINE_STYLE, SPORT_FOCUS, SPORT_PRIORITY } from '@/features/coach-profile/schema';
import { SECOND_GOALS } from '@/lib/goals';

export const onboardingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  sex: z.enum(['MALE', 'FEMALE', 'OTHER']),
  birthdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  heightCm: z.number().min(120).max(230),
  currentWeightKg: z.number().min(30).max(400),
  primaryGoal: z.enum([
    'LOSE_FAT',
    'GAIN_MUSCLE',
    'RECOMP',
    'MAINTAIN',
    'STRENGTH',
    'PERFORMANCE',
    'UNDECIDED',
  ]),
  secondaryGoal: z.enum(SECOND_GOALS).nullish(),
  targetWeightKg: z.number().min(30).max(400).nullable(),
  weeklyRateKg: z.number().min(0).max(2).nullable(),
  experienceLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  daysAvailable: z.number().int().min(1).max(7),
  sessionMinutes: z.number().int().min(15).max(180),
  trainingPlace: z.enum(['GYM', 'HOME', 'BOTH']),
  equipment: z.array(z.string().max(40)).max(20),
  activityLevel: z.enum(['SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE']),
  musclePriorities: z.array(z.enum(MUSCLE_PRIORITIES)).max(8),
  sportFocus: z.array(z.enum(SPORT_FOCUS)).max(7).optional(),
  dislikedExercises: z.array(z.string().trim().min(1).max(40)).max(20),
  routineStyle: z.enum(ROUTINE_STYLE).nullable(),
  sportPriority: z.enum(SPORT_PRIORITY).nullable(),
  mealsPerDay: z.number().int().min(1).max(10),
  dietaryPrefs: z.array(z.string().max(40)).max(20),
  excludedFoods: z.array(z.string().max(60)).max(50),
  allergies: z.array(z.string().max(60)).max(50),
  injuries: z.string().max(1000),
  trainingExperienceNote: z.string().max(1000),
  unitSystem: z.enum(['METRIC', 'IMPERIAL']),
  /** Código de un amigo (opcional): quedan como amigos y los dos ganan días de acceso completo. */
  referralCode: z.string().trim().max(16).optional(),
  /** La app o la web saben esperar la primera rutina desde el inicio: se arma en segundo plano. */
  planInBackground: z.boolean().optional(),
  // Los seis idiomas: la app manda el del teléfono.
  locale: z.enum(['ES', 'EN', 'PT', 'FR', 'DE', 'IT']),
  /**
   * Fotos para la recomendación de objetivo (sólo si `primaryGoal` es
   * UNDECIDED). Data URLs ya reducidas en el cliente. NO se guardan: se mandan
   * al modelo para la recomendación y se descartan.
   */
  photos: photoPayloadSchema.optional(),
  /** Deporte que practica además del gimnasio (opcional). */
  sport: z
    .object({
      name: z.string().trim().min(1).max(60),
      level: z.string().trim().max(30).optional(),
      sessionsPerWeek: z.number().int().min(0).max(21),
      sessionDays: z.array(z.number().int().min(1).max(7)).max(7),
      goal: z.string().trim().max(200).optional(),
    })
    .optional(),
  /** Próxima competencia (opcional; requiere `sport`). */
  competition: z
    .object({
      name: z.string().trim().min(1).max(100),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      priority: z.enum(['A', 'B', 'C']),
    })
    .optional(),
});

export type OnboardingPayload = z.infer<typeof onboardingSchema>;
