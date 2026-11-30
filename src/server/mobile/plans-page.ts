import 'server-only';
import { requireUser } from '@/server/context';
import { isInTrial, trialDaysLeft } from '@/server/entitlements';
import { getTrialRecap } from '@/features/billing/recap';

/** Lo que arma la página de planes de la web. */
export async function plansScreen() {
  const ctx = await requireUser();
  // Sólo a quien todavía no paga: es el recordatorio de lo que ya construyó en la app.
  const recap = ctx.entitlement.tier === 'FREE' ? await getTrialRecap(ctx.profile) : null;
  return {
    currentTier: ctx.entitlement.tier,
    trial: { inTrial: isInTrial(ctx.entitlement), daysLeft: trialDaysLeft(ctx.entitlement) },
    recap,
    unitSystem: ctx.profile.unitSystem,
  };
}
