import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { getT } from '@/i18n/server';
import { requireUser } from '@/server/context';
import { profileFormData, profileSportData } from '@/features/settings/page-data';
import { ProfileForm } from '@/features/settings/profile-form';

export const metadata: Metadata = { title: 'Perfil' };

export default async function ProfileSettingsPage() {
  const [{ t }, { profile }] = await Promise.all([getT(), requireUser()]);

  const initial = profileFormData(profile);
  if (!initial) redirect('/onboarding');
  const sport = await profileSportData(profile);

  return (
    <div className="space-y-4">
      <Link href="/settings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" />
        {t.settings.title}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{t.profile.title}</h1>
      <ProfileForm initial={{ ...initial, sportFocus: sport.sportFocus }} hasSport={sport.hasSport} unitSystem={profile.unitSystem} />
    </div>
  );
}
