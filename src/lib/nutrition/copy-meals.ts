/** Copiar comidas entre días: lo comparten la web y la app. */
import { addDaysISO } from '@/lib/date';
import type { EntryRowData, Meal } from '@/lib/sync/nutrition';

/** Traer al día que se está mirando, o pegar lo de ese día en otro. */
export type CopyDirection = 'bring' | 'send';

export interface CopyRequest {
  fromDate: string;
  toDate: string;
  /** null = todas las comidas del día. */
  fromMeal: Meal | null;
  /** null = cada alimento queda en su misma comida. */
  toMeal: Meal | null;
}

export type CopyResult = { count: number } | 'empty' | 'error';

/** El último día en el que se puede anotar: mañana, para dejar la comida preparada. */
export const lastFoodDay = (todayISO: string) => addDaysISO(todayISO, 1);

/** El otro día que se propone: para traer, el anterior; para pegar, hoy si se mira un día pasado, si no el siguiente. */
export function suggestedDay(direction: CopyDirection, date: string, todayISO: string): string {
  if (direction === 'bring') return addDaysISO(date, -1);
  if (date < todayISO) return todayISO;
  return date === todayISO ? lastFoodDay(todayISO) : todayISO;
}

/** Lo que hay que copiar, en el orden en que se ve. */
export function entriesToCopy<T extends Pick<EntryRowData, 'date' | 'mealType' | 'position'>>(entries: T[], request: CopyRequest): T[] {
  return entries
    .filter((e) => e.date === request.fromDate && (request.fromMeal === null || e.mealType === request.fromMeal))
    .sort((a, b) => a.position - b.position);
}
