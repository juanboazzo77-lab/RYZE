import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendBatch } from './send';

const message = { to: 'ana@correo.com', subject: 'Hola', text: 'Texto', unsubscribeUrl: 'https://www.forzaai.app/api/mails/baja?u=1&t=a' };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('sendBatch', () => {
  it('manda un pedido a Resend con la baja en un toque', async () => {
    vi.stubEnv('RESEND_API_KEY', 'clave');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendBatch([message])).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails/batch');
    const [body] = JSON.parse(init.body as string);
    expect(body).toMatchObject({ to: ['ana@correo.com'], subject: 'Hola', text: 'Texto', reply_to: 'soporte@forzaai.app' });
    expect(body.from).toContain('@mail.forzaai.app');
    expect(body.headers).toEqual({ 'List-Unsubscribe': `<${message.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  });

  it('informa el error sin tirar una excepción', async () => {
    vi.stubEnv('RESEND_API_KEY', 'clave');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('daily quota exceeded', { status: 429 })));
    await expect(sendBatch([message])).resolves.toEqual({ ok: false, error: '429 daily quota exceeded' });
  });

  it('sin clave no intenta mandar', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(sendBatch([message])).resolves.toEqual({ ok: false, error: 'Falta RESEND_API_KEY' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
