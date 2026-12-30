import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiRateLimitedError } from '@/server/ai/errors';

const world = vi.hoisted(() => ({
  tier: 'PRO' as 'PRO' | 'BASIC' | 'FREE',
  diet: null as unknown,
  entries: [] as Array<{ id: string; date: Date; mealType: string; customName?: string | null; position?: number }>,
  batches: [] as number[],
  saveFails: false,
  recipe: null as unknown,
  recipeError: null as Error | null,
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/server/context', () => ({
  requireUser: async () => ({
    userId: 'yo',
    profile: { id: 'yo', timezone: 'UTC' },
    entitlement: { tier: world.tier, createdAt: new Date('2026-01-01T00:00:00Z') },
  }),
}));
vi.mock('@/server/db', () => ({ prisma: { food: { findMany: async () => [] } } }));
vi.mock('@/server/ai/config', () => ({ aiConfigured: () => true }));
vi.mock('@/server/ai/gateway', () => ({
  generateMealPlan: async () => ({ plan: world.diet, raw: '' }),
  generateRecipe: async () => {
    if (world.recipeError) throw world.recipeError;
    return world.recipe;
  },
}));
vi.mock('@/server/nutrition/saved-diet', () => ({
  readDiet: async () => world.diet,
  saveDiet: async () => {
    if (world.saveFails) throw new Error('sin base');
  },
}));
vi.mock('@/server/user-db', () => ({
  forUser: () => {
    type Where = { date: Date; mealType?: string; id?: { in: string[] } };
    const matches = (where: Where) => (e: (typeof world.entries)[number]) =>
      e.date.getTime() === where.date.getTime() && (!where.mealType || e.mealType === where.mealType) && (!where.id || where.id.in.includes(e.id));
    return {
      nutritionTarget: { findFirst: async () => ({ kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 }) },
      foodEntry: {
        findMany: async ({ where }: { where: Where }) => world.entries.filter(matches(where)),
        count: async ({ where }: { where: Where }) => world.entries.filter(matches(where)).length,
        createMany: async ({ data }: { data: typeof world.entries }) => {
          world.entries.push(...data.map((d, i) => ({ ...d, id: d.id ?? `nuevo-${world.entries.length + i}` })));
        },
        deleteMany: async ({ where }: { where: Where }) => {
          world.entries = world.entries.filter((e) => !matches(where)(e));
        },
      },
      $transaction: async (list: Array<Promise<unknown>>) => {
        world.batches.push(list.length);
        return Promise.all(list);
      },
    };
  },
}));

const { copyDietToDay, copyDietMealToDay, generateMealPlanAction } = await import('./meal-plan-actions');
const { getRecipeAction, replaceMealAction } = await import('./recipe-actions');

const day = new Date('2026-12-26T00:00:00.000Z');
const value = { grams: 100, kcal: 200, proteinG: 20, carbsG: 20, fatG: 5 };
const diet = {
  meals: [
    { type: 'BREAKFAST', title: 'Avena', items: [{ name: 'Avena', ...value }] },
    { type: 'LUNCH', title: 'Pollo', items: [{ name: 'Pollo', ...value }] },
  ],
  shoppingList: [],
};
const id = '11111111-1111-4111-8111-111111111111';
const names = (meal: string) => world.entries.filter((e) => e.mealType === meal).map((e) => e.customName);
const ask = { mealType: 'LUNCH', mode: 'SAME', items: [{ name: 'Pollo', quantity: 150, unit: 'g', kcal: 240, proteinG: 45, carbsG: 0, fatG: 5 }] };

beforeEach(() => {
  Object.assign(world, { tier: 'PRO', diet, entries: [], batches: [], saveFails: false, recipe: null, recipeError: null });
});

describe('copiar mi dieta desde la web', () => {
  it('anota sólo las comidas vacías, y la segunda vez nada', async () => {
    world.entries = [{ id: 'a', date: day, mealType: 'BREAKFAST', customName: 'Tostada' }];
    expect(await copyDietToDay({ date: '2026-12-26' })).toEqual({ ok: true, data: { count: 1 } });
    expect(names('BREAKFAST')).toEqual(['Tostada']);
    expect(names('LUNCH')).toEqual(['Pollo']);
    expect(await copyDietToDay({ date: '2026-12-26' })).toEqual({ ok: true, data: { count: 0 } });
  });

  it('pide un plan con dietas y una dieta guardada', async () => {
    world.tier = 'BASIC';
    expect(await copyDietToDay({ date: '2026-12-26' })).toEqual({ error: 'FORBIDDEN_TIER' });
    world.tier = 'PRO';
    world.diet = null;
    expect(await copyDietToDay({ date: '2026-12-26' })).toEqual({ error: 'NO_DIET' });
  });
});

