import { describe, expect, it } from 'vitest';
import { pendingFor, planAutomatic, type Person } from './rules';

const now = new Date('2027-01-10T12:00:00Z');
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

function person(userId: string, extra: Partial<Person> = {}): Person {
  return { userId, email: `${userId}@correo.com`, name: null, locale: 'ES', createdAt: ago(40), lastActiveAt: ago(1), isGymStaff: false, ...extra };
}

const plan = (people: Person[], sent: { userId: string; key: string; sentAt: Date }[] = [], optedOut: string[] = [], limit?: number) =>
  planAutomatic({ people, sent, optedOut: new Set(optedOut), now, limit });

describe('planAutomatic', () => {
  it('da la bienvenida a una cuenta creada en los últimos 3 días', () => {
    expect(plan([person('a', { createdAt: ago(1) })])).toEqual([{ userId: 'a', key: 'welcome' }]);
  });

  it('no da la bienvenida a cuentas viejas ni la repite', () => {
    expect(plan([person('vieja', { createdAt: ago(5) })])).toEqual([]);
    expect(plan([person('a', { createdAt: ago(1) })], [{ userId: 'a', key: 'welcome', sentAt: ago(0.5) }])).toEqual([]);
  });

  it('avisa a quien lleva 7 días sin usar la app, una sola vez', () => {
    const p = person('b', { lastActiveAt: ago(8) });
    expect(plan([p])).toEqual([{ userId: 'b', key: 'inactive' }]);
    expect(plan([p], [{ userId: 'b', key: 'inactive', sentAt: ago(60) }])).toEqual([]);
  });

  it('no avisa a quien la usó hace menos de 7 días', () => {
    expect(plan([person('c', { lastActiveAt: ago(6) })])).toEqual([]);
  });

  it('espera 3 días si esa persona recibió otro mail hace poco', () => {
    const p = person('d', { lastActiveAt: ago(20) });
    expect(plan([p], [{ userId: 'd', key: 'news-2027-01', sentAt: ago(2) }])).toEqual([]);
    expect(plan([p], [{ userId: 'd', key: 'news-2027-01', sentAt: ago(4) }])).toEqual([{ userId: 'd', key: 'inactive' }]);
  });

  it('respeta la baja, los correos que no existen y al personal de gimnasios', () => {
    const inactive = { lastActiveAt: ago(30) };
    expect(plan([person('baja', inactive)], [], ['baja'])).toEqual([]);
    expect(plan([person('x', { ...inactive, email: 'x@sin-email.local' })])).toEqual([]);
    expect(plan([person('y', { ...inactive, email: 'demo@example.com' })])).toEqual([]);
    expect(plan([person('staff', { ...inactive, isGymStaff: true })])).toEqual([]);
  });

  it('pone las bienvenidas primero y no pasa del tope diario', () => {
    const people = [person('i1', { lastActiveAt: ago(9) }), person('i2', { lastActiveAt: ago(30) }), person('n', { createdAt: ago(1) })];
    expect(plan(people, [], [], 2)).toEqual([
      { userId: 'n', key: 'welcome' },
      { userId: 'i1', key: 'inactive' },
    ]);
  });
});

describe('pendingFor (novedades)', () => {
  it('incluye a todos los que pueden recibir y todavía no la tienen', () => {
    const people = [person('a'), person('b'), person('baja'), person('z', { email: 'z@sin-email.local' }), person('staff', { isGymStaff: true })];
    const out = pendingFor({ key: 'news-2027-01', people, sent: [{ userId: 'b', key: 'news-2027-01', sentAt: ago(1) }], optedOut: new Set(['baja']) });
    expect(out.map((p) => p.userId)).toEqual(['a', 'staff']);
  });
});
