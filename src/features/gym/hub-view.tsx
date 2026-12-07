import { ContentName } from '@/lib/content-i18n/content-name';
import Link from 'next/link';
import { CalendarCheck, ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { MemberMessage } from '@/server/gym-messages';
import type { MemberRoutine } from '@/server/gym-routines';
import { countExercises, levelLabel } from './routines';

/** Lo del gimnasio del socio: avisos, clases, retos y rutinas. La usan la web y la app. */
export function GymHubView({ gymName, routines, messages }: { gymName: string | null; routines: MemberRoutine[]; messages: MemberMessage[] }) {
  return (
    <div className="space-y-4">
      <Link href="/training" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" />
        Entrenamiento
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{gymName ?? 'Tu gimnasio'}</h1>
        <p className="text-sm text-muted-foreground">Todo lo de tu gimnasio, en un solo lugar.</p>
      </div>

      {messages.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Avisos de tu gimnasio</h2>
          <ul className="space-y-2">
            {messages.map((m) => (
              <li key={m.id} className="space-y-1 rounded-xl border bg-card p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">{m.title}</p>
                  <p className="text-xs text-muted-foreground">{new Date(m.createdAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}</p>
                </div>
                <p className="whitespace-pre-line text-muted-foreground">{m.body}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href="/training/gym/clases" className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-accent">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <CalendarCheck className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Reservar clase</span>
            <span className="block text-xs text-muted-foreground">Elegí día y horario</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
        <Link href="/training/gym/retos" className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-accent">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Trophy className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Retos</span>
            <span className="block text-xs text-muted-foreground">Sumate y mirá el ranking</span>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" />
        </Link>
      </div>

      <h2 className="text-lg font-semibold">Rutinas de tu gimnasio</h2>

      {routines.length === 0 ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">Tu gimnasio todavía no cargó rutinas. Mientras tanto, usá tu plan de entrenamiento de Forza AI.</p>
      ) : (
        <ul className="space-y-3">
          {routines.map((r) => {
            const level = levelLabel(r.level);
            return (
              <li key={r.id}>
                <details className="group rounded-xl border bg-card">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold">{r.title}</p>
                      {r.description ? <p className="text-sm text-muted-foreground">{r.description}</p> : null}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {r.days.length} {r.days.length === 1 ? 'día' : 'días'} · {countExercises(r.days)} ejercicios
                      </p>
                    </div>
                    {level ? <Badge variant="secondary">{level}</Badge> : null}
                  </summary>
                  <div className="space-y-4 border-t p-4">
                    {r.days.map((d, i) => (
                      <div key={i} className="space-y-2">
                        <p className="text-sm font-semibold"><ContentName kind="day" name={d.name} /></p>
                        <ul className="divide-y rounded-lg border">
                          {d.exercises.map((e, j) => (
                            <li key={j} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                              <span className="min-w-0">
                                <ContentName kind="exercise" name={e.name} />
                                {e.note ? <span className="block text-xs text-muted-foreground">{e.note}</span> : null}
                              </span>
                              <span className="shrink-0 tabular-nums text-muted-foreground">{[e.sets && `${e.sets} x`, e.reps].filter(Boolean).join(' ')}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
