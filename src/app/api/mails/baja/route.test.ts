import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const setOptOut = vi.hoisted(() => vi.fn());
vi.mock('@/server/mails/run', () => ({ setOptOut }));

import { unsubscribeUrl } from '@/server/mails/token';
import { GET, POST } from './route';

const id = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('CRON_SECRET', 'secreto');
});
afterEach(() => vi.unstubAllEnvs());

describe('baja de los mails', () => {
  it('abrir el link solo muestra el botón (los antivirus abren links)', async () => {
    const res = await GET(new Request(unsubscribeUrl(id, 'secreto')));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('method="post"');
    expect(setOptOut).not.toHaveBeenCalled();
  });

  it('confirmar (o el botón de baja del correo) da de baja', async () => {
    const res = await POST(new Request(unsubscribeUrl(id, 'secreto'), { method: 'POST' }));
    expect(res.status).toBe(200);
    expect(setOptOut).toHaveBeenCalledWith(id);
  });

  it('un link alterado no da de baja a nadie', async () => {
    const bad = unsubscribeUrl(id, 'otro-secreto');
    expect((await GET(new Request(bad))).status).toBe(400);
    expect((await POST(new Request(bad, { method: 'POST' }))).status).toBe(400);
    expect(setOptOut).not.toHaveBeenCalled();
  });
});
