import Link from 'next/link';
import { Bell, ChevronRight, CreditCard, Dumbbell, ShieldCheck, Sparkles, Target, Trophy, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { Dictionary } from '@/i18n';

/** Las secciones de ajustes. */
export function SettingsList({
  t,
  gym,
  coachBadge,
}: {
  t: Dictionary;
  gym: { title: string; desc: string };
  /** El nombre del plan que hace falta para el perfil del coach, si no lo tiene. */
  coachBadge?: string;
}) {
  const rows: Array<{ href: string; icon: typeof User; title: string; desc: string; badge?: string }> = [
    { href: '/settings/profile', icon: User, title: t.settings.profile, desc: t.settings.profileDesc },
    { href: '/settings/goals', icon: Target, title: t.settings.goals, desc: t.settings.goalsDesc },
    { href: '/settings/sports', icon: Trophy, title: t.settings.sports, desc: t.settings.sportsDesc },
    { href: '/settings/gym', icon: Dumbbell, title: gym.title, desc: gym.desc },
    { href: '/settings/about', icon: Sparkles, title: t.coachProfile.settingsRow, desc: t.coachProfile.settingsRowDesc, badge: coachBadge },
    { href: '/settings/plans', icon: CreditCard, title: t.plans.title, desc: t.plans.settingsDesc },
    { href: '/settings/notifications', icon: Bell, title: t.settings.notifications, desc: t.settings.notificationsDesc },
    { href: '/settings/account', icon: ShieldCheck, title: t.settings.account, desc: t.settings.accountDesc },
  ];

  return (
    <Card className="divide-y">
      {rows.map((r) => (
        <Link key={r.href} href={r.href} className="block hover:bg-secondary/50">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <r.icon className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-medium">
                {r.title}
                {r.badge ? <Badge className="text-[10px]">{r.badge}</Badge> : null}
              </div>
              <div className="truncate text-xs text-muted-foreground">{r.desc}</div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </div>
        </Link>
      ))}
    </Card>
  );
}
