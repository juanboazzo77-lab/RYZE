import { describe, expect, it } from 'vitest';
import { appendNote, techniqueNoteText } from './note';
import type { TechniqueReport } from './schema';

const report = (p: Partial<TechniqueReport> = {}): TechniqueReport => ({
  matchesExercise: true,
  visibility: 'CLEAR',
  level: 'MINOR',
  summary: 'Buena profundidad.',
  strengths: [],
  fixes: [
    { problem: 'Rodillas hacia adentro', why: '', how: 'Empujá las rodillas hacia afuera.' },
    { problem: 'Talones despegados', why: '', how: 'Apoyá todo el pie.' },
    { problem: 'Tercero', why: '', how: 'No entra.' },
  ],
  safety: '',
  nextFocus: 'Rodillas afuera al subir.',
  filmingTips: '',
  ...p,
});

describe('nota de técnica en el ejercicio', () => {
  it('lleva lo más importante, con el nombre en su idioma', () => {
    const t = techniqueNoteText(report(), 'ES');
    expect(t).toBe('Técnica: Empujá las rodillas hacia afuera. · Apoyá todo el pie. · Rodillas afuera al subir.');
    expect(techniqueNoteText(report(), 'DE').startsWith('Technik: ')).toBe(true);
  });

  it('si la técnica es buena y no hay correcciones, usa el foco o el resumen', () => {
    expect(techniqueNoteText(report({ fixes: [] }), 'EN')).toBe('Technique: Rodillas afuera al subir.');
    expect(techniqueNoteText(report({ fixes: [], nextFocus: '' }), 'ES')).toBe('Técnica: Buena profundidad.');
  });

  it('es corta', () => {
    const long = 'x'.repeat(400);
    expect(techniqueNoteText(report({ fixes: [{ problem: long, why: '', how: long }] }), 'ES').length).toBeLessThan(280);
  });

  it('se suma a lo que ya había escrito, sin repetirse', () => {
    expect(appendNote(null, 'Técnica: A')).toBe('Técnica: A');
    expect(appendNote('Pausa abajo', 'Técnica: A')).toBe('Pausa abajo\nTécnica: A');
    expect(appendNote('Pausa abajo\nTécnica: A', 'Técnica: A')).toBe('Pausa abajo\nTécnica: A');
  });
});
