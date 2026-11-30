/** En la app reemplaza a `src/features/widgets/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/widgets/actions';
import { rpc } from './rpc';

/** Si falla tiene que fallar: los widgets se quedan con lo último que recibieron. */
export const getWidgetSnapshot: (typeof web)['getWidgetSnapshot'] = () => rpc('widgets.snapshot');
