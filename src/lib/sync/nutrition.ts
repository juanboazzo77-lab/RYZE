import { z } from 'zod';
import { computeEntryMacros, scaleMacros, sumMacros, type FoodLike, type MacroTotals } from '@/lib/nutrition/food-math';

/**
 * La alimentación sin conexión: lo que la app guarda, lo que sube y cómo se ve cada cambio todavía sin subir. La usan
 * la app y el servidor.
 */

export const MEALS = ['BREAKFAST', 'LUNCH', 'MERIENDA', 'DINNER', 'SNACK'] as const;
export const mealTypeSchema = z.enum(MEALS);
export type Meal = z.infer<typeof mealTypeSchema>;

/** Cuántos días de comidas se bajan al teléfono, contando hoy. */
export const NUTRITION_DAYS = 60;
/** Tope de la biblioteca que se baja entera para poder buscar sin señal. */
export const MAX_FOODS = 4000;
/** Alimentos que se pueden anotar en un solo cambio. */
export const MAX_ITEMS = 50;

export const FOOD_ADD_OP = 'food.add';
export const FOOD_UPDATE_OP = 'food.update';
export const FOOD_DELETE_OP = 'food.delete';
/** Guardar una comida como "frecuente". */
export const MEAL_SAVE_OP = 'meal.save';

const dateISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const macroShape = { kcal: z.number(), proteinG: z.number(), carbsG: z.number(), fatG: z.number() };

export const libraryFoodSchema = z.object({
  id: z.string(),
  name: z.string(),
  brand: z.string().nullable(),
  kcalPer100: z.number(),
  proteinPer100: z.number(),
  carbsPer100: z.number(),
  fatPer100: z.number(),
  servingQty: z.number().nullable(),
  servingLabel: z.string().nullable(),
  verified: z.boolean(),
});
export type LibraryFood = z.infer<typeof libraryFoodSchema>;

export const entryRowSchema = z.object({
  id: z.string(),
  date: dateISO,
  mealType: mealTypeSchema,
  foodId: z.string().nullable(),
  /** El nombre puesto a mano; si es null el nombre es el del alimento. */
  customName: z.string().nullable(),
  name: z.string(),
  quantity: z.number(),
  unit: z.string(),
  ...macroShape,
  isEstimated: z.boolean(),
  position: z.number(),
});
export type EntryRowData = z.infer<typeof entryRowSchema>;

export const savedMealSchema = z.object({
  id: z.string(),
  name: z.string(),
  items: z.array(
    z.object({ foodId: z.string().nullable(), customName: z.string().nullable(), name: z.string(), quantity: z.number(), unit: z.string(), ...macroShape }),
  ),
});
export type SavedMeal = z.infer<typeof savedMealSchema>;

/** "Mi dieta": el último día de comidas que armó la IA, para copiarlo a cualquier día. */
export const dietSchema = z.object({
  meals: z.array(z.object({ type: mealTypeSchema, items: z.array(z.object({ name: z.string(), grams: z.number(), ...macroShape })) })),
});
export type Diet = z.infer<typeof dietSchema>;

export const nutritionSchema = z.object({
  /** El primer día del que se bajaron las comidas: de antes no se sabe qué hubo. */
  since: dateISO,
  target: z.object(macroShape).nullable(),
  entries: z.array(entryRowSchema),
  foods: z.array(libraryFoodSchema),
  meals: z.array(savedMealSchema),
  /** Falta en lo guardado por versiones anteriores de la app; null si todavía no armó ninguna. */
  diet: dietSchema.nullable().optional(),
});
export type Nutrition = z.infer<typeof nutritionSchema>;

/* ---------------- Lo que se sube ---------------- */

const amount = z.number().min(0).max(100000);
const quantity = z.number().positive().max(100000);
const unit = z.string().min(1).max(20);

export const addItemSchema = z
  .object({
    id: z.string().uuid(),
    mealType: mealTypeSchema,
    foodId: z.string().uuid().nullable(),
    customName: z.string().min(1).max(200).nullable(),
    /** Para mostrarlo sin señal, y como nombre si el alimento ya no existe cuando se sube. */
    name: z.string().min(1).max(200),
    quantity,
    unit,
    kcal: amount,
    proteinG: amount,
    carbsG: amount,
    fatG: amount,
    isEstimated: z.boolean(),
    /** De dónde salió. Con "food" el servidor vuelve a calcular los valores con la biblioteca. */
    kind: z.enum(['food', 'manual', 'meal', 'copy', 'duplicate', 'ai']),
  })
  .refine((v) => v.foodId || v.customName, { message: 'foodId o customName requerido' });
