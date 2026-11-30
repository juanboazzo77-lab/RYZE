import type { Dictionary } from '@/i18n';
import type { Locale } from '@/i18n/config';
import type { AppLink } from '@/lib/app-routes';

/** Lo que recibe cualquier pantalla a la que se llega por su dirección. */
export interface PageProps {
  t: Dictionary;
  locale: Locale;
  /** La dirección pedida, con lo que venga después del signo de pregunta. */
  link: AppLink;
  /** Las partes variables de la dirección (por ejemplo, el id de una rutina). */
  params: Record<string, string>;
}
