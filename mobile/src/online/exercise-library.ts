/**
 * La biblioteca guardada en el teléfono, para el buscador de ejercicios que comparte pantalla con la web: lo que ahí
 * pide al servidor, acá lo contesta con lo guardado (sin señal).
 */
import type { LibraryExercise } from '@/lib/sync/data';

let library: LibraryExercise[] = [];
/** Los creados recién, hasta que llegan en la próxima descarga. */
const created = new Map<string, LibraryExercise>();

export function setExerciseLibrary(next: LibraryExercise[]) {
  library = next;
  for (const e of next) created.delete(e.id);
}

export const rememberCreated = (exercise: LibraryExercise) => created.set(exercise.id, exercise);

export const exerciseLibrary = (): LibraryExercise[] => [...library, ...created.values()];

export const findExercise = (id: string) => exerciseLibrary().find((e) => e.id === id) ?? null;
