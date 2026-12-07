/**
 * Los nombres de la biblioteca (ejercicios, alimentos) y de los días están guardados en español. Acá se traducen SÓLO
 * al mostrarlos: lo guardado no cambia, porque las fotos de ejercicios, el historial, el coach y la sincronización
 * buscan por el nombre original. Por ahora hay inglés; en los demás idiomas se ven como están guardados.
 */
import type { Locale } from '@/i18n/config';
import { dayNameToEnglish } from './day-names';
import { EXERCISES_EN } from './exercises-en';
import { FOODS_EN } from './foods-en';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const table = (map: Record<string, string>) => new Map(Object.entries(map).map(([es, en]) => [fold(es), en]));

const exercises = table(EXERCISES_EN);
const foods = table(FOODS_EN);
const equipment = table({
  Barra: 'Barbell', Mancuernas: 'Dumbbells', Polea: 'Cable', Máquina: 'Machine', 'Peso corporal': 'Bodyweight',
  Kettlebell: 'Kettlebell', 'Banda elástica': 'Resistance band',
});
const servings: Record<string, string> = {
  unidad: 'unit', cda: 'tbsp', cdita: 'tsp', cdta: 'tsp', clara: 'egg white', yema: 'yolk', diente: 'clove', feta: 'slice',
  lonja: 'slice', rebanada: 'slice', rodaja: 'slice', puñado: 'handful', scoop: 'scoop', porción: 'serving', taza: 'cup',
};

const english = (locale: Locale) => locale === 'en';

export const exerciseName = (name: string, locale: Locale): string =>
  english(locale) ? (exercises.get(fold(name)) ?? name) : name;

export const foodName = (name: string, locale: Locale): string => (english(locale) ? (foods.get(fold(name)) ?? name) : name);

export const equipmentName = (label: string, locale: Locale): string =>
  english(locale) ? (equipment.get(fold(label)) ?? label) : label;

/** "1 unidad" → "1 unit"; lo mismo para la unidad suelta ("unidad", "porción"). */
export function servingName(label: string, locale: Locale): string {
  if (!english(locale)) return label;
  const m = /^(\d+(?:[.,]\d+)?\s+)?(.+)$/.exec(label.trim());
  const unit = m ? servings[m[2]!.toLowerCase()] : undefined;
  return unit ? `${m![1] ?? ''}${unit}` : label;
}

export const dayName = (name: string, locale: Locale): string => (english(locale) ? dayNameToEnglish(name) : name);

/**
 * Nombres guardados (en español) cuya traducción coincide con lo buscado: así "chicken" encuentra "Pechuga de pollo".
 * Vale para el idioma en que se está viendo la app.
 */
export function storedNamesMatching(kind: 'exercise' | 'food', query: string, locale: Locale): string[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (!english(locale) || fold(query).length < 2) return [];
  const map = kind === 'exercise' ? EXERCISES_EN : FOODS_EN;
  return Object.entries(map)
    .filter(([, en]) => words.every((w) => fold(en).includes(w)))
    .map(([es]) => es);
}
