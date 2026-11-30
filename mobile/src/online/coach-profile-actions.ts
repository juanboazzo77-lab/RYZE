/** En la app reemplaza a `src/features/coach-profile/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/coach-profile/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

export const saveCoachProfile = remoteAction<Actions['saveCoachProfile']>('coachProfile.save');
export const analyzePhysiqueAction = remoteAction<Actions['analyzePhysiqueAction']>('coachProfile.analyzePhysique');