export type AddItem = z.infer<typeof addItemSchema>;

export const foodAddSchema = z.object({ date: dateISO, items: z.array(addItemSchema).min(1).max(MAX_ITEMS) });
export type FoodAdd = z.infer<typeof foodAddSchema>;

export const foodUpdateSchema = z
  .object({ entryId: z.string().uuid(), quantity: quantity.optional(), unit: unit.optional(), mealType: mealTypeSchema.optional() })
  .refine((v) => v.quantity !== undefined || v.unit !== undefined || v.mealType !== undefined, { message: 'sin cambios' });
export type FoodUpdate = z.infer<typeof foodUpdateSchema>;

export const foodDeleteSchema = z.object({ entryId: z.string().uuid() });

/**
 * Una comida frecuente. Viaja con lo que se ve en el teléfono (incluido lo que todavía no subió), así no depende de que
 * el servidor ya tenga esas entradas. El identificador se crea en el teléfono para no guardarla dos veces.
 */
export const mealSaveSchema = z.object({
  mealId: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  items: z
    .array(
      z.object({
        foodId: z.string().uuid().nullable(),
        customName: z.string().min(1).max(200).nullable(),
        name: z.string().min(1).max(200),
        quantity,
        unit,
        kcal: amount,
        proteinG: amount,
        carbsG: amount,
        fatG: amount,
      }),
    )
    .min(1)
    .max(MAX_ITEMS),
});
export type MealSave = z.infer<typeof mealSaveSchema>;

/** Arma la comida frecuente con lo anotado en esa comida del día. */
export const mealFromEntries = (mealId: string, name: string, entries: EntryRowData[]): MealSave => ({
  mealId,
  name: name.trim(),
  items: [...entries]
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_ITEMS)
    .map(({ foodId, customName, name: itemName, quantity: q, unit: u, kcal, proteinG, carbsG, fatG }) => ({
      foodId, customName, name: itemName, quantity: q, unit: u, kcal, proteinG, carbsG, fatG,
    })),
});

/**
 * Lo que cambia al editar una entrada, igual que en la web: si cambió la cantidad o la unidad, los valores se vuelven a
 * calcular con el alimento de la biblioteca; si la entrada no tiene alimento (foto, descripción, a mano), se escalan en
 * proporción a la cantidad anterior.
 */
export function editedValues(
  entry: { quantity: number; unit: string } & Partial<MacroTotals>,
  change: { quantity?: number; unit?: string },
  food: FoodLike | null,
) {
  const next = { quantity: change.quantity ?? entry.quantity, unit: change.unit ?? entry.unit };
  const moved = next.quantity !== entry.quantity || next.unit !== entry.unit;
  if (!moved) return next;
  if (food) return { ...next, ...computeEntryMacros(food, next.quantity, next.unit) };
  const { kcal, proteinG, carbsG, fatG } = entry;
  if (kcal === undefined || proteinG === undefined || carbsG === undefined || fatG === undefined) return next;
  const scaled = scaleMacros({ ...entry, kcal, proteinG, carbsG, fatG }, next.quantity, next.unit);
  return scaled ? { ...next, ...scaled } : next;
}

/* ---------------- Cómo se ve lo pendiente ---------------- */

const nextPosition = (entries: EntryRowData[], date: string, meal: Meal) =>
  entries.reduce((max, e) => (e.date === date && e.mealType === meal ? Math.max(max, e.position + 1) : max), 0);

