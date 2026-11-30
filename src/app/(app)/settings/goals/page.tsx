import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { getT } from '@/i18n/server';
import { requireUser } from '@/server/context';
import { goalsPageData } from '@/features/settings/page-data';
import { GoalsForm } from '@/features/settings/goals-form';
import { CoachAdviceCard } from '@/features/settings/coach-advice-card';

export const metadata: Metadata = { title: 'Objetivos' };

export default async function GoalsSettingsPage() {
  const [{ t }, { userId, profile }] = await Promise.all([getT(), requireUser()]);

  const data = await goalsPageData(userId, profile);
  if (!data) redirect('/onboarding');

  return (
    <div className="space-y-4">
      <Link href="/settings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" />
        {t.settings.title}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{t.goals.title}</h1>

      {data.coachNote ? <CoachAdviceCard t={t} note={data.coachNote} /> : null}

      <GoalsForm initial={data.initial} unitSystem={data.unitSystem} calc={data.calc} />
    </div>
  );
}
