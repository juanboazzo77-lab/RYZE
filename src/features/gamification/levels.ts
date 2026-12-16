/**
 * Niveles. No se guarda nada: el nivel sale de lo que la persona ya hizo, así vale para todo el historial y se calcula
 * igual en la web y en el teléfono (con y sin señal). Se cuenta por DÍA: cargar diez comidas juntas no suma más.
 * Cuenta el uso de la app y también el progreso en el gimnasio (superar la marca propia).
 */

export const XP = { workoutDay: 100, foodDay: 20, weighDay: 10, achievement: 50, record: 30, firstWeek: 150 } as const;

/** Marcas superadas que suman como máximo en un mismo día. */
export const RECORDS_PER_DAY = 3;

/** XP para llegar a cada nivel. Los nombres están en los diccionarios (`t.levels.names`), en el mismo orden. */
export const LEVELS = [
  { xp: 0, icon: '🌱' },
  { xp: 150, icon: '⚡' },
  { xp: 500, icon: '🔥' },
  { xp: 1200, icon: '💪' },
  { xp: 2500, icon: '🏃' },
  { xp: 4500, icon: '🎯' },
  { xp: 7500, icon: '🛡️' },
  { xp: 12000, icon: '⭐' },
  { xp: 18000, icon: '👑' },
  { xp: 26000, icon: '🏆' },
] as const;

export interface LevelState {
  /** Empieza en 1. */
  level: number;
  icon: string;
  xp: number;
  /** XP del nivel siguiente, o null en el último. */
  nextXp: number | null;
  /** Cuánto falta para el siguiente (0 en el último). */
  remaining: number;
  /** Avance dentro del nivel actual, 0 a 100. */
  pct: number;
}

export function levelFor(xp: number): LevelState {
  let index = 0;
  while (index + 1 < LEVELS.length && xp >= LEVELS[index + 1]!.xp) index++;
  const current = LEVELS[index]!;
  const nextXp = LEVELS[index + 1]?.xp ?? null;
  return {
    level: index + 1,
    icon: current.icon,
    xp,
    nextXp,
    remaining: nextXp === null ? 0 : nextXp - xp,
    pct: nextXp === null ? 100 : Math.floor(((xp - current.xp) / (nextXp - current.xp)) * 100),
  };
}

export interface LevelDays {
  /** Días (yyyy-mm-dd) con un entrenamiento terminado, comida anotada o peso anotado. Pueden venir repetidos. */
  trained: Iterable<string>;
  food: Iterable<string>;
  weigh: Iterable<string>;
  /** Logros desbloqueados. */
  achievements: number;
  /** Marcas superadas que suman (ver `countImprovements`). */
  records: number;
  /** Completó la "Primera semana" (ver `features/first-week`). */
  firstWeek?: boolean;
}

export interface RecordRow {
  exerciseId: string;
  type: string;
  value: number;
  achievedAt: Date;
  /** El día (yyyy-mm-dd) en la zona de la persona. */
  day: string;
}

/**
 * En cuántos ejercicios superó su marca, por día. La primera vez de un ejercicio es el punto de partida y no suma. El
 * volumen total no cuenta: sube con sólo agregar series.
 */
export function countImprovements(rows: RecordRow[]): number {
  const best = new Map<string, number>();
  const byDay = new Map<string, Set<string>>();
  for (const row of [...rows].sort((a, b) => a.achievedAt.getTime() - b.achievedAt.getTime())) {
    if (row.type === 'MAX_VOLUME') continue;
    const key = `${row.exerciseId}|${row.type}`;
    const before = best.get(key);
    best.set(key, Math.max(before ?? 0, row.value));
    if (before === undefined || row.value <= before) continue;
    byDay.set(row.day, (byDay.get(row.day) ?? new Set()).add(row.exerciseId));
  }
  let total = 0;
  for (const exercises of byDay.values()) total += Math.min(exercises.size, RECORDS_PER_DAY);
  return total;
}

/** Los días futuros (comidas planificadas) todavía no suman. */
function countUntil(days: Iterable<string>, todayISO: string): number {
  const seen = new Set<string>();
  for (const day of days) if (day <= todayISO) seen.add(day);
  return seen.size;
}

export function levelFromDays(days: LevelDays, todayISO: string): LevelState {
  return levelFor(
    countUntil(days.trained, todayISO) * XP.workoutDay +
      countUntil(days.food, todayISO) * XP.foodDay +
      countUntil(days.weigh, todayISO) * XP.weighDay +
      days.achievements * XP.achievement +
      days.records * XP.record +
      (days.firstWeek ? XP.firstWeek : 0),
  );
}
