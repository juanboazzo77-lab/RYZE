import 'server-only';
import { DateTime } from 'luxon';
import type { PrimaryGoal } from '@prisma/client';
import { getCoachProfile } from '@/features/coach-profile/queries';
import { totalSportSessionsPerWeek } from '@/features/sports/queries';
import { generateWorkoutPlanDraft } from '@/server/ai/gateway';
import type { UserContext } from '@/server/context';
import { prisma } from '@/server/db';
import { forUser } from '@/server/user-db';
import {
  ageFromBirthdate,
  computeTargets,
  defaultWeeklyRateKg,
  nutritionTargetRationale,
} from '@/lib/nutrition/targets';
import type { GeneratedPlanView } from './actions';
import type { NutritionDraft, PlanDraft } from './plan-schema';
import { STYLE_PROMPT } from './plan-styles';
import type { GeneratePlanInput } from './schema';

function nutritionDraftFor(profile: {
  sex: 'MALE' | 'FEMALE' | 'OTHER' | null;
  birthdate: Date | null;
  heightCm: number | null;
  activityLevel:
    | 'SEDENTARY'
    | 'LIGHT'
    | 'MODERATE'
    | 'ACTIVE'
    | 'VERY_ACTIVE'
    | null;
  primaryGoal: PrimaryGoal | null;
  sessionMinutes: number | null;
}, weightKg: number | null, weeklyRateKg: number | null, training: {
  trainingDays: number;
  sportSessions: number;
  secondaryGoal: PrimaryGoal | null;
}): NutritionDraft | null {
  if (
    !profile.sex ||
    !profile.birthdate ||
    !profile.heightCm ||
    !profile.activityLevel ||
    !profile.primaryGoal ||
    !weightKg
  ) {
    return null;
  }
  const r = computeTargets({
    sex: profile.sex,
    ageYears: ageFromBirthdate(profile.birthdate),
    heightCm: profile.heightCm,
    weightKg,
    activityLevel: profile.activityLevel,
    goal: profile.primaryGoal,
    weeklyRateKg: weeklyRateKg ?? defaultWeeklyRateKg(profile.primaryGoal),
    secondaryGoal: training.secondaryGoal,
    trainingDaysPerWeek: training.trainingDays,
    sessionMinutes: profile.sessionMinutes,
    sportSessionsPerWeek: training.sportSessions,
  });
  return {
    trainingDays: training.trainingDays,
    sportSessions: training.sportSessions,
    stepsPerDay: r.stepsPerDay,
    kcal: r.kcal,
    proteinG: r.proteinG,
    carbsG: r.carbsG,
    fatG: r.fatG,
    adjustmentPct: r.adjustmentPct,
    rationale: nutritionTargetRationale(
      profile.primaryGoal,
      r.adjustmentPct,
      weeklyRateKg ?? defaultWeeklyRateKg(profile.primaryGoal),
      r.proteinG,
    ),
  };
}

/**
 * Arma una rutina y la deja guardada como borrador. No depende del pedido: la usa el botón "generar" y también el alta,
 * que la lanza en segundo plano para que la persona entre a la app sin esperar. Si la IA falla, tira el error.
 */
