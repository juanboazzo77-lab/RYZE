import { excludedIn } from './food-exclusions';
import type { MealPlan } from './meal-plan-schema';

/** Cuánto puede pasarse del objetivo (casi nada) y cuánto puede quedar por debajo. */
export const KCAL_MAX_OVER = 0.005;
export const KCAL_MAX_UNDER = 0.04;
/** A qué fracción del objetivo se apunta al escalar: un pelín por debajo, nunca por arriba. */
export const KCAL_AIM = 0.99;

/** Calorías totales del día (suma de todos los items). */
export function planKcal(plan: MealPlan): number {
  return plan.meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.kcal, 0), 0);
}

/** Mínimo de frutas y verduras en un día (g). */
export const PRODUCE_MIN_G = 400;
/** En la dieta de culturista el piso es un poco más bajo. */
export const PRODUCE_MIN_BODYBUILDER_G = 300;

/** Gramos de frutas y verduras del día; null si la IA no clasificó los alimentos. */
export function produceGrams(plan: MealPlan): number | null {
  const items = plan.meals.flatMap((m) => m.items);
  if (!items.some((i) => i.group)) return null;
  return items.filter((i) => i.group === 'VEGETABLE' || i.group === 'FRUIT').reduce((s, i) => s + i.grams, 0);
}

/** Desvío relativo del plan respecto del objetivo (positivo = se pasa). */
export function kcalDeviation(plan: MealPlan, targetKcal: number): number {
  if (targetKcal <= 0) return 0;
  return (planKcal(plan) - targetKcal) / targetKcal;
}

/** ¿El día cae dentro de la banda aceptable? (se pasa poco o queda un poco corto). */
export function withinBand(plan: MealPlan, targetKcal: number): boolean {
  const d = kcalDeviation(plan, targetKcal);
  return d <= KCAL_MAX_OVER && d >= -KCAL_MAX_UNDER;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Último recurso cuando la IA no llega al objetivo: escala todas las porciones en la
 * misma proporción para que el día quede en las calorías pedidas. Mantiene las
 * proporciones entre alimentos. Si el cambio es grande (> 8 %), la medida casera
 * deja de ser confiable y se saca.
 */
export function scalePlanToKcal(plan: MealPlan, targetKcal: number): MealPlan {
  const total = planKcal(plan);
  if (total <= 0 || targetKcal <= 0) return plan;
  // Nunca más de ±40 %: si hace falta más, el plan no era razonable.
  const ratio = Math.min(1.4, Math.max(0.6, targetKcal / total));
  const dropMeasure = Math.abs(ratio - 1) > 0.08;
  return {
    ...plan,
    meals: plan.meals.map((m) => ({
      ...m,
      items: m.items.map((i) => ({
        ...i,
        grams: Math.max(1, Math.round(i.grams * ratio)),
        kcal: Math.round(i.kcal * ratio),
        proteinG: round1(i.proteinG * ratio),
        carbsG: round1(i.carbsG * ratio),
        fatG: round1(i.fatG * ratio),
        householdMeasure: dropMeasure ? undefined : i.householdMeasure,
      })),
    })),
  };
}

/** Resumen por comida para pedirle a la IA que corrija el total. */
export function describeTotals(plan: MealPlan): string {
  return plan.meals
    .map((m) => `${m.title}: ${Math.round(m.items.reduce((s, i) => s + i.kcal, 0))} kcal`)
    .join(' · ');
}

/** Items del plan que son un alimento prohibido (excluido o alergia), o de su grupo. */
export function findForbidden(plan: MealPlan, forbidden: string[]): string[] {
  const names = plan.meals.flatMap((m) => m.items.map((i) => i.name));
  return [...new Set(names.filter((name) => excludedIn([name], forbidden).length > 0))];
}

/** Saca del plan y de la lista de compras lo prohibido, y las comidas que quedan vacías. */
export function removeForbidden(plan: MealPlan, forbidden: string[]): MealPlan {
  const bad = new Set(findForbidden(plan, forbidden));
  const shoppingList = plan.shoppingList.filter((line) => excludedIn([line], forbidden).length === 0);
  if (bad.size === 0 && shoppingList.length === plan.shoppingList.length) return plan;
  return {
    ...plan,
    shoppingList,
    meals: plan.meals
      .map((m) => ({ ...m, items: m.items.filter((i) => !bad.has(i.name)) }))
      .filter((m) => m.items.length > 0),
  };
}

/** Proteína total del día. */
export function planProtein(plan: MealPlan): number {
  return plan.meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.proteinG, 0), 0);
}

/** Piso aceptable de proteína respecto del objetivo. */
export const PROTEIN_MIN_RATIO = 0.9;
