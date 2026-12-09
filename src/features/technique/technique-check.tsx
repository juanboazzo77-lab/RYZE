'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Loader2, Lock, Sparkles, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { cn } from '@/lib/utils';
import { extractFrames, FrameError, MAX_VIDEO_SECONDS } from '@/lib/video/extract-frames';
import { packFrames } from '@/lib/video/frames-payload';
import { analyzeTechniqueAction, techniqueStatusAction } from './actions';
import { TECHNIQUE_NOTE_MAX, type TechniqueReport, type TechniqueStatus } from './schema';

type Phase = 'idle' | 'reading' | 'analyzing';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Subís un video de tu serie y la IA te dice qué corregir. El video se lee en el aparato y sólo viajan unos cuadros
 * sueltos; nada se guarda del video. Se corrige una vez por ejercicio: la corrección queda guardada y escrita en las
 * notas de ese ejercicio en tus rutinas. La usan la ficha del ejercicio (web y app) y la sesión de entrenamiento.
 */
function TechniquePanel({
  exerciseId,
  initial,
}: {
  exerciseId: string;
  /** Si ya se sabe (ficha del ejercicio); si no (sesión de entrenamiento), se pregunta al abrir. */
  initial?: TechniqueStatus;
}) {
  const t = useT();
  const tt = t.training.technique;
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<TechniqueStatus | null>(initial ?? null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** Lo que se acaba de recibir de la IA (guardado o no). */
  const [fresh, setFresh] = useState<{ report: TechniqueReport; at: string | null } | null>(null);
  const busy = phase !== 'idle';

  useEffect(() => {
    if (initial) return;
    let alive = true;
    techniqueStatusAction({ exerciseId })
      .then((res) => alive && setStatus(res.ok && res.data ? res.data : { allowed: true, saved: null }))
      // Sin señal no se puede saber: se deja intentar y el servidor decide.
      .catch(() => alive && setStatus({ allowed: true, saved: null }));
    return () => {
      alive = false;
    };
  }, [exerciseId, initial]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setFresh(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError(tt.errOffline);
      return;
    }
    setPhase('reading');
    let frames: string[];
    try {
      ({ frames } = await extractFrames(file));
    } catch (e) {
      setPhase('idle');
      const kind = e instanceof FrameError ? e.kind : 'unreadable';
      setError(
        kind === 'tooLong'
          ? interpolate(tt.errTooLong, { n: MAX_VIDEO_SECONDS })
          : kind === 'tooShort'
            ? tt.errTooShort
            : kind === 'tooBig'
              ? tt.errTooBig
              : tt.errRead,
      );
      return;
    }

    setPhase('analyzing');
    try {
      const res = await analyzeTechniqueAction({
        exerciseId,
        frames: packFrames(frames),
        note: note.trim() || undefined,
      });
      if (res.ok && res.data) {
        setFresh({ report: res.data.report, at: res.data.at });
        if (res.data.at) setStatus({ allowed: true, saved: { at: res.data.at, report: res.data.report } });
      } else if (res.error === 'FORBIDDEN') {
        setStatus({ allowed: false, saved: null });
      } else {
        setError(
          res.error === 'LIMIT_MONTH'
            ? tt.errLimit
            : res.error === 'BLOCKED'
            ? tt.errBlocked
            : res.error === 'BUSY' || res.error === 'TIMEOUT'
              ? tt.errBusy
              : res.error === 'NOT_CONFIGURED'
                ? tt.errNotConfigured
                : res.error === 'INVALID_OUTPUT'
                  ? tt.errInvalid
                  : // En la app, un corte de internet vuelve como un mensaje ya escrito.
                    res.error && res.error.length > 24
                    ? res.error
                    : tt.errGeneric,
        );
      }
    } catch {
      setError(tt.errGeneric);
    } finally {
      setPhase('idle');
    }
  }

  if (!status) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {tt.loading}
      </p>
    );
  }

  if (!status.allowed) {
    return (
      <div className="space-y-2 text-sm">
        <p className="flex items-start gap-2 text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" />
          {tt.locked}
        </p>
        <Button asChild size="sm" variant="outline">
          <Link href="/settings/plans">{t.pro.viewPlans}</Link>
        </Button>
      </div>
    );
  }

  // Ya corregido: se muestra lo guardado y no se pide otro video.
  const saved = status.saved;
  if (saved) {
    return (
      <div className="space-y-3">
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
          <span>
            {interpolate(tt.saved, { date: fmtDate(saved.at) })}. {tt.savedHint}
          </span>
        </p>
        <TechniqueReportView report={saved.report} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {fresh ? (
        <>
          <TechniqueReportView report={fresh.report} />
          <p className="text-xs font-medium text-warning">{tt.notCounted}</p>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{tt.tips}</p>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tt.notePh}
            maxLength={TECHNIQUE_NOTE_MAX}
            rows={2}
            disabled={busy}
            aria-label={tt.noteLabel}
          />
        </>
      )}

      <input
        ref={input}
        type="file"
        accept="video/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void onFile(f);
        }}
      />

      {error ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}

      <Button className="w-full" onClick={() => input.current?.click()} disabled={busy} variant={fresh ? 'outline' : 'default'}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : fresh ? <Video className="size-4" /> : <Sparkles className="size-4" />}
        {phase === 'reading' ? tt.reading : phase === 'analyzing' ? tt.analyzing : fresh ? tt.another : tt.pick}
      </Button>

      <p className="text-[11px] text-muted-foreground">
        {tt.onceHint} {tt.privacy}
      </p>
    </div>
  );
}

