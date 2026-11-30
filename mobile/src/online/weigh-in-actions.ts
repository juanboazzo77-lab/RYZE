/**
 * En la app reemplaza a `src/features/progress/actions.ts` (ver `online-plugin.ts`). Las pantallas compartidas sólo
 * usan de ahí el estado del aviso de la mañana: anotar y borrar pesos pasa por la sincronización.
 */
import type * as web from '@/features/progress/actions';
import { rpc } from './rpc';

const ENABLED_KEY = 'forza.weighin.enabled';

/** Si ya hay un peso de hoy guardado en el teléfono (aunque todavía no haya subido). */
let weighedOnPhone = false;
export function setWeighedToday(value: boolean) {
  weighedOnPhone = value;
}

function lastEnabled(): boolean | null {
  try {
    const raw = localStorage.getItem(ENABLED_KEY);
    return raw === null ? null : raw === '1';
  } catch {
    return null;
  }
}

/**
 * Sin señal usa el último valor del interruptor y el peso guardado en el teléfono: así, quien se pesa sin conexión no
 * recibe igual el recordatorio. Si nunca se pudo saber, falla y los avisos quedan como estaban.
 */
export const getWeighInStatus: (typeof web)['getWeighInStatus'] = async () => {
  try {
    const status = await rpc<{ weighedToday: boolean; enabled: boolean }>('notifications.weighIn');
    try {
      localStorage.setItem(ENABLED_KEY, status.enabled ? '1' : '0');
    } catch {
      /* sin almacenamiento sólo se pierde la copia */
    }
    return { enabled: status.enabled, weighedToday: status.weighedToday || weighedOnPhone };
  } catch (e) {
    const enabled = lastEnabled();
    if (enabled === null) throw e;
    return { enabled, weighedToday: weighedOnPhone };
  }
};
