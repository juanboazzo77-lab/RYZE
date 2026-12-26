/**
 * En la app reemplaza a las acciones de la revisión semanal, amigos y plan de comidas (ver `online-plugin.ts`).
 */
import type * as checkin from '@/features/checkin/actions';
import type * as friends from '@/features/friends/actions';
import type * as mealPlan from '@/features/nutrition/meal-plan-actions';
import { remoteAction } from './remote';

const send = remoteAction<(raw: unknown) => Promise<{ ok?: boolean }>>('checkin.submit', { changes: true });

export const submitCheckin = (async (raw: unknown) => {
  const result = await send(raw);
  // En la web la página se vuelve a armar sola; acá hay que pedirla de nuevo para ver la revisión del coach.
  if (result.ok) window.dispatchEvent(new Event('forza:refresh'));
  return result;
}) as unknown as (typeof checkin)['submitCheckin'];

export const applyCheckinAdjustments = remoteAction<(typeof checkin)['applyCheckinAdjustments']>('checkin.apply', { changes: true });

export const redeemCodeAction = remoteAction<(typeof friends)['redeemCodeAction']>('friends.redeem', { changes: true });
export const removeFriendAction = remoteAction<(typeof friends)['removeFriendAction']>('friends.remove');

export const generateMealPlanAction = remoteAction<(typeof mealPlan)['generateMealPlanAction']>('mealPlan.generate', { changes: true });
export const addMealPlanToDay = remoteAction<(typeof mealPlan)['addMealPlanToDay']>('mealPlan.add', { changes: true });
