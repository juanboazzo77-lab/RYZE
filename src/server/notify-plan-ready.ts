import 'server-only';
import { prisma } from './db';
import { sendPushToUser } from './push';
import { sendApnsToUser } from './apns';

const COPY: Record<string, { title: string; body: string }> = {
  ES: { title: 'Tu rutina está lista 💪', body: 'Entrá para revisarla y aceptarla.' },
  EN: { title: 'Your routine is ready 💪', body: 'Open the app to review and accept it.' },
  PT: { title: 'Sua rotina está pronta 💪', body: 'Entre para revisar e aceitar.' },
  FR: { title: 'Votre routine est prête 💪', body: 'Ouvrez l’app pour la revoir et l’accepter.' },
  DE: { title: 'Dein Plan ist fertig 💪', body: 'Öffne die App, um ihn zu prüfen und zu übernehmen.' },
  IT: { title: 'La tua scheda è pronta 💪', body: 'Apri l’app per rivederla e accettarla.' },
};

/**
 * Avisa que la rutina terminó de armarse. Sirve para quien salió de la app mientras esperaba (armarla tarda un minuto o
 * más): el aviso del iPhone no se ve con la app abierta y el de la web se calla si la pantalla está a la vista.
 * Nunca falla hacia afuera: es un extra.
 */
export async function notifyPlanReady(userId: string, locale: string): Promise<void> {
  const copy = COPY[locale.toUpperCase()] ?? COPY.ES!;
  const url = '/coach/new-plan';
  try {
    const now = new Date();
    await prisma.notification.create({
      data: { userId, kind: 'WORKOUT_TODAY', title: copy.title, body: copy.body, url, scheduledFor: now, sentAt: now },
    });
    const payload = { title: copy.title, body: copy.body, url, tag: 'plan_ready', quiet: true };
    await Promise.allSettled([sendPushToUser(userId, payload), sendApnsToUser(userId, payload)]);
  } catch (e) {
    console.error('[notify-plan-ready]', e instanceof Error ? e.message : e);
  }
}
