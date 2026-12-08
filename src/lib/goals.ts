/**
 * Hasta dos objetivos a la vez, siempre que no se contradigan.
 *
 * Los de cuerpo (bajar grasa, ganar músculo, recomposición, mantener) se excluyen entre sí; los de rendimiento
 * (fuerza, rendimiento) se pueden sumar a uno de cuerpo o entre ellos. "No sé" va solo.
 * El que manda en las calorías es el de cuerpo: queda como principal.
 */
import type { PrimaryGoal } from '@prisma/client';

export const SECOND_GOALS = ['STRENGTH', 'PERFORMANCE'] as const;
export type SecondGoal = (typeof SECOND_GOALS)[number];

const BODY_GOALS: readonly PrimaryGoal[] = ['LOSE_FAT', 'GAIN_MUSCLE', 'RECOMP', 'MAINTAIN'];
const isSecond = (g: PrimaryGoal): g is SecondGoal => (SECOND_GOALS as readonly string[]).includes(g);

export function canCombineGoals(a: PrimaryGoal, b: PrimaryGoal): boolean {
  if (a === b || a === 'UNDECIDED' || b === 'UNDECIDED') return false;
  return !(BODY_GOALS.includes(a) && BODY_GOALS.includes(b));
}

export interface GoalPair {
  primaryGoal: PrimaryGoal;
  secondaryGoal: SecondGoal | null;
}

/** Los objetivos elegidos, en la forma en que se guardan. */
export function goalPair(selected: PrimaryGoal[]): GoalPair | null {
  const [a, b] = selected;
  if (!a) return null;
  if (!b || !canCombineGoals(a, b)) return { primaryGoal: a, secondaryGoal: null };
  if (isSecond(b)) return { primaryGoal: a, secondaryGoal: b };
  // `b` es de cuerpo: pasa a ser el principal.
  return { primaryGoal: b, secondaryGoal: isSecond(a) ? a : null };
}

export function selectedGoals(primary: PrimaryGoal | null, secondary: SecondGoal | null | undefined): PrimaryGoal[] {
  if (!primary) return [];
  return secondary && canCombineGoals(primary, secondary) ? [primary, secondary] : [primary];
}

/**
 * Lo que queda elegido al tocar una opción: si ya estaba, se saca (salvo que sea la única); si no se lleva con
 * alguna de las elegidas, la reemplaza; si hay dos y no choca, entra en lugar de la última.
 */
export function toggleGoal(selected: PrimaryGoal[], goal: PrimaryGoal): PrimaryGoal[] {
  if (selected.includes(goal)) return selected.length > 1 ? selected.filter((g) => g !== goal) : selected;
  const compatible = selected.filter((g) => canCombineGoals(g, goal));
  return [...compatible.slice(0, 1), goal];
}
