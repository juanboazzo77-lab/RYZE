import 'server-only';
import { DateTime } from 'luxon';
import { requireUser } from '@/server/context';
import { can } from '@/server/entitlements';
import { aiConfigured } from '@/server/ai/config';
import { forUser } from '@/server/user-db';
import { readDiet } from '@/server/nutrition/saved-diet';
import { getFriendsOverview, REFERRAL_BONUS_DAYS } from '@/server/friends';
import { getCalendarMonth } from '@/features/calendar/queries';
import { reportViewData } from '@/features/progress/report-view-data';
import { localTodayISO } from '@/lib/date';

/** Lo que arman las páginas de la web que en la app necesitan internet. */

const month = (asked: unknown) => (typeof asked === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : undefined);

export async function friendsScreen() {
  const { profile } = await requireUser();
  const overview = await getFriendsOverview(profile);
  return { code: overview.code, invited: overview.invited, ranking: overview.ranking, bonusDays: REFERRAL_BONUS_DAYS };
}

export async function reportScreen(raw?: { month?: unknown }) {
  const { profile } = await requireUser();
  return reportViewData(profile, month(raw?.month));
}

export async function calendarScreen(raw?: { month?: unknown }) {
  const { profile } = await requireUser();
  const monthISO = month(raw?.month) ?? DateTime.now().setZone(profile.timezone).toFormat('yyyy-LL');
  return { monthISO, month: await getCalendarMonth(profile, monthISO), unitSystem: profile.unitSystem };
}

export async function mealPlanScreen() {
  const ctx = await requireUser();
  if (!can(ctx.entitlement, 'ai_meal_plan')) return { state: 'locked' as const };
  if (!aiConfigured()) return { state: 'not_configured' as const };
  const target = await forUser(ctx.userId).nutritionTarget.findFirst({
    where: { active: true },
    select: { kcal: true, proteinG: true, carbsG: true, fatG: true },
  });
  if (!target) return { state: 'no_target' as const };
  return { state: 'ready' as const, todayISO: localTodayISO(ctx.profile.timezone), target, saved: await readDiet(ctx.userId) };
}