/** Aplicar dos veces el mismo cambio da lo mismo. Un cambio que no se entiende deja todo como estaba. */
export function applyFoodOp(nutrition: Nutrition, type: string, payload: unknown): Nutrition {
  if (type === MEAL_SAVE_OP) {
    const p = mealSaveSchema.safeParse(payload);
    if (!p.success || nutrition.meals.some((m) => m.id === p.data.mealId)) return nutrition;
    return { ...nutrition, meals: [{ id: p.data.mealId, name: p.data.name, items: p.data.items }, ...nutrition.meals] };
  }
  if (type === FOOD_ADD_OP) {
    const p = foodAddSchema.safeParse(payload);
    if (!p.success) return nutrition;
    const entries = [...nutrition.entries];
    const have = new Set(entries.map((e) => e.id));
    for (const { kind: _kind, ...item } of p.data.items) {
      if (have.has(item.id)) continue;
      have.add(item.id);
      entries.push({ ...item, date: p.data.date, position: nextPosition(entries, p.data.date, item.mealType) });
    }
    return { ...nutrition, entries };
  }
  if (type === FOOD_UPDATE_OP) {
    const p = foodUpdateSchema.safeParse(payload);
    if (!p.success) return nutrition;
    const current = nutrition.entries.find((e) => e.id === p.data.entryId);
    if (!current) return nutrition;
    const food = current.foodId ? (nutrition.foods.find((f) => f.id === current.foodId) ?? null) : null;
    const mealType = p.data.mealType ?? current.mealType;
    const updated: EntryRowData = {
      ...current,
      ...editedValues(current, p.data, food),
      mealType,
      position: mealType === current.mealType ? current.position : nextPosition(nutrition.entries, current.date, mealType),
    };
    return { ...nutrition, entries: nutrition.entries.map((e) => (e.id === current.id ? updated : e)) };
  }
  if (type === FOOD_DELETE_OP) {
    const p = foodDeleteSchema.safeParse(payload);
    if (!p.success) return nutrition;
    return { ...nutrition, entries: nutrition.entries.filter((e) => e.id !== p.data.entryId) };
  }
  return nutrition;
}

/* ---------------- Lo que muestra la pantalla ---------------- */

/** Una entrada con todo lo que necesita su fila y su panel de detalle. */
export interface EntryView extends MacroTotals {
  id: string;
  mealType: Meal;
  foodId: string | null;
  name: string;
  quantity: number;
  unit: string;
  isEstimated: boolean;
  brand: string | null;
  per100: MacroTotals | null;
}

export interface DayData {
  dateISO: string;
  target: MacroTotals | null;
  meals: Record<Meal, EntryView[]>;
  mealTotals: Record<Meal, MacroTotals>;
  totals: MacroTotals;
}

const one = (n: number) => Math.round(n * 10) / 10;

export function dayData(nutrition: Nutrition, dateISO: string): DayData {
  const foods = new Map(nutrition.foods.map((f) => [f.id, f]));
  const meals: Record<Meal, EntryView[]> = { BREAKFAST: [], LUNCH: [], MERIENDA: [], DINNER: [], SNACK: [] };
  const rows = nutrition.entries.filter((e) => e.date === dateISO).sort((a, b) => a.position - b.position);
  for (const e of rows) {
    const food = e.foodId ? foods.get(e.foodId) : undefined;
    meals[e.mealType].push({
      id: e.id,
      mealType: e.mealType,
      foodId: e.foodId,
      name: e.name,
      quantity: e.quantity,
      unit: e.unit,
      kcal: Math.round(e.kcal),
      proteinG: one(e.proteinG),
      carbsG: one(e.carbsG),
      fatG: one(e.fatG),
      isEstimated: e.isEstimated,
      brand: food?.brand ?? null,
      per100: food
        ? { kcal: Math.round(food.kcalPer100), proteinG: one(food.proteinPer100), carbsG: one(food.carbsPer100), fatG: one(food.fatPer100) }
        : null,
    });
  }
  const mealTotals = {} as Record<Meal, MacroTotals>;
  for (const m of MEALS) mealTotals[m] = sumMacros(meals[m]);
  return { dateISO, target: nutrition.target, meals, mealTotals, totals: sumMacros(MEALS.map((m) => mealTotals[m])) };
}

export interface RecentFood {
  key: string;
  /** Cómo se anotó la última vez. */
  last: EntryRowData;
  times: number;
}

