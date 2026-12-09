import 'server-only';
import type { Entitlement, Profile } from '@prisma/client';
import { DateTime } from 'luxon';
import { forUser } from '@/server/user-db';
import { can } from '@/server/entitlements';
import { addDaysISO, isoToUtcDate, localTodayISO } from '@/lib/date';
import { weeklyWeightChangeKg, type DatedWeight } from '@/features/dashboard/compute';
import { buildSportContextLines, getSports } from '@/features/sports/queries';
import { nutritionPhase, phaseContextLines, weekLoadContextLines } from './phase';
import { buildCoachProfileLines, buildChoiceLines } from '@/features/coach-profile/queries';
import { recommendedSteps } from '@/lib/nutrition/targets';
import { MAX_MEMORIES } from '@/features/coach-memory/schema';
import { getMemberGymContext } from '@/server/gyms';

/** Edad en años a partir de la fecha de nacimiento. */
function ageFrom(birthdate: Date | null): number | null {
  if (!birthdate) return null;
  return Math.floor(DateTime.now().diff(DateTime.fromJSDate(birthdate), 'years').years);
}

function asList(v: unknown): string {
  if (Array.isArray(v)) return v.map(String).join(', ') || '—';
  return '—';
}

/**
 * Snapshot compacto del usuario para el AI Coach / generador de planes.
 * Una sola query (connection_limit=15). Devuelve texto plano para el prompt.
 */
