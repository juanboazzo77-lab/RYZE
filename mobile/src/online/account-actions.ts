/** En la app reemplaza a `src/features/account/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/account/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

export const exportUserData = remoteAction<Actions['exportUserData']>('account.export');

const sendDelete = remoteAction<() => Promise<{ ok?: boolean; error?: string }>>('account.delete');

export const deleteAccount = (async () => {
  const result = await sendDelete();
  // La app borra lo guardado en el teléfono y vuelve al inicio (ver `Main.tsx`).
  if (result.ok) window.dispatchEvent(new Event('forza:account-deleted'));
  return result.ok ? undefined : { error: result.error ?? 'FAIL' };
}) as unknown as Actions['deleteAccount'];
