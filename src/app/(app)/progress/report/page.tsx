import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { getT } from '@/i18n/server';
import { requireUser } from '@/server/context';
import { reportViewData } from '@/features/progress/report-view-data';
import { ReportView } from '@/features/progress/report-view';

export const metadata: Metadata = { title: 'Resumen mensual' };

export default async function MonthlyReportPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const [{ t, locale }, ctx, sp] = await Promise.all([getT(), requireUser(), searchParams]);
  const data = await reportViewData(ctx.profile, sp.m);
  const r18 = t.report;

  return (
    <div className="space-y-4">
      <Link
        href="/progress"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t.nav.progress}
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{r18.title}</h1>
        <p className="text-sm text-muted-foreground">{r18.subtitle}</p>
      </div>

      <ReportView t={t} locale={locale} data={data} />
    </div>
  );
}
