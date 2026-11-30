import Link from 'next/link';
import { Sparkles, ChevronRight, Crown } from 'lucide-react';
import { interpolate } from '@/i18n/interpolate';
import type { Dictionary } from '@/i18n';

/** El aviso del inicio sobre el perfil de coaching. Lo usan la web y la app. */
export function CoachProfileNudgeView({ t, pct, hasAccess }: { t: Dictionary; pct: number; hasAccess: boolean }) {
  const c = t.coachProfile;
  return (
    <Link
      href={hasAccess ? '/settings/about' : '/settings/plans'}
      className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3 transition-colors hover:bg-primary/10"
    >
      {hasAccess ? (
        <Sparkles className="size-5 shrink-0 text-primary" />
      ) : (
        <Crown className="size-5 shrink-0 text-primary" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{hasAccess ? c.nudgeTitle : c.upsellNudgeTitle}</p>
        <p className="text-xs text-muted-foreground">
          {hasAccess ? interpolate(c.nudgeBody, { n: pct }) : c.upsellNudgeBody}
        </p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
