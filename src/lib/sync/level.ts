/** El nivel calculado EN EL TELÉFONO: lo que bajó del servidor más lo anotado sin señal. */
import { DateTime } from 'luxon';
import { firstWeek, type FirstWeekState } from '@/features/first-week/first-week';
import { levelFromDays, type LevelState } from '@/features/gamification/levels';
import type { AppData } from './data';

/** Null hasta que el teléfono baja el historial completo (si no, se vería un nivel más bajo que el real). */
export function levelFromLocal(data: AppData, todayISO: string): LevelState | null {
  return levelAndWeekFromLocal(data, todayISO)?.level ?? null;
}

/** El nivel y la "Primera semana" (se calculan juntos: completarla suma XP). */
export function levelAndWeekFromLocal(data: AppData, todayISO: string): { level: LevelState; week: FirstWeekState | null } | null {
  const { trainedDays, levelHistory, achievements } = data;
  if (!trainedDays || !levelHistory || !achievements) return null;
  const food = [...levelHistory.food, ...(data.nutrition?.entries ?? []).map((e) => e.date)];
  const weigh = [...levelHistory.weigh, ...data.weights.map((w) => w.date)];
  const created = data.profile?.createdAt;
  const createdDay = created ? DateTime.fromISO(created).setZone(data.profile?.timezone ?? 'UTC').toISODate() : null;
  const week = createdDay
    ? firstWeek({ createdDay, todayISO, hasPlan: data.training?.plan != null, trained: trainedDays, food, weigh })
    : null;
  const level = levelFromDays(
    { trained: trainedDays, food, weigh, achievements: achievements.filter((a) => a.unlockedAt).length, records: levelHistory.records, firstWeek: week?.complete ?? false },
    todayISO,
  );
  return { level, week };
}
