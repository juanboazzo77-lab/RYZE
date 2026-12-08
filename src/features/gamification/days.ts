import type { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { countImprovements } from './levels';

export interface LevelHistory {
  /** Todos los días con comida y con peso anotados. */
  food: string[];
  weigh: string[];
  /** Marcas superadas que suman. */
  records: number;
}

/** Lo del historial completo que usan los niveles. `db` tiene que venir acotada a la persona. */
export async function levelHistory(
  db: Pick<PrismaClient, 'foodEntry' | 'weightEntry' | 'personalRecord'>,
  timezone: string,
): Promise<LevelHistory> {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  // Uno después del otro: la base atiende una sola consulta a la vez.
  const food = await db.foodEntry.groupBy({ by: ['date'], orderBy: { date: 'asc' } });
  const weigh = await db.weightEntry.findMany({ orderBy: { date: 'asc' }, select: { date: true } });
  const records = await db.personalRecord.findMany({ select: { exerciseId: true, type: true, value: true, achievedAt: true } });
  return {
    food: food.map((f) => iso(f.date)),
    weigh: weigh.map((w) => iso(w.date)),
    records: countImprovements(records.map((r) => ({ ...r, day: DateTime.fromJSDate(r.achievedAt).setZone(timezone).toISODate()! }))),
  };
}
