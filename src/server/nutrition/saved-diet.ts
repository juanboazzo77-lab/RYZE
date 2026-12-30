import 'server-only';
import type { Prisma } from '@prisma/client';
import { forUser } from '@/server/user-db';
import { mealPlanSchema, type MealPlan } from '@/features/nutrition/meal-plan-schema';

/** "Mi dieta": se guarda una sola por persona; la nueva reemplaza a la anterior. */
export async function saveDiet(userId: string, plan: MealPlan): Promise<void> {
  const db = forUser(userId);
  // Juntas: si falla la nueva, queda la anterior.
  await db.$transaction([
    db.savedDiet.deleteMany({}),
    db.savedDiet.create({ data: { userId, plan: plan as unknown as Prisma.InputJsonValue } }),
  ]);
}

export async function readDiet(userId: string): Promise<MealPlan | null> {
  const row = await forUser(userId).savedDiet.findFirst({ select: { plan: true } });
  const parsed = mealPlanSchema.safeParse(row?.plan);
  return parsed.success ? parsed.data : null;
}
