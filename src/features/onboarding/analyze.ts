import 'server-only';
import { z } from 'zod';
import { requireUser } from '@/server/context';
import { prisma } from '@/server/db';
import { aiConfigured } from '@/server/ai/config';
import { ageFromBirthdate } from '@/lib/nutrition/targets';
import { photoPayloadSchema, unpackPhotos } from '@/lib/image/photo-payload';
import { patchCoachProfile } from '@/features/coach-profile/patch';
import type { GoalAdvice } from './goal-advice-schema';

/** Intentos por cuenta durante el registro (cada uno cuesta una llamada de visión). */
const MAX_ANALYSES = 3;

const inputSchema = z.object({
  sex: z.enum(['MALE', 'FEMALE', 'OTHER']),
  birthdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  heightCm: z.number().min(120).max(230),
  currentWeightKg: z.number().min(30).max(400),
  locale: z.enum(['ES', 'EN', 'PT', 'FR', 'DE', 'IT']),
  photos: photoPayloadSchema,
});
export type AnalyzePhotosInput = z.infer<typeof inputSchema>;

export type AnalyzePhotosResult =
  | { advice: GoalAdvice; error?: undefined }
  | { error: 'INVALID' | 'UNDERAGE' | 'LIMIT' | 'FAILED'; advice?: undefined };

/**
 * Lo que la IA recomienda mirando las fotos del físico, antes de terminar el registro. Las fotos no se guardan; sí
 * la lectura (en el perfil del coach), para que la rutina la tenga en cuenta. Sólo mayores de 18.
 */
export async function analyzeSignupPhotos(raw: AnalyzePhotosInput): Promise<AnalyzePhotosResult> {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const d = parsed.data;
  const photos = unpackPhotos(d.photos);
  if (photos.length === 0) return { error: 'INVALID' };
  const ageYears = ageFromBirthdate(new Date(`${d.birthdate}T00:00:00Z`));
  if (ageYears < 18) return { error: 'UNDERAGE' };

  const { userId, profile } = await requireUser();
  // Es del registro: después el análisis está en el perfil, con su propio cupo.
  if (profile.onboardingCompletedAt) return { error: 'LIMIT' };
  if (profile.birthdate && ageFromBirthdate(profile.birthdate) < 18) return { error: 'UNDERAGE' };
  if (!aiConfigured()) return { error: 'FAILED' };

  const row = await prisma.coachProfile.findUnique({ where: { userId }, select: { goal: true } });
  const used = Number((row?.goal as { signupAnalyses?: unknown } | null)?.signupAnalyses ?? 0);
  if (used >= MAX_ANALYSES) return { error: 'LIMIT' };
  await patchCoachProfile(userId, { goal: { signupAnalyses: used + 1 } });

  const { recommendGoalFromPhotos } = await import('@/server/ai/gateway');
  const { advice } = await recommendGoalFromPhotos({
    userId,
    locale: d.locale,
    timezone: profile.timezone,
    profileFacts: [
      `Sexo: ${d.sex}`,
      `Edad: ${ageYears} años`,
      `Altura: ${d.heightCm} cm`,
      `Peso: ${d.currentWeightKg} kg`,
    ].join(' · '),
    photos,
  });
  if (!advice) return { error: 'FAILED' };

  const note = `Lectura de la foto del registro: ${advice.reasoning} A mejorar: ${advice.improvements}`;
  await patchCoachProfile(userId, { goal: { physiqueNote: note.slice(0, 700) } });
  return { advice };
}
