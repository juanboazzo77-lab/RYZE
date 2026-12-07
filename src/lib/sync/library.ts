/**
 * La biblioteca de ejercicios guardada en el teléfono: buscar, sumar un ejercicio al entrenamiento y cambiarlo por una
 * variante, todo sin señal. Sigue las mismas reglas que la web.
 */
import type { LibraryExercise } from './data';
import type { Draft, DraftExercise } from './workout';

/** Los mismos valores con los que la web suma un ejercicio (`src/features/training/actions.ts`). */
const DEFAULT_SETS = 3;
const DEFAULT_CARDIO_SECONDS = 1800;
const DEFAULT_REST_SECONDS = 90;
const MAX_VARIANTS = 14;
/** Tope de ejercicios de un entrenamiento (el mismo del formato que se sube). */
const MAX_EXERCISES = 40;

/** Para comparar sin que importen mayúsculas ni acentos. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Primero los que empiezan como lo escrito; después, alfabético. */
export function searchLibrary(
  library: LibraryExercise[],
  query: string,
  muscle?: string,
  /** Cómo se ve el nombre en el idioma de la app: también se busca por ahí. */
  shown: (name: string) => string = (name) => name,
): LibraryExercise[] {
  const q = plain(query);
  const both = (name: string) => [plain(name), plain(shown(name))];
  const found = library.filter((e) => (!muscle || e.primaryMuscle === muscle) && (q.length < 2 || both(e.name).some((n) => n.includes(q))));
  return found.sort((a, b) => {
    if (q.length >= 2) {
      const starts = Number(both(b.name).some((n) => n.startsWith(q))) - Number(both(a.name).some((n) => n.startsWith(q)));
      if (starts !== 0) return starts;
    }
    return shown(a.name).localeCompare(shown(b.name), 'es');
  });
}

/** Cuántas palabras comparten dos nombres. */
const sharedWords = (a: string, b: string) => {
  const words = new Set(plain(a).split(/\s+/).filter((w) => w.length > 2));
  return plain(b).split(/\s+/).filter((w) => words.has(w)).length;
};

/**
 * Para cuando la máquina está ocupada: mismo músculo y tipo; primero los que usan otro equipo y, entre ellos, los de
 * nombre parecido.
 */
export function variantsOf(library: LibraryExercise[], exerciseId: string, exclude: string[] = []): LibraryExercise[] {
  const current = library.find((e) => e.id === exerciseId);
  if (!current) return [];
  const skip = new Set([exerciseId, ...exclude]);
  return library
    .filter((e) => !skip.has(e.id) && e.primaryMuscle === current.primaryMuscle && e.type === current.type)
    .sort(
      (a, b) =>
        Number(b.equipment !== current.equipment) - Number(a.equipment !== current.equipment) ||
        sharedWords(current.name, b.name) - sharedWords(current.name, a.name) ||
        a.name.localeCompare(b.name, 'es'),
    )
    .slice(0, MAX_VARIANTS);
}

/** Suma un ejercicio al final del entrenamiento, con las series vacías. */
export function addExercise(draft: Draft, exercise: LibraryExercise, newId: () => string): Draft {
  if (draft.exercises.length >= MAX_EXERCISES) return draft;
  const cardio = exercise.type === 'CARDIO';
  const added: DraftExercise = {
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    type: exercise.type,
    primaryMuscle: exercise.primaryMuscle,
    targetRepsMin: cardio ? null : 8,
    targetRepsMax: cardio ? null : 12,
    targetRir: null,
    restSeconds: cardio ? null : DEFAULT_REST_SECONDS,
    targetDurationSec: cardio ? DEFAULT_CARDIO_SECONDS : null,
    targetDistanceMeters: null,
    notes: null,
    sets: Array.from({ length: cardio ? 1 : DEFAULT_SETS }, (_, i) => ({
      id: newId(),
      setNumber: i + 1,
      weightKg: null,
      reps: null,
      durationSeconds: null,
      distanceMeters: null,
      rir: null,
      isWarmup: false,
      isCompleted: false,
    })),
  };
  return { ...draft, exercises: [...draft.exercises, added] };
}

/** Cambia un ejercicio por otro del mismo tipo sin perder las series (fuerza y cardio no se mezclan). */
export function swapExercise(draft: Draft, exId: string, next: LibraryExercise): Draft {
  return {
    ...draft,
    exercises: draft.exercises.map((e) =>
      e.id === exId && e.type === next.type
        ? { ...e, exerciseId: next.id, name: next.name, primaryMuscle: next.primaryMuscle }
        : e,
    ),
  };
}

/** Un entrenamiento libre: arranca sin ejercicios y no pertenece a ningún día de la rutina. */
export const newFreeDraft = (name: string, newId: () => string, now: Date): Draft => ({
  workoutId: newId(),
  planDayId: null,
  name,
  startedAt: now.toISOString(),
  exercises: [],
});
