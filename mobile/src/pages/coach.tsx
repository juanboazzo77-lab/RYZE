import type { ComponentProps } from 'react';
import { CoachChat } from '@/features/coach/chat';
import { NewPlanFlow } from '@/features/coach/new-plan';
import { MemoryManager } from '@/features/coach-memory/memory-manager';
import { RemoteScreen } from '../online/remote-screen';
import { PageHeader } from '../page-header';
import { useText } from '../strings';
import { Card } from '../ui';
import type { PageProps } from './types';

type ChatData = { configured: false } | ({ configured: true } & Pick<ComponentProps<typeof CoachChat>, 'usage' | 'autoApply'> & {
      threads: ComponentProps<typeof CoachChat>['initialThreads'];
      history: ComponentProps<typeof CoachChat>['initialHistory'];
    });

/** El chat. Sin señal la conversación queda a la vista; mandar un mensaje avisa que no se pudo. */
export function CoachPage({ t }: PageProps) {
  const s = useText();
  return (
    <div className="space-y-3">
      <PageHeader title={t.coach.title} subtitle={t.coach.subtitle} />
      <RemoteScreen<ChatData> action="coach.screen" offlineText={s.coachNeedsInternet}>
        {(data) =>
          data.configured ? (
            <CoachChat initialThreads={data.threads} initialHistory={data.history} usage={data.usage} autoApply={data.autoApply} />
          ) : (
            <Card className="text-sm text-muted-foreground">{t.coach.notConfigured}</Card>
          )
        }
      </RemoteScreen>
    </div>
  );
}

export function MemoryPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/coach', label: t.coach.memory.back }} title={t.coach.memory.title} subtitle={t.coach.memory.subtitle} />
      <RemoteScreen<ComponentProps<typeof MemoryManager>['initial']> action="memory.screen">
        {(items) => <MemoryManager initial={items} />}
      </RemoteScreen>
    </div>
  );
}

type PlanData = { configured: false } | ({ configured: true } & Pick<ComponentProps<typeof NewPlanFlow>, 'initialDraft' | 'usage' | 'defaultDays' | 'sportName' | 'paywall'>);

export function NewPlanPage({ t, link }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/coach', label: t.coach.title }} title={t.coach.plan.title} />
      <RemoteScreen<PlanData> action="newPlan.screen">
        {(data) =>
          data.configured ? (
            <NewPlanFlow initialDraft={data.initialDraft} usage={data.usage} defaultDays={data.defaultDays} sportName={data.sportName} autoGenerate={link.query.auto === '1'} paywall={data.paywall} />
          ) : (
            <Card className="text-sm text-muted-foreground">{t.coach.notConfigured}</Card>
          )
        }
      </RemoteScreen>
    </div>
  );
}
