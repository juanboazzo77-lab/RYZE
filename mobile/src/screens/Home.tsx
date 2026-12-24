import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { CheckinReminder } from '@/features/dashboard/checkin-reminder';
import { ProgressCard, WeightCard } from '@/features/dashboard/cards';
import { FirstPlanCard } from '@/features/dashboard/first-plan-card';
import { PlanBuildingCard } from '@/features/dashboard/plan-building-card';
import { TodayHero } from '@/features/dashboard/today-hero';
import { HolidayGreeting } from '@/features/season/christmas';
import { LevelCard } from '@/features/gamification/level-card';
import { CoachProfileNudgeView } from '@/features/coach-profile/nudge-view';
import { brandTheme } from '@/features/gym/brand';
import { ChallengeBanner } from '@/features/gym/challenge-banner';
import { GymBrandCard } from '@/features/gym/gym-brand-card';
import { GymMessages } from '@/features/gym/gym-message-chip';
import { GymTrialCard } from '@/features/gym/gym-trial-card';
import { NextClassChip } from '@/features/gym/next-class-chip';
import { CompetitionBannerView } from '@/features/sports/competition-banner-view';
import type { Dictionary } from '@/i18n';
import type { Locale } from '@/i18n/config';
import { dayPart } from '@/lib/date';
import type { AppData } from '@/lib/sync/data';
import { dashboardFromLocal } from '@/lib/sync/dashboard';
import { levelAndWeekFromLocal } from '@/lib/sync/level';
import { FirstWeekCard } from '@/features/first-week/first-week-card';
import { NotificationsAsk } from '@/features/notifications/notifications-ask';
import { PlanOfferPopup } from '@/features/plan-offer/plan-offer';
import type { Draft } from '@/lib/sync/workout';
import { trackFunnelOnce } from '@/features/ads/meta';
import { useHomeExtras } from '../use-home-extras';
import { useNow } from '../use-now';

/** El inicio, como en la web. El resumen del día se calcula con lo guardado en el teléfono: se ve sin señal. */
export function Home({
  t,
  locale,
  data,
  userId,
  draft,
}: {
  t: Dictionary;
  locale: Locale;
  data: AppData;
  userId: string;
  draft: Draft | null;
}) {
  const now = useNow();
  const extras = useHomeExtras(userId);
  const summary = dashboardFromLocal(
    data,
    draft ? { workoutId: draft.workoutId, name: draft.name, exerciseCount: draft.exercises.length } : null,
    now,
  );
  const { timezone, unitSystem, name } = data.profile;
  const part = dayPart(timezone);
  const greeting =
    part === 'morning' ? t.dashboard.greetingMorning : part === 'afternoon' ? t.dashboard.greetingAfternoon : t.dashboard.greetingEvening;
  const gym = extras?.gym ?? null;
  const hasTrained = (data.trainedDays?.length ?? 0) > 0;
  const hasFood = (data.levelHistory?.food.length ?? 0) + (data.nutrition?.entries.length ?? 0) > 0;
  useEffect(() => {
    if (hasTrained) trackFunnelOnce(userId, 'primer_entreno_completado');
    if (hasFood) trackFunnelOnce(userId, 'primera_comida_registrada');
  }, [hasTrained, hasFood, userId]);
  const levelAndWeek = levelAndWeekFromLocal(data, summary.todayISO);
  const level = levelAndWeek?.level ?? null;
  const week = levelAndWeek?.week ?? null;

  // Si es socio de un gimnasio con su marca cargada, la app toma sus colores (como la web).
  const color = gym?.brandColor ?? null;
  const [applied, setApplied] = useState<string[]>([]);
  useEffect(() => {
    const theme = brandTheme(color);
    const root = document.documentElement;
    for (const key of applied) root.style.removeProperty(key);
    for (const [key, value] of Object.entries(theme ?? {})) root.style.setProperty(key, value);
    setApplied(Object.keys(theme ?? {}));
    // `applied` es lo que hay que sacar antes de poner lo nuevo, no algo que dispare esto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm capitalize text-muted-foreground">
          {DateTime.fromJSDate(now).setZone(timezone).setLocale(locale).toFormat('cccc, d LLLL')}
        </p>
        <h1 className="text-2xl font-bold tracking-tight">
          {greeting}
          {name ? `, ${name}` : ''}
        </h1>
        <HolidayGreeting />
      </div>

      {level ? <LevelCard userId={userId} state={level} /> : null}

      {week ? <FirstWeekCard state={week} /> : null}

      <NotificationsAsk hasPlan={summary.hasPlan} />

      <PlanOfferPopup userId={userId} offer={extras?.planOffer} hasPlan={summary.hasPlan} />

      {gym ? <GymBrandCard gym={gym} routineCount={gym.routineCount} /> : null}
      {gym?.trial ? <GymTrialCard gymName={gym.name} gymCode={null} state={gym.trial.state} daysLeft={gym.trial.daysLeft} storeApp /> : null}
      {gym && gym.messages.length > 0 ? <GymMessages gymName={gym.name} messages={gym.messages} /> : null}
      {gym?.nextClass ? <NextClassChip booking={gym.nextClass} /> : null}
      {gym?.challenge ? <ChallengeBanner challenge={gym.challenge} /> : null}

      {extras?.checkinDue ? <CheckinReminder t={t} /> : null}
      {extras?.competition ? <CompetitionBannerView t={t} locale={locale} next={extras.competition} /> : null}
      {extras?.coachNudge ? <CoachProfileNudgeView t={t} pct={extras.coachNudge.pct} hasAccess={extras.coachNudge.hasAccess} /> : null}

      {data.training && !summary.hasPlan ? (
        <PlanBuildingCard>
          <FirstPlanCard t={t} aiReady={extras?.aiReady ?? true} />
        </PlanBuildingCard>
      ) : null}

      <TodayHero t={t} data={summary} />

      <div className="grid gap-4 sm:grid-cols-2">
        <WeightCard t={t} data={summary.weight} unitSystem={unitSystem} />
        <ProgressCard t={t} data={summary.progress} />
      </div>
    </div>
  );
}
