import { describe, expect, it } from 'vitest';
import type { LibraryExercise } from './data';
import { addExercise, newFreeDraft, searchLibrary, swapExercise, variantsOf } from './library';
import { completedWorkoutSchema, finishDraft } from './workout';

const ex = (n: number, name: string, primaryMuscle: string, equipment: string | null, type: 'STRENGTH' | 'CARDIO' = 'STRENGTH'): LibraryExercise => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name,
  type,
  primaryMuscle,
  equipment,
});
const library = [
  ex(1, 'Press de banca', 'CHEST', 'Barra'),
  ex(2, 'Press inclinado con mancuernas', 'CHEST', 'Mancuernas'),
  ex(3, 'Aperturas en polea', 'CHEST', 'Polea'),
  ex(4, 'Press de banca con pausa', 'CHEST', 'Barra'),
  ex(5, 'Sentadilla', 'QUADS', 'Barra'),
  ex(6, 'Cinta', 'OTHER', 'Máquina', 'CARDIO'),
  ex(7, 'Extensión de cuádriceps', 'QUADS', 'Máquina'),
];

let n = 100;
const newId = () => `00000000-0000-4000-8000-${String(n++).padStart(12, '0')}`;
const now = new Date('2026-11-25T12:00:00.000Z');

describe('buscar en la biblioteca guardada', () => {
  it('no distingue acentos ni mayúsculas', () => {
    expect(searchLibrary(library, 'extension de CUADRICEPS').map((e) => e.name)).toEqual(['Extensión de cuádriceps']);
  });

  it('muestra primero los que empiezan como lo escrito y filtra por músculo', () => {
    expect(searchLibrary(library, 'press')[0]!.name).toBe('Press de banca');
    expect(searchLibrary(library, '', 'QUADS').map((e) => e.name)).toEqual(['Extensión de cuádriceps', 'Sentadilla']);
  });
});

describe('variantes', () => {
  it('propone el mismo músculo, primero con otro equipo, sin repetir los que ya están', () => {
    const names = variantsOf(library, library[0]!.id, [library[2]!.id]).map((e) => e.name);
    expect(names).toEqual(['Press inclinado con mancuernas', 'Press de banca con pausa']);
  });

  it('no inventa nada si el ejercicio no está guardado', () => {
    expect(variantsOf(library, 'otro')).toEqual([]);
  });
});

describe('entrenar con la biblioteca', () => {
  it('un entrenamiento libre con ejercicios sumados se puede subir tal cual', () => {
    let draft = newFreeDraft('Entrenamiento libre', newId, now);
    draft = addExercise(draft, library[0]!, newId);
    draft = addExercise(draft, library[5]!, newId);
    expect(draft.exercises.map((e) => e.sets.length)).toEqual([3, 1]);
    expect(draft.exercises[1]!.targetDurationSec).toBe(1800);
    expect(completedWorkoutSchema.safeParse(finishDraft(draft, 7, now)).success).toBe(true);
  });

  it('cambiar por una variante conserva las series, y no cambia fuerza por cardio', () => {
    const start = addExercise(newFreeDraft('x', newId, now), library[0]!, newId);
    const id = start.exercises[0]!.id;
    const swapped = swapExercise(start, id, library[1]!);
    expect(swapped.exercises[0]).toMatchObject({ name: 'Press inclinado con mancuernas', sets: start.exercises[0]!.sets });
    expect(swapExercise(start, id, library[5]!).exercises[0]!.name).toBe('Press de banca');
  });
});
