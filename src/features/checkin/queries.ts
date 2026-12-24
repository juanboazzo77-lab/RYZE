import 'server-only';
import { accountAgeDays, CHECKIN_MIN_AGE_DAYS } from '@/lib/account-age';
import { DateTime } from 'luxon';
import type { Profile, WeeklyCheckin } from '@prisma/client';
import { forUser } from '@/server/user-db';
import { addDaysISO, isoToUtcDate, localTodayISO, weekStartISO } from '@/lib/date';
import { nutritionAdherence } from '@/features/dashboard/compute';
import { computeReviewPeriod, type ReviewPeriod } from '@/lib/checkin/period';

export type { ReviewPeriod };

export interface WeekStats {
  /** Lo que cubren estas cifras: desde la revisión anterior hasta hoy (no la semana calendario). */
  periodStartISO: string;
  periodEndISO: string;
  days: number;
  avgWeightKg: number | null;
  weightChangeKg: number | null;
  kcalAdherencePct: number | null;
  proteinAdherencePct: number | null;
  workoutsCompleted: number;
  workoutsPlanned: number;
  avgSteps: number | null;
}

const dayISO = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Período que cubre la revisión: desde el día siguiente a la revisión anterior hasta hoy. Si la de
 * esta semana ya está hecha (con IA), queda fijo en lo que cubrió. Ver `computeReviewPeriod`.
 */
export async function getReviewPeriod(profile: Profile): Promise<ReviewPeriod> {
  const db = forUser(profile.id);
  const todayISO = localTodayISO(profile.timezone);
  const weekStart = isoToUtcDate(weekStartISO(todayISO, profile.weekStart));

  const [pref, current, previous] = await db.$transaction([
    db.notificationPreference.findFirst({ where: { kind: 'WEEKLY_CHECKIN' }, select: { dayOfWeek: true } }),
    db.weeklyCheckin.findFirst({
      where: { weekStart },
      select: { status: true, periodStart: true, periodEnd: true },
    }),
    db.weeklyCheckin.findFirst({
      where: { weekStart: { lt: weekStart }, status: { in: ['SUBMITTED', 'REVIEWED', 'APPLIED'] } },
      orderBy: { weekStart: 'desc' },
      select: { weekStart: true, periodEnd: true },
    }),
  ]);

  // Ya revisada: se muestra lo que cubrió, no se corre con los días.
  if (
    current?.periodStart &&
    current.periodEnd &&
    (current.status === 'REVIEWED' || current.status === 'APPLIED')
  ) {
    const startISO = dayISO(current.periodStart);
    const endISO = dayISO(current.periodEnd);
    const days = Math.round((current.periodEnd.getTime() - current.periodStart.getTime()) / 86_400_000) + 1;
    return { startISO, endISO, days };
  }

  return computeReviewPeriod({
    todayISO,
    reviewWeekday: pref?.dayOfWeek ?? 1,
    resubmitStartISO: current?.periodStart ? dayISO(current.periodStart) : null,
    // Las revisiones viejas no guardaron el período: se toma el final de su semana.
    previousEndISO: previous ? dayISO(previous.periodEnd ?? new Date(previous.weekStart.getTime() + 6 * 86_400_000)) : null,
  });
}

export async function computeWeekStats(profile: Profile, period: ReviewPeriod): Promise<WeekStats> {
  const db = forUser(profile.id);
  const weekStartDate = isoToUtcDate(period.startISO);
  const weekEndExclusive = isoToUtcDate(addDaysISO(period.endISO, 1));

  const [weights, target, foodByDay, workoutsCompleted, activity] = await db.$transaction([
    db.weightEntry.findMany({
      where: { date: { gte: weekStartDate, lt: weekEndExclusive } },
      orderBy: { date: 'asc' },
      select: { weightKg: true },
    }),
    db.nutritionTarget.findFirst({ where: { active: true }, select: { kcal: true, proteinG: true } }),
    db.foodEntry.groupBy({
      by: ['date'],
      where: { date: { gte: weekStartDate, lt: weekEndExclusive, lte: isoToUtcDate(localTodayISO(profile.timezone)) } },
      _sum: { kcal: true, proteinG: true },
    }),
    db.workout.count({
      where: { status: 'COMPLETED', finishedAt: { gte: weekStartDate, lt: weekEndExclusive } },
    }),
    db.dailyActivity.aggregate({
      where: { date: { gte: weekStartDate, lt: weekEndExclusive } },
      _avg: { steps: true },
    }),
  ]);

  const avgWeightKg =
    weights.length > 0
      ? Math.round((weights.reduce((s, w) => s + w.weightKg, 0) / weights.length) * 10) / 10
      : null;
  const weightChangeKg =
    weights.length >= 2
      ? Math.round((weights[weights.length - 1]!.weightKg - weights[0]!.weightKg) * 10) / 10
      : null;

  const adherence = target
    ? nutritionAdherence(
        foodByDay.map((d) => ({ kcal: d._sum.kcal ?? 0, proteinG: d._sum.proteinG ?? 0 })),
        { kcal: target.kcal, proteinG: target.proteinG },
      )
    : { pct: null };

  const proteinDays = target
    ? foodByDay.filter((d) => (d._sum.proteinG ?? 0) >= target.proteinG * 0.9).length
    : 0;
  const proteinAdherencePct =
    target && foodByDay.length > 0 ? Math.round((proteinDays / foodByDay.length) * 100) : null;

  // Los entrenamientos planeados son por semana: se llevan al largo del período.
  const perWeek = profile.daysAvailable ?? 3;

  return {
    periodStartISO: period.startISO,
    periodEndISO: period.endISO,
    days: period.days,
    avgWeightKg,
    weightChangeKg,
    kcalAdherencePct: adherence.pct,
    proteinAdherencePct,
    workoutsCompleted,
    workoutsPlanned: Math.max(1, Math.round((perWeek * period.days) / 7)),
    avgSteps: activity._avg.steps !== null ? Math.round(activity._avg.steps) : null,
  };
}

