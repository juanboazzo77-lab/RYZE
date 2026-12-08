import 'server-only';
import { DateTime } from 'luxon';
import type { Profile, WorkoutStatus } from '@prisma/client';
import { forUser } from '@/server/user-db';
import { addDaysISO, isoToUtcDate, localTodayISO, weekStartISO } from '@/lib/date';
import { coachProfileCompletion, parseSection } from '@/features/coach-profile/schema';
import { activeWeekShift, doneWeekdays, weekdayThisWeek } from '@/features/training/weekday';
import {
  nutritionAdherence,
  weeklyWeightChangeKg,
  workoutStreak,
  type DatedWeight,
} from './compute';

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export type TrainingToday =
  | { kind: 'none' }
  | {
      kind: 'workout';
      id: string;
      name: string;
      status: WorkoutStatus;
      exerciseCount: number;
      estMinutes: number;
    }
  | { kind: 'planned'; planDayId: string; name: string; exerciseCount: number; estMinutes: number };

export interface DashboardData {
  todayISO: string;
  hasPlan: boolean;
  /** % del perfil de coaching completado (para el nudge). */
  coachProfilePct: number;
  nutrition: { target: Macros | null; consumed: Macros };
  training: TrainingToday;
  weight: {
    currentKg: number | null;
    startKg: number | null;
    targetKg: number | null;
    weeklyChangeKg: number | null;
    /** ¿Ya registró el peso de hoy? */
    loggedToday: boolean;
  };
  progress: {
    streak: number;
    weekWorkouts: number;
    weekWorkoutTarget: number;
    adherencePct: number | null;
    adherentDays: number;
    loggedDays: number;
  };
}

