import 'server-only';
import type { Profile } from '@prisma/client';
import { DateTime } from 'luxon';
import { localTodayISO } from '@/lib/date';
import { forUser, type UserDb } from '@/server/user-db';
import { levelHistory } from './days';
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
  const db: UserDb = forUser(profile.id);
  const workouts = await db.workout.findMany({ where: { status: 'COMPLETED', finishedAt: { not: null } }, select: { finishedAt: true } });
  const history = await levelHistory(db as unknown as Parameters<typeof levelHistory>[0], profile.timezone);
  const achievements = await db.userAchievement.count({ where: { unlockedAt: { not: null } } });
  return levelFromDays(
    {
      trained: workouts.map((w) => DateTime.fromJSDate(w.finishedAt!).setZone(profile.timezone).toISODate()!),
      food: history.food,
      weigh: history.weigh,
      records: history.records,
      achievements,
    },
    localTodayISO(profile.timezone),
  );
}
