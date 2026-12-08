import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLUMNS, dayName, equipmentName, exerciseName, foodName, servingName, storedNamesMatching } from '.';
import { EXERCISES_EN } from './exercises-en';
import { EXERCISES_MORE } from './exercises-more';
import { FOODS_EN } from './foods-en';
import { FOODS_MORE } from './foods-more';

const names = (src: string) => [...src.matchAll(/name:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]!);

describe('nombres de la biblioteca en inglés', () => {
  it('no falta ningún ejercicio', () => {
    const all = names(readFileSync('prisma/exercise-library.ts', 'utf8'));
    expect(all.length).toBeGreaterThan(150);
    expect(all.filter((n) => !EXERCISES_EN[n])).toEqual([]);
  });

  it('no falta ningún alimento', () => {
    const seed = readFileSync('prisma/seed.ts', 'utf8');
    const all = names(seed.slice(seed.indexOf('const FOODS'), seed.indexOf('async function')));
    expect(all.length).toBeGreaterThan(250);
    expect(all.filter((n) => !FOODS_EN[n])).toEqual([]);
  });

  it('en español quedan igual; en inglés se traducen, y lo que no es de la biblioteca no se toca', () => {
    expect(exerciseName('Press de banca', 'es')).toBe('Press de banca');
    expect(exerciseName('press de banca', 'en')).toBe('Bench press');
    expect(foodName('Pechuga de pollo (cocida)', 'en')).toBe('Chicken breast (cooked)');
    expect(foodName('Alfajor de la abuela', 'en')).toBe('Alfajor de la abuela');
    expect(servingName('1 unidad', 'en')).toBe('1 unit');
    expect(servingName('g', 'en')).toBe('g');
  });

  it('se puede buscar en inglés', () => {
    expect(storedNamesMatching('food', 'chicken breast', 'en')).toContain('Pechuga de pollo (cocida)');
    expect(storedNamesMatching('exercise', 'squat', 'en')).toContain('Sentadilla');
    expect(storedNamesMatching('food', 'chicken', 'es')).toEqual([]);
  });
});

describe('nombres de días en inglés', () => {
  it.each([
    ['Día 1 · Pecho y tríceps', 'Day 1 · Chest & triceps'],
    ['Lunes - Empuje', 'Monday - Push'],
    ['Espalda / Bíceps', 'Back / Biceps'],
    ['Tren superior (fuerza)', 'Upper body (strength)'],
    ['Cuerpo completo A', 'Full body A'],
    ['Pierna pesada', 'Heavy legs'],
    ['Día de pierna', 'Leg day'],
    ['Piernas y Glúteos', 'Legs & Glutes'],
  ])('%s', (es, en) => expect(dayName(es, 'en')).toBe(en));

  it('si algo no se reconoce, queda como está', () => {
    expect(dayName('Pecho con Juan', 'en')).toBe('Pecho con Juan');
    expect(dayName('Mi rutina favorita', 'en')).toBe('Mi rutina favorita');
    expect(dayName('Día 1 · Pecho', 'es')).toBe('Día 1 · Pecho');
  });
});

describe('portugués, francés, italiano y alemán', () => {
  it.each([
    ['ejercicios', EXERCISES_MORE, EXERCISES_EN],
    ['alimentos', FOODS_MORE, FOODS_EN],
  ])('%s: las mismas entradas que en inglés, con las cuatro traducciones', (_what, more, english) => {
    const rows = more.trim().split('\n').map((l) => l.split('|'));
    expect(rows.filter((r) => r.length !== COLUMNS.length + 1 || r.some((c) => !c.trim()))).toEqual([]);
    expect(rows.map((r) => r[0]).sort()).toEqual(Object.keys(english).sort());
  });

  it('se muestran y se buscan en cada idioma', () => {
    expect(exerciseName('Sentadilla', 'de')).toBe('Kniebeuge');
    expect(foodName('Manzana', 'pt')).toBe('Maçã');
    expect(equipmentName('Mancuernas', 'it')).toBe('Manubri');
    expect(servingName('1 unidad', 'fr')).toBe('1 unité');
    expect(storedNamesMatching('food', 'hähnchenbrust', 'de')).toContain('Pechuga de pollo (cocida)');
  });

  it.each([
    ['pt', 'Dia 1 · Peito e tríceps'],
    ['fr', 'Jour 1 · Pectoraux et triceps'],
    ['it', 'Giorno 1 · Petto e tricipiti'],
    ['de', 'Tag 1 · Brust & Trizeps'],
  ] as const)('día en %s', (lang, shown) => expect(dayName('Día 1 · Pecho y tríceps', lang)).toBe(shown));

  it('adjetivos: concuerdan con "piernas"; con otra cosa no se arriesga', () => {
    expect(dayName('Pierna pesada', 'fr')).toBe('Jambes lourdes');
    expect(dayName('Pierna pesada', 'de')).toBe('Beine schwer');
    expect(dayName('Pecho pesado', 'it')).toBe('Pecho pesado');
    expect(dayName('Día de pierna', 'de')).toBe('Bein-Tag');
  });
});
