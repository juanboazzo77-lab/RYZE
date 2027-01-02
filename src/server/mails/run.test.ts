import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  mailSent: { findMany: vi.fn(), createManyAndReturn: vi.fn(), deleteMany: vi.fn() },
  mailOptOut: { findMany: vi.fn() },
  mailSetting: { findUnique: vi.fn() },
}));
const sendBatch = vi.hoisted(() => vi.fn());
vi.mock('@/server/db', () => ({ prisma: db }));
vi.mock('./send', () => ({ sendBatch }));

import { NEWS_KEY, runAutomaticMails, sendNews, sendTests } from './run';

const now = new Date('2027-01-10T12:00:00Z');
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
const row = (userId: string, extra = {}) => ({
  userId,
  email: `${userId}@correo.com`,
  name: null,
  locale: 'ES',
  createdAt: ago(40),
  lastActiveAt: ago(1),
  isGymStaff: false,
  ...extra,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('CRON_SECRET', 'secreto');
  db.mailSent.findMany.mockResolvedValue([]);
  db.mailOptOut.findMany.mockResolvedValue([]);
  db.mailSetting.findUnique.mockResolvedValue({ automatic: true });
  db.mailSent.createManyAndReturn.mockImplementation(async ({ data }) => data.map((d: { userId: string }) => ({ userId: d.userId })));
  sendBatch.mockResolvedValue({ ok: true });
});
afterEach(() => vi.unstubAllEnvs());

describe('sendNews', () => {
  it('anota el envío antes de mandar y manda a cada persona su link de baja', async () => {
    db.$queryRaw.mockResolvedValue([row('a'), row('b', { locale: 'EN' })]);

    await expect(sendNews()).resolves.toEqual({ sent: 2, failed: 0 });

    expect(db.mailSent.createManyAndReturn.mock.invocationCallOrder[0]!).toBeLessThan(sendBatch.mock.invocationCallOrder[0]!);
    const [messages] = sendBatch.mock.calls[0]!;
    expect(messages.map((m: { to: string }) => m.to)).toEqual(['a@correo.com', 'b@correo.com']);
    expect(messages[0].unsubscribeUrl).toContain('u=a&t=');
    expect(messages[1].subject).toBe('What is new in Forza AI');
  });

  it('no manda a quien otro envío ya anotó (doble toque del botón)', async () => {
    db.$queryRaw.mockResolvedValue([row('a'), row('b')]);
    db.mailSent.createManyAndReturn.mockResolvedValue([{ userId: 'b' }]);

    await expect(sendNews()).resolves.toEqual({ sent: 1, failed: 0 });
    expect(sendBatch.mock.calls[0]![0].map((m: { to: string }) => m.to)).toEqual(['b@correo.com']);
  });

  it('si el envío falla, borra la anotación para poder reintentar y lo informa', async () => {
    db.$queryRaw.mockResolvedValue([row('a')]);
    sendBatch.mockResolvedValue({ ok: false, error: '429 quota' });

    await expect(sendNews()).resolves.toEqual({ sent: 0, failed: 1, error: '429 quota' });
    expect(db.mailSent.deleteMany).toHaveBeenCalledWith({ where: { key: NEWS_KEY, userId: { in: ['a'] } } });
  });

  it('manda de a 50', async () => {
    db.$queryRaw.mockResolvedValue(Array.from({ length: 84 }, (_, i) => row(`u${i}`)));
    await expect(sendNews()).resolves.toEqual({ sent: 84, failed: 0 });
    expect(sendBatch.mock.calls.map((c) => c[0].length)).toEqual([50, 34]);
  });
});

describe('runAutomaticMails', () => {
  it('apagado (o sin configurar) no manda nada', async () => {
    db.mailSetting.findUnique.mockResolvedValue(null);
    await expect(runAutomaticMails(now)).resolves.toEqual({ off: true });
    expect(sendBatch).not.toHaveBeenCalled();
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('prendido manda la bienvenida y el aviso a los inactivos', async () => {
    db.$queryRaw.mockResolvedValue([row('nueva', { createdAt: ago(1) }), row('dormida', { lastActiveAt: ago(9) }), row('activa')]);

    await expect(runAutomaticMails(now)).resolves.toEqual({ welcome: 1, inactive: 1, failed: 0 });
    expect(db.mailSent.createManyAndReturn.mock.calls.map((c) => c[0].data)).toEqual([
      [{ userId: 'nueva', key: 'welcome' }],
      [{ userId: 'dormida', key: 'inactive' }],
    ]);
  });
});

describe('sendTests', () => {
  it('manda los tres a la propia cuenta, marcados como prueba, sin anotar nada', async () => {
    await expect(sendTests({ userId: 'yo', email: 'yo@correo.com', name: 'Juan', locale: 'ES' })).resolves.toEqual({ ok: true });
    const [messages] = sendBatch.mock.calls[0]!;
    expect(messages).toHaveLength(3);
    expect(messages.every((m: { to: string; subject: string }) => m.to === 'yo@correo.com' && m.subject.startsWith('[Prueba] '))).toBe(true);
    expect(db.mailSent.createManyAndReturn).not.toHaveBeenCalled();
  });
});
