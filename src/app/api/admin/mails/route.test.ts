import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getUserContext = vi.hoisted(() => vi.fn());
const run = vi.hoisted(() => ({ overview: vi.fn(), sendNews: vi.fn(), sendTests: vi.fn(), setAutomatic: vi.fn() }));
vi.mock('@/server/context', () => ({ getUserContext }));
vi.mock('@/server/mails/run', () => run);

import { GET, POST } from './route';

const url = 'https://www.forzaai.app/api/admin/mails';
const admin = { userId: 'yo', email: 'jefe@correo.com', profile: { name: 'Juan<script>', locale: 'ES' } };

const post = (fields: Record<string, string>, origin = 'https://www.forzaai.app') =>
  POST(
    new Request(url, {
      method: 'POST',
      headers: { origin, host: 'www.forzaai.app', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('ADMIN_EMAILS', 'jefe@correo.com');
  getUserContext.mockResolvedValue(admin);
  run.overview.mockResolvedValue({ accounts: 84, optedOut: 0, newsSent: 0, newsPending: 84, inactivePending: 67, automatic: false });
  run.sendTests.mockResolvedValue({ ok: true });
  run.sendNews.mockResolvedValue({ sent: 84, failed: 0 });
});
afterEach(() => vi.unstubAllEnvs());

describe('página de mails del administrador', () => {
  it('no existe para quien no es administrador', async () => {
    getUserContext.mockResolvedValue({ ...admin, email: 'otra@correo.com' });
    expect((await GET(new Request(url))).status).toBe(404);
    expect((await post({ action: 'news', ok: 'on' })).status).toBe(404);
    expect(run.sendNews).not.toHaveBeenCalled();
  });

  it('muestra los números y el texto de los tres mails', async () => {
    const html = await (await GET(new Request(url))).text();
    expect(html).toContain('84');
    expect(html).toContain('Novedades en Forza AI');
    expect(html).toContain('Tu plan te está esperando');
    expect(html).toContain('Ya estás en Forza AI');
    expect(html).not.toContain('<script>');
  });

  it('las novedades no salen sin marcar la casilla de confirmación', async () => {
    await post({ action: 'news' });
    expect(run.sendNews).not.toHaveBeenCalled();
    const res = await post({ action: 'news', ok: 'on' });
    expect(run.sendNews).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(303);
  });

  it('la prueba va a la cuenta del administrador', async () => {
    await post({ action: 'test' });
    expect(run.sendTests).toHaveBeenCalledWith({ userId: 'yo', email: 'jefe@correo.com', name: 'Juan<script>', locale: 'ES' });
  });

  it('prende y apaga los automáticos', async () => {
    await post({ action: 'on' });
    await post({ action: 'off' });
    expect(run.setAutomatic.mock.calls).toEqual([[true], [false]]);
  });

  it('rechaza un envío hecho desde otro sitio', async () => {
    expect((await post({ action: 'news', ok: 'on' }, 'https://malo.com')).status).toBe(403);
    expect(run.sendNews).not.toHaveBeenCalled();
  });
});
