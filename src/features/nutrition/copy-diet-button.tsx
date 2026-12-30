'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/provider';
import type { DietMealState } from '@/lib/sync/nutrition';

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

/** Con una dieta guardada: la entrada para verla o armar otra. */
export function MyDietLink() {
  const t = useT();
  return (
    <Button variant="outline" className="w-full" asChild>
      <Link href="/nutrition/plan">
        <Sparkles className="size-4" />
        {t.nutrition.diet.manage}
      </Link>
    </Button>
  );
}

/**
 * "Copiar de mi dieta", al pie de cada comida: trae esa comida de la última dieta generada.
 * Sin dieta lleva a armar una; si la dieta no tiene esa comida lo dice; si el plan no incluye dietas, a los planes.
 */
export function CopyDietMealButton({
  state,
  mealLabel,
  onCopy,
}: {
  state: DietMealState;
  mealLabel: string;
  onCopy: () => Promise<void>;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const label = t.nutrition.diet.copyMeal;

  if (state === 'none' || state === 'locked') {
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
        if (state === 'missing') {
          toast.info(t.nutrition.diet.missingMeal.replace('{meal}', mealLabel));
          return;
        }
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
