import { describe, expect, it } from 'vitest';
import { matchPath, parseLink } from './app-routes';

describe('direcciones de la web dentro de la app', () => {
  it('separa la dirección de lo que viene después del signo de pregunta', () => {
    expect(parseLink('/coach/new-plan?auto=1')).toEqual({ path: '/coach/new-plan', query: { auto: '1' } });
    expect(parseLink('/progress/')).toEqual({ path: '/progress', query: {} });
    expect(parseLink('/settings#cuenta')).toEqual({ path: '/settings', query: {} });
  });

  it('no toma como pantalla un enlace a otro sitio', () => {
    expect(parseLink('https://ejemplo.com/coach')).toBeNull();
    expect(parseLink('//ejemplo.com/coach')).toBeNull();
    expect(parseLink('mailto:alguien@ejemplo.com')).toBeNull();
    expect(parseLink('coach')).toBeNull();
  });

  it('reconoce las partes variables', () => {
    expect(matchPath('/coach/memory', '/coach/memory')).toEqual({});
    expect(matchPath('/training/plans/:planId', '/training/plans/abc-123')).toEqual({ planId: 'abc-123' });
    expect(matchPath('/training/plans/:planId', '/training/plans')).toBeNull();
    expect(matchPath('/training/plans/:planId', '/training/history/abc')).toBeNull();
  });

  it('rechaza una parte variable que no sea un identificador', () => {
    expect(matchPath('/training/plans/:planId', '/training/plans/..')).toBeNull();
    expect(matchPath('/training/plans/:planId', '/training/plans/a%2Fb')).toBeNull();
  });
});
