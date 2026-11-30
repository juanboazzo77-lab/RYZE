import { useCallback, useEffect, useState } from 'react';
import type { HomeExtras } from '@/server/mobile/home-extras';
import { useOnline } from './platform/use-online';
import { rpc, uploadPending } from './online/rpc';

const keyOf = (userId: string) => `forza.home.${userId}`;

function saved(userId: string): HomeExtras | null {
  try {
    const raw = localStorage.getItem(keyOf(userId));
    return raw ? (JSON.parse(raw) as HomeExtras) : null;
  } catch {
    return null;
  }
}

/** Al cerrar sesión no queda nada de la cuenta. */
export function forgetHomeExtras(userId: string) {
  try {
    localStorage.removeItem(keyOf(userId));
  } catch {
    /* sin almacenamiento no hay nada que borrar */
  }
  const root = document.documentElement;
  for (const key of ['--primary', '--primary-foreground', '--ring', '--accent', '--accent-foreground']) root.style.removeProperty(key);
}

/**
 * Lo del inicio que viene del servidor. Muestra al instante lo último guardado y, si hay señal, lo actualiza. Si no se
 * puede, el inicio se ve igual: no avisa ni molesta.
 */
export function useHomeExtras(userId: string): HomeExtras | null {
  const online = useOnline();
  const [extras, setExtras] = useState<HomeExtras | null>(() => saved(userId));

  const load = useCallback(async () => {
    try {
      await uploadPending();
      const next = await rpc<HomeExtras>('home.extras');
      setExtras(next);
      localStorage.setItem(keyOf(userId), JSON.stringify(next));
    } catch {
      /* queda lo guardado */
    }
  }, [userId]);

  useEffect(() => {
    if (online) void load();
  }, [online, load]);

  return extras;
}
