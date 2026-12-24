import 'server-only';
import type { UserContext } from '@/server/context';
import { isInTrial, trialDaysLeft } from '@/server/entitlements';
import { forUser } from '@/server/user-db';
import { firstPlanOfferFor, type PlanOffer } from './offer';

/** El cartel de planes para quien está por aceptar su primera rutina; null si no corresponde. */
export async function firstPlanPaywall(ctx: UserContext): Promise<{ userId: string; offer: PlanOffer } | null> {
  const offer = firstPlanOfferFor({
    tier: ctx.entitlement.tier,
    inTrial: isInTrial(ctx.entitlement),
    daysLeft: trialDaysLeft(ctx.entitlement),
    hasGym: !!ctx.gym,
    hadPlan: (await forUser(ctx.userId).workoutPlan.count()) > 0,
  });
  return offer ? { userId: ctx.userId, offer } : null;
}
