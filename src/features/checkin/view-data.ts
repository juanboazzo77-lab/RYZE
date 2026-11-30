import 'server-only';
import { requireUser } from '@/server/context';
import { can, limitsFor } from '@/server/entitlements';
import { listPhysiqueAnalyses } from '@/features/physique/queries';
import { checkinBlockedByCadence, getCheckinPage } from './queries';
import type { CheckinViewData } from './checkin-view';

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Lo que muestra la revisión semanal, en una forma que sirve igual para la web y para la app. */
export async function loadCheckinView(): Promise<CheckinViewData> {
  const ctx = await requireUser();
  if (!can(ctx.entitlement, 'weekly_checkin')) return { locked: true };

  const data = await getCheckinPage(ctx.profile);
  const [latestReport] = await listPhysiqueAnalyses(ctx.profile, 1);
  const blocked = await checkinBlockedByCadence(ctx.profile, limitsFor(ctx.entitlement).checkinEveryWeeks);

  return {
    locked: false,
    currentWeekStart: data.currentWeekStart,
    period: { startISO: data.period.startISO, endISO: data.period.endISO },
    stats: data.currentStats,
    existing: data.existing,
    history: data.history.map((h) => ({
      id: h.id,
      weekStart: h.weekStart.toISOString(),
      periodStart: iso(h.periodStart),
      periodEnd: iso(h.periodEnd),
      aiSummary: h.aiSummary,
    })),
    latestReport: latestReport ?? null,
    blocked,
    isCoachTier: ctx.entitlement.tier === 'COACH',
  };
}
