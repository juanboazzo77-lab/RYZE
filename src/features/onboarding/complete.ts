import 'server-only';
import { after } from 'next/server';
import { requireUser, type UserContext } from '@/server/context';
import { aiConfigured } from '@/server/ai/config';
import { limitsFor } from '@/server/entitlements';
import { forUser } from '@/server/user-db';
import { prisma } from '@/server/db';
import { computeTargets, ageFromBirthdate } from '@/lib/nutrition/targets';
import { redeemCode } from '@/server/friends';
import { onboardingSchema, type OnboardingPayload } from './schema';
import { unpackPhotos } from '@/lib/image/photo-payload';
import { patchCoachProfile } from '@/features/coach-profile/patch';
import { getCoachProfile } from '@/features/coach-profile/queries';

export type CompletedOnboarding = { error: string; next?: undefined } | { error?: undefined; next: string };

/** Guarda los datos del alta y dice a qué pantalla hay que ir después. */
export async function completeOnboarding(raw: OnboardingPayload): Promise<CompletedOnboarding> {
  const parsed = onboardingSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const data = parsed.data;

  const { userId, profile, entitlement } = await requireUser();
  const db = forUser(userId);

  const birthdate = new Date(`${data.birthdate}T00:00:00Z`);
  const ageYears = ageFromBirthdate(birthdate);

  const targets = computeTargets({
    sex: data.sex,
    ageYears,
    heightCm: data.heightCm,
    weightKg: data.currentWeightKg,
    activityLevel: data.activityLevel,
    goal: data.primaryGoal,
    weeklyRateKg: data.weeklyRateKg,
    secondaryGoal: data.secondaryGoal ?? null,
    trainingDaysPerWeek: data.daysAvailable,
    sessionMinutes: data.sessionMinutes,
    sportSessionsPerWeek: data.sport?.sessionsPerWeek ?? null,
  });

  const today = new Date();
  const todayDate = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

  await db.$transaction([
    prisma.profile.update({
      where: { id: userId },
      data: {
        name: data.name,
        sex: data.sex,
        birthdate,
        heightCm: data.heightCm,
        experienceLevel: data.experienceLevel,
        primaryGoal: data.primaryGoal,
        trainingPlace: data.trainingPlace,
        activityLevel: data.activityLevel,
        daysAvailable: data.daysAvailable,
        sessionMinutes: data.sessionMinutes,
        equipment: data.equipment,
        musclePriorities: data.musclePriorities,
        dislikedExercises: data.dislikedExercises,
        routineStyle: data.routineStyle,
        sportPriority: data.sportPriority,
        dietaryPrefs: data.dietaryPrefs,
        excludedFoods: data.excludedFoods,
        allergies: data.allergies,
        mealsPerDay: data.mealsPerDay,
        injuries: data.injuries || null,
        trainingExperienceNote: data.trainingExperienceNote || null,
        unitSystem: data.unitSystem,
        locale: data.locale,
        onboardingCompletedAt: new Date(),
      },
    }),
    db.goal.updateMany({ where: { status: 'ACTIVE' }, data: { status: 'SUPERSEDED' } }),
    db.goal.create({
      data: {
        userId,
        type: data.primaryGoal,
        startWeightKg: data.currentWeightKg,
        targetWeightKg: data.targetWeightKg,
        weeklyRateKg: data.weeklyRateKg,
        status: 'ACTIVE',
      },
    }),
    db.weightEntry.deleteMany({ where: { date: todayDate } }),
    db.weightEntry.create({
      data: { userId, date: todayDate, weightKg: data.currentWeightKg },
    }),
    db.nutritionTarget.updateMany({ where: { active: true }, data: { active: false } }),
    // Calorías de arranque, con los días que dijo; al aceptar una rutina se ajustan a la rutina.
    db.nutritionTarget.create({
      data: {
        userId,
        effectiveFrom: todayDate,
        kcal: targets.kcal,
        proteinG: targets.proteinG,
        carbsG: targets.carbsG,
        fatG: targets.fatG,
        source: 'CALCULATED',
        active: true,
      },
    }),
  ]);

  if (data.secondaryGoal || data.sportFocus?.length) {
    await patchCoachProfile(userId, {
      goal: { secondaryGoal: data.secondaryGoal ?? null },
      training: { sportFocus: data.sport ? (data.sportFocus ?? []) : [] },
    });
  }

  // Código de un amigo (opcional): best-effort, un código mal escrito nunca frena el alta.
  if (data.referralCode) {
    try {
      await redeemCode(userId, data.referralCode);
    } catch (e) {
      console.error('[onboarding] código de invitación falló', e instanceof Error ? e.message : e);
    }
  }

  // Deporte + competencia (opcionales, fuera de la transacción principal).
  if (data.sport) {
    const sport = await db.sportProfile.create({
      data: {
        userId,
        name: data.sport.name,
        level: data.sport.level ?? null,
        sessionsPerWeek: data.sport.sessionsPerWeek,
        sessionDays: data.sport.sessionDays,
        goal: data.sport.goal ?? null,
        isPrimary: true,
      },
      select: { id: true },
    });
    if (data.competition) {
      await db.competition.create({
        data: {
          userId,
          sportProfileId: sport.id,
          name: data.competition.name,
          date: new Date(`${data.competition.date}T00:00:00.000Z`),
          priority: data.competition.priority,
        },
      });
    }
  }

  // Objetivo "indeciso": el Coach recomienda uno concreto a partir de los datos
  // y las fotos (efímeras, no se guardan). Best-effort: no bloquea el onboarding.
  // Si ya pidió el análisis de la foto durante el registro, no hace falta otra recomendación.
  const analyzed = Boolean((await getCoachProfile(profile)).goal.physiqueNote);
  if (data.primaryGoal === 'UNDECIDED' && !analyzed) {
    try {
      const { recommendGoalFromPhotos } = await import('@/server/ai/gateway');
      const profileFacts = [
        `Sexo: ${data.sex}`,
        `Edad: ${ageYears} años`,
        `Altura: ${data.heightCm} cm`,
        `Peso: ${data.currentWeightKg} kg`,
        `Experiencia: ${data.experienceLevel}`,
        `Actividad diaria: ${data.activityLevel}`,
        `Días de entrenamiento por semana: ${data.daysAvailable}`,
      ].join(' · ');

      const { advice } = await recommendGoalFromPhotos({
        userId,
        locale: data.locale,
        timezone: profile.timezone,
        profileFacts,
        photos: unpackPhotos(data.photos),
      });

      if (advice) {
        const note =
          `Recomendación del Coach: ${advice.recommendedGoal}. ${advice.reasoning}\n\n` +
          `A mejorar: ${advice.improvements}`;
        await db.goal.updateMany({ where: { status: 'ACTIVE' }, data: { note } });
      }
    } catch (e) {
      console.error('[onboarding] recomendación de objetivo falló', e instanceof Error ? e.message : e);
    }
    return { next: '/settings/goals' };
  }

  // La primera rutina se arma sola: es lo que más hace volver. Si la IA no está disponible para esta cuenta, va al inicio.
  if (aiConfigured() && limitsFor(entitlement).aiPlansPerMonth > 0) {
    // Las versiones que saben esperar desde el inicio entran ya; las anteriores siguen en la pantalla de generar.
    if (!data.planInBackground) return { next: '/coach/new-plan?auto=1' };
    after(() => buildFirstPlan(userId, entitlement));
    return { next: '/dashboard?plan=building' };
  }
  return { next: '/dashboard' };
}

/** La primera rutina, ya contestada la respuesta del alta. Si falla, el inicio ofrece armarla de nuevo. */
async function buildFirstPlan(userId: string, entitlement: UserContext['entitlement']) {
  try {
    // Se vuelve a leer el perfil: el alta lo acaba de completar.
    const profile = await prisma.profile.findUniqueOrThrow({ where: { id: userId } });
    const { buildPlanDraft } = await import('@/features/coach/build-plan');
    await buildPlanDraft({ userId, profile, entitlement }, { brief: '' });
    const { notifyPlanReady } = await import('@/server/notify-plan-ready');
    await notifyPlanReady(userId, profile.locale);
  } catch (e) {
    console.error('[onboarding] no se pudo armar la primera rutina', e instanceof Error ? e.message : e);
  }
}
