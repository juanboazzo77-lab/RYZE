import type { Metadata } from 'next';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { getT } from '@/i18n/server';
import { requireUser } from '@/server/context';
import { can } from '@/server/entitlements';
import { signOutAction } from '@/app/(auth)/actions';
import { AppearancePanel } from '@/features/settings/appearance-panel';
import { fill, GYM } from '@/features/gym/copy';
import { Button } from '@/components/ui/button';
import { SettingsList } from '@/features/settings/settings-list';

export const metadata: Metadata = { title: 'Ajustes' };

export default async function SettingsPage() {
  const [{ t }, ctx] = await Promise.all([getT(), requireUser()]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t.settings.title}</h1>

      <SettingsList
        t={t}
        gym={{ title: GYM.memberTitle, desc: ctx.gym ? fill(GYM.rowDescIn, { name: ctx.gym.name }) : GYM.rowDesc }}
        coachBadge={can(ctx.entitlement, 'coach_profile') ? undefined : t.pro.coachTierBadge}
      />

      <AppearancePanel unitSystem={ctx.profile.unitSystem} />

      <form action={signOutAction}>
        <Button type="submit" variant="outline" className="w-full">
          <LogOut className="size-4" />
          {t.auth.signOut}
        </Button>
      </form>

      <p className="pb-2 text-center text-xs text-muted-foreground">
        {ctx.email}
        {' · '}
        <Link href="/privacy" className="underline hover:text-foreground">
          {t.auth.privacyLink}
        </Link>
        {' · '}
        <Link href="/terms" className="underline hover:text-foreground">
          {t.auth.termsLink}
        </Link>
      </p>
    </div>
  );
}
