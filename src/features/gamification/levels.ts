/**
 * Niveles. No se guarda nada: el nivel sale de lo que la persona ya hizo, así vale para todo el historial y se calcula
 * igual en la web y en el teléfono (con y sin señal). Se cuenta por DÍA: cargar diez comidas juntas no suma más.
 */

export const XP = { workoutDay: 100, foodDay: 20, weighDay: 10, achievement: 50 } as const;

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
      days.achievements * XP.achievement,
  );
}
