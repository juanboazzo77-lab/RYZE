import { getT } from '@/i18n/server';
import { CoachProfileNudgeView } from './nudge-view';

/**
 * Nudge del dashboard sobre el perfil de coaching (exclusivo del plan COACH).
 * - Con acceso y perfil incompleto: invita a completarlo.
 * - Sin acceso: teaser que promociona el plan COACH y lleva al paywall.
 * El % lo calcula `getDashboardData` (misma conexión); acá sólo se pinta.
 */
export async function CoachProfileNudge({
  pct,
  onboarded,
  hasAccess,
}: {
  pct: number;
  onboarded: boolean;
  hasAccess: boolean;
}) {
  if (!onboarded) return null;
  if (hasAccess && pct >= 80) return null;

  const { t } = await getT();
  return <CoachProfileNudgeView t={t} pct={pct} hasAccess={hasAccess} />;
}
