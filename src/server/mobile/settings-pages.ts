import 'server-only';
import { requireUser } from '@/server/context';
import { can } from '@/server/entitlements';
import { deleteUserAccount } from '@/features/account/delete';
import { getCoachProfile } from '@/features/coach-profile/queries';
import { getNotificationPrefs } from '@/features/notifications/queries';
import { goalsPageData, profileFormData, profileSportData } from '@/features/settings/page-data';
import { getSports } from '@/features/sports/queries';

/** Lo que arman las páginas de ajustes de la web, para las mismas pantallas dentro de la app. */

export async function profileScreen() {
  const { profile } = await requireUser();
  const initial = profileFormData(profile);
  if (!initial) return null;
  const sport = await profileSportData(profile);
  return { initial: { ...initial, sportFocus: sport.sportFocus }, hasSport: sport.hasSport, unitSystem: profile.unitSystem };
}

export async function goalsScreen() {
  const { userId, profile } = await requireUser();
  return goalsPageData(userId, profile);
}

export async function sportsScreen() {
  const { profile } = await requireUser();
  return getSports(profile);
}

export async function aboutScreen() {
  const ctx = await requireUser();
  // Exclusivo del plan COACH: no gastamos ni una consulta si no tiene acceso.
  if (!can(ctx.entitlement, 'coach_profile')) return { locked: true as const };
  const [initial, sports] = await Promise.all([getCoachProfile(ctx.profile), getSports(ctx.profile)]);
  return { locked: false as const, initial, sex: ctx.profile.sex, hasSport: sports.length > 0 };
}

export async function notificationsScreen() {
  const { profile } = await requireUser();
  return getNotificationPrefs(profile);
}

/** Eliminar la cuenta desde la app (lo exigen Apple y Google). Borra sólo la de quien tiene la sesión. */
export async function deleteMyAccount(): Promise<{ ok?: boolean; error?: string }> {
  const { userId } = await requireUser();
  await deleteUserAccount(userId);
  return { ok: true };
}
