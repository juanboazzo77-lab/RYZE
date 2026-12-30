'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/provider';

/** "Copiar mi dieta", arriba de las comidas del día. La usan la web y la app; cada una dice cómo se copia. */
export function CopyDietButton({
  locked,
  onCopy,
}: {
  /** El plan no incluye dietas: el botón lleva a los planes. */
  locked: boolean;
  onCopy: () => Promise<void>;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const label = t.nutrition.diet.copy;

  if (locked) {
    return (
      <Button variant="outline" className="w-full" asChild>
        <Link href="/settings/plans">
          <ClipboardList className="size-4" />
          {label}
        </Link>
      </Button>
    );
  }
  return (
    <Button
      className="w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await onCopy();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ClipboardList className="size-4" />}
      {label}
    </Button>
  );
}

/**
 * "Copiar de mi dieta", al pie de cada comida: trae esa comida de la última dieta generada.
 * Sin dieta (o si la dieta no tiene esa comida) lleva a armar una; si el plan no incluye dietas, a los planes.
 */
/** ready: la dieta tiene esa comida · none: no hay dieta o no la trae · locked: el plan no incluye dietas. */
export type DietMealState = 'ready' | 'none' | 'locked';

export function CopyDietMealButton({
  state,
  onCopy,
}: {
  state: DietMealState;
  onCopy: () => Promise<void>;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const label = t.nutrition.diet.copyMeal;

  if (state !== 'ready') {
    return (
      <Button variant="ghost" size="sm" className="text-muted-foreground" asChild>
        <Link href={state === 'locked' ? '/settings/plans' : '/nutrition/plan'}>
          <ClipboardList className="size-4" />
          {label}
        </Link>
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-muted-foreground"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await onCopy();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ClipboardList className="size-4" />}
      {label}
    </Button>
  );
}
