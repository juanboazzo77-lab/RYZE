import { z } from 'zod';
import { mealTypeSchema } from '@/lib/sync/nutrition';
import { kcalDeviation, planProtein, scalePlanToKcal } from './meal-plan-fit';
import type { MealPlan } from './meal-plan-schema';

/** La receta de una comida: lo que se pide, lo que contesta la IA y cómo se controla antes de mostrarlo. */

export const RECIPE_MODES = ['SAME', 'OTHER'] as const;
export const MAX_RECIPE_ITEMS = 30;
/** Cuánto pueden diferir las calorías del plato nuevo de las de la comida original. */
export const RECIPE_KCAL_BAND = 0.1;

const amount = z.number().min(0).max(100000);

export const recipeRequestSchema = z.object({
  mealType: mealTypeSchema,
  /** SAME: cocinar eso mismo. OTHER: otro plato con calorías y macros parecidos. */
  mode: z.enum(RECIPE_MODES),
  wish: z.string().trim().max(200).optional(),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        quantity: z.number().positive().max(100000),
        unit: z.string().min(1).max(20),
        kcal: amount,
        proteinG: amount,
        carbsG: amount,
        fatG: amount,
      }),
    )
    .min(1)
    .max(MAX_RECIPE_ITEMS),
});
export type RecipeRequest = z.infer<typeof recipeRequestSchema>;

/** Salida estructurada de la IA. Plana para Gemini. */
export const recipeSchema = z.object({
  title: z.string().min(1).max(80),
  minutes: z.number().min(0).max(600),
  /** Sólo en el plato nuevo; con "los mismos alimentos" va vacío. */
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        grams: z.number().min(1).max(2000),
        kcal: z.number().min(0).max(5000),
        proteinG: z.number().min(0).max(400),
        carbsG: z.number().min(0).max(600),
        fatG: z.number().min(0).max(300),
      }),
    )
    .max(10),
  steps: z.array(z.string().min(1).max(300)).min(1).max(12),
});
export type Recipe = z.infer<typeof recipeSchema>;

export interface RecipeAnswer {
  data?: Recipe;
  error?: string;
  /** El pedido no llegó (app sin señal): `error` ya es un mensaje para mostrar. */
  connection?: boolean;
}

/** Pide la receta sin romper la pantalla: si el pedido se cae en el camino, también vuelve una respuesta. */
export async function safeAsk(ask: (request: RecipeRequest) => Promise<RecipeAnswer>, request: RecipeRequest): Promise<RecipeAnswer> {
  try {
    return await ask(request);
  } catch {
    return { error: 'PROVIDER_ERROR' };
  }
}

/** De cuánta proteína del original se pide una corrección, y con cuánta ya no se muestra. */
const PROTEIN_ASK = 0.9;
const PROTEIN_MIN = 0.8;
/** Con menos proteína que esto en la comida original (una fruta, un café) no se controla. */
const PROTEIN_FROM_G = 10;

const asPlan = (items: MealPlan['meals'][number]['items']): MealPlan => ({
  meals: [{ type: 'LUNCH', title: '-', items }],
  shoppingList: [],
});

/** Las palabras de un texto, sin tildes ni signos. */
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Una palabra y sus posibles singulares ("nueces" → "nuez", "ajos" → "ajo"). Las muy cortas quedan como están. */
const forms = (word: string) =>
  word.length <= 3
    ? [word]
    : [word, ...(word.endsWith('s') ? [word.slice(0, -1)] : []), ...(word.endsWith('es') ? [word.slice(0, -2)] : []), ...(word.endsWith('ces') ? [`${word.slice(0, -3)}z`] : [])];

const sameWord = (a: string, b: string) => forms(a).some((x) => forms(b).includes(x));

/**
 * Si el texto nombra el alimento. Se compara por palabras enteras ("ajo" no está en "bajo"); los de una sola palabra
 * larga valen también como comienzo de otra, para las compuestas ("Erdnuss" en "Erdnussbutter").
 */
function names(text: string, term: string): boolean {
  const have = words(text);
  const want = words(term);
  if (want.join('').length < 3) return false;
  if (have.some((_, i) => want.every((w, j) => have[i + j] !== undefined && sameWord(have[i + j]!, w)))) return true;
  return want.length === 1 && forms(want[0]!).some((stem) => stem.length >= 5 && have.some((w) => w.startsWith(stem)));
}

/** Los alimentos prohibidos que aparecen nombrados en alguno de los textos. */
const mentions = (texts: string[], forbidden: string[]) => forbidden.filter((term) => texts.some((text) => names(text, term)));

const forbiddenIn = (recipe: Recipe, forbidden: string[]) =>
  mentions([recipe.title, ...recipe.steps, ...recipe.ingredients.map((i) => i.name)], forbidden);

/**
 * Pide la receta y la controla: nunca sale con algo que la persona no puede comer, y el plato nuevo queda dentro de
 * ±10 % de las calorías de la comida original. `ask` recibe el pedido de corrección en el segundo intento.
 */
export async function buildRecipe(
  ask: (correction?: string) => Promise<Recipe | null>,
  request: RecipeRequest,
  forbidden: string[],
): Promise<Recipe | null> {
  const other = request.mode === 'OTHER';
  const target = request.items.reduce((s, i) => s + i.kcal, 0);
  const clean = (r: Recipe): Recipe => (other ? r : { ...r, ingredients: [] });
  // Cocinando lo que ya anotó, lo que la persona misma puso no cuenta como prohibido.
  const banned = other ? forbidden : forbidden.filter((term) => mentions(request.items.map((i) => i.name), [term]).length === 0);
  const off = (r: Recipe) => other && target > 0 && Math.abs(kcalDeviation(asPlan(r.ingredients), target)) > RECIPE_KCAL_BAND;
  const protein = request.items.reduce((s, i) => s + i.proteinG, 0);
  const short = (r: Recipe, ratio: number) => other && protein >= PROTEIN_FROM_G && planProtein(asPlan(r.ingredients)) < protein * ratio;
  const problems = (r: Recipe): string[] => {
    const out: string[] = [];
    const bad = forbiddenIn(r, banned);
    if (bad.length > 0) out.push(`Menciona alimentos que NO puede comer (alergia o exclusión): ${bad.join(', ')}. Sacalos por completo, también de los pasos.`);
    if (other && r.ingredients.length === 0) out.push('Faltan los ingredientes con sus gramos y valores.');
    else if (off(r)) out.push(`Los ingredientes no suman las calorías pedidas: tienen que sumar cerca de ${Math.round(target)} kcal.`);
    if (r.ingredients.length > 0 && short(r, PROTEIN_ASK)) out.push(`Falta proteína: el plato nuevo necesita cerca de ${Math.round(protein)} g, como el original.`);
    return out;
  };

  const first = await ask();
  if (!first) return null;
  let recipe = clean(first);
  const issues = problems(recipe);
  if (issues.length > 0) {
    const fixed = await ask(issues.join('\n'));
    if (fixed) recipe = clean(fixed);
  }
  if (forbiddenIn(recipe, banned).length > 0) return null;
  if (other && recipe.ingredients.length === 0) return null;
  if (off(recipe)) {
    recipe = { ...recipe, ingredients: scalePlanToKcal(asPlan(recipe.ingredients), target).meals[0]!.items };
    if (off(recipe)) return null;
  }
  return short(recipe, PROTEIN_MIN) ? null : recipe;
}
