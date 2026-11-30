import { DateTime } from 'luxon';
import type { WeeklyCheckin } from '@prisma/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UpsellCard } from '@/components/upsell-card';
import { PhysiqueReport } from '@/features/physique/physique-report';
import type { PhysiqueEntry } from '@/features/physique/queries';
import { interpolate } from '@/i18n/interpolate';
import type { Dictionary, Locale } from '@/i18n';
import { ApplyAdjustments } from './apply-adjustments';
import { CheckinForm } from './checkin-form';
import { CheckinReview } from './checkin-review';
import { CheckinTraining } from './checkin-training';
import type { WeekStats } from './queries';
import { trainingHasChanges, type CheckinProposal, type TrainingProposal } from './schema';

export type CheckinViewData =
  | { locked: true }
  | {
      locked: false;
      currentWeekStart: string;
      period: { startISO: string; endISO: string };
      stats: WeekStats;
      existing: WeeklyCheckin | null;
      history: Array<{ id: string; weekStart: string; periodStart: string | null; periodEnd: string | null; aiSummary: string | null }>;
      latestReport: PhysiqueEntry | null;
      blocked: boolean;
      isCoachTier: boolean;
    };

/** La revisión semanal. La usan la página de la web y la app. */
export function CheckinView({ t, locale, data }: { t: Dictionary; locale: Locale; data: CheckinViewData }) {
  if (data.locked) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">{t.checkin.title}</h1>
        <UpsellCard t={t} description={t.pro.checkinDesc} ctaHref="/settings/plans" ctaLabel={t.pro.viewPlans} />
      </div>
    );
  }

  const { existing, latestReport, blocked } = data;
  const reportThisWeek =
    latestReport && latestReport.createdAt.slice(0, 10) >= data.currentWeekStart ? latestReport : null;
  const doneThisWeek = existing?.status === 'REVIEWED' || existing?.status === 'APPLIED';
  const s = data.stats;
  const na = t.checkin.stats.noData;
  const day = (isoDate: string, format: string) =>
    DateTime.fromISO(isoDate, { zone: 'utc' }).setLocale(locale).toFormat(format);

  // Lo que propuso el Coach y si ya se aplicó (las revisiones viejas se aplicaban solas).
  const nutritionProposal = (existing?.aiProposal as CheckinProposal | null) ?? null;
  const trainingProposal = (existing?.aiTrainingProposal as unknown as TrainingProposal | null) ?? null;
  const hasAdjustments =
    (nutritionProposal?.kind === 'nutrition_targets' && nutritionProposal.to !== null) ||
    (trainingProposal !== null && trainingHasChanges(trainingProposal));
  const adjustmentsApplied = existing?.status === 'APPLIED';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.checkin.title}</h1>
        <p className="text-sm text-muted-foreground">
          {interpolate(t.checkin.weekOf, {
            from: day(data.period.startISO, 'd LLL'),
            to: day(data.period.endISO, 'd LLL'),
          })}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t.checkin.summaryTitle}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <StatBox label={t.checkin.stats.workouts} value={`${s.workoutsCompleted}/${s.workoutsPlanned}`} />
          <StatBox label={t.checkin.stats.avgWeight} value={s.avgWeightKg === null ? na : `${s.avgWeightKg} kg`} />
          <StatBox
            label={t.checkin.stats.weightChange}
            value={s.weightChangeKg === null ? na : `${s.weightChangeKg > 0 ? '+' : ''}${s.weightChangeKg} kg`}
          />
          <StatBox label={t.checkin.stats.kcalAdherence} value={s.kcalAdherencePct === null ? na : `${s.kcalAdherencePct}%`} />
          <StatBox
            label={t.checkin.stats.proteinAdherence}
            value={s.proteinAdherencePct === null ? na : `${s.proteinAdherencePct}%`}
          />
          <StatBox label={t.checkin.stats.avgSteps} value={s.avgSteps === null ? na : s.avgSteps.toLocaleString('es-AR')} />
        </CardContent>
      </Card>

      {existing?.aiSummary ? (
        <CheckinReview
          summary={existing.aiSummary}
          proposal={nutritionProposal}
          isCoachTier={data.isCoachTier}
          applied={adjustmentsApplied}
        />
      ) : null}

      {existing?.aiTrainingProposal ? (
        <CheckinTraining proposal={existing.aiTrainingProposal as unknown as TrainingProposal} applied={adjustmentsApplied} />
      ) : null}

      {hasAdjustments && doneThisWeek ? <ApplyAdjustments applied={adjustmentsApplied} /> : null}

      {latestReport ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {t.physique.title} · {DateTime.fromISO(latestReport.createdAt).setLocale(locale).toFormat('d LLL')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <PhysiqueReport report={latestReport.report} />
            <p className="mt-2 text-[11px] text-muted-foreground/70">{t.checkin.photos.notStored}</p>
          </CardContent>
        </Card>
      ) : null}

      {existing?.aiPhotoNote && !reportThisWeek ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t.checkin.photos.analysisTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            <p className="text-sm text-muted-foreground">{existing.aiPhotoNote}</p>
            <p className="text-[11px] text-muted-foreground/70">{t.checkin.photos.notStored}</p>
          </CardContent>
        </Card>
      ) : null}

      {blocked || doneThisWeek ? (
        <Card>
          <CardContent className="py-4 text-sm text-muted-foreground">
            {blocked ? t.checkin.cadenceNote : t.checkin.alreadyDone}
          </CardContent>
        </Card>
      ) : (
        <CheckinForm existing={existing} />
      )}

      <p className="text-center text-xs text-muted-foreground">{t.checkin.recommendation}</p>

      {data.history.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t.checkin.history}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y pt-0">
            {data.history.map((h) => (
              <div key={h.id} className="py-2.5">
                <p className="text-sm font-medium">
                  {h.periodStart && h.periodEnd
                    ? interpolate(t.checkin.weekOf, {
                        from: day(h.periodStart, 'd LLL'),
                        to: day(h.periodEnd, 'd LLL yyyy'),
                      })
                    : day(h.weekStart, 'd LLL yyyy')}
                </p>
                {h.aiSummary ? <p className="mt-0.5 text-xs text-muted-foreground">{h.aiSummary}</p> : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-2.5 text-center">
      <p className="font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
