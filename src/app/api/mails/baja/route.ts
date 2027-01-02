import { setOptOut } from '@/server/mails/run';
import { verifyUnsubscribe } from '@/server/mails/token';

/**
 * Darse de baja de las novedades y recordatorios. Público: lo protege la firma del link.
 * GET solo muestra el botón (los antivirus abren los links solos); POST da de baja, y es también
 * lo que usa el botón "cancelar suscripción" de Gmail y Apple.
 */
export const dynamic = 'force-dynamic';

function page(status: number, body: string) {
  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Forza AI</title>
<style>body{font-family:system-ui,sans-serif;max-width:26rem;margin:15vh auto;padding:0 1.5rem;line-height:1.5;text-align:center}
button{font:inherit;font-weight:600;padding:.8rem 1.4rem;border:0;border-radius:.6rem;background:#111;color:#fff;cursor:pointer}
small{color:#666}</style></head><body>${body}</body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

const invalid = () =>
  page(400, '<p>El link no es válido. Escribinos a soporte@forzaai.app y te damos de baja.</p><small>This link is not valid.</small>');

function signedUser(req: Request): string | null {
  const q = new URL(req.url).searchParams;
  const u = q.get('u');
  return verifyUnsubscribe(u, q.get('t'), process.env.CRON_SECRET) ? u : null;
}

export async function GET(req: Request) {
  if (!signedUser(req)) return invalid();
  // Sin `action`: el formulario vuelve a esta misma dirección, con la firma.
  return page(
    200,
    '<p>¿No querés recibir más novedades ni recordatorios de Forza AI por mail?</p><form method="post"><button type="submit">Darme de baja</button></form><p><small>Unsubscribe from Forza AI emails.</small></p>',
  );
}

export async function POST(req: Request) {
  const userId = signedUser(req);
  if (!userId) return invalid();
  await setOptOut(userId);
  return page(200, '<p>Listo: no te vamos a mandar más novedades ni recordatorios.</p><small>Done. You will not receive these emails again.</small>');
}