const LEVEL_STYLE = {
  GOOD: 'bg-success/15 text-success',
  MINOR: 'bg-warning/15 text-warning',
  MAJOR: 'bg-destructive/10 text-destructive',
} as const;

export function TechniqueReportView({ report }: { report: TechniqueReport }) {
  const tt = useT().training.technique;

  // Con imagen mala el problema es el video, no el ejercicio: se muestra el resumen y cómo grabar mejor.
  if (!report.matchesExercise && report.visibility !== 'POOR') {
    return (
      <div className="space-y-2 rounded-xl border bg-secondary/40 p-3 text-sm">
        <p className="font-medium">{tt.mismatch}</p>
        {report.summary ? <p className="text-muted-foreground">{report.summary}</p> : null}
      </div>
    );
  }

  const poor = report.visibility === 'POOR';
  return (
    <div className="space-y-3 text-sm">
      {poor ? null : (
        <span className={cn('inline-block rounded-full px-2.5 py-1 text-xs font-bold', LEVEL_STYLE[report.level])}>
          {tt.level[report.level]}
        </span>
      )}
      {report.visibility === 'PARTIAL' ? (
        <p className="text-xs text-muted-foreground">{tt.partial}</p>
      ) : null}
      {report.summary ? <p>{report.summary}</p> : null}

      {report.safety ? (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">{tt.safety}</p>
            <p>{report.safety}</p>
          </div>
        </div>
      ) : null}

      {report.strengths.length > 0 ? (
        <div className="space-y-1.5">
          <p className="font-semibold">{tt.strengths}</p>
          <ul className="space-y-1">
            {report.strengths.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {report.fixes.length > 0 ? (
        <div className="space-y-2">
          <p className="font-semibold">{tt.fixes}</p>
          <ol className="space-y-2">
            {report.fixes.map((f, i) => (
              <li key={i} className="rounded-xl border p-3">
                <p className="font-medium">
                  {i + 1}. {f.problem}
                </p>
                {f.why ? <p className="mt-1 text-xs text-muted-foreground">{f.why}</p> : null}
                {f.how ? (
                  <p className="mt-1.5">
                    <span className="font-semibold text-primary">{tt.how}: </span>
                    {f.how}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {report.nextFocus ? (
        <div className="rounded-xl bg-primary/10 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">{tt.next}</p>
          <p className="mt-0.5 font-medium">{report.nextFocus}</p>
        </div>
      ) : null}

      {report.filmingTips ? (
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold">{tt.filming}: </span>
          {report.filmingTips}
        </p>
      ) : null}

      <p className="text-[11px] text-muted-foreground">{tt.disclaimer}</p>
    </div>
  );
}

/** En la ficha del ejercicio. */
export function TechniqueCheck({
  exerciseId,
  status,
}: {
  exerciseId: string;
  /** Sin dato (un servidor más viejo): se pregunta al abrir. */
  status?: TechniqueStatus;
}) {
  const tt = useT().training.technique;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Video className="size-4 text-primary" />
          {tt.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <TechniquePanel exerciseId={exerciseId} initial={status} />
      </CardContent>
    </Card>
  );
}

/** En la sesión de entrenamiento: un botón que abre lo mismo en una ventana. */
export function TechniqueDialogButton({ exerciseId, exerciseName }: { exerciseId: string; exerciseName: string }) {
  const tt = useT().training.technique;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs">
          <Video className="size-3.5" />
          {tt.short}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-2 p-4">
        <DialogHeader>
          <DialogTitle>{interpolate(tt.dialogTitle, { name: exerciseName })}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <TechniquePanel exerciseId={exerciseId} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
