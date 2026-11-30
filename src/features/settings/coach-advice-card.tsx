import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Dictionary } from '@/i18n';

/** El consejo del coach en la pantalla de objetivos. */
export function CoachAdviceCard({ t, note }: { t: Dictionary; note: string }) {
  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{t.goals.coachAdviceTitle}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0 text-sm text-muted-foreground">
        {note.split('\n\n').map((para, i) => (
          <p key={i}>{para}</p>
        ))}
        <p className="text-xs text-muted-foreground/70">{t.goals.coachAdviceHint}</p>
      </CardContent>
    </Card>
  );
}
