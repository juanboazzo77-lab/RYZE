import { getUserContext } from '@/server/context';
import { isAdmin } from '@/server/admin';
import { overview, sendNews, sendTests, setAutomatic } from '@/server/mails/run';
import { buildMail, MAIL_KINDS, type MailKind } from '@/server/mails/texts';

/** Página de administrador (solo `ADMIN_EMAILS`) para probar, mandar y prender los mails. */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const notFound = () => new Response('Not found', { status: 404 });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function admin() {
  const ctx = await getUserContext();
  return ctx && isAdmin(ctx.email) ? ctx : null;
}

const TITLES: Record<MailKind, string> = {
  news: 'Novedades (la mandás vos, una vez)',
  welcome: 'Bienvenida (automática, al registrarse)',
  inactive: 'Inactivos (automática, a los 7 días sin usar la app)',
};

const button = (action: string, label: string, extra = '') =>
  `<form method="post">${extra}<button name="action" value="${action}">${label}</button></form>`;

export async function GET(req: Request) {
  const ctx = await admin();
  if (!ctx) return notFound();
  const o = await overview();
  const msg = new URL(req.url).searchParams.get('msg');

  const previews = MAIL_KINDS.map((kind) => {
    const m = buildMail(kind, { locale: 'ES', name: ctx.profile.name, unsubscribeUrl: '(link de baja de cada persona)' });
    return `<details><summary>${TITLES[kind]}: <b>${esc(m.subject)}</b></summary><pre>${esc(m.text)}</pre></details>`;
  }).join('');

  const news =
    o.newsPending === 0
      ? `<p>Ya salió a ${o.newsSent} personas.</p>`
      : button(
          'news',
          `Mandar las novedades a ${o.newsPending} personas`,
          '<label><input type="checkbox" name="ok" required> Sí, revisé el texto y quiero mandarlas</label><br>',
        );

  return new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Mails · Forza AI</title>
<style>body{font-family:system-ui,sans-serif;max-width:38rem;margin:2rem auto;padding:0 1rem;line-height:1.5}
pre{white-space:pre-wrap;background:#f4f4f5;padding:1rem;border-radius:.6rem}details{margin:.6rem 0}
button{font:inherit;font-weight:600;padding:.6rem 1.1rem;border:0;border-radius:.6rem;background:#111;color:#fff;cursor:pointer;margin:.4rem 0}
.msg{background:#dcfce7;padding:.8rem 1rem;border-radius:.6rem}</style></head><body>
<h1>Mails</h1>
${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<p>${o.accounts} cuentas · ${o.optedOut} dadas de baja · automáticos <b>${o.automatic ? 'PRENDIDOS' : 'apagados'}</b></p>
<h2>1. Probar</h2>
${previews}
${button('test', `Mandarme los tres a ${esc(ctx.email)}`)}
<h2>2. Novedades</h2>
${news}
<h2>3. Automáticos</h2>
<p>${o.inactivePending} personas esperan el aviso de inactividad. Salen de a 50 por día como máximo, a las 9 de la mañana.</p>
${o.automatic ? button('off', 'Apagar los automáticos') : button('on', 'Prender los automáticos')}
</body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  );
}

export async function POST(req: Request) {
  const ctx = await admin();
  if (!ctx) return notFound();
  // Solo desde esta misma página: que otro sitio no pueda disparar un envío con la sesión abierta.
  const origin = req.headers.get('origin');
  if (origin?.split('//')[1] !== req.headers.get('host')) return new Response('Forbidden', { status: 403 });

  const form = new URLSearchParams(await req.text());
  const action = form.get('action');
  let msg = '';
  if (action === 'test') {
    const res = await sendTests({ userId: ctx.userId, email: ctx.email, name: ctx.profile.name, locale: ctx.profile.locale });
    msg = res.ok ? `Te mandé los tres a ${ctx.email}.` : `No se pudo mandar: ${res.error}`;
  } else if (action === 'news') {
    if (form.get('ok') !== 'on') msg = 'Marcá la casilla para confirmar.';
    else {
      const res = await sendNews();
      msg = res.error ? `Salieron ${res.sent}, fallaron ${res.failed}: ${res.error}` : `Salieron ${res.sent}.`;
    }
  } else if (action === 'on' || action === 'off') {
    await setAutomatic(action === 'on');
    msg = action === 'on' ? 'Automáticos prendidos.' : 'Automáticos apagados.';
  }
  return new Response(null, { status: 303, headers: { location: `${new URL(req.url).pathname}?msg=${encodeURIComponent(msg)}` } });
}
