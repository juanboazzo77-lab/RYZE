/** A quién se le manda cada mail. Lógica pura: sin base de datos ni red. */

export type MailLocale = 'ES' | 'EN' | 'PT' | 'FR' | 'DE' | 'IT';

export interface Person {
  userId: string;
  email: string;
  name: string | null;
  locale: MailLocale;
  createdAt: Date;
  /** Última vez que usó la app (o la fecha de alta si nunca se registró otra cosa). */
  lastActiveAt: Date;
  /** Personal de un gimnasio (dueños, profesores): no recibe los automáticos. */
  isGymStaff: boolean;
}

export interface Sent {
  userId: string;
  key: string;
  sentAt: Date;
}

export interface Planned {
  userId: string;
  key: 'welcome' | 'inactive';
}

export const INACTIVE_AFTER_DAYS = 7;
export const WELCOME_WINDOW_DAYS = 3;
export const QUIET_DAYS_BETWEEN_MAILS = 3;
export const DAILY_AUTOMATIC_LIMIT = 50;

const DAY = 86_400_000;

/** Correos de prueba o inventados: Resend los rebota y eso baja la reputación del dominio. */
function deliverable(email: string): boolean {
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e) && !/(\.local|\.test|\.invalid|@example\.(com|org|net))$/.test(e);
}

function canReceive(p: Person, optedOut: Set<string>): boolean {
  return !optedOut.has(p.userId) && deliverable(p.email);
}

/** Los automáticos de hoy: primero las bienvenidas, después los que hace más poco dejaron de entrar. */
export function planAutomatic(args: {
  people: Person[];
  sent: Sent[];
  optedOut: Set<string>;
  now: Date;
  limit?: number;
}): Planned[] {
  const { people, sent, optedOut, now, limit = DAILY_AUTOMATIC_LIMIT } = args;
  const age = (d: Date) => (now.getTime() - d.getTime()) / DAY;
  const has = new Set(sent.map((s) => `${s.userId}|${s.key}`));
  const recentlyMailed = new Set(sent.filter((s) => age(s.sentAt) < QUIET_DAYS_BETWEEN_MAILS).map((s) => s.userId));

  const candidates = people.filter((p) => !p.isGymStaff && canReceive(p, optedOut));

  const welcome = candidates.filter((p) => age(p.createdAt) < WELCOME_WINDOW_DAYS && !has.has(`${p.userId}|welcome`));
  const inactive = candidates
    .filter(
      (p) =>
        age(p.lastActiveAt) >= INACTIVE_AFTER_DAYS &&
        !has.has(`${p.userId}|inactive`) &&
        !recentlyMailed.has(p.userId),
    )
    .sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime());

  return [
    ...welcome.map((p): Planned => ({ userId: p.userId, key: 'welcome' })),
    ...inactive.map((p): Planned => ({ userId: p.userId, key: 'inactive' })),
  ].slice(0, limit);
}

/** Quiénes todavía no recibieron unas novedades. */
export function pendingFor(args: { key: string; people: Person[]; sent: Sent[]; optedOut: Set<string> }): Person[] {
  const done = new Set(args.sent.filter((s) => s.key === args.key).map((s) => s.userId));
  return args.people.filter((p) => !done.has(p.userId) && canReceive(p, args.optedOut));
}