/** Lo que la persona anotó hace poco, sin repetidos, de lo más nuevo a lo más viejo. */
export function recentFoods(entries: EntryRowData[], limit = 30): RecentFood[] {
  const found = new Map<string, RecentFood>();
  const newestFirst = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.position - a.position);
  for (const e of newestFirst) {
    const key = e.foodId ?? `n:${e.name.trim().toLowerCase()}`;
    const seen = found.get(key);
    if (seen) seen.times += 1;
    else found.set(key, { key, last: e, times: 1 });
  }
  return [...found.values()].slice(0, limit);
}

/* ---------------- Armar lo que se va a anotar ---------------- */

export function itemFromFood(food: LibraryFood, mealType: Meal, amountOf: number, unitOf: string, id: string): AddItem {
  return {
    id,
    mealType,
    foodId: food.id,
    customName: null,
    name: food.name,
    quantity: amountOf,
    unit: unitOf,
    ...computeEntryMacros(food, amountOf, unitOf),
    kind: 'food',
  };
}

type Copyable = Pick<EntryRowData, 'foodId' | 'customName' | 'name' | 'quantity' | 'unit' | 'kcal' | 'proteinG' | 'carbsG' | 'fatG'>;

/** Una copia exacta de algo ya anotado: mismos valores, aunque estén corregidos a mano o estimados. */
export function itemFromEntry(entry: Copyable, mealType: Meal, kind: 'meal' | 'copy' | 'duplicate', isEstimated: boolean, id: string): AddItem {
  const { foodId, name, kcal, proteinG, carbsG, fatG } = entry;
  return {
    id,
    mealType,
    foodId,
    customName: entry.customName ?? (foodId ? null : name),
    name,
    quantity: entry.quantity,
    unit: entry.unit,
    kcal,
    proteinG,
    carbsG,
    fatG,
    isEstimated,
    kind,
  };
}

/** Algo que estimó la IA (foto o descripción), con los mismos redondeos que usa la web. */
export function itemFromEstimate(
  item: { name: string; grams: number } & MacroTotals,
  mealType: Meal,
  id: string,
): AddItem {
  return {
    id,
    mealType,
    foodId: null,
    customName: item.name,
    name: item.name,
    quantity: Math.max(1, Math.round(item.grams)),
    unit: 'g',
    kcal: Math.round(item.kcal),
    proteinG: one(item.proteinG),
    carbsG: one(item.carbsG),
    fatG: one(item.fatG),
    isEstimated: true,
    kind: 'ai',
  };
}

export function itemFromManual(name: string, macros: MacroTotals, mealType: Meal, servingUnit: string, id: string): AddItem {
  return { id, mealType, foodId: null, customName: name, name, quantity: 1, unit: servingUnit, ...macros, isEstimated: true, kind: 'manual' };
}

/* ---------------- Copiar mi dieta ---------------- */

/** Las comidas de la dieta que ese día todavía no tienen nada anotado. */
export function missingDietMeals(diet: Diet, entries: Array<{ date: string; mealType: Meal }>, date: string): Meal[] {
  const taken = new Set(entries.filter((e) => e.date === date).map((e) => e.mealType));
  return MEALS.filter((m) => !taken.has(m) && diet.meals.some((d) => d.type === m && d.items.length > 0));
}

/** Lo que hay que anotar en un día: la dieta, sólo en las comidas vacías (así no se duplica nada). */
export function dietItems(diet: Diet, entries: Array<{ date: string; mealType: Meal }>, date: string, newId: () => string): AddItem[] {
  return missingDietMeals(diet, entries, date).flatMap((meal) => dietMealItems(diet, meal, newId));
}

/** ready: la dieta trae esa comida · missing: hay dieta pero no la trae · none: no hay dieta · locked: el plan no incluye dietas. */
export type DietMealState = 'ready' | 'missing' | 'none' | 'locked';

export function dietMealState(diet: Diet | null | undefined, meal: Meal, locked: boolean): DietMealState {
  if (locked) return 'locked';
  if (!diet) return 'none';
  return diet.meals.some((d) => d.type === meal && d.items.length > 0) ? 'ready' : 'missing';
}

/** Una sola comida de la dieta. Se suma a lo que ya haya en esa comida: la persona la pidió a propósito. */
export function dietMealItems(diet: Diet, meal: Meal, newId: () => string): AddItem[] {
  return diet.meals.filter((d) => d.type === meal).flatMap((d) => d.items.map((item) => itemFromEstimate(item, meal, newId())));
}
