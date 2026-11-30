import type { Dictionary } from '@/i18n';
import type { Locale } from '@/i18n/config';
import type { AppLink } from '@/lib/app-routes';
import type { AppData } from '@/lib/sync/data';

/** Lo que recibe cualquier pantalla a la que se llega por su dirección. */
export interface PageProps {
  t: Dictionary;
  locale: Locale;
  /** Lo guardado en el teléfono (`null` hasta que se baja la primera vez). */
  data: AppData | null;
  /** La dirección pedida, con lo que venga después del signo de pregunta. */
  link: AppLink;
  /** Las partes variables de la dirección (por ejemplo, el id de una rutina). */
  params: Record<string, string>;
}
