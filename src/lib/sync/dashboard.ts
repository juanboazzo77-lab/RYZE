/**
 * El resumen del inicio calculado EN EL TELÉFONO, con lo guardado y a la hora de ahora. Usa las mismas cuentas que la
 * web (`src/features/dashboard`), así los números coinciden.
 */
import { DateTime } from 'luxon';
import { nutritionAdherence, weeklyWeightChangeKg, workoutStreak } from '@/features/dashboard/compute';
import type { DashboardData, TrainingToday } from '@/features/dashboard/queries';
import { addDaysISO, localTodayISO, weekStartISO } from '@/lib/date';
import type { AppData } from './data';
import { weekFromTraining } from './week';

/** Lo que dura un entrenamiento si la persona no lo dijo (igual que la web). */
const DEFAULT_MINUTES = 45;

export function dashboardFromLocal(
  data: AppData,
  /** El entrenamiento abierto en el teléfono, si hay uno. */
  active: { workoutId: string; name: string; exerciseCount: number } | null,
  now: Date,
): DashboardData {
  const { timezone, weekStart } = data.profile;
  const todayISO = localTodayISO(timezone, DateTime.fromJSDate(now));
  const weekStartDay = weekStartISO(todayISO, weekStart);
  const localDay = (instant: string) => DateTime.fromISO(instant).setZone(timezone).toISODate() ?? '';
  const estMinutes = data.profile.sessionMinutes ?? DEFAULT_MINUTES;

  const target = data.nutrition?.target ?? null;
  const entries = data.nutrition?.entries ?? [];
  const consumed = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  const week = new Map<string, { kcal: number; proteinG: number }>();
  for (const e of entries) {
    if (e.date === todayISO) {
      consumed.kcal += e.kcal;
      consumed.proteinG += e.proteinG;
      consumed.carbsG += e.carbsG;
      consumed.fatG += e.fatG;
    }
    if (e.date >= weekStartDay && e.date <= todayISO) {
      const day = week.get(e.date) ?? { kcal: 0, proteinG: 0 };
      week.set(e.date, { kcal: day.kcal + e.kcal, proteinG: day.proteinG + e.proteinG });
    }
  }

  const since = addDaysISO(todayISO, -14);
  // `weights` viene del más nuevo al más viejo.
  const weights = [...data.weights].reverse().filter((w) => w.date >= since);

  const past = data.training?.past ?? [];
  const plan = data.training?.plan ?? null;
  const doneToday = past.find((w) => localDay(w.finishedAt) === todayISO);
  let training: TrainingToday = { kind: 'none' };
  if (active) {
    training = { kind: 'workout', id: active.workoutId, name: active.name, status: 'ACTIVE', exerciseCount: active.exerciseCount, estMinutes };
  } else if (doneToday) {
    training = { kind: 'workout', id: doneToday.id, name: doneToday.name, status: 'COMPLETED', exerciseCount: doneToday.exercises.length, estMinutes };
  } else if (plan && data.training) {
    const view = weekFromTraining(plan, data.training.recentWorkouts, data.profile, now);
    const day = view.days.find((d) => d.weekday === view.todayWeekday);
    if (day) training = { kind: 'planned', planDayId: day.id, name: day.name, exerciseCount: day.exerciseCount, estMinutes };
  }

  const trained = new Set(data.trainedDays ?? past.map((w) => localDay(w.finishedAt)));
  const adherence = target
    ? nutritionAdherence([...week.values()], { kcal: target.kcal, proteinG: target.proteinG })
    : { adherentDays: 0, loggedDays: week.size, pct: null };

  return {
    todayISO,
    hasPlan: plan !== null,
    coachProfilePct: 0,
    nutrition: {
      target,
      consumed: {
        kcal: Math.round(consumed.kcal),
        proteinG: Math.round(consumed.proteinG),
        carbsG: Math.round(consumed.carbsG),
        fatG: Math.round(consumed.fatG),
      },
    },
    training,
    weight: {
      currentKg: weights.at(-1)?.weightKg ?? null,
      startKg: data.goal?.startWeightKg ?? null,
      targetKg: data.goal?.targetWeightKg ?? null,
      weeklyChangeKg: weeklyWeightChangeKg(weights, todayISO, addDaysISO),
      loggedToday: weights.at(-1)?.date === todayISO,
    },
    progress: {
      streak: workoutStreak(trained, todayISO, addDaysISO),
      weekWorkouts: past.filter((w) => localDay(w.finishedAt) >= weekStartDay).length,
      weekWorkoutTarget: data.profile.daysAvailable ?? 3,
      adherencePct: adherence.pct,
      adherentDays: adherence.adherentDays,
      loggedDays: adherence.loggedDays,
    },
  };
}
