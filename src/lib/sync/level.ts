/** El nivel calculado EN EL TELÉFONO: lo que bajó del servidor más lo anotado sin señal. */
import { levelFromDays, type LevelState } from '@/features/gamification/levels';
import type { AppData } from './data';

/** Null hasta que el teléfono baja el historial completo (si no, se vería un nivel más bajo que el real). */
export function levelFromLocal(data: AppData, todayISO: string): LevelState | null {
  const { trainedDays, loggedDays, achievements } = data;
  if (!trainedDays || !loggedDays || !achievements) return null;
  return levelFromDays(
    {
      trained: trainedDays,
      food: [...loggedDays.food, ...(data.nutrition?.entries ?? []).map((e) => e.date)],
      weigh: [...loggedDays.weigh, ...data.weights.map((w) => w.date)],
      achievements: achievements.filter((a) => a.unlockedAt).length,
    },
    todayISO,
  );
}
