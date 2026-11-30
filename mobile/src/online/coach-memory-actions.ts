/** En la app reemplaza a `src/features/coach-memory/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/coach-memory/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

export const addCoachMemory = remoteAction<Actions['addCoachMemory']>('memory.add');
export const deleteCoachMemory = remoteAction<Actions['deleteCoachMemory']>('memory.delete');
export const clearCoachMemories = remoteAction<Actions['clearCoachMemories']>('memory.clear');
