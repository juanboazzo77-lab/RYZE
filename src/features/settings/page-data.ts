import 'server-only';
import type { Profile } from '@prisma/client';
import { forUser } from '@/server/user-db';
import { toStringArray } from '@/lib/json';
import { computeTargets, ageFromBirthdate } from '@/lib/nutrition/targets';
import { totalSportSessionsPerWeek } from '@/features/sports/queries';
import type { MUSCLE_PRIORITIES, ROUTINE_STYLE, SPORT_PRIORITY } from '@/features/coach-profile/schema';
import type { GoalUpdatePayload, ProfileUpdatePayload } from './schema';

/** Lo que muestra la pantalla de perfil. `null`: todavía faltan datos del alta. */
export function profileFormData(profile: Profile): ProfileUpdatePayload | null {
  if (!profile.sex || !profile.birthdate || !profile.experienceLevel || !profile.trainingPlace || !profile.activityLevel) {
    return null;
  }
  return {
    name: profile.name ?? '',
    sex: profile.sex,
    birthdate: profile.birthdate.toISOString().slice(0, 10),
    heightCm: profile.heightCm ?? 170,
    experienceLevel: profile.experienceLevel,
    daysAvailable: profile.daysAvailable ?? 3,
    sessionMinutes: profile.sessionMinutes ?? 60,
    trainingPlace: profile.trainingPlace,
    equipment: toStringArray(profile.equipment),
    activityLevel: profile.activityLevel,
    musclePriorities: toStringArray(profile.musclePriorities) as (typeof MUSCLE_PRIORITIES)[number][],
    dislikedExercises: toStringArray(profile.dislikedExercises),
    routineStyle: profile.routineStyle as (typeof ROUTINE_STYLE)[number] | null,
    sportPriority: profile.sportPriority as (typeof SPORT_PRIORITY)[number] | null,
    mealsPerDay: profile.mealsPerDay ?? 3,
    dietaryPrefs: toStringArray(profile.dietaryPrefs),
    excludedFoods: toStringArray(profile.excludedFoods),
    allergies: toStringArray(profile.allergies),
    injuries: profile.injuries ?? '',
    trainingExperienceNote: profile.trainingExperienceNote ?? '',
  };
}

/** Lo que muestra la pantalla de objetivos. `null`: todavía faltan datos del alta. */
export async function goalsPageData(userId: string, profile: Profile) {
  if (!profile.sex || !profile.birthdate || !profile.activityLevel || !profile.primaryGoal || !profile.heightCm) {
    return null;
  }
  const db = forUser(userId);
  const [goal, target, lastWeight] = await Promise.all([
    db.goal.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } }),
    db.nutritionTarget.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
    db.weightEntry.findFirst({ orderBy: { date: 'desc' } }),
  ]);

  const currentWeightKg = lastWeight?.weightKg ?? goal?.startWeightKg ?? 70;
  const birthdateStr = profile.birthdate.toISOString().slice(0, 10);
  const sportSessions = await totalSportSessionsPerWeek(profile);

  const computed = computeTargets({
    sex: profile.sex,
    ageYears: ageFromBirthdate(new Date(`${birthdateStr}T00:00:00Z`)),
    heightCm: profile.heightCm,
    weightKg: currentWeightKg,
    activityLevel: profile.activityLevel,
    goal: profile.primaryGoal,
    weeklyRateKg: goal?.weeklyRateKg ?? null,
    sportSessionsPerWeek: sportSessions,
  });

  const initial: GoalUpdatePayload = {
    primaryGoal: goal?.type ?? profile.primaryGoal,
    targetWeightKg: goal?.targetWeightKg ?? null,
    weeklyRateKg: goal?.weeklyRateKg ?? null,
    kcal: target?.kcal ?? computed.kcal,
    proteinG: target?.proteinG ?? computed.proteinG,
    carbsG: target?.carbsG ?? computed.carbsG,
    fatG: target?.fatG ?? computed.fatG,
    targetSource: target?.source === 'MANUAL' ? 'MANUAL' : 'CALCULATED',
  };

  return {
    initial,
    unitSystem: profile.unitSystem,
    /** El consejo del coach para quien todavía no se decidió por un objetivo. */
    coachNote: goal?.type === 'UNDECIDED' ? goal.note : null,
    calc: {
      sex: profile.sex,
      birthdate: birthdateStr,
      heightCm: profile.heightCm,
      activityLevel: profile.activityLevel,
      currentWeightKg,
      sportSessionsPerWeek: sportSessions,
    },
  };
}