export async function buildUserContextBlock(
  profile: Profile,
  entitlement: Pick<Entitlement, 'tier' | 'createdAt'>,
): Promise<string> {
  const db = forUser(profile.id);
  const tz = profile.timezone;
  const todayISO = localTodayISO(tz);
  const todayDate = isoToUtcDate(todayISO);
  const since30 = isoToUtcDate(addDaysISO(todayISO, -30));

  const [goal, target, todayEntries, weights, plan, recentWorkouts, prs, checkins] =
    await db.$transaction([
    db.goal.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } }),
    db.nutritionTarget.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
    db.foodEntry.findMany({
      where: { date: todayDate },
      orderBy: [{ mealType: 'asc' }, { position: 'asc' }],
      select: {
        kcal: true,
        proteinG: true,
        carbsG: true,
        fatG: true,
        mealType: true,
        quantity: true,
        unit: true,
        customName: true,
        food: { select: { name: true } },
      },
    }),
    db.weightEntry.findMany({
      where: { date: { gte: since30 } },
      orderBy: { date: 'asc' },
      select: { date: true, weightKg: true },
    }),
    db.workoutPlan.findFirst({
      where: { isActive: true },
      select: {
        name: true,
        days: {
          orderBy: { orderIndex: 'asc' },
          select: {
            name: true,
            weekday: true,
            exercises: {
              orderBy: { orderIndex: 'asc' },
              select: {
                targetSets: true,
                targetRepsMin: true,
                targetRepsMax: true,
                exercise: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    db.workout.findMany({
      where: { status: 'COMPLETED', finishedAt: { gte: since30 } },
      orderBy: { finishedAt: 'desc' },
      take: 4,
      select: {
        name: true,
        finishedAt: true,
        durationSeconds: true,
        perceivedEffort: true,
        _count: { select: { exercises: true } },
      },
    }),
    db.personalRecord.findMany({
      orderBy: { achievedAt: 'desc' },
      take: 8,
      select: {
        type: true,
        value: true,
        unit: true,
        achievedAt: true,
        exercise: { select: { name: true } },
      },
    }),
    db.weeklyCheckin.findMany({
      orderBy: { weekStart: 'desc' },
      take: 3,
      select: { weekStart: true, aiSummary: true, aiProposal: true, status: true },
    }),
  ]);

  const consumed = todayEntries.reduce(
    (a, e) => ({
      kcal: a.kcal + e.kcal,
      p: a.p + e.proteinG,
      c: a.c + e.carbsG,
      f: a.f + e.fatG,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );

  const dated: DatedWeight[] = weights.map((w) => ({
    date: w.date.toISOString().slice(0, 10),
    weightKg: w.weightKg,
  }));
  const currentKg = dated.at(-1)?.weightKg ?? null;
  const weeklyChange = weeklyWeightChangeKg(dated, todayISO, addDaysISO);
  const age = ageFrom(profile.birthdate);

  const SPORT_PRIORITY_LABEL: Record<string, string> = {
    equilibrado: 'híbrido: gimnasio y deporte por igual',
    deporte: 'entrenamiento para su deporte específico; el gimnasio es complementario',
    gimnasio: 'hipertrofia: ganar músculo en el gimnasio',
  };

  const lines: string[] = [];
  lines.push(`Fecha: ${todayISO} (${tz})`);
  lines.push(`Nombre: ${profile.name ?? 'sin nombre'}`);
  lines.push(`Sexo: ${profile.sex ?? '—'}`);
  lines.push(`Edad: ${age ?? '—'} años`);
  lines.push(`Altura: ${profile.heightCm ?? '—'} cm`);
  lines.push(`Nivel de experiencia: ${profile.experienceLevel ?? '—'}`);
  lines.push(`Nivel de actividad diaria (fuera del gimnasio): ${profile.activityLevel ?? '—'}`);
  lines.push(`Objetivo principal: ${profile.primaryGoal ?? '—'}`);
  lines.push(`Días de entrenamiento por semana: ${profile.daysAvailable ?? '—'}`);
  lines.push(`Minutos disponibles por sesión: ${profile.sessionMinutes ?? '—'}`);
  lines.push(`Lugar de entrenamiento: ${profile.trainingPlace ?? '—'}`);
  lines.push(`Equipo disponible: ${asList(profile.equipment)}`);
  // Si es socio de un gimnasio activo, la IA arma sus rutinas con las máquinas y la especialidad de ese gimnasio.
  const gym = await getMemberGymContext(profile.id);
  if (gym) lines.push(...gym);
  if (Array.isArray(profile.musclePriorities) && profile.musclePriorities.length > 0) {
    lines.push(`Grupos musculares prioritarios: ${asList(profile.musclePriorities)}`);
  }
  if (Array.isArray(profile.dislikedExercises) && profile.dislikedExercises.length > 0) {
    lines.push(`Ejercicios que prefiere evitar: ${asList(profile.dislikedExercises)}`);
  }
  if (profile.routineStyle) lines.push(`Estilo de rutina (split) preferido: ${profile.routineStyle}`);
  if (profile.sportPriority) {
    lines.push(`Estilo de entrenamiento: ${SPORT_PRIORITY_LABEL[profile.sportPriority] ?? profile.sportPriority}`);
  }
  lines.push(`Comidas por día: ${profile.mealsPerDay ?? '—'}`);
  if (Array.isArray(profile.dietaryPrefs) && profile.dietaryPrefs.length > 0) {
    lines.push(`Preferencias alimentarias: ${asList(profile.dietaryPrefs)}`);
  }
  if (Array.isArray(profile.excludedFoods) && profile.excludedFoods.length > 0) {
    lines.push(`Alimentos que excluye: ${asList(profile.excludedFoods)}`);
  }
  if (Array.isArray(profile.allergies) && profile.allergies.length > 0) {
    lines.push(`Alergias: ${asList(profile.allergies)}`);
  }
  if (profile.injuries) lines.push(`Lesiones/limitaciones: ${profile.injuries}`);

  const sportLines = await buildSportContextLines(profile);
  if (sportLines.length > 0) lines.push(...sportLines);

  // Individualización a partir del perfil de coaching: exclusiva del plan COACH.
  if (can(entitlement, 'coach_profile')) {
    const coachProfileLines = await buildCoachProfileLines(profile);
    if (coachProfileLines.length > 0) lines.push(...coachProfileLines);
  }

  // Memoria del coach: lo que la persona le contó antes (lesiones, gustos, horarios...).
  const memories = await db.coachMemory.findMany({
    orderBy: { createdAt: 'asc' },
    take: MAX_MEMORIES,
    select: { category: true, content: true },
  });
  if (memories.length > 0) {
    lines.push(
      'Memoria del coach (cosas que el usuario te contó antes: tenelas en cuenta siempre y no se las vuelvas a preguntar):',
    );
    for (const m of memories) lines.push(`  - [${m.category}] ${m.content}`);
  }

  if (goal) {
    lines.push(
      `Meta: ${goal.type}, de ${goal.startWeightKg ?? '—'} kg a ${goal.targetWeightKg ?? '—'} kg ` +
        `(${goal.weeklyRateKg ?? '—'} kg/sem).`,
    );
  }
  lines.push(
    currentKg !== null
      ? `Peso actual ${currentKg} kg; cambio semanal ${weeklyChange ?? '—'} kg (${dated.length} registros en 30 d).`
      : 'Sin registros de peso.',
  );

  // Rutina y dieta van juntas: la fase (definición, volumen…) y la carga de la semana (fuerza + deportes, y si hoy hay
  // deporte) para que el entrenamiento y la comida se adapten uno al otro.
  const phase = nutritionPhase({ goalType: goal?.type ?? null, primaryGoal: profile.primaryGoal ?? null, weeklyRateKg: goal?.weeklyRateKg ?? null });
  lines.push(...phaseContextLines(phase));
  const sportList = await getSports(profile);
  lines.push(...(await buildChoiceLines(profile, sportList.length > 0)));
  if (profile.primaryGoal) {
    const sportSessions = sportList.reduce((a, s) => a + (s.sessionsPerWeek || 0), 0);
    lines.push(
      `Caminata recomendada: ${recommendedSteps(profile.primaryGoal, sportSessions)} pasos por día (sus calorías ya la cuentan).`,
    );
  }
  lines.push(
    ...weekLoadContextLines({
      gymDaysPerWeek: profile.daysAvailable ?? null,
      sports: sportList.map((s) => ({ name: s.name, sessionsPerWeek: s.sessionsPerWeek, sessionDays: s.sessionDays })),
      todayWeekday: DateTime.fromISO(todayISO).weekday,
    }),
  );

  if (target) {
    lines.push(
      `Objetivo nutricional: ${target.kcal} kcal · P ${target.proteinG} g · C ${target.carbsG} g · G ${target.fatG} g.`,
    );
  } else {
    lines.push('Sin objetivo nutricional definido.');
  }
  lines.push(
    `Consumido hoy: ${Math.round(consumed.kcal)} kcal · P ${Math.round(consumed.p)} g · ` +
      `C ${Math.round(consumed.c)} g · G ${Math.round(consumed.f)} g.`,
  );
  if (todayEntries.length > 0) {
    lines.push('Registro de comidas de hoy (comida · alimento · cantidad · kcal):');
    for (const e of todayEntries.slice(0, 40)) {
      const name = (e.customName ?? e.food?.name ?? 'sin nombre').slice(0, 60);
      lines.push(`  - ${e.mealType} · ${name} · ${Math.round(e.quantity * 10) / 10} ${e.unit} · ${Math.round(e.kcal)} kcal`);
    }
  }

  if (plan) {
    lines.push(`Plan activo: "${plan.name}" (${plan.days.length} días).`);
    for (const d of plan.days) {
      const names = d.exercises.map((e) => e.exercise.name).join(', ');
      lines.push(`  - ${d.name} (${d.exercises.length} ej.): ${names || '—'}`);
    }
  } else {
    lines.push('Sin plan de entrenamiento activo.');
  }

  if (recentWorkouts.length > 0) {
    lines.push('Últimos entrenos:');
    for (const w of recentWorkouts) {
      const when = w.finishedAt ? w.finishedAt.toISOString().slice(0, 10) : '—';
      const mins = w.durationSeconds ? Math.round(w.durationSeconds / 60) : '—';
      lines.push(
        `  - ${when}: ${w.name}, ${w._count.exercises} ej., ${mins} min` +
          (w.perceivedEffort ? `, esfuerzo ${w.perceivedEffort}/10` : ''),
      );
    }
  } else {
    lines.push('Sin entrenos completados en los últimos 30 días.');
  }

  if (prs.length > 0) {
    lines.push(
      'Récords recientes: ' +
        prs
          .map((p) => `${p.exercise.name} ${p.type} ${p.value}${p.unit}`)
          .join(' · '),
    );
  }

  if (checkins.length > 0) {
    lines.push('Revisiones semanales recientes:');
    for (const c of checkins) {
      const when = c.weekStart.toISOString().slice(0, 10);
      const prop = c.aiProposal as { kind?: string; to?: { kcal?: number } } | null;
      const decision =
        c.status === 'APPLIED' && prop?.to?.kcal
          ? `ajuste aplicado → ${prop.to.kcal} kcal`
          : prop?.kind === 'nutrition_targets'
            ? 'ajuste propuesto (no aplicado)'
            : 'sin cambios';
      lines.push(`  - ${when}: ${decision}. ${c.aiSummary ?? ''}`.trim());
    }
  }

  return lines.join('\n');
}
