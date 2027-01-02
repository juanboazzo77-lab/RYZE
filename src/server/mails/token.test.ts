import { describe, expect, it } from 'vitest';
import { unsubscribeUrl, verifyUnsubscribe } from './token';

const secret = 'secreto-de-prueba';
const id = '11111111-1111-4111-8111-111111111111';

describe('link de baja', () => {
  it('se puede verificar el link que arma', () => {
    const url = new URL(unsubscribeUrl(id, secret));
    expect(url.origin + url.pathname).toBe('https://www.forzaai.app/api/mails/baja');
    expect(verifyUnsubscribe(url.searchParams.get('u'), url.searchParams.get('t'), secret)).toBe(true);
  });

  it('no sirve para dar de baja a otra persona', () => {
    const t = new URL(unsubscribeUrl(id, secret)).searchParams.get('t');
    expect(verifyUnsubscribe('22222222-2222-4222-8222-222222222222', t, secret)).toBe(false);
    expect(verifyUnsubscribe(id, 'cualquier-cosa', secret)).toBe(false);
    expect(verifyUnsubscribe(id, null, secret)).toBe(false);
    expect(verifyUnsubscribe(null, t, secret)).toBe(false);
  });

  it('sin secreto no acepta nada', () => {
    expect(verifyUnsubscribe(id, 'abc', undefined)).toBe(false);
  });
});
