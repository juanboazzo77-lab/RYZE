/** En la app reemplaza a `src/features/settings/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/settings/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

export const updateProfile = remoteAction<Actions['updateProfile']>('settings.updateProfile', { changes: true });
export const updateAppearance = remoteAction<Actions['updateAppearance']>('settings.updateAppearance', { changes: true });
export const updateGoalAndTargets = remoteAction<Actions['updateGoalAndTargets']>('settings.updateGoal', { changes: true });
