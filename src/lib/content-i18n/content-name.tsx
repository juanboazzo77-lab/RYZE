'use client';

import { useContentNames } from './use-content-names';

/** Un nombre de la biblioteca o de un día en el idioma de la app. Sirve también dentro de pantallas del servidor. */
export function ContentName({ kind, name }: { kind: 'exercise' | 'food' | 'day'; name: string }) {
  const names = useContentNames();
  return <>{names[kind](name)}</>;
}
