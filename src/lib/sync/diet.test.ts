import { describe, expect, it } from 'vitest';
import { applyFoodOp, dietItems, dietMealState, foodAddSchema, FOOD_ADD_OP, missingDietMeals, nutritionSchema, type Diet, type Nutrition } from './nutrition';

const item = (name: string, kcal: number) => ({ name, grams: 100.4, kcal, proteinG: 10.04, carbsG: 20, fatG: 5 });

const diet: Diet = {
  meals: [
    { type: 'SNACK', items: [item('Banana', 90)] },
    { type: 'BREAKFAST', items: [item('Avena', 300)] },
    { type: 'LUNCH', items: [item('Pollo', 250), item('Arroz', 350)] },
    { type: 'SNACK', items: [item('Yogur', 120)] },
  ],
};

const eaten = { date: '2026-12-26', mealType: 'BREAKFAST' as const };

let n = 0;
const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

const empty: Nutrition = { since: '2026-11-01', target: null, entries: [], foods: [], meals: [] };

describe('el botón de cada comida', () => {
  it('copia si la dieta trae esa comida', () => {
    expect(dietMealState(diet, 'LUNCH', false)).toBe('ready');
  });

  it('con dieta pero sin esa comida avisa, no manda a armar otra', () => {
    expect(dietMealState(diet, 'DINNER', false)).toBe('missing');
    expect(dietMealState({ meals: [{ type: 'DINNER', items: [] }] }, 'DINNER', false)).toBe('missing');
  });

  it('sin dieta lleva a armar una, y sin plan a los planes', () => {
    expect(dietMealState(null, 'LUNCH', false)).toBe('none');
    expect(dietMealState(undefined, 'LUNCH', false)).toBe('none');
    expect(dietMealState(diet, 'LUNCH', true)).toBe('locked');
  });
});

describe('copiar mi dieta', () => {
  it('dice qué comidas faltan, en el orden del día y sin repetir', () => {
    expect(missingDietMeals(diet, [], '2026-12-26')).toEqual(['BREAKFAST', 'LUNCH', 'SNACK']);
    expect(missingDietMeals(diet, [eaten], '2026-12-26')).toEqual(['LUNCH', 'SNACK']);
    // Lo anotado otro día no cuenta.
    expect(missingDietMeals(diet, [eaten], '2026-12-27')).toEqual(['BREAKFAST', 'LUNCH', 'SNACK']);
  });

  it('no toca las comidas que ya tienen algo y junta las comidas repetidas de la dieta', () => {
    const items = dietItems(diet, [eaten], '2026-12-26', newId);
    expect(items.map((i) => [i.mealType, i.name])).toEqual([
      ['LUNCH', 'Pollo'],
      ['LUNCH', 'Arroz'],
      ['SNACK', 'Banana'],
      ['SNACK', 'Yogur'],
    ]);
    expect(items[0]).toMatchObject({ quantity: 100, unit: 'g', kcal: 250, proteinG: 10, isEstimated: true, foodId: null, customName: 'Pollo' });
    expect(foodAddSchema.safeParse({ date: '2026-12-26', items }).success).toBe(true);
  });

  it('tocar dos veces no duplica', () => {
    const items = dietItems(diet, [], '2026-12-26', newId);
    const after = applyFoodOp(empty, FOOD_ADD_OP, { date: '2026-12-26', items });
    expect(after.entries).toHaveLength(5);
    expect(dietItems(diet, after.entries, '2026-12-26', newId)).toEqual([]);
  });

  it('lo que baja al teléfono puede traer la dieta, o no', () => {
    expect(nutritionSchema.parse({ ...empty, diet }).diet?.meals).toHaveLength(4);
    expect(nutritionSchema.parse({ ...empty, diet: null }).diet).toBeNull();
    expect(nutritionSchema.parse(empty).diet).toBeUndefined();
  });
});
