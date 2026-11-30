/**
 * En la app reemplaza a `src/features/training/actions.ts` (ver `online-plugin.ts`). Entrenar no pasa por acá: eso
 * funciona sin señal. Acá va sólo lo que necesita internet.
 */
import type * as web from '@/features/training/actions';
import { remoteAction } from './remote';

export const shiftPlanWeekdays = remoteAction<(typeof web)['shiftPlanWeekdays']>('training.shiftDays', { changes: true });
