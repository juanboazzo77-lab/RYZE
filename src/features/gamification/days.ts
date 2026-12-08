import type { PrismaClient } from '@prisma/client';

/** Los días con comida y con peso de todo el historial, para los niveles. `db` tiene que venir acotada a la persona. */
export async function loggedDays(db: Pick<PrismaClient, 'foodEntry' | 'weightEntry'>): Promise<{ food: string[]; weigh: string[] }> {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  // Uno después del otro: la base atiende una sola consulta a la vez.
  const food = await db.foodEntry.groupBy({ by: ['date'], orderBy: { date: 'asc' } });
  const weigh = await db.weightEntry.findMany({ orderBy: { date: 'asc' }, select: { date: true } });
  return { food: food.map((f) => iso(f.date)), weigh: weigh.map((w) => iso(w.date)) };
}
