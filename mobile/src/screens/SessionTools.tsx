import { useContentNames } from '@/lib/content-i18n/use-content-names';
import { useState } from 'react';
import { ArrowRightLeft, PlayCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { TechniqueDialogButton } from '@/features/technique/technique-check';
import { ExerciseDemo } from '@/features/training/exercise-demo';
import { exerciseMedia } from '@/features/training/exercise-media';
import type { Dictionary } from '@/i18n';
import { interpolate } from '@/i18n/interpolate';
import type { LibraryExercise } from '@/lib/sync/data';
import { variantsOf } from '@/lib/sync/library';
import type { DraftExercise } from '@/lib/sync/workout';
import { useOnline } from '../platform/use-online';
import { useText } from '../strings';

/** Lo que se puede hacer con un ejercicio mientras se entrena: ver cómo se hace, cambiarlo por una variante o sacarlo. */
export function ExerciseTools({
  t,
  ex,
  library,
  usedIds,
  onSwap,
  onRemove,
}: {
  t: Dictionary;
  ex: DraftExercise;
  library: LibraryExercise[];
  /** Los ejercicios que ya están en el entrenamiento: no se ofrecen como variante. */
  usedIds: string[];
  onSwap: (next: LibraryExercise) => void;
  onRemove: () => void;
}) {
  const names = useContentNames();
  const ts = t.training.session;
  const s = useText();
  const online = useOnline();
  const [swapping, setSwapping] = useState(false);
  const variants = swapping ? variantsOf(library, ex.exerciseId, usedIds) : [];

  return (
    <div className="flex flex-wrap border-t bg-secondary/40 px-2 py-1.5">
      {exerciseMedia(ex.name) ? (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs">
              <PlayCircle className="size-3.5" />
              {t.training.guide.demo}
            </Button>
          </DialogTrigger>
          <DialogContent className="gap-3 p-4">
            <DialogHeader>
              <DialogTitle>{names.exercise(ex.name)}</DialogTitle>
            </DialogHeader>
            {/* Las fotos se bajan de internet: sin señal se dice en vez de mostrar un cuadro roto. */}
            {online ? <ExerciseDemo name={ex.name} /> : <p className="py-4 text-center text-sm text-muted-foreground">{s.needsInternet}</p>}
          </DialogContent>
        </Dialog>
      ) : null}

      {ex.type === 'CARDIO' ? null : <TechniqueDialogButton exerciseId={ex.exerciseId} exerciseName={names.exercise(ex.name)} />}

      <Dialog open={swapping} onOpenChange={setSwapping}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs">
            <ArrowRightLeft className="size-3.5" />
            {ts.busyMachine}
          </Button>
        </DialogTrigger>
        <DialogContent className="gap-2 p-4">
          <DialogHeader>
            <DialogTitle>{interpolate(ts.variantsTitle, { name: names.exercise(ex.name) })}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">{ts.variantsHint}</p>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {variants.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">{ts.variantsEmpty}</p>
            ) : (
              <ul className="divide-y">
                {variants.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSwap(v);
                        setSwapping(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left active:bg-secondary"
                    >
                      <span className="text-sm font-medium">{names.exercise(v.name)}</span>
                      <span className="text-xs text-muted-foreground">{v.equipment ? names.equipment(v.equipment) : null}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-destructive" onClick={onRemove}>
        <Trash2 className="size-3.5" />
        {t.training.remove}
      </Button>
    </div>
  );
}
