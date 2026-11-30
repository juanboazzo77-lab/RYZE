import Link from 'next/link';
import { DateTime } from 'luxon';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import type { Dictionary, Locale } from '@/i18n';
import { displayWeightDelta } from '@/lib/units';
import type { MonthlyReport } from './report';
import { ReportShare, type ReportStat } from './report-share';

export interface ReportViewData {
  /** yyyy-mm */
  month: string;
  currentMonth: string;
  report: MonthlyReport;
  name: string;
  unitSystem: 'METRIC' | 'IMPERIAL';
}

/** El resumen de un mes, con las flechas para ir a otro. */
export function ReportView({ t, locale, data }: { t: Dictionary; locale: Locale; data: ReportViewData }) {
  const { month, report: r, unitSystem } = data;
  const r18 = t.report;

  const first = DateTime.fromISO(`${month}-01`, { zone: 'utc' }).setLocale(locale);
  const label = first.toFormat('LLLL yyyy');
  const title = label.charAt(0).toUpperCase() + label.slice(1);
  const prev = first.minus({ months: 1 }).toFormat('yyyy-MM');
  const next = first.plus({ months: 1 }).toFormat('yyyy-MM');
  const isCurrent = month === data.currentMonth;

  const imperial = unitSystem === 'IMPERIAL';
  const stats: ReportStat[] = [];
  if (r.workouts > 0) {
    stats.push({ value: String(r.workouts), label: r18.workouts });
    stats.push({
      value: r.minutes >= 60 ? `${(r.minutes / 60).toFixed(1)} h` : `${r.minutes} min`,
      label: r18.timeTrained,
    });
    const vol = imperial ? r.volumeKg * 2.20462 : r.volumeKg;
    stats.push({
      value: vol >= 1000 ? `${(vol / 1000).toFixed(1)} ${imperial ? 'k lb' : 't'}` : `${Math.round(vol)} ${imperial ? 'lb' : 'kg'}`,
      label: r18.volume,
    });
  }
  if (r.records > 0) stats.push({ value: String(r.records), label: r18.records });
  if (r.weight && r.weight.changeKg !== 0) {
    const d = displayWeightDelta(r.weight.changeKg, unitSystem);
    stats.push({ value: `${d.value > 0 ? '+' : ''}${d.value} ${imperial ? 'lb' : 'kg'}`, label: r18.weight });
  }
  if (r.nutrition.adherencePct !== null && r.nutrition.loggedDays > 0) {
    stats.push({ value: `${r.nutrition.adherencePct}%`, label: r18.adherence });
  } else if (r.nutrition.loggedDays > 0) {
    stats.push({ value: String(r.nutrition.loggedDays), label: r18.mealDays });
  }

  return (
    <>
      <div className="flex items-center justify-between rounded-lg border bg-card px-2 py-1.5">
        <Link
          href={`/progress/report?m=${prev}`}
          aria-label={r18.prev}
          className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-secondary"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <span className="font-semibold">{title}</span>
        {isCurrent ? (
          <span className="size-9" />
        ) : (
          <Link
            href={`/progress/report?m=${next}`}
            aria-label={r18.next}
            className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-secondary"
          >
            <ChevronRight className="size-5" />
          </Link>
        )}
      </div>

      {!r.hasData || stats.length === 0 ? (
        <EmptyState illustration="chart" title={r18.empty} />
      ) : (
        <ReportShare title={title} name={data.name} stats={stats} shareText={r18.shareText} />
      )}
    </>
  );
}