/**
 * Rendimiento de entrenamiento de la semana vs. plan y semanas previas, como
 * bloque de texto compacto para el Coach. `hasData` es false si no hubo
 * entrenamientos completados.
 */
export async function computeTrainingWeek(
  profile: Profile,
  period: ReviewPeriod,
): Promise<{ hasData: boolean; block: string }> {
  const db = forUser(profile.id);
  const weekStartDate = isoToUtcDate(period.startISO);
  const weekEnd = isoToUtcDate(addDaysISO(period.endISO, 1));
  const prevStart = isoToUtcDate(addDaysISO(period.startISO, -14));

  const [workouts, plan] = await db.$transaction([
    db.workout.findMany({
      where: { status: 'COMPLETED', finishedAt: { gte: prevStart, lt: weekEnd } },
      select: {
        finishedAt: true,
        exercises: {
          select: {
            exercise: { select: { name: true } },
            sets: {
              where: { isWarmup: false, isCompleted: true },
              select: { weightKg: true, reps: true, rir: true },
            },
          },
        },
      },
    }),
    db.workoutPlan.findFirst({
      where: { isActive: true },
      select: {
        days: {
          select: {
            exercises: {
              select: {
                targetSets: true,
                targetRepsMin: true,
                targetRepsMax: true,
                targetRir: true,
                exercise: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  interface Agg {
    topW: number;
    topR: number;
    vol: number;
    sets: number;
    rirSum: number;
    rirN: number;
  }
  const thisWeek = new Map<string, Agg>();
  const prevWeeks = new Map<string, { topW: number; topR: number }>();

  for (const w of workouts) {
    const inWeek = w.finishedAt && w.finishedAt >= weekStartDate;
    for (const we of w.exercises) {
      const name = we.exercise.name;
      for (const s of we.sets) {
        const kg = s.weightKg ?? 0;
        const reps = s.reps ?? 0;
        if (reps <= 0) continue;
        if (inWeek) {
          const a = thisWeek.get(name) ?? { topW: 0, topR: 0, vol: 0, sets: 0, rirSum: 0, rirN: 0 };
          a.vol += kg * reps;
          a.sets += 1;
          if (s.rir != null) {
            a.rirSum += s.rir;
            a.rirN += 1;
          }
          if (kg > a.topW || (kg === a.topW && reps > a.topR)) {
            a.topW = kg;
            a.topR = reps;
          }
          thisWeek.set(name, a);
        } else {
          const p = prevWeeks.get(name) ?? { topW: 0, topR: 0 };
          if (kg > p.topW || (kg === p.topW && reps > p.topR)) {
            prevWeeks.set(name, { topW: kg, topR: reps });
          }
        }
      }
    }
  }

  if (thisWeek.size === 0) return { hasData: false, block: 'Sin entrenamientos completados en el período.' };

  const planByName = new Map<string, { sets: number; rMin: number | null; rMax: number | null; rir: number | null }>();
  for (const d of plan?.days ?? []) {
    for (const pe of d.exercises) {
      planByName.set(pe.exercise.name, {
        sets: pe.targetSets,
        rMin: pe.targetRepsMin,
        rMax: pe.targetRepsMax,
        rir: pe.targetRir,
      });
    }
  }

  const lines = [...thisWeek.entries()]
    .sort((a, b) => b[1].vol - a[1].vol)
    .slice(0, 10)
    .map(([name, a]) => {
      const avgRir = a.rirN > 0 ? Math.round((a.rirSum / a.rirN) * 10) / 10 : null;
      const pt = planByName.get(name);
      const target = pt
        ? `objetivo ${pt.sets}x${pt.rMin ?? '?'}-${pt.rMax ?? '?'} @RIR ${pt.rir ?? '?'}`
        : 'sin objetivo en el plan';
      const prev = prevWeeks.get(name);
      const trend = prev
        ? ` · 2 sem antes: ${prev.topW || '–'}kg x ${prev.topR}`
        : '';
      return (
        `  - ${name}: mejor serie ${a.topW || '–'}kg x ${a.topR}` +
        ` (RIR ${avgRir ?? 's/d'}), ${a.sets} series, volumen ${Math.round(a.vol)} · ${target}${trend}`
      );
    });

  return {
    hasData: true,
    block: ['Rendimiento de entrenamiento del período (top 10 por volumen):', ...lines].join('\n'),
  };
}

export interface CheckinPageData {
  todayISO: string;
  currentWeekStart: string;
  period: ReviewPeriod;
  currentStats: WeekStats;
  existing: WeeklyCheckin | null;
  history: WeeklyCheckin[];
}

export async function getCheckinPage(profile: Profile): Promise<CheckinPageData> {
  const db = forUser(profile.id);
  const todayISO = localTodayISO(profile.timezone);
  const currentWeekStart = weekStartISO(todayISO, profile.weekStart);

  const [existing, history] = await db.$transaction([
    db.weeklyCheckin.findFirst({ where: { weekStart: isoToUtcDate(currentWeekStart) } }),
    db.weeklyCheckin.findMany({ orderBy: { weekStart: 'desc' }, take: 12 }),
  ]);

  const period = await getReviewPeriod(profile);
  const currentStats = await computeWeekStats(profile, period);

  return { todayISO, currentWeekStart, period, currentStats, existing, history };
}

/**
 * ¿La cadencia del plan bloquea la revisión de esta semana? Con `everyWeeks` = 2
 * (PRO), si ya hizo una la semana anterior tiene que esperar a la siguiente.
 */
export async function checkinBlockedByCadence(
  profile: Profile,
  everyWeeks: number,
): Promise<boolean> {
  if (everyWeeks <= 1) return false;
  const db = forUser(profile.id);
  const todayISO = localTodayISO(profile.timezone);
  const weekStart = weekStartISO(todayISO, profile.weekStart);
  const recent = await db.weeklyCheckin.findFirst({
    where: {
      weekStart: {
        gte: isoToUtcDate(addDaysISO(weekStart, -7 * (everyWeeks - 1))),
        lt: isoToUtcDate(weekStart),
      },
      status: { in: ['SUBMITTED', 'REVIEWED', 'APPLIED'] },
    },
    select: { id: true },
  });
  return Boolean(recent);
}

export interface CheckinStatus {
  /** El recordatorio está activado (por defecto sí). */
  enabled: boolean;
  /** Día elegido para la revisión: 1 lunes … 7 domingo. */
  dayOfWeek: number;
  /** Ya hizo la revisión de esta semana. */
  submitted: boolean;
  /** Ya hizo la revisión de esta semana, o la cadencia de su plan todavía no la pide. */
  done: boolean;
  /** Hoy ya pasó (o es) el día elegido de esta semana. */
  dayReached: boolean;
  /** Inicio (yyyy-mm-dd) de la semana en curso. */
  weekStartISO: string;
}

/** Estado de la revisión semanal de la semana en curso. */
export async function getCheckinStatus(profile: Profile, everyWeeks = 1): Promise<CheckinStatus> {
  const todayISO = localTodayISO(profile.timezone);
  const weekStart = weekStartISO(todayISO, profile.weekStart);
  const db = forUser(profile.id);
  const todayWeekday = DateTime.fromISO(todayISO, { zone: 'utc' }).weekday; // 1..7

  const [pref, existing] = await db.$transaction([
    db.notificationPreference.findFirst({
      where: { kind: 'WEEKLY_CHECKIN' },
      select: { enabled: true, dayOfWeek: true },
    }),
    db.weeklyCheckin.findFirst({ where: { weekStart: isoToUtcDate(weekStart) }, select: { id: true } }),
  ]);

  const dayOfWeek = pref?.dayOfWeek ?? 1;
  const blocked = !existing && (await checkinBlockedByCadence(profile, everyWeeks));
  return {
    enabled: pref?.enabled ?? true,
    dayOfWeek,
    submitted: Boolean(existing),
    done: Boolean(existing) || blocked,
    dayReached: todayWeekday >= dayOfWeek,
    weekStartISO: weekStart,
  };
}

/**
 * ¿Toca mostrar el recordatorio de la revisión semanal? True si el usuario
 * activó el recordatorio, ya pasó (o es) el día elegido de esta semana, y
 * todavía no hizo el check-in de la semana en curso.
 */
export async function isCheckinDue(profile: Profile, everyWeeks = 1): Promise<boolean> {
  // La primera semana (desde que terminó el alta, que puede ser días después de crear la cuenta) no hay qué revisar.
  if (accountAgeDays(profile.onboardingCompletedAt ?? profile.createdAt) < CHECKIN_MIN_AGE_DAYS) return false;
  const st = await getCheckinStatus(profile, everyWeeks);
  return !st.done && st.enabled && st.dayReached;
}
