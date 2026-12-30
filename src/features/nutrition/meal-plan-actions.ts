'use server';

import { revalidatePath } from 'next/cache';
import type { MealType } from '@prisma/client';
import { requireUser } from '@/server/context';
import { forUser } from '@/server/user-db';
import { prisma } from '@/server/db';
import { can } from '@/server/entitlements';
import { aiConfigured } from '@/server/ai/config';
import { AiError, AiRateLimitedError } from '@/server/ai/errors';
import { isoToUtcDate } from '@/lib/date';
import { readDiet, saveDiet } from '@/server/nutrition/saved-diet';
import { dietItems, dietMealItems, MEALS, type Meal } from '@/lib/sync/nutrition';
import {
  addMealPlanSchema,
  generateMealPlanSchema,
  type AddMealPlanInput,
  type DietStyle,
  type MealPlan,
} from './meal-plan-schema';

export interface Result<T = void> {
  ok?: boolean;
  error?: string;
  data?: T;
  /** Al generar una dieta: si quedó guardada como "Mi dieta". */
  saved?: boolean;
}

export async function generateMealPlanAction(raw: { brief: string; style?: DietStyle }): Promise<Result<MealPlan>> {
  const parsed = generateMealPlanSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId, profile, entitlement } = await requireUser();
  if (!can(entitlement, 'ai_meal_plan')) return { error: 'FORBIDDEN_TIER' };
  if (!aiConfigured()) return { error: 'NOT_CONFIGURED' };

  const target = await forUser(userId).nutritionTarget.findFirst({
    where: { active: true },
    select: { kcal: true, proteinG: true, carbsG: true, fatG: true },
  });
  if (!target) return { error: 'NO_TARGET' };

  try {
    const { generateMealPlan } = await import('@/server/ai/gateway');
    const { plan } = await generateMealPlan({ profile, entitlement, target, brief: parsed.data.brief, style: parsed.data.style });
    if (!plan) return { error: 'INVALID_OUTPUT' };
    // Queda como "Mi dieta". Si no se puede guardar, igual se muestra: ya gastó el cupo.
    const saved = await saveDiet(userId, plan).then(
      () => true,
      (e) => {
        console.error('[meal-plan] no se pudo guardar', e instanceof Error ? e.message : e);
        return false;
      },
    );
    revalidatePath('/nutrition');
    return { ok: true, data: plan, saved };
  } catch (e) {
    if (e instanceof AiRateLimitedError) return { error: 'LIMIT' };
    if (e instanceof AiError) return { error: e.code };
    console.error('[meal-plan] gen falló', e instanceof Error ? e.message : e);
    return { error: 'PROVIDER_ERROR' };
  }
}

/** Agrega todas las comidas del plan al día elegido como entradas de comida. */
export async function addMealPlanToDay(raw: AddMealPlanInput): Promise<Result<{ count: number }>> {
  const parsed = addMealPlanSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId, entitlement } = await requireUser();
  if (!can(entitlement, 'ai_meal_plan')) return { error: 'FORBIDDEN_TIER' };

  const db = forUser(userId);
  const date = isoToUtcDate(parsed.data.date);

  // Alimentos de la biblioteca para linkear por nombre (mejora el re-registro).
  const library = await prisma.food.findMany({
    where: { OR: [{ source: 'SYSTEM' }, { createdById: userId }] },
    select: { id: true, name: true },
  });
  const libByName = new Map(library.map((f) => [f.name.trim().toLowerCase(), f.id]));

  const rows: Array<{
    userId: string;
    date: Date;
    mealType: MealType;
    foodId: string | null;
    customName: string | null;
    quantity: number;
    unit: string;
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    isEstimated: boolean;
    source: 'AI_PARSE';
    position: number;
  }> = [];

  const basePos = new Map<MealType, number>();
  for (const m of parsed.data.meals) {
    if (!basePos.has(m.type)) {
      basePos.set(m.type, await db.foodEntry.count({ where: { date, mealType: m.type } }));
    }
    let pos = basePos.get(m.type)!;
    for (const it of m.items) {
      const foodId = libByName.get(it.name.trim().toLowerCase()) ?? null;
      rows.push({
        userId,
        date,
        mealType: m.type,
        foodId,
        customName: foodId ? null : it.name,
        quantity: Math.round(it.grams),
        unit: 'g',
        kcal: Math.round(it.kcal),
        proteinG: Math.round(it.proteinG * 10) / 10,
        carbsG: Math.round(it.carbsG * 10) / 10,
        fatG: Math.round(it.fatG * 10) / 10,
        isEstimated: true,
        source: 'AI_PARSE',
        position: pos++,
      });
    }
    basePos.set(m.type, pos);
  }

  await db.foodEntry.createMany({ data: rows });

  revalidatePath('/nutrition');
  revalidatePath('/dashboard');
  return { ok: true, data: { count: rows.length } };
}

/** "Copiar mi dieta": anota la dieta guardada en las comidas del día que todavía están vacías. */
export async function copyDietToDay(raw: { date: string }): Promise<Result<{ count: number }>> {
  const parsed = addMealPlanSchema.pick({ date: true }).safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId, entitlement } = await requireUser();
  if (!can(entitlement, 'ai_meal_plan')) return { error: 'FORBIDDEN_TIER' };
  const diet = await readDiet(userId);
  if (!diet) return { error: 'NO_DIET' };

  const db = forUser(userId);
  const date = isoToUtcDate(parsed.data.date);
  const taken = await db.foodEntry.findMany({ where: { date }, select: { mealType: true } });
  const items = dietItems(diet, taken.map((e) => ({ date: parsed.data.date, mealType: e.mealType })), parsed.data.date, () => '');
  if (items.length === 0) return { ok: true, data: { count: 0 } };

  await db.foodEntry.createMany({
    data: items.map(({ id: _id, kind: _kind, name: _name, ...values }, position) => ({
      ...values,
      userId,
      date,
      source: 'AI_PARSE' as const,
      position,
    })),
  });

  revalidatePath('/nutrition');
  revalidatePath('/dashboard');
  return { ok: true, data: { count: items.length } };
}

/** "Copiar de mi dieta" en una comida: suma esa comida de la última dieta generada, aunque ya tenga algo anotado. */
export async function copyDietMealToDay(raw: { date: string; mealType: string }): Promise<Result<{ count: number }>> {
  const parsed = addMealPlanSchema.pick({ date: true }).safeParse(raw);
  const meal = MEALS.find((m) => m === raw.mealType) as Meal | undefined;
  if (!parsed.success || !meal) return { error: 'INVALID' };
  const { userId, entitlement } = await requireUser();
  if (!can(entitlement, 'ai_meal_plan')) return { error: 'FORBIDDEN_TIER' };
  const diet = await readDiet(userId);
  if (!diet) return { error: 'NO_DIET' };

  const items = dietMealItems(diet, meal, () => '');
  if (items.length === 0) return { error: 'NO_DIET' };

  const db = forUser(userId);
  const date = isoToUtcDate(parsed.data.date);
  const base = await db.foodEntry.count({ where: { date, mealType: meal } });
  await db.foodEntry.createMany({
    data: items.map(({ id: _id, kind: _kind, name: _name, ...values }, i) => ({
      ...values,
      userId,
      date,
      source: 'AI_PARSE' as const,
      position: base + i,
    })),
  });

  revalidatePath('/nutrition');
  revalidatePath('/dashboard');
  return { ok: true, data: { count: items.length } };
}