describe('copiar una comida de mi dieta', () => {
  it('suma sólo esa comida, después de lo que ya había', async () => {
    world.entries = [{ id: 'a', date: day, mealType: 'LUNCH', customName: 'Ensalada', position: 0 }];
    expect(await copyDietMealToDay({ date: '2026-12-26', mealType: 'LUNCH' })).toEqual({ ok: true, data: { count: 1 } });
    expect(names('LUNCH')).toEqual(['Ensalada', 'Pollo']);
    expect(world.entries.at(-1)?.position).toBe(1);
    expect(names('BREAKFAST')).toEqual([]);
  });

  it('sin esa comida en la dieta, sin dieta o sin plan, no anota nada', async () => {
    expect(await copyDietMealToDay({ date: '2026-12-26', mealType: 'DINNER' })).toEqual({ error: 'NO_DIET' });
    expect(await copyDietMealToDay({ date: '2026-12-26', mealType: 'BRUNCH' })).toEqual({ error: 'INVALID' });
    world.tier = 'BASIC';
    expect(await copyDietMealToDay({ date: '2026-12-26', mealType: 'LUNCH' })).toEqual({ error: 'FORBIDDEN_TIER' });
    world.tier = 'PRO';
    world.diet = null;
    expect(await copyDietMealToDay({ date: '2026-12-26', mealType: 'LUNCH' })).toEqual({ error: 'NO_DIET' });
    expect(world.entries).toEqual([]);
  });
});

describe('generar una dieta', () => {
  it('dice si quedó guardada, y si no se pudo guardar la entrega igual', async () => {
    expect(await generateMealPlanAction({ brief: '' })).toEqual({ ok: true, data: diet, saved: true });
    world.saveFails = true;
    expect(await generateMealPlanAction({ brief: '' })).toEqual({ ok: true, data: diet, saved: false });
  });
});

describe('receta', () => {
  it('sin cupo en el plan, con el cupo gastado o sin respuesta, dice qué pasó', async () => {
    world.tier = 'FREE';
    expect(await getRecipeAction(ask)).toEqual({ error: 'FORBIDDEN_TIER' });
    world.tier = 'PRO';
    world.recipeError = new AiRateLimitedError('lecturas 12/12', 'límite');
    expect(await getRecipeAction(ask)).toEqual({ error: 'LIMIT' });
    world.recipeError = null;
    expect(await getRecipeAction(ask)).toEqual({ error: 'PROVIDER_ERROR' });
    world.recipe = { title: 'Pollo a la plancha', minutes: 15, ingredients: [], steps: ['Cocinar.'] };
    expect(await getRecipeAction(ask)).toEqual({ ok: true, data: world.recipe });
    expect(await getRecipeAction({ mealType: 'LUNCH' })).toEqual({ error: 'INVALID' });
  });

  it('"usar este" cambia esa comida en un solo paso y no toca el resto', async () => {
    world.entries = [
      { id, date: day, mealType: 'LUNCH', customName: 'Pollo' },
      { id: 'b', date: day, mealType: 'DINNER', customName: 'Sopa' },
    ];
    const res = await replaceMealAction({ date: '2026-12-26', mealType: 'LUNCH', entryIds: [id], ingredients: [{ name: 'Tortilla', ...value }] });
    expect(res.ok).toBe(true);
    expect(names('LUNCH')).toEqual(['Tortilla']);
    expect(names('DINNER')).toEqual(['Sopa']);
    expect(world.batches).toEqual([2]);
  });

  it('"usar este" sin ingredientes no borra nada', async () => {
    world.entries = [{ id, date: day, mealType: 'LUNCH', customName: 'Pollo' }];
    expect(await replaceMealAction({ date: '2026-12-26', mealType: 'LUNCH', entryIds: [id], ingredients: [] })).toEqual({ error: 'INVALID' });
    expect(names('LUNCH')).toEqual(['Pollo']);
  });
});
