/**
 * Los nombres de la biblioteca (ejercicios, alimentos) y de los días están guardados en español. Acá se traducen SÓLO
 * al mostrarlos: lo guardado no cambia, porque las fotos de ejercicios, el historial, el coach y la sincronización
 * buscan por el nombre original.
 */
import { LOCALES, type Locale } from '@/i18n/config';
import { translateDayName, type DayLanguage } from './day-names';
import { EXERCISES_EN } from './exercises-en';
import { EXERCISES_MORE } from './exercises-more';
import { FOODS_EN } from './foods-en';
import { FOODS_MORE } from './foods-more';

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

type Other = Exclude<Locale, 'es'>;
/** El orden de las columnas en los listados "español|pt|fr|it|de". */
export const COLUMNS = ['pt', 'fr', 'it', 'de'] as const;

/** Por idioma, nombre guardado → traducción. */
function tables(english: Record<string, string>, more: string): Record<Other, [string, string][]> {
  const rows = more.trim().split('\n').map((line) => line.split('|'));
  const column = (i: number) => rows.map((r): [string, string] => [r[0]!, r[i + 1]!]);
  return { en: Object.entries(english), pt: column(0), fr: column(1), it: column(2), de: column(3) };
}

const EXERCISES = tables(EXERCISES_EN, EXERCISES_MORE);
const FOODS = tables(FOODS_EN, FOODS_MORE);
const byName = (t: Record<Other, [string, string][]>) =>
  Object.fromEntries(Object.entries(t).map(([l, pairs]) => [l, new Map(pairs.map(([es, other]) => [fold(es), other]))])) as Record<
    Other,
    Map<string, string>
  >;
const exercises = byName(EXERCISES);
const foods = byName(FOODS);

// Columnas: en, pt, fr, it, de.
const WORD_COLUMN: Record<Other, number> = { en: 0, pt: 1, fr: 2, it: 3, de: 4 };
const equipment: Record<string, string[]> = {
  barra: ['Barbell', 'Barra', 'Barre', 'Bilanciere', 'Langhantel'],
  mancuernas: ['Dumbbells', 'Halteres', 'Haltères', 'Manubri', 'Kurzhanteln'],
  polea: ['Cable', 'Polia', 'Poulie', 'Cavi', 'Kabelzug'],
  maquina: ['Machine', 'Máquina', 'Machine', 'Macchina', 'Maschine'],
  'peso corporal': ['Bodyweight', 'Peso corporal', 'Poids du corps', 'Corpo libero', 'Körpergewicht'],
  kettlebell: ['Kettlebell', 'Kettlebell', 'Kettlebell', 'Kettlebell', 'Kettlebell'],
  'banda elastica': ['Resistance band', 'Elástico', 'Élastique', 'Elastico', 'Widerstandsband'],
};
const slice = ['slice', 'fatia', 'tranche', 'fetta', 'Scheibe'];
const teaspoon = ['tsp', 'colher de chá', 'c. à café', 'cucchiaino', 'TL'];
const servings: Record<string, string[]> = {
  unidad: ['unit', 'unidade', 'unité', 'unità', 'Stück'],
  porcion: ['serving', 'porção', 'portion', 'porzione', 'Portion'],
  taza: ['cup', 'xícara', 'tasse', 'tazza', 'Tasse'],
  cda: ['tbsp', 'colher de sopa', 'c. à soupe', 'cucchiaio', 'EL'],
  cdita: teaspoon,
  cdta: teaspoon,
  clara: ['egg white', 'clara', 'blanc', 'albume', 'Eiklar'],
  yema: ['yolk', 'gema', 'jaune', 'tuorlo', 'Eigelb'],
  diente: ['clove', 'dente', 'gousse', 'spicchio', 'Zehe'],
  feta: slice,
  lonja: slice,
  rebanada: slice,
  rodaja: slice,
  punado: ['handful', 'punhado', 'poignée', 'manciata', 'Handvoll'],
  scoop: ['scoop', 'scoop', 'dose', 'misurino', 'Messlöffel'],
};

export const exerciseName = (name: string, locale: Locale): string =>
  locale === 'es' ? name : (exercises[locale].get(fold(name)) ?? name);

export const foodName = (name: string, locale: Locale): string => (locale === 'es' ? name : (foods[locale].get(fold(name)) ?? name));

export const equipmentName = (label: string, locale: Locale): string =>
  locale === 'es' ? label : (equipment[fold(label)]?.[WORD_COLUMN[locale]] ?? label);

/** "1 unidad" → "1 unit"; lo mismo para la unidad suelta ("unidad", "porción"). */
export function servingName(label: string, locale: Locale): string {
  if (locale === 'es') return label;
  const m = /^(\d+(?:[.,]\d+)?\s+)?(.+)$/.exec(label.trim());
  const unit = m ? servings[fold(m[2]!)]?.[WORD_COLUMN[locale]] : undefined;
  return unit ? `${m![1] ?? ''}${unit}` : label;
}

export const dayName = (name: string, locale: Locale): string =>
  locale === 'es' ? name : translateDayName(name, locale satisfies DayLanguage);

/** El nombre de un día tal como puede verse en cualquiera de los idiomas. */
export const dayNameVariants = (name: string): string[] => LOCALES.map((l) => dayName(name, l));

/**
 * Nombres guardados (en español) cuya traducción coincide con lo buscado: así "chicken" encuentra "Pechuga de pollo".
 * Vale para el idioma en que se está viendo la app.
 */
export function storedNamesMatching(kind: 'exercise' | 'food', query: string, locale: Locale): string[] {
  const q = fold(query);
  if (locale === 'es' || q.length < 2) return [];
  const words = q.split(' ');
  return (kind === 'exercise' ? EXERCISES : FOODS)[locale]
    .filter(([, other]) => words.every((w) => fold(other).includes(w)))
    .map(([es]) => es);
}
