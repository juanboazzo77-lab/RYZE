/**
 * Las direcciones de la web, entendidas por la app. Las pantallas compartidas enlazan con las mismas direcciones que en
 * la web ("/coach/memory", "/training/plans/<id>"); la app decide qué mostrar.
 */

export interface AppLink {
  path: string;
  query: Record<string, string>;
}

/** Sólo direcciones propias ("/algo"): un enlace a otro sitio no es una pantalla de la app. */
export function parseLink(href: string): AppLink | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const [beforeHash = ''] = href.split('#');
  const [rawPath = '', rawQuery = ''] = beforeHash.split('?');
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  return { path, query: Object.fromEntries(new URLSearchParams(rawQuery)) };
}

/** Compara una dirección con un patrón como "/training/plans/:planId". Devuelve las partes variables, o `null`. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const expected = pattern.split('/');
  const actual = path.split('/');
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < expected.length; i++) {
    const want = expected[i]!;
    const got = actual[i]!;
    if (want.startsWith(':')) {
      // Un identificador: nunca algo que pueda cambiar de pantalla o de servidor.
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(got)) return null;
      params[want.slice(1)] = got;
    } else if (want !== got) {
      return null;
    }
  }
  return params;
}
