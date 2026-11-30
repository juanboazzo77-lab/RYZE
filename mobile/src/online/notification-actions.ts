/**
 * En la app reemplaza a las acciones de avisos: `actions.ts`, `reminder-actions.ts` y `device-token-actions.ts` de
 * `src/features/notifications` (ver `online-plugin.ts`).
 */
import type * as prefs from '@/features/notifications/actions';
import type * as reminders from '@/features/notifications/reminder-actions';
import type * as tokens from '@/features/notifications/device-token-actions';
import { remoteAction } from './remote';
import { rpc } from './rpc';

export const setNotificationPref = remoteAction<(typeof prefs)['setNotificationPref']>('notifications.set');

/**
 * A diferencia de las demás, si falla tiene que fallar: los avisos ya programados en el teléfono se quedan como estaban
 * en vez de reemplazarse por nada.
 */
export const getReminderPlan: (typeof reminders)['getReminderPlan'] = () => rpc('notifications.reminderPlan');

export const saveDeviceToken = remoteAction<(typeof tokens)['saveDeviceToken']>('notifications.saveToken');
