/**
 * En la app reemplaza a `next/navigation` dentro de las pantallas compartidas con la web. No cambia de dirección: avisa
 * qué se quiso hacer y la app lo resuelve (ver `Main.tsx`).
 */
const emit = (name: string, detail?: string) => window.dispatchEvent(new CustomEvent(name, { detail }));

const router = {
  push: (href: string) => emit('forza:link', href),
  replace: (href: string) => emit('forza:replace', href),
  refresh: () => emit('forza:refresh'),
  back: () => emit('forza:back'),
  forward: () => {},
  prefetch: () => {},
};

export const useRouter = () => router;

/** La dirección de la pantalla abierta. */
let current = { path: '/dashboard', query: {} as Record<string, string> };
export function setCurrentLink(next: typeof current) {
  current = next;
}

export const usePathname = () => current.path;
export const useSearchParams = () => new URLSearchParams(current.query);

export function redirect(href: string): never {
  emit('forza:replace', href);
  throw new Error('REDIRECT');
}
export function notFound(): never {
  throw new Error('NOT_FOUND');
}
