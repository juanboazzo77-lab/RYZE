/** En la app reemplaza a `src/features/technique/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/technique/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

// La corrección queda escrita en las notas de las rutinas: después de analizar hay que volver a bajar los datos.
export const analyzeTechniqueAction = remoteAction<Actions['analyzeTechniqueAction']>('technique.analyze', { changes: true });
export const techniqueStatusAction = remoteAction<Actions['techniqueStatusAction']>('technique.status');
