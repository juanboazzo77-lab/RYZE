import type { ComponentProps } from 'react';
import { DateTime } from 'luxon';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { UpsellCard } from '@/components/upsell-card';
import { MonthGrid } from '@/features/calendar/month-grid';
import { CheckinView, type CheckinViewData } from '@/features/checkin/checkin-view';
import { FriendsClient } from '@/features/friends/friends-client';
import { MealPlanFlow } from '@/features/nutrition/meal-plan-flow';
import { ProgressPhotos } from '@/features/progress/photos/progress-photos';
import { ReportView, type ReportViewData } from '@/features/progress/report-view';
import { addDaysISO, localTodayISO } from '@/lib/date';
import Link from '../online/next-link';
import { RemoteScreen } from '../online/remote-screen';
import { PageHeader } from '../page-header';
import { useText } from '../strings';
import { Card as Notice } from '../ui';
import type { PageProps } from './types';

const toProgress = (t: PageProps['t']) => ({ href: '/progress', label: t.nav.progress });

export function CheckinPage({ t, locale }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toProgress(t)} />
      <RemoteScreen<CheckinViewData> action="checkin.screen">
        {(data) => <CheckinView t={t} locale={locale} data={data} />}
      </RemoteScreen>
    </div>
  );
}

/** Las fotos viven sólo en este teléfono: se ven y se borran sin internet. */
export function PhotosPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toProgress(t)} title={t.progress.photosTitle} subtitle={t.progress.photosSubtitle} />
      <ProgressPhotos />
    </div>
  );
}

export function FriendsPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toProgress(t)} title={t.friends.title} subtitle={t.friends.subtitle} />
      <RemoteScreen<ComponentProps<typeof FriendsClient>> action="friends.screen">
        {(data) => <FriendsClient {...data} />}
      </RemoteScreen>
    </div>
  );
}

export function ReportPage({ t, locale, link }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toProgress(t)} title={t.report.title} subtitle={t.report.subtitle} />
      <RemoteScreen<ReportViewData> action="report.screen" args={{ month: link.query.m ?? null }}>
        {(data) => <ReportView t={t} locale={locale} data={data} />}
      </RemoteScreen>
    </div>
  );
}

type CalendarData = { monthISO: string } & ComponentProps<typeof MonthGrid>;

export function CalendarPage({ locale, link }: PageProps) {
  return (
    <RemoteScreen<CalendarData> action="calendar.screen" args={{ month: link.query.month ?? null }}>
      {({ monthISO, month, unitSystem }) => {
        const cursor = DateTime.fromISO(`${monthISO}-01`, { zone: 'utc' });
        const arrow = (offset: number, Icon: typeof ChevronLeft) => (
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/calendar?month=${cursor.plus({ months: offset }).toFormat('yyyy-LL')}`} aria-label={cursor.plus({ months: offset }).setLocale(locale).toFormat('LLLL')}>
              <Icon className="size-4" />
            </Link>
          </Button>
        );
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              {arrow(-1, ChevronLeft)}
              <h1 className="text-lg font-bold capitalize tracking-tight">{cursor.setLocale(locale).toFormat('LLLL yyyy')}</h1>
              {arrow(1, ChevronRight)}
            </div>
            <MonthGrid month={month} unitSystem={unitSystem} />
          </div>
        );
      }}
    </RemoteScreen>
  );
}

type MealPlanData =
  | { state: 'locked' | 'not_configured' | 'no_target' }
  | ({ state: 'ready' } & ComponentProps<typeof MealPlanFlow>);

export function MealPlanPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/nutrition', label: t.nutrition.title }} title={t.nutrition.mealPlan.title} />
      <RemoteScreen<MealPlanData> action="mealPlan.screen">
        {(data) =>
          data.state === 'locked' ? (
            <UpsellCard t={t} description={t.nutrition.mealPlan.upsell} ctaHref="/settings/plans" ctaLabel={t.pro.viewPlans} />
          ) : data.state === 'ready' ? (
            <MealPlanFlow todayISO={data.todayISO} target={data.target} saved={data.saved} />
          ) : (
            <EmptyState
              title={t.nutrition.mealPlan.title}
              description={data.state === 'no_target' ? t.nutrition.mealPlan.noTarget : t.coach.notConfigured}
            />
          )
        }
      </RemoteScreen>
    </div>
  );
}

/** El historial de comidas sale de lo guardado en el teléfono: se ve sin internet. */
export function NutritionHistoryPage({ t, locale, data }: PageProps) {
  const s = useText();
  const nutrition = data?.nutrition;
  const days = new Map<string, { kcal: number; proteinG: number; carbsG: number; fatG: number }>();
  if (data && nutrition) {
    // Los mismos 45 días que muestra la web.
    const today = localTodayISO(data.profile.timezone);
    const from = addDaysISO(today, -44);
    for (const e of nutrition.entries) {
      if (e.date < from || e.date > today) continue;
      const d = days.get(e.date) ?? { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
      days.set(e.date, { kcal: d.kcal + e.kcal, proteinG: d.proteinG + e.proteinG, carbsG: d.carbsG + e.carbsG, fatG: d.fatG + e.fatG });
    }
  }
  const list = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/nutrition', label: t.nutrition.title }} title={t.nutrition.history.title} />
      {!nutrition ? (
        <Notice className="text-sm text-muted-foreground">{s.needOnce}</Notice>
      ) : list.length === 0 ? (
        <Card className="p-4">
          <EmptyState compact illustration="calendar" title={t.nutrition.history.noDays} />
        </Card>
      ) : (
        <Card className="divide-y">
          {list.map(([date, d]) => (
            <Link key={date} href={`/nutrition?date=${date}`} className="flex items-center justify-between gap-3 px-4 py-3 active:bg-secondary/50">
              <span className="text-sm font-medium capitalize">{DateTime.fromISO(date, { zone: 'utc' }).setLocale(locale).toFormat('cccc d LLL')}</span>
              <span className="text-right text-xs text-muted-foreground tabular-nums">
                {Math.round(d.kcal)} kcal · P {Math.round(d.proteinG)} · C {Math.round(d.carbsG)} · G {Math.round(d.fatG)}
              </span>
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
