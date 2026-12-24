import 'server-only';
import { getDictionary } from '@/i18n';
import { normalizeLocale } from '@/i18n/config';
import { buildWidgetSnapshot } from '@/features/widgets/snapshot';
import { requireUser } from '@/server/context';
import { can, isInTrial, limitsFor, trialDaysLeft as planTrialDaysLeft } from '@/server/entitlements';
import { planOfferFor } from '@/features/plan-offer/offer';
import { aiConfigured } from '@/server/ai/config';
import { nextChallengeBanner } from '@/server/gym-challenges';
import { nextBookingFor } from '@/server/gym-classes';
import { listActiveMessages } from '@/server/gym-messages';
import { countMemberRoutines } from '@/server/gym-routines';
import { isCheckinDue } from '@/features/checkin/queries';
import { accountAgeDays, COACH_NUDGE_MIN_AGE_DAYS } from '@/lib/account-age';
import { getCoachProfileCompletion } from '@/features/coach-profile/queries';
import { trialDaysLeft, trialState } from '@/features/gym/trial';
import { getUpcomingCompetitions } from '@/features/sports/queries';

/**
 * Lo del inicio que sólo sabe el servidor (gimnasio y recordatorios). El resumen del día lo calcula el teléfono; esto
 * se pide cuando hay internet y queda guardado para mostrarlo sin señal.
 */
export async function homeExtras() {
  const ctx = await requireUser();
  const { userId, profile, entitlement, gym } = ctx;

  const checkinDue = can(entitlement, 'weekly_checkin')
    ? await isCheckinDue(profile, limitsFor(entitlement).checkinEveryWeeks)
    : false;
  const competition = (await getUpcomingCompetitions(profile, 60))[0] ?? null;
  const hasCoachProfile = can(entitlement, 'coach_profile');
  const pct = (await getCoachProfileCompletion(profile)).pct;

  // Quien entró con el código: días de prueba que le quedan, o que ya terminó (no se muestra si ya paga un plan).
  const state = gym ? trialState(gym) : 'NONE';
  const showTrial = gym && ((state === 'ACTIVE' && entitlement.gymAccess) || (state === 'ENDED' && entitlement.tier === 'FREE'));

  return {
    gym: gym
      ? {
          name: gym.name,
          logoUrl: gym.logoUrl,
          brandColor: gym.brandColor,
          routineCount: await countMemberRoutines(gym.gymId),
          trial: showTrial ? { state: state === 'ACTIVE' ? ('ACTIVE' as const) : ('ENDED' as const), daysLeft: trialDaysLeft(gym.trialEndsAt) } : null,
          messages: await listActiveMessages(gym.gymId),
          nextClass: await nextBookingFor(userId, gym.gymId),
          challenge: await nextChallengeBanner(userId, gym.gymId),
        }
      : null,
    checkinDue,
    competition: competition
      ? {
          name: competition.name,
          sportName: competition.sportName,
          dateISO: competition.dateISO,
          daysUntil: competition.daysUntil,
          priority: competition.priority,
        }
      : null,
    coachNudge:
      profile.onboardingCompletedAt && accountAgeDays(profile.onboardingCompletedAt) >= COACH_NUDGE_MIN_AGE_DAYS && !(hasCoachProfile && pct >= 80)
        ? { pct, hasAccess: hasCoachProfile }
        : null,
    aiReady: aiConfigured(),
    planOffer: planOfferFor({
      tier: entitlement.tier,
      inTrial: isInTrial(entitlement),
      daysLeft: planTrialDaysLeft(entitlement),
      hasGym: !!gym,
      ageDays: accountAgeDays(profile.createdAt),
    }),
  };
}

/** La foto de datos para los widgets del teléfono, en el idioma de la cuenta (la app no usa cookies). */
export async function widgetSnapshot() {
  const ctx = await requireUser();
  const locale = normalizeLocale(ctx.profile.locale.toLowerCase());
  return buildWidgetSnapshot(ctx, { t: getDictionary(locale), locale });
}

export type HomeExtras = Awaited<ReturnType<typeof homeExtras>>;
