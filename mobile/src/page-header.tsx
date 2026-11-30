import { ArrowLeft } from 'lucide-react';
import Link from './online/next-link';

/** El encabezado de las pantallas internas, como en la web: volver, título y una línea que explica. */
export function PageHeader({
  back,
  title,
  subtitle,
}: {
  /** A qué dirección se vuelve y cómo se llama. */
  back?: { href: string; label: string };
  /** Sin título: la pantalla compartida ya trae el suyo. */
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="space-y-1">
      {back ? (
        <Link href={back.href} className="inline-flex items-center gap-1 py-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {back.label}
        </Link>
      ) : null}
      {title ? <h1 className="text-2xl font-bold tracking-tight">{title}</h1> : null}
      {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}
