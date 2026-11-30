import 'server-only';
import { DateTime } from 'luxon';
import type { Profile } from '@prisma/client';
import { getMonthlyReport, resolveMonth } from './report';
import type { ReportViewData } from './report-view';

export async function reportViewData(profile: Profile, asked: string | undefined): Promise<ReportViewData> {
  const month = resolveMonth(asked, profile.timezone);
  return {
    month,
    currentMonth: DateTime.now().setZone(profile.timezone).toFormat('yyyy-MM'),
    report: await getMonthlyReport(profile, month),
    name: profile.name ?? '',
    unitSystem: profile.unitSystem,
  };
}
