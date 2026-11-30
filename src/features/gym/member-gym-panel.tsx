'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { joinGym, leaveMyGym, setMyShareActivity } from './actions';
import { fill, gymText } from './copy';

export interface MemberTrial {
  state: 'ACTIVE' | 'ENDED';
  daysLeft: number;
}

/** Ajustes del socio: ingresar el código de su gimnasio (prueba de 3 días), decidir qué comparte con él, o salir del actual. */
export function MemberGymPanel({
  gymName,
  gymCode,
  shareActivity,
  trial,
  initialCode = '',
  storeApp = false,
}: {
  gymName: string | null;
  gymCode?: string | null;
  shareActivity: boolean;
  trial?: MemberTrial | null;
  initialCode?: string;
  /** En la app de las tiendas no se invita a pagar por fuera. */
  storeApp?: boolean;
}) {
  const copy = gymText(storeApp);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [share, setShare] = useState(shareActivity);
  const [code, setCode] = useState(initialCode);
  const [joinShare, setJoinShare] = useState(false);

  function join() {
    start(async () => {
      const res = await joinGym({ code, share: joinShare });
      if (res.ok && res.data) {
        // Si ya había usado su prueba gratis, se conecta pero no recibe otra.
        if (new Date(res.data.trialEndsAt).getTime() > Date.now()) toast.success(fill(copy.joined, { name: res.data.gymName }));
        else toast.message(fill(copy.joinedNoTrial, { name: res.data.gymName }));
        router.refresh();
      } else if (res.reason === 'ALREADY_MEMBER') toast.error(copy.errAlready);
      else toast.error(copy.errInvalidCode);
    });
  }

  if (gymName) {
    return (
      <div className="space-y-4 rounded-xl border p-4">
        <div className="space-y-1">
          <p className="font-semibold">{fill(copy.inGymTitle, { name: gymName })}</p>
          <p className="text-sm text-muted-foreground">{trial ? '' : copy.inGymText}</p>
        </div>

        {trial ? (
          <div className={`space-y-2 rounded-lg border p-3 ${trial.state === 'ENDED' ? 'border-warning/50 bg-warning/10' : 'bg-secondary/50'}`}>
            <p className="text-sm font-semibold">
              {trial.state === 'ACTIVE' ? fill(copy.trialActiveTitle, { days: trial.daysLeft === 1 ? '1 día' : `${trial.daysLeft} días` }) : copy.trialEndedTitle}
            </p>
            <p className="text-xs text-muted-foreground">{fill(trial.state === 'ACTIVE' ? copy.trialActiveText : copy.trialEndedText, { name: gymName })}</p>
            {!storeApp && gymCode ? (
              <Link href={`/g/${gymCode}`} className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
                {copy.activatePlan}
              </Link>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-3 rounded-lg bg-secondary/50 p-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-medium">{copy.shareTitle}</p>
            <p className="text-xs text-muted-foreground">{copy.shareText}</p>
          </div>
          <Switch
            checked={share}
            disabled={pending}
            aria-label={copy.shareTitle}
            onCheckedChange={(v) => {
              setShare(v);
              start(async () => {
                const res = await setMyShareActivity({ share: v });
                if (!res.ok) {
                  setShare(!v);
                  toast.error(copy.error);
                }
              });
            }}
          />
        </div>

        <Button
          variant="outline"
          disabled={pending}
          onClick={() => {
            if (!confirm(copy.leaveConfirm)) return;
            start(async () => {
              await leaveMyGym();
              toast.success(copy.left);
              router.refresh();
            });
          }}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {copy.leave}
        </Button>
      </div>
    );
  }

  // Sin gimnasio: puede ingresar el código que le pasó su gimnasio (prueba de 3 días).
  return (
    <div className="space-y-3 rounded-xl border p-4">
      <div className="space-y-1">
        <p className="font-semibold">{copy.noGymTitle}</p>
        <p className="text-sm text-muted-foreground">{copy.noGymText}</p>
      </div>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">{copy.codeLabel}</span>
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={copy.codePlaceholder} maxLength={12} autoCapitalize="characters" autoComplete="off" className="font-mono uppercase tracking-wider" />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={joinShare} onChange={(e) => setJoinShare(e.target.checked)} />
        <span>
          {copy.joinShareLabel}
          <span className="block text-xs text-muted-foreground">{copy.joinShareHelp}</span>
        </span>
      </label>
      <Button disabled={pending || code.trim().length < 8} onClick={join}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : null}
        {pending ? copy.joining : copy.join}
      </Button>
    </div>
  );
}
