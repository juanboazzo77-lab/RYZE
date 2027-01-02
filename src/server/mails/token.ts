/** Link para darse de baja: el id de la cuenta firmado, para que nadie pueda dar de baja a otra persona. */
import { createHmac, timingSafeEqual } from 'node:crypto';

const BASE = 'https://www.forzaai.app/api/mails/baja';

const sign = (userId: string, secret: string) => createHmac('sha256', secret).update(`baja:${userId}`).digest('hex');

export function unsubscribeUrl(userId: string, secret: string): string {
  return `${BASE}?u=${encodeURIComponent(userId)}&t=${sign(userId, secret)}`;
}

export function verifyUnsubscribe(
  userId: string | null,
  token: string | null,
  secret: string | undefined,
): userId is string {
  if (!userId || !token || !secret) return false;
  const expected = Buffer.from(sign(userId, secret));
  const got = Buffer.from(token);
  return got.length === expected.length && timingSafeEqual(got, expected);
}
