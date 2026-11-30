import { describe, expect, it } from 'vitest';
import { applyFoodOp, mealFromEntries, MEAL_SAVE_OP, type EntryRowData, type Nutrition } from '@/lib/sync/nutrition';
import { RejectedOperation } from './apply';
import { buildFoodHandlers } from './food-handlers';
import type { MobileTx } from './handlers';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const FOOD = id(1);

const entry = (over: Partial<EntryRowData>): EntryRowData => ({
  id: id(10), date: '2026-11-25', mealType: 'LUNCH', foodId: FOOD, customName: null, name: 'Arroz', quantity: 100, unit: 'g',
  kcal: 130, proteinG: 3, carbsG: 28, fatG: 0, isEstimated: false, position: 0, ...over,
});
const meal = mealFromEntries(id(20), '  Mi almuerzo  ', [
  entry({ id: id(11), foodId: id(999), customName: 'Pollo', name: 'Pollo', position: 1 }),
  entry({}),
]);

function fakeTx() {
  const meals: Array<{ id: string; userId: string; name: string; items: { create: Array<Record<string, unknown>> } }> = [];
  const tx = {
    meal: {
      findFirst: async ({ where }: { where: { id: string } }) => meals.find((m) => m.id === where.id) ?? null,
      create: async ({ data }: { data: (typeof meals)[number] }) => void meals.push(data),
    },
    food: { findMany: async () => [{ id: FOOD }] },
  } as unknown as MobileTx;
  return { tx, meals };
}

const run = (tx: MobileTx, payload: unknown) =>
  buildFoodHandlers({ userId: 'ana', timezone: 'UTC' })[MEAL_SAVE_OP]!(tx, { id: id(1000), type: MEAL_SAVE_OP, payload, at: new Date() } as never);

describe('guardar una comida como frecuente desde el teléfono', () => {
  it('la guarda a nombre de la sesión, en orden y con el nombre limpio', async () => {
    const f = fakeTx();
    await run(f.tx, meal);
    expect(f.meals[0]).toMatchObject({ id: id(20), userId: 'ana', name: 'Mi almuerzo' });
    expect(f.meals[0]!.items.create.map((i) => [i.customName, i.foodId, i.position])).toEqual([['Arroz', FOOD, 0], ['Pollo', null, 1]]);
  });

  it('no la duplica si llega dos veces', async () => {
    const f = fakeTx();
    await run(f.tx, meal);
    await run(f.tx, meal);
    expect(f.meals).toHaveLength(1);
  });

  it('rechaza una sin alimentos o sin nombre', async () => {
    const f = fakeTx();
    await expect(run(f.tx, { ...meal, items: [] })).rejects.toBeInstanceOf(RejectedOperation);
    await expect(run(f.tx, { ...meal, name: ' ' })).rejects.toBeInstanceOf(RejectedOperation);
    expect(f.meals).toHaveLength(0);
  });

  it('se ve enseguida en el teléfono, una sola vez', () => {
    const base: Nutrition = { since: '2026-10-01', target: null, entries: [], foods: [], meals: [] };
    const once = applyFoodOp(base, MEAL_SAVE_OP, meal);
    expect(applyFoodOp(once, MEAL_SAVE_OP, meal).meals.map((m) => m.name)).toEqual(['Mi almuerzo']);
  });
});
