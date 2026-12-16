/**
 * "Primera semana": una lista corta de pasos para que la gente vuelva los primeros días. No se guarda nada: sale de lo que
 * la persona ya hizo (rutina, entrenamientos, comidas, peso), igual que los niveles, así se ve igual en la web y en el
 * teléfono (con y sin señal). Completarla suma XP en los niveles. Sólo para cuentas creadas desde `FIRST_WEEK_SINCE`,
 * para no sorprender a quienes ya usaban la app.
 */

export const FIRST_WEEK = {
  /** Cuentas creadas desde este día (yyyy-mm-dd). */
  since: '2026-12-15',
  /** Días que se ve la lista (la semana más unos de gracia) y en los que cuentan los pasos. */
  windowDays: 10,
  foodDays: 3,
  weighDays: 2,
  returnDays: 3,
  /** XP al completarla: justo lo que hace falta para el nivel 2. */
  bonusXp: 150,
} as const;

export type FirstWeekStepKey = 'plan' | 'train' | 'food' | 'weigh' | 'return';

export interface FirstWeekStep {
  key: FirstWeekStepKey;
  done: boolean;
  count: number;
  goal: number;
}

export interface FirstWeekState {
  steps: FirstWeekStep[];
  doneCount: number;
  complete: boolean;
  /** Día de la cuenta, empezando en 1. */
  dayNumber: number;
  /** Se muestra hasta que termina la ventana. */
  visible: boolean;
}

export interface FirstWeekInput {
  /** Día de alta (yyyy-mm-dd) en la zona de la persona. */
  createdDay: string;
  todayISO: string;
  hasPlan: boolean;
  /** Días con entrenamiento terminado, comida y peso anotados (pueden venir repetidos). */
  trained: Iterable<string>;
  food: Iterable<string>;
  weigh: Iterable<string>;
}

const DAY_MS = 86_400_000;
const toMs = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const addDays = (iso: string, n: number) => new Date(toMs(iso) + n * DAY_MS).toISOString().slice(0, 10);

/** Null si la cuenta es anterior a la función. */
export function firstWeek(input: FirstWeekInput): FirstWeekState | null {
  const { createdDay, todayISO } = input;
  if (createdDay < FIRST_WEEK.since) return null;
  const last = addDays(createdDay, FIRST_WEEK.windowDays - 1);
  const inWindow = (d: string) => d >= createdDay && d <= last && d <= todayISO;
  const distinct = (days: Iterable<string>) => new Set([...days].filter(inWindow));

  const trained = distinct(input.trained);
  const food = distinct(input.food);
  const weigh = distinct(input.weigh);
  const returned = new Set([...trained, ...food, ...weigh]);
  returned.delete(createdDay);

  const steps: FirstWeekStep[] = [
    { key: 'plan', done: input.hasPlan, count: input.hasPlan ? 1 : 0, goal: 1 },
    { key: 'train', done: trained.size >= 1, count: Math.min(trained.size, 1), goal: 1 },
    { key: 'food', done: food.size >= FIRST_WEEK.foodDays, count: Math.min(food.size, FIRST_WEEK.foodDays), goal: FIRST_WEEK.foodDays },
    { key: 'weigh', done: weigh.size >= FIRST_WEEK.weighDays, count: Math.min(weigh.size, FIRST_WEEK.weighDays), goal: FIRST_WEEK.weighDays },
    { key: 'return', done: returned.size >= FIRST_WEEK.returnDays, count: Math.min(returned.size, FIRST_WEEK.returnDays), goal: FIRST_WEEK.returnDays },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return {
    steps,
    doneCount,
    complete: doneCount === steps.length,
    dayNumber: Math.max(1, Math.round((toMs(todayISO) - toMs(createdDay)) / DAY_MS) + 1),
    visible: todayISO <= last,
  };
}
