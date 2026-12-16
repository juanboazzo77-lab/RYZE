import 'server-only';
import type { Profile } from '@prisma/client';
import { DateTime } from 'luxon';
import { localTodayISO } from '@/lib/date';
import { forUser, type UserDb } from '@/server/user-db';
import { levelHistory } from './days';
import { firstWeek, FIRST_WEEK, type FirstWeekState } from '@/features/first-week/first-week';
import { levelFromDays, type LevelState } from './levels';

export interface AchievementView {
  key: string;
  category: string;
  title: string;
  description: string;
  icon: string | null;
  threshold: number | null;
  progress: number;
  unlockedAt: Date | null;
}

export async function getAchievements(profile: Profile): Promise<AchievementView[]> {
  const db = forUser(profile.id);
  const [catalog, mine] = await db.$transaction([
    db.achievement.findMany({ orderBy: { category: 'asc' } }),
    db.userAchievement.findMany({ select: { achievementKey: true, progress: true, unlockedAt: true } }),
  ]);
  const byKey = new Map(mine.map((m) => [m.achievementKey, m]));

  return catalog.map((a) => {
    const m = byKey.get(a.key);
    return {
      key: a.key,
      category: a.category,
      title: a.title,
      description: a.description,
      icon: a.icon,
      threshold: a.threshold,
      progress: m?.progress ?? 0,
      unlockedAt: m?.unlockedAt ?? null,
    };
  });
}

export async function getLevel(profile: Profile): Promise<LevelState> {
  return (await getLevelAndWeek(profile)).level;
}

/** El nivel y la "Primera semana" (la lista sale de los mismos días, así que se piden juntos). */
export async function getLevelAndWeek(profile: Profile): Promise<{ level: LevelState; week: FirstWeekState | null }> {
  const db: UserDb = forUser(profile.id);
  const workouts = await db.workout.findMany({ where: { status: 'COMPLETED', finishedAt: { not: null } }, select: { finishedAt: true } });
  const history = await levelHistory(db as unknown as Parameters<typeof levelHistory>[0], profile.timezone);
  const achievements = await db.userAchievement.count({ where: { unlockedAt: { not: null } } });
  const todayISO = localTodayISO(profile.timezone);
  const trained = workouts.map((w) => DateTime.fromJSDate(w.finishedAt!).setZone(profile.timezone).toISODate()!);
  const createdDay = DateTime.fromJSDate(profile.createdAt).setZone(profile.timezone).toISODate()!;
  // Sólo las cuentas nuevas necesitan saber si tienen rutina.
  const week =
    createdDay >= FIRST_WEEK.since
      ? firstWeek({ createdDay, todayISO, hasPlan: (await db.workoutPlan.count()) > 0, trained, food: history.food, weigh: history.weigh })
      : null;
  const level = levelFromDays(
    { trained, food: history.food, weigh: history.weigh, records: history.records, achievements, firstWeek: week?.complete ?? false },
    todayISO,
  );
  return { level, week };
}