const EMPTY_MACROS: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export async function getDashboardData(profile: Profile): Promise<DashboardData> {
  const db = forUser(profile.id);
  const tz = profile.timezone;
  const todayISO = localTodayISO(tz);
  const todayDate = isoToUtcDate(todayISO);
  const weekStartDate = isoToUtcDate(weekStartISO(todayISO, profile.weekStart));
  const since14 = isoToUtcDate(addDaysISO(todayISO, -14));
  const todayWeekday = DateTime.fromISO(todayISO, { zone: 'utc' }).weekday; // 1..7

  // Un solo round-trip / una sola conexión (DATABASE_URL usa connection_limit=15,
  // así que Promise.all de muchas queries se pisaría en el pool).
  const [
    target,
    todayEntries,
    weights,
    goal,
    existingWorkout,
    activePlan,
    completed,
    weekCount,
    weekByDay,
    planCount,
    coachProfileRow,
  ] =
    await db.$transaction([
      db.nutritionTarget.findFirst({
        where: { active: true },
        orderBy: { createdAt: 'desc' },
        select: { kcal: true, proteinG: true, carbsG: true, fatG: true },
      }),
      db.foodEntry.findMany({
        where: { date: todayDate },
        select: { kcal: true, proteinG: true, carbsG: true, fatG: true },
      }),
      db.weightEntry.findMany({
        where: { date: { gte: since14 } },
        orderBy: { date: 'asc' },
        select: { date: true, weightKg: true },
      }),
      db.goal.findFirst({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        select: { startWeightKg: true, targetWeightKg: true },
      }),
      db.workout.findFirst({
        where: { OR: [{ scheduledFor: todayDate }, { status: 'ACTIVE' }] },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          status: true,
          _count: { select: { exercises: true } },
        },
      }),
      db.workoutPlan.findFirst({
        where: { isActive: true },
        select: {
          weekShift: true,
          weekShiftStart: true,
          days: {
            select: { id: true, name: true, weekday: true, _count: { select: { exercises: true } } },
          },
        },
      }),
      db.workout.findMany({
        where: { status: 'COMPLETED', finishedAt: { not: null } },
        orderBy: { finishedAt: 'desc' },
        take: 120,
        select: { finishedAt: true, planDayId: true },
      }),
      db.workout.count({ where: { status: 'COMPLETED', finishedAt: { gte: weekStartDate } } }),
      db.foodEntry.groupBy({
        by: ['date'],
        where: { date: { gte: weekStartDate, lte: todayDate } },
        _sum: { kcal: true, proteinG: true },
        orderBy: { date: 'asc' },
      }),
      db.workoutPlan.count(),
      db.coachProfile.findFirst({
        select: { health: true, food: true, training: true, goal: true, lifestyle: true },
      }),
    ]);

  const coachProfilePct = coachProfileRow
    ? coachProfileCompletion({
        health: parseSection('health', coachProfileRow.health),
        food: parseSection('food', coachProfileRow.food),
        training: parseSection('training', coachProfileRow.training),
        goal: parseSection('goal', coachProfileRow.goal),
        lifestyle: parseSection('lifestyle', coachProfileRow.lifestyle),
      }).pct
    : 0;

  // --- Nutrición ---
  const consumed = todayEntries.reduce<Macros>(
    (acc, e) => ({
      kcal: acc.kcal + e.kcal,
      proteinG: acc.proteinG + e.proteinG,
      carbsG: acc.carbsG + e.carbsG,
      fatG: acc.fatG + e.fatG,
    }),
    { ...EMPTY_MACROS },
  );
  const roundedConsumed: Macros = {
    kcal: Math.round(consumed.kcal),
    proteinG: Math.round(consumed.proteinG),
    carbsG: Math.round(consumed.carbsG),
    fatG: Math.round(consumed.fatG),
  };

  // --- Peso ---
  const datedWeights: DatedWeight[] = weights.map((w) => ({
    date: w.date.toISOString().slice(0, 10),
    weightKg: w.weightKg,
  }));
  const currentKg = datedWeights.at(-1)?.weightKg ?? null;
  const weeklyChangeKg = weeklyWeightChangeKg(datedWeights, todayISO, addDaysISO);

  // --- Entrenamiento de hoy ---
  const estMinutes = profile.sessionMinutes ?? 45;
  let training: TrainingToday = { kind: 'none' };
  if (existingWorkout) {
    training = {
      kind: 'workout',
      id: existingWorkout.id,
      name: existingWorkout.name,
      status: existingWorkout.status,
      exerciseCount: existingWorkout._count.exercises,
      estMinutes,
    };
  } else if (activePlan) {
    const weekStart = weekStartISO(todayISO, profile.weekStart);
    const shift = activeWeekShift(activePlan, weekStart);
    // Lo que ya entrenaste esta semana no se mueve al pasar un día.
    const done = doneWeekdays(completed, tz, weekStart);
    const day = activePlan.days.find((d) => weekdayThisWeek(d, shift, done) === todayWeekday);
    if (day) {
      training = {
        kind: 'planned',
        planDayId: day.id,
        name: day.name,
        exerciseCount: day._count.exercises,
        estMinutes,
      };
    }
  }

  // --- Progreso ---
  const completedDays = new Set(
    completed
      .map((w) => (w.finishedAt ? DateTime.fromJSDate(w.finishedAt).setZone(tz).toISODate() : null))
      .filter((d): d is string => Boolean(d)),
  );
  const streak = workoutStreak(completedDays, todayISO, addDaysISO);

  const adherence = target
    ? nutritionAdherence(
        weekByDay.map((d) => ({
          kcal: d._sum.kcal ?? 0,
          proteinG: d._sum.proteinG ?? 0,
        })),
        { kcal: target.kcal, proteinG: target.proteinG },
      )
    : { adherentDays: 0, loggedDays: weekByDay.length, pct: null };

  return {
    todayISO,
    hasPlan: planCount > 0,
    coachProfilePct,
    nutrition: { target: target ?? null, consumed: roundedConsumed },
    training,
    weight: {
      currentKg,
      startKg: goal?.startWeightKg ?? null,
      targetKg: goal?.targetWeightKg ?? null,
      weeklyChangeKg,
      loggedToday: datedWeights.at(-1)?.date === todayISO,
    },
    progress: {
      streak,
      weekWorkouts: weekCount,
      weekWorkoutTarget: profile.daysAvailable ?? 3,
      adherencePct: adherence.pct,
      adherentDays: adherence.adherentDays,
      loggedDays: adherence.loggedDays,
    },
  };
}
