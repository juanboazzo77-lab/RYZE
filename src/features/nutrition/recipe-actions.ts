'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/server/context';
import { forUser } from '@/server/user-db';
import { limitsFor } from '@/server/entitlements';
import { aiConfigured } from '@/server/ai/config';
import { AiError, AiRateLimitedError } from '@/server/ai/errors';
import { isoToUtcDate } from '@/lib/date';
import { itemFromEstimate, mealTypeSchema } from '@/lib/sync/nutrition';
import { recipeRequestSchema, recipeSchema, type Recipe } from './recipe';
import type { Result } from './meal-plan-actions';

export async function getRecipeAction(raw: unknown): Promise<Result<Recipe>> {
  const parsed = recipeRequestSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { profile, entitlement } = await requireUser();
  if (limitsFor(entitlement).aiQuickPerDay === 0) return { error: 'FORBIDDEN_TIER' };
  if (!aiConfigured()) return { error: 'NOT_CONFIGURED' };
  try {
    const { generateRecipe } = await import('@/server/ai/gateway');
    const recipe = await generateRecipe({ profile, entitlement, request: parsed.data });
    return recipe ? { ok: true, data: recipe } : { error: 'PROVIDER_ERROR' };
  } catch (e) {
    if (e instanceof AiRateLimitedError) return { error: 'LIMIT' };
    if (e instanceof AiError) return { error: e.code };
    console.error('[recipe] falló', e instanceof Error ? e.message : e);
    return { error: 'PROVIDER_ERROR' };
  }
}

const replaceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: mealTypeSchema,
  entryIds: z.array(z.string().uuid()).max(60),
  ingredients: recipeSchema.shape.ingredients.min(1),
});

/** "Usar este": cambia lo anotado en una comida de un día por los ingredientes del plato nuevo. */
export async function replaceMealAction(raw: z.input<typeof replaceSchema>): Promise<Result<{ count: number }>> {
  const parsed = replaceSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId } = await requireUser();
  const { mealType, entryIds, ingredients } = parsed.data;
  const date = isoToUtcDate(parsed.data.date);
  const db = forUser(userId);

  const start = await db.foodEntry.count({ where: { date, mealType } });
  const rows = ingredients.map((ingredient, i) => {
    const { id: _id, kind: _kind, name: _name, ...values } = itemFromEstimate(ingredient, mealType, '');
    return { ...values, userId, date, source: 'AI_PARSE' as const, position: start + i };
  });
  // Las dos cosas juntas: nunca queda la comida borrada sin la nueva.
  await db.$transaction([
    db.foodEntry.createMany({ data: rows }),
    db.foodEntry.deleteMany({ where: { date, mealType, id: { in: entryIds } } }),
  ]);

  revalidatePath('/nutrition');
  revalidatePath('/dashboard');
  return { ok: true, data: { count: rows.length } };
}
