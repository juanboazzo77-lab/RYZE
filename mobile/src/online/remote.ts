import { APP_TEXT, currentAppLocale } from '../strings';
import { rpc, RpcError, serverChanged } from './rpc';

/** El mensaje para mostrar cuando un pedido al servidor no llegó o falló. */
export function failureText(e: unknown): string {
  const s = APP_TEXT[currentAppLocale()];
  const kind = e instanceof RpcError ? e.kind : 'server';
  return kind === 'offline' ? s.cannotConnect : kind === 'auth' ? s.sessionExpired : s.onlineFailed;
}

/**
 * El reemplazo de una función de servidor de la web que contesta `{ ok } | { error }`. Nunca rompe la pantalla: una
 * falla vuelve como las de la web, con un mensaje para mostrar.
 */
export function remoteAction<F>(
  action: string,
  /** `changes`: cambia datos que la app muestra en otras pantallas, así que después hay que volver a bajarlos. */
  { changes = false }: { changes?: boolean } = {},
): F {
  return (async (...args: unknown[]) => {
    try {
      const result = await rpc<{ ok?: boolean; error?: string } | null>(action, ...args);
      if (changes && !result?.error) serverChanged();
      return result ?? {};
    } catch (e) {
      return { error: failureText(e), ...(e instanceof RpcError && e.kind === 'offline' ? { connection: true } : {}) };
    }
  }) as unknown as F;
}
