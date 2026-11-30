import type { ComponentProps } from 'react';
import { GymChallengesView } from '@/features/gym/challenges-view';
import { GymClassesView } from '@/features/gym/classes-view';
import { GYM } from '@/features/gym/copy';
import { GymHubView } from '@/features/gym/hub-view';
import { MemberGymPanel } from '@/features/gym/member-gym-panel';
import { RemoteScreen } from '../online/remote-screen';
import { PageHeader } from '../page-header';
import type { PageProps } from './types';

export function GymHubPage() {
  return (
    <RemoteScreen<ComponentProps<typeof GymHubView>> action="gym.hub">
      {(data) => <GymHubView {...data} />}
    </RemoteScreen>
  );
}

export function GymClassesPage() {
  return (
    <RemoteScreen<Omit<ComponentProps<typeof GymClassesView>, 'inviteCode' | 'storeApp'>> action="gym.classes">
      {(data) => <GymClassesView {...data} inviteCode={null} storeApp />}
    </RemoteScreen>
  );
}

export function GymChallengesPage() {
  return (
    <RemoteScreen<ComponentProps<typeof GymChallengesView>> action="gym.challenges">
      {(data) => <GymChallengesView {...data} />}
    </RemoteScreen>
  );
}

type SettingsData = Pick<ComponentProps<typeof MemberGymPanel>, 'gymName' | 'shareActivity' | 'trial'>;

export function GymSettingsPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/settings', label: t.settings.title }} title={GYM.memberTitle} />
      <RemoteScreen<SettingsData> action="gym.settings">
        {(data) => (
          <>
            {/* Al entrar o salir de un gimnasio la pantalla arranca de cero. */}
            <MemberGymPanel key={data.gymName ?? ''} {...data} storeApp />
          </>
        )}
      </RemoteScreen>
    </div>
  );
}
