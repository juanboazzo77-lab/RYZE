/**
 * En la app reemplaza a `src/features/training/actions.ts` (ver `online-plugin.ts`). Entrenar no pasa por acá: eso
 * funciona sin señal. Buscar ejercicios se contesta con la biblioteca guardada; lo demás necesita internet.
 */
import { toast } from 'sonner';
import type * as web from '@/features/training/actions';
import { normalizeLocale } from '@/i18n/config';
import { exerciseName } from '@/lib/content-i18n';
import { searchLibrary } from '@/lib/sync/library';
import { exerciseLibrary, rememberCreated } from './exercise-library';
import { remoteAction } from './remote';

type Actions = typeof web;
type Reply = { ok?: boolean; error?: string; data?: { id: string } };

/**
 * Un cambio en la rutina: después hay que volver a bajar los datos (la semana de entrenamiento sale de ahí) y volver a
 * armar la pantalla abierta, que en la web se rearma sola.
 */
const edit = <N extends keyof Actions>(name: N) => {
  const send = remoteAction<(...args: unknown[]) => Promise<Reply>>(`training.${name}`, { changes: true });
  return (async (...args: unknown[]) => {
    const result = await send(...args);
    if (!result.error) window.dispatchEvent(new Event('forza:refresh'));
    return result;
  }) as unknown as Actions[N];
};

export const shiftPlanWeekdays = edit('shiftPlanWeekdays');
export const updatePlan = edit('updatePlan');
export const addPlanDay = edit('addPlanDay');
export const updatePlanDay = edit('updatePlanDay');
export const deletePlanDay = edit('deletePlanDay');
export const addPlanExercise = edit('addPlanExercise');
export const updatePlanExercise = edit('updatePlanExercise');
export const deletePlanExercise = edit('deletePlanExercise');
export const reorderPlanExercises = edit('reorderPlanExercises');

const sendCreatePlan = remoteAction<(raw: unknown) => Promise<Reply>>('training.createPlan', { changes: true });

/** La de la web redirige a la rutina nueva: acá se abre desde la app. */
export const createPlan = (async (raw: unknown) => {
  const result = await sendCreatePlan(raw);
  if (!result.data) return { error: result.error ?? 'FAIL' };
  window.dispatchEvent(new CustomEvent('forza:link', { detail: `/training/plans/${result.data.id}` }));
  return undefined;
}) as unknown as Actions['createPlan'];

const sendDeletePlan = remoteAction<(raw: unknown) => Promise<Reply>>('training.deletePlan', { changes: true });

export const deletePlan = (async (raw: unknown) => {
  const result = await sendDeletePlan(raw);
  if (result.error) {
    // La fila no muestra la respuesta: sin este aviso, sin señal parecería que el botón no hace nada.
    toast.error(result.error);
    return { error: result.error };
  }
  window.dispatchEvent(new Event('forza:refresh'));
  window.dispatchEvent(new CustomEvent('forza:replace', { detail: '/training' }));
  return undefined;
}) as unknown as Actions['deletePlan'];

export const searchExercisesAction: Actions['searchExercisesAction'] = async (query, muscle, locale) =>
  searchLibrary(exerciseLibrary(), query, muscle, (name) => exerciseName(name, normalizeLocale(locale))).map((e) => ({
    id: e.id,
    name: e.name,
    primaryMuscle: e.primaryMuscle as NonNullable<typeof muscle>,
    equipment: e.equipment,
    isCustom: false,
  }));

const sendCreateExercise = remoteAction<(raw: unknown) => Promise<Reply>>('training.createExercise', { changes: true });

/** Crear un ejercicio nuevo necesita internet; queda a mano enseguida. */
export const createExercise = (async (raw: { name: string; type: 'STRENGTH' | 'CARDIO'; primaryMuscle: string; equipment?: string }) => {
  const result = await sendCreateExercise(raw);
  if (result.ok && result.data) {
    rememberCreated({ id: result.data.id, name: raw.name, type: raw.type, primaryMuscle: raw.primaryMuscle, equipment: raw.equipment ?? null });
  }
  return result;
}) as unknown as Actions['createExercise'];