export async function buildPlanDraft(
  ctx: Pick<UserContext, 'userId' | 'profile' | 'entitlement'>,
  input: GeneratePlanInput,
): Promise<GeneratedPlanView> {
  const { userId, profile, entitlement } = ctx;
  const db = forUser(userId);

  // Borradores anteriores que no se aceptaron ni se descartaron (se generó otra rutina sin
  // elegir) no tienen por qué gastar el cupo del mes: se descartan y se devuelve su lugar.
  try {
    const monthStart = DateTime.now().setZone(profile.timezone).startOf('month').toJSDate();
    const staleThisMonth = await db.aiGeneration.count({
      where: { kind: 'WORKOUT_PLAN', status: 'DRAFT', createdAt: { gte: monthStart } },
    });
    await db.aiGeneration.updateMany({
      where: { kind: 'WORKOUT_PLAN', status: 'DRAFT' },
      data: { status: 'REJECTED' },
    });
    if (staleThisMonth > 0) {
      const { refundPlanGeneration } = await import('@/server/ai/usage');
      for (let i = 0; i < Math.min(staleThisMonth, 10); i++) {
        await refundPlanGeneration(userId, profile.timezone).catch(() => {});
      }
    }
  } catch (e) {
    console.error('[coach] no se pudieron limpiar borradores', e instanceof Error ? e.message : e);
  }

  const excluded = [...new Set((input.excluded ?? []).map((n) => n.slice(0, 40)))];
  let brief = input.brief;
  const { days: chosenDays, style: chosenStyle, sportDays } = input;
  if (chosenDays || chosenStyle) {
    const parts = [
      chosenDays
        ? `entrenar EXACTAMENTE ${chosenDays} días por semana (el plan tiene que tener exactamente ${chosenDays} días de entrenamiento)`
        : null,
      chosenStyle ? `tipo de rutina: ${STYLE_PROMPT[chosenStyle]}` : null,
    ].filter(Boolean);
    brief = `${brief}
El usuario ELIGIÓ para este plan (tiene prioridad sobre lo que diga su perfil): ${parts.join('; ')}.`;
  }
  if (sportDays !== undefined) {
    const sport = await db.sportProfile.findFirst({
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      select: { name: true },
    });
    if (sport) {
      const n = Math.min(sportDays, chosenDays ?? 7);
      brief =
        n > 0
          ? `${brief}
De los días del plan, EXACTAMENTE ${n} tiene(n) que ser específico(s) para su deporte (${sport.name}): potencia, velocidad, agilidad, resistencia, técnica o prevención según lo que pida ese deporte, no un día de gimnasio común. El nombre de esos días empieza con "${sport.name}".`
          : `${brief}
No quiere ningún día específico de ${sport.name}: todos los días son de gimnasio, pensados para acompañar el deporte.`;
    }
  }
  if (excluded.length > 0) {
    brief =
      `${brief}
NO puede hacer estos ejercicios (no tiene la máquina o no puede): ${excluded.join(', ')}. ` +
      'Reemplazalos por alternativas que sí pueda hacer (otro equipo, mancuernas o peso corporal) ' +
      'para el mismo grupo muscular, sin repetir esos ejercicios ni variantes que usen el mismo equipo. ' +
      'Mantené el resto de la rutina.';
    // Se guardan en el perfil para que los próximos planes tampoco los incluyan.
    const current = Array.isArray(profile.dislikedExercises)
      ? (profile.dislikedExercises as unknown[]).filter((x): x is string => typeof x === 'string')
      : [];
    const merged = [...new Set([...current, ...excluded])].slice(0, 30);
    await prisma.profile
      .update({ where: { id: userId }, data: { dislikedExercises: merged } })
      .catch((e) => console.error('[coach] no se pudo guardar ejercicios excluidos', e));
  }

  const res = await generateWorkoutPlanDraft({
    profile,
    entitlement,
    brief,
    expectedDays: chosenDays,
  });
  const draft: PlanDraft = res.draft;

  const [goal, lastWeight] = await db.$transaction([
    db.goal.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } }),
    db.weightEntry.findFirst({ orderBy: { date: 'desc' }, select: { weightKg: true } }),
  ]);
  const weightKg = lastWeight?.weightKg ?? goal?.startWeightKg ?? null;
  const [sportSessions, coachProfile] = await Promise.all([
    totalSportSessionsPerWeek(profile),
    getCoachProfile(profile),
  ]);
  const nutrition = nutritionDraftFor(profile, weightKg, goal?.weeklyRateKg ?? null, {
    trainingDays: draft.days.length,
    sportSessions,
    secondaryGoal: coachProfile.goal.secondaryGoal,
  });

  const gen = await db.aiGeneration.create({
    data: {
      userId,
      kind: 'WORKOUT_PLAN',
      inputHash: input.brief.slice(0, 64),
      status: 'DRAFT',
      payload: { plan: draft, nutrition } as object,
    },
    select: { id: true },
  });

  return { generationId: gen.id, plan: draft, nutrition };
}
