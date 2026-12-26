import { describe, expect, it, vi } from 'vitest';
import { buildRecipe, recipeRequestSchema, safeAsk, type Recipe, type RecipeRequest } from './recipe';

const eaten = (name: string, kcal: number, unit = 'g') => ({ name, quantity: unit === 'g' ? 150 : 1, unit, kcal, proteinG: 20, carbsG: 30, fatG: 5 });
const request = (mode: RecipeRequest['mode']): RecipeRequest => ({ mealType: 'LUNCH', mode, items: [eaten('Pollo', 250), eaten('Arroz', 350, 'porción')] });

const ing = (name: string, kcal: number) => ({ name, grams: 100, kcal, proteinG: 60, carbsG: 30, fatG: 5 });
const recipe = (ingredients: Recipe['ingredients'], steps = ['Cocinar y servir.']): Recipe => ({ title: 'Plato', minutes: 20, ingredients, steps });
const kcal = (r: Recipe) => r.ingredients.reduce((s, i) => s + i.kcal, 0);
const answers = (...list: Array<Recipe | null>) => vi.fn(async (_correction?: string) => list.shift() ?? null);

describe('receta de una comida', () => {
  it('acepta comidas anotadas en porciones y no en gramos', () => {
    expect(recipeRequestSchema.safeParse(request('SAME')).success).toBe(true);
    expect(recipeRequestSchema.safeParse({ ...request('SAME'), items: [] }).success).toBe(false);
  });

  it('con los mismos alimentos no cambia los ingredientes ni los valores', async () => {
    const ask = answers(recipe([ing('Otra cosa', 900)]));
    const out = await buildRecipe(ask, request('SAME'), []);
    expect(out?.ingredients).toEqual([]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('el plato nuevo que se va de calorías se corrige y, si sigue, se ajusta a ±10 %', async () => {
    const ask = answers(recipe([ing('Carne', 900)]), recipe([ing('Carne', 800)]));
    const out = await buildRecipe(ask, request('OTHER'), []);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls[1]![0]).toContain('600');
    expect(Math.abs(kcal(out!) - 600)).toBeLessThanOrEqual(60);
  });

  it('nunca muestra un alimento que la persona no puede comer', async () => {
    const bad = recipe([ing('Maní tostado', 600)]);
    expect((await buildRecipe(answers(bad, recipe([ing('Pollo', 600)])), request('OTHER'), ['maní']))?.ingredients[0]?.name).toBe('Pollo');
    expect(await buildRecipe(answers(bad, bad), request('OTHER'), ['maní'])).toBeNull();
    const inSteps = recipe([], ['Agregar maní picado.']);
    expect(await buildRecipe(answers(inSteps, inSteps), request('SAME'), ['mani'])).toBeNull();
  });

  it('con los mismos alimentos, lo que la persona ya anotó no traba la receta', async () => {
    const withPeanut: RecipeRequest = { mealType: 'SNACK', mode: 'SAME', items: [eaten('Maní tostado', 200)] };
    const out = await buildRecipe(answers(recipe([], ['Tostar el maní.'])), withPeanut, ['maní']);
    expect(out?.steps).toEqual(['Tostar el maní.']);
    // En un plato nuevo sigue prohibido, aunque el original lo tuviera.
    const bad = recipe([ing('Maní', 200)]);
    expect(await buildRecipe(answers(bad, bad), { ...withPeanut, mode: 'OTHER' }, ['maní'])).toBeNull();
  });

  it('un excluido corto no traba palabras que sólo lo contienen', async () => {
    const steps = ['Cocinar a fuego bajo tres minutos.', 'Colocar en el plato.'];
    for (const term of ['ajo', 'col', 'res']) {
      expect(await buildRecipe(answers(recipe([], steps)), request('SAME'), [term]), term).not.toBeNull();
    }
    expect(await buildRecipe(answers(recipe([], ['Picar el ajo.']), recipe([], ['Sumar ajos.'])), request('SAME'), ['ajo'])).toBeNull();
  });

  it('reconoce singular, plural y palabras compuestas', async () => {
    const cases: Array<[string, string]> = [
      ['huevos', 'Huevo duro'],
      ['nueces', 'Nuez picada'],
      ['tomate', 'Salsa de tomates'],
      ['maní', 'Manteca de maní'],
      ['Erdnuss', 'Erdnussbutter'],
      ['frutos secos', 'Mix de frutos secos'],
    ];
    for (const [term, food] of cases) {
      const bad = recipe([ing(food, 600)]);
      expect(await buildRecipe(answers(bad, bad), request('OTHER'), [term]), term).toBeNull();
    }
  });

  it('el plato nuevo no puede perder la proteína', async () => {
    const lean = recipe([{ ...ing('Fideos', 600), proteinG: 8 }]);
    const good = recipe([{ ...ing('Carne', 600), proteinG: 42 }]);
    const ask = answers(lean, good);
    expect((await buildRecipe(ask, request('OTHER'), []))?.ingredients[0]?.name).toBe('Carne');
    expect(ask.mock.calls[1]![0]).toContain('proteína');
    expect(await buildRecipe(answers(lean, lean), request('OTHER'), [])).toBeNull();
  });

  it('si el pedido se cae, hay respuesta igual', async () => {
    expect(await safeAsk(async () => { throw new Error('sin red'); }, request('SAME'))).toEqual({ error: 'PROVIDER_ERROR' });
  });

  it('sin ingredientes no hay plato nuevo, y si la IA no contesta no hay receta', async () => {
    expect(await buildRecipe(answers(recipe([]), recipe([])), request('OTHER'), [])).toBeNull();
    expect(await buildRecipe(answers(null), request('SAME'), [])).toBeNull();
  });
});
