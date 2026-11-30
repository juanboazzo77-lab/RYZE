/**
 * En la app reemplaza a `src/features/billing/actions.ts` (ver `online-plugin.ts`). Dentro de la app sólo existen las
 * compras de Apple y Google: lo de pagar por la web no está, a propósito.
 */
import type * as web from '@/features/billing/actions';
import { remoteAction } from './remote';

const sync = remoteAction<() => Promise<{ ok?: boolean; error?: string }>>('billing.sync', { changes: true });

/** Después de comprar o restaurar: que el servidor vea el plan nuevo y la pantalla lo muestre. */
export const syncMyEntitlementAction: (typeof web)['syncMyEntitlementAction'] = async () => {
  const result = await sync();
  // Si no llega, la tienda igual le avisa al servidor y se ve en la próxima carga.
  if (!result.error) window.dispatchEvent(new Event('forza:refresh'));
};

export const createCheckoutAction: (typeof web)['createCheckoutAction'] = async () => ({ error: 'STORE_ONLY' });
export const createBillingPortalAction: (typeof web)['createBillingPortalAction'] = async () => ({ error: 'STORE_ONLY' });
