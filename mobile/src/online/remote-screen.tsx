import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { WifiOff } from 'lucide-react';
import { useOnline } from '../platform/use-online';
import { useText } from '../strings';
import { Button, Card } from '../ui';
import { rpc, uploadPending } from './rpc';

/**
 * Una pantalla que necesita internet. Pide al servidor los mismos datos que arma la página de la web y se los pasa a las
 * mismas piezas. Sin señal lo dice; si ya había cargado, queda a la vista.
 */
export function RemoteScreen<T>({
  action,
  args,
  offlineText,
  children,
}: {
  action: string;
  /** Un aviso propio para cuando no hay señal. */
  offlineText?: string;
  /** Datos del pedido (por ejemplo, de qué día). Si cambian, se vuelve a pedir. */
  args?: unknown;
  children: (data: T, reload: () => void) => ReactNode;
}) {
  const s = useText();
  const online = useOnline();
  const [state, setState] = useState<{ key: string; data: T } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = `${action}:${JSON.stringify(args ?? null)}`;
  /** Para ignorar la respuesta de un pedido anterior que llega tarde. */
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    setFailed(false);
    try {
      // Primero sube lo anotado sin señal, así el servidor responde con eso incluido.
      await uploadPending();
      const parsed = JSON.parse(key.slice(action.length + 1)) as unknown;
      const data = await rpc<T>(action, ...(parsed === null ? [] : [parsed]));
      if (request.current === mine) setState({ key, data });
    } catch {
      if (request.current === mine) setFailed(true);
    }
  }, [action, key]);

  const loaded = state?.key === key;
  // Se carga al entrar, y cuando vuelve la señal si todavía faltaba.
  useEffect(() => {
    if (online && !loaded) void load();
  }, [online, loaded, load]);

  useEffect(() => {
    const refresh = () => void load();
    window.addEventListener('forza:refresh', refresh);
    return () => window.removeEventListener('forza:refresh', refresh);
  }, [load]);

  return (
    <>
      {!online ? (
        <Card className="flex items-start gap-3 text-sm">
          <WifiOff className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <p>{offlineText ?? (loaded ? s.offlineStale : s.needsInternet)}</p>
        </Card>
      ) : null}
      {loaded ? (
        children(state.data, () => void load())
      ) : !online ? null : failed ? (
        <Card className="space-y-3 text-sm">
          <p>{s.onlineFailed}</p>
          <Button variant="outline" onClick={() => void load()}>{s.tryAgain}</Button>
        </Card>
      ) : (
        <Card className="text-sm text-muted-foreground">{s.onlineLoading}</Card>
      )}
    </>
  );
}
