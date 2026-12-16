/**
 * En la app, este archivo reemplaza a `src/features/coach/actions.ts` al armarla (ver `online-plugin.ts`): mismos nombres
 * y mismas respuestas, pero pidiéndoselo al servidor. Así las pantallas del coach son las mismas que las de la web.
 */
import type * as web from '@/features/coach/actions';
import { remoteAction } from './remote';

type Actions = typeof web;
type Name = Exclude<keyof Actions, never>;

/** `changes`: lo que cambió el coach (rutina, comidas) tiene que verse en el resto de la app. */
const remote = <N extends Name>(name: N, changes = false) => remoteAction<Actions[N]>(`coach.${name}`, { changes });

export const sendCoachMessage = remote('sendCoachMessage', true);
export const applyCoachEdit = remote('applyCoachEdit', true);
export const undoCoachEdit = remote('undoCoachEdit', true);
export const setCoachAutoApply = remote('setCoachAutoApply');
export const addCoachExerciseToPlan = remote('addCoachExerciseToPlan', true);
export const addCoachFoodToToday = remote('addCoachFoodToToday', true);
export const archiveCoachConversation = remote('archiveCoachConversation');
export const loadCoachConversation = remote('loadCoachConversation');
export const reopenCoachConversation = remote('reopenCoachConversation');
export const generatePlan = remote('generatePlan');
export const acceptGeneratedPlan = remote('acceptGeneratedPlan', true);
export const discardGeneratedPlan = remote('discardGeneratedPlan');
export const latestPlanDraftAction = remote('latestPlanDraftAction');
export const resolveExerciseMuscles = remote('resolveExerciseMuscles');
