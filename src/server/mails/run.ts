import 'server-only';

/** Quién recibe qué, contra la base de datos. Las reglas están en `rules.ts`. */
import { prisma } from '@/server/db';
import { pendingFor, planAutomatic, type MailLocale, type Person, type Sent } from './rules';
import { sendBatch } from './send';
import { buildMail, MAIL_KINDS, type MailKind } from './texts';
import { unsubscribeUrl } from './token';

export const NEWS_KEY = 'news-2027-01';
const BATCH = 50;

export interface Delivery {
  sent: number;
  failed: number;
  error?: string;
}

/** Todas las cuentas, con la última vez que usaron la app (última sesión de Supabase o último ingreso). */
async function loadPeople(): Promise<Person[]> {
  return prisma.$queryRaw<Person[]>`
    with s as (
      select user_id, max(greatest(created_at, updated_at, refreshed_at at time zone 'UTC')) as at
      from auth.sessions group by user_id
    )
    select p.id::text as "userId", p.email, p.name, p.locale::text as locale,
      p.created_at at time zone 'UTC' as "createdAt",
      greatest(s.at, u.last_sign_in_at, p.created_at at time zone 'UTC') as "lastActiveAt",
      (exists(select 1 from gym_staff g where g.email = lower(p.email))
        or exists(select 1 from gym y where y.owner_user_id = p.id)) as "isGymStaff"
    from profile p
    join auth.users u on u.id = p.id
    left join s on s.user_id = p.id
    order by p.created_at`;
}

async function loadAudience(): Promise<{ people: Person[]; sent: Sent[]; optedOut: Set<string> }> {
  const [people, sent, optOuts] = await Promise.all([
    loadPeople(),
    prisma.mailSent.findMany({ select: { userId: true, key: true, sentAt: true } }),
    prisma.mailOptOut.findMany({ select: { userId: true } }),
  ]);
  return { people, sent, optedOut: new Set(optOuts.map((o) => o.userId)) };
}

function message(kind: MailKind, p: { userId: string; email: string; name: string | null; locale: MailLocale }, secret: string) {
  const url = unsubscribeUrl(p.userId, secret);
  return { to: p.email, unsubscribeUrl: url, ...buildMail(kind, { locale: p.locale, name: p.name, unsubscribeUrl: url }) };
}

/**
 * Manda un mail a varias personas. Primero lo anota (así dos envíos a la vez no lo repiten) y,
 * si Resend falla, borra la anotación para poder reintentar.
 */
async function deliver(key: string, kind: MailKind, people: Person[]): Promise<Delivery> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return { sent: 0, failed: people.length, error: 'Falta CRON_SECRET' };
  let sent = 0;
  for (let i = 0; i < people.length; i += BATCH) {
    const chunk = people.slice(i, i + BATCH);
    const claimed = await prisma.mailSent.createManyAndReturn({
      data: chunk.map((p) => ({ userId: p.userId, key })),
      skipDuplicates: true,
      select: { userId: true },
    });
    const ids = new Set(claimed.map((c) => c.userId));
    const batch = chunk.filter((p) => ids.has(p.userId));
    if (batch.length === 0) continue;
    const res = await sendBatch(batch.map((p) => message(kind, p, secret)));
    if (!res.ok) {
      await prisma.mailSent.deleteMany({ where: { key, userId: { in: [...ids] } } });
      return { sent, failed: batch.length + Math.max(0, people.length - i - chunk.length), error: res.error };
    }
    sent += batch.length;
  }
  return { sent, failed: 0 };
}

async function automaticOn(): Promise<boolean> {
  const row = await prisma.mailSetting.findUnique({ where: { id: 'mails' } });
  return row?.automatic === true;
}

export async function setAutomatic(automatic: boolean): Promise<void> {
  await prisma.mailSetting.upsert({ where: { id: 'mails' }, update: { automatic }, create: { id: 'mails', automatic } });
}

/** Bienvenidas e inactivos. Lo llama el cron diario. */
export async function runAutomaticMails(
  now = new Date(),
): Promise<{ off: true } | { welcome: number; inactive: number; failed: number; error?: string }> {
  if (!(await automaticOn())) return { off: true };
  const audience = await loadAudience();
  const planned = planAutomatic({ ...audience, now });
  const byId = new Map(audience.people.map((p) => [p.userId, p]));
  const of = (key: 'welcome' | 'inactive') => planned.filter((x) => x.key === key).map((x) => byId.get(x.userId)!);

  const welcome = await deliver('welcome', 'welcome', of('welcome'));
  const inactive = await deliver('inactive', 'inactive', of('inactive'));
  const error = welcome.error ?? inactive.error;
  return { welcome: welcome.sent, inactive: inactive.sent, failed: welcome.failed + inactive.failed, ...(error ? { error } : {}) };
}

export async function sendNews(): Promise<Delivery> {
  const audience = await loadAudience();
  return deliver(NEWS_KEY, 'news', pendingFor({ key: NEWS_KEY, ...audience }));
}

/** Los tres mails a la cuenta del administrador, para verlos antes. No se anotan. */
export async function sendTests(me: { userId: string; email: string; name: string | null; locale: MailLocale }) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return { ok: false as const, error: 'Falta CRON_SECRET' };
  return sendBatch(
    MAIL_KINDS.map((kind) => {
      const m = message(kind, me, secret);
      return { ...m, subject: `[Prueba] ${m.subject}` };
    }),
  );
}

export async function overview() {
  const audience = await loadAudience();
  return {
    accounts: audience.people.length,
    optedOut: audience.optedOut.size,
    newsSent: audience.sent.filter((s) => s.key === NEWS_KEY).length,
    newsPending: pendingFor({ key: NEWS_KEY, ...audience }).length,
    inactivePending: planAutomatic({ ...audience, now: new Date(), limit: Number.MAX_SAFE_INTEGER }).filter((p) => p.key === 'inactive').length,
    automatic: await automaticOn(),
  };
}

export async function setOptOut(userId: string): Promise<void> {
  // `createMany` y no `upsert`: si la cuenta ya no existe no hay nada que guardar.
  if ((await prisma.profile.count({ where: { id: userId } })) === 0) return;
  await prisma.mailOptOut.createMany({ data: [{ userId }], skipDuplicates: true });
}
