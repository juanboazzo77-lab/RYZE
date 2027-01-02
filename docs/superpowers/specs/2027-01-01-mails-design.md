# Mails a las personas con cuenta (diseño aprobado el 2027-01-01)

**Para qué:** que quien se registró vuelva a usar la app.

## Qué se manda
- **Novedades** (`news-2027-01`): una sola vez, la manda el usuario desde su página, después de una prueba a su correo.
- **Bienvenida** (`welcome`): automática, a cuentas creadas en los últimos 3 días.
- **Inactivos** (`inactive`): automática, a quien lleva 7 días sin usar la app. Una sola vez por persona.

## Reglas
- Cada mail trae un link para darse de baja (y cabecera de baja en un toque). Quien se dio de baja no recibe ninguno de los tres.
- Los automáticos arrancan **apagados**; se prenden desde la página.
- Nunca se repite un mail: queda anotado en `mail_sent` antes de enviarlo.
- Inactivos: no se manda si recibió otro mail en los últimos 3 días, ni a personal de gimnasios (tampoco bienvenida).
- Tope de 50 automáticos por día (el plan gratis de Resend permite 100).
- "Usó la app" = última sesión de Supabase (`auth.sessions`) o último ingreso; si no hay, la fecha de alta.
- Idioma según el perfil (es, en, pt, fr, de, it).
- Los avisos de la cuenta y de gimnasios (`sendUserMail`) no cambian.

## Enfoques
1. Botón en el panel para escribir y mandar a mano: más trabajo, sirve si se manda seguido. No elegido.
2. **Elegido:** textos fijos en el código, página de administrador `/api/admin/mails` para probar, mandar y prender, y los automáticos en el cron diario.

## Datos (aditivo)
`mail_sent(user_id, key, sent_at)`, `mail_opt_out(user_id, created_at)`, `mail_setting(id, automatic)`.

## Piezas
`src/server/mails/`: `rules.ts` (a quién, puro), `texts.ts` (textos, puro), `token.ts` (link de baja), `send.ts` (Resend por lotes), `run.ts` (base de datos).
Rutas: `/api/mails/baja` (pública) y `/api/admin/mails` (solo `ADMIN_EMAILS`). Política de privacidad actualizada.
