import type { ComponentProps } from 'react';
import { toast } from 'sonner';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UpsellCard } from '@/components/upsell-card';
import { DeleteAccountDialog } from '@/features/account/delete-account-dialog';
import { ExportButton } from '@/features/account/export-button';
import { CoachProfileForm } from '@/features/coach-profile/coach-profile-form';
import { NativeNotificationsCard } from '@/features/notifications/native-notifications-card';
import { NotificationToggles } from '@/features/notifications/notification-toggles';
import { CoachAdviceCard } from '@/features/settings/coach-advice-card';
import { GoalsForm } from '@/features/settings/goals-form';
import { ProfileForm } from '@/features/settings/profile-form';
import { SportsManager } from '@/features/sports/sports-manager';
import { RemoteScreen } from '../online/remote-screen';
import { PageHeader } from '../page-header';
import { useText } from '../strings';
import { Card as Notice } from '../ui';
import type { PageProps } from './types';

const back = (t: PageProps['t']) => ({ href: '/settings', label: t.settings.title });

export function ProfilePage({ t }: PageProps) {
  const s = useText();
  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.profile.title} />
      <RemoteScreen<ComponentProps<typeof ProfileForm> | null> action="settings.profile">
        {(data) => (data ? <ProfileForm {...data} /> : <Notice className="text-sm text-muted-foreground">{s.finishSignupOnWeb}</Notice>)}
      </RemoteScreen>
    </div>
  );
}

type GoalsData = (ComponentProps<typeof GoalsForm> & { coachNote: string | null }) | null;

export function GoalsPage({ t }: PageProps) {
  const s = useText();
  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.goals.title} />
      <RemoteScreen<GoalsData> action="settings.goals">
        {(data) =>
          data ? (
            <>
              {data.coachNote ? <CoachAdviceCard t={t} note={data.coachNote} /> : null}
              <GoalsForm initial={data.initial} unitSystem={data.unitSystem} calc={data.calc} />
            </>
          ) : (
            <Notice className="text-sm text-muted-foreground">{s.finishSignupOnWeb}</Notice>
          )
        }
      </RemoteScreen>
    </div>
  );
}

export function SportsPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.sports.title} subtitle={t.sports.subtitle} />
      <RemoteScreen<ComponentProps<typeof SportsManager>['sports']> action="sports.screen">
        {(sports) => <SportsManager sports={sports} />}
      </RemoteScreen>
    </div>
  );
}

type AboutData = { locked: true } | ({ locked: false } & ComponentProps<typeof CoachProfileForm>);

export function AboutPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.coachProfile.title} subtitle={t.coachProfile.subtitle} />
      <RemoteScreen<AboutData> action="coachProfile.screen">
        {(data) =>
          data.locked ? (
            <UpsellCard
              t={t}
              title={t.pro.coachTierTitle}
              badge={t.pro.coachTierBadge}
              description={t.pro.coachProfileDesc}
              ctaHref="/settings/plans"
              ctaLabel={t.pro.viewPlans}
            />
          ) : (
            <CoachProfileForm initial={data.initial} sex={data.sex} hasSport={data.hasSport} />
          )
        }
      </RemoteScreen>
    </div>
  );
}

export function NotificationsPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.notifications.title} subtitle={t.notifications.subtitle} />
      {/* El permiso del teléfono se ve y se prueba sin internet. */}
      <NativeNotificationsCard />
      <RemoteScreen<ComponentProps<typeof NotificationToggles>['initial']> action="notifications.screen">
        {(prefs) => <NotificationToggles initial={prefs} />}
      </RemoteScreen>
    </div>
  );
}

export function AccountPage({ t }: PageProps) {
  const s = useText();

  /**
   * La app no puede "descargar" como el navegador: abre la hoja de compartir del teléfono y, donde no se puede, guarda
   * el archivo en Documentos.
   */
  async function saveExport(filename: string, content: string) {
    const file = new File([content], filename, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        // Cerrar la hoja de compartir no es un error.
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
    await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Documents, encoding: Encoding.UTF8 });
    toast.success(`${s.exportSaved} ${filename}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader back={back(t)} title={t.account.title} />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t.account.exportTitle}</CardTitle>
          <CardDescription>{t.account.exportDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <ExportButton save={saveExport} />
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-destructive">{t.account.dangerTitle}</CardTitle>
          <CardDescription>{t.account.dangerDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountDialog />
        </CardContent>
      </Card>
    </div>
  );
}
