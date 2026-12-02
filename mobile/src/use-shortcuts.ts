import { useEffect, useRef } from 'react';
import { bridgeAvailable, WidgetBridge } from '@/features/widgets/native';

/** A dónde puede mandar un control del teléfono (Centro de control o pantalla de bloqueo, iOS 18). */
export type Shortcut = 'scan' | 'photo' | 'weight';

const NAMES: readonly string[] = ['scan', 'photo', 'weight'];
/** Cuándo mirar después de abrirse: el control anota el destino casi a la vez que la app se abre. */
const CHECK_AT_MS = [0, 400, 1200, 2500];

/**
 * Cuando un control del teléfono abre la app, deja anotado a dónde ir. Acá se lee (una sola vez) al abrirse y cada vez
 * que la app vuelve al frente, y se le pasa a `run`. Mientras `ready` sea falso (sin datos, entrenando, etc.) no se mira,
 * y el pedido vence solo a los pocos segundos.
 */
export function useShortcuts(ready: boolean, run: (shortcut: Shortcut) => void) {
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    if (!ready) return;
    let timers: number[] = [];
    let alive = true;
    const go = (name: string) => {
      if (alive && NAMES.includes(name)) runRef.current(name as Shortcut);
    };
    // También se puede pedir desde adentro de la app, como los otros enlaces (forza:link, forza:back...).
    const onEvent = (e: Event) => go(String((e as CustomEvent<string>).detail));
    window.addEventListener('forza:shortcut', onEvent);
    const stop = () => {
      alive = false;
      window.removeEventListener('forza:shortcut', onEvent);
    };
    if (!bridgeAvailable()) return stop;
    const take = () => {
      // Las versiones del teléfono sin esta función rechazan el pedido: se ignora.
      WidgetBridge.takeShortcut()
        .then(({ name }) => go(name))
        .catch(() => undefined);
    };
    const check = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = CHECK_AT_MS.map((ms) => window.setTimeout(take, ms));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      timers.forEach((id) => window.clearTimeout(id));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready]);
}
