import 'server-only';

/** Envío por lotes con Resend (hasta 100 por pedido). Nunca tira una excepción. */

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  unsubscribeUrl: string;
}

const FROM = 'Forza AI <hola@mail.forzaai.app>';
const REPLY_TO = 'soporte@forzaai.app';

export async function sendBatch(messages: MailMessage[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: 'Falta RESEND_API_KEY' };
  try {
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        messages.map((m) => ({
          from: FROM,
          to: [m.to],
          subject: m.subject,
          text: m.text,
          reply_to: REPLY_TO,
          headers: { 'List-Unsubscribe': `<${m.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        })),
      ),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
