import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';

export const metadata: Metadata = { title: 'Política de Privacidad · FORZA AI' };

const LAST_UPDATED = '1 de enero de 2027';
const CONTACT_EMAIL = 'soporte@forzaai.app';

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-semibold tracking-tight">{children}</h2>;
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{children}</p>;
}
function Li({ children }: { children: React.ReactNode }) {
  return <li className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</li>;
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 py-10">
      <Link
        href="/login"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        Volver
      </Link>

      <h1 className="mt-4 text-2xl font-bold tracking-tight">Política de Privacidad de FORZA AI</h1>
      <p className="mt-1 text-xs text-muted-foreground">Última actualización: {LAST_UPDATED}</p>

      <P>
        Esta política explica qué datos recopila FORZA AI (&ldquo;la app&rdquo;, &ldquo;nosotros&rdquo;),
        para qué los usamos, con quién los compartimos y qué derechos tenés sobre ellos. Está escrita
        para ser leída y entendida por cualquier persona, sin necesidad de ser abogado.
      </P>
      <P>
        Responsable del tratamiento de datos: Juan Boazzo, operando FORZA AI como desarrollador
        independiente. Contacto: <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </P>

      <H2>Qué datos recopilamos</H2>
      <P>Recopilamos únicamente lo que hace falta para que la app funcione:</P>
      <ul className="list-disc space-y-1 pl-5">
        <Li>
          <strong className="text-foreground">Cuenta:</strong> email y contraseña (la contraseña la
          gestiona Supabase Auth de forma cifrada; nunca la vemos en texto plano).
        </Li>
        <Li>
          <strong className="text-foreground">Perfil y objetivos:</strong> nombre, sexo, fecha de
          nacimiento, altura, peso, nivel de experiencia, objetivo, lugar y días de entrenamiento,
          preferencias alimenticias, alergias, lesiones o limitaciones físicas que nos cuentes.
        </Li>
        <Li>
          <strong className="text-foreground">Perfil de coaching (plan COACH):</strong> condiciones de
          salud, gustos y restricciones de comida, preferencias de entrenamiento, objetivo con tus
          propias palabras y tu día a día — todo opcional, lo cargás vos para individualizar tus
          planes.
        </Li>
        <Li>
          <strong className="text-foreground">Registros de uso:</strong> comidas, entrenamientos,
          peso, pasos, deportes y competencias, check-ins semanales y conversaciones con el AI Coach.
        </Li>
        <Li>
          <strong className="text-foreground">Fotos (excepción importante):</strong> si le mandás una
          foto de una comida o de tu físico a la IA para que la analice, esa foto se envía al modelo
          de IA para el análisis puntual y <strong className="text-foreground">se descarta
          inmediatamente</strong>: no la guardamos en ningún servidor ni base de datos nuestra. Sólo
          queda el texto del resultado (por ejemplo, las calorías estimadas).
        </Li>
        <Li>
          <strong className="text-foreground">Notificaciones push:</strong> si las activás, guardamos
          la suscripción de tu navegador/dispositivo para poder enviarte avisos.
        </Li>
        <Li>
          <strong className="text-foreground">Datos técnicos básicos:</strong> idioma preferido, tema
          claro/oscuro y sistema de unidades, guardados en una cookie o en tu dispositivo.
        </Li>
      </ul>
      <P>
        <strong className="text-foreground">Pagos.</strong> Si activás el plan mensual por la web, el pago lo
        procesa Mercado Pago, que recibe tu email y los datos de tu tarjeta o medio de pago. FORZA AI guarda solo el
        identificador de tu suscripción y su estado (activa, pausada o cancelada) para saber si te corresponde el
        plan; nunca ve ni guarda el número de tu tarjeta. Cuando se habiliten otros medios de pago, esta política
        se va a actualizar con el proveedor que corresponda (por ejemplo Apple o Google).
      </P>

      <H2>Para qué usamos tus datos</H2>
      <ul className="list-disc space-y-1 pl-5">
        <Li>Calcular tus objetivos nutricionales y armar tus rutinas y planes de comida.</Li>
        <Li>Que el AI Coach te responda con tus datos reales, no con respuestas genéricas.</Li>
        <Li>Mostrarte tu progreso (peso, entrenamientos, adherencia, récords, logros).</Li>
        <Li>Enviarte recordatorios que vos mismo activaste.</Li>
        <Li>
          Escribirte por email novedades de la app, una bienvenida y un recordatorio si pasaste varios días sin usarla.
          Cada uno de esos mails trae un link para darte de baja, y no usamos tus datos de salud ni de comidas para
          escribirlos.
        </Li>
        <Li>Mantener tu cuenta segura y prevenir uso indebido de la app.</Li>
      </ul>
      <P>
        No usamos tus datos de salud, alimentación ni entrenamiento para publicidad dirigida ni los vendemos a
        terceros. Para medir si nuestros propios anuncios funcionan, la app de iPhone le avisa a Meta (Instagram y
        Facebook) cuando se instala, cuando alguien crea una cuenta, empieza la prueba gratis o se suscribe; ver abajo.
      </P>

      <H2>Con quién compartimos datos</H2>
      <P>No vendemos tus datos. Los compartimos únicamente con los proveedores que hacen posible la app:</P>
      <ul className="list-disc space-y-1 pl-5">
        <Li>
          <strong className="text-foreground">Supabase:</strong> aloja la base de datos y gestiona el
          login. Es quien guarda físicamente tu información.
        </Li>
        <Li>
          <strong className="text-foreground">Google (Gemini API):</strong> procesa los mensajes al AI
          Coach, la generación de planes y el análisis de fotos. Le mandamos sólo lo necesario para
          esa consulta puntual; las fotos nunca quedan guardadas del lado de FORZA AI.
        </Li>
        <Li>
          <strong className="text-foreground">Mercado Pago:</strong> procesa el pago del plan mensual por la web y
          nos avisa si la suscripción está activa, pausada o cancelada.
        </Li>
        <Li>
          <strong className="text-foreground">Meta (Instagram y Facebook):</strong> sólo en la app de iPhone, y sólo
          para medir nuestros anuncios. Recibe avisos de que la app se instaló, de que se creó una cuenta, de que
          empezó la prueba gratis o de que hubo una suscripción (con su importe). No recibe tu nombre, tu email ni
          ningún dato de tu salud, tu alimentación o tu entrenamiento. Si en el aviso de seguimiento de Apple elegís
          &quot;Pedir a la app que no rastree&quot;, Meta no recibe tu identificador publicitario y sólo recibe datos
          agregados que no te identifican. Podés cambiar esa decisión en Ajustes de iPhone → Privacidad y seguridad →
          Seguimiento.
        </Li>
        <Li>
          <strong className="text-foreground">Resend:</strong> envía por email los avisos de la cuenta, las novedades y los recordatorios. Recibe tu email y el texto del mensaje (que puede incluir tu nombre).
        </Li>
        <Li>
          <strong className="text-foreground">Vercel:</strong> aloja el sitio y la aplicación web.
        </Li>
        <Li>
          <strong className="text-foreground">Open Food Facts:</strong> buscador de alimentos por
          código de barras (base de datos pública, no le mandamos datos tuyos, sólo el código que
          escaneás).
        </Li>
      </ul>
      <P>
        Podríamos compartir información si la ley lo exige, o para proteger derechos, seguridad o
        propiedad de FORZA AI o de terceros.
      </P>

      <H2>Si usás FORZA AI a través de un gimnasio</H2>
      <P>
        Tu gimnasio puede tener tu email (se lo diste vos) y
        otros datos que vos le diste a él, como tu teléfono o tu cuota. Esos datos son del gimnasio:
        él decide para qué los usa y es el responsable de cuidarlos. FORZA AI los guarda por cuenta del
        gimnasio solo para darle su panel, y no los usa para otra cosa.
      </P>
      <P>
        <strong className="text-foreground">Qué ve tu gimnasio de lo que hacés en la app:</strong>
      </P>
      <ul className="list-disc space-y-1 pl-5">
        <Li>
          Siempre, solo en números: cuántos socios hay, cuántos entrenaron esta semana y cuántos llevan 10 días
          o más sin entrenar. Sin saber quiénes son, salvo lo que sigue.
        </Li>
        <Li>
          Tu <strong className="text-foreground">nombre y cuándo entrenaste por última vez</strong>, solo si lo
          permitís. Lo elegís al activar tu plan y lo cambiás cuando quieras en la página de tu gimnasio o en Ajustes → Gimnasio (está
          apagado por defecto).
        </Li>
        <Li>
          Si te sumás a un <strong className="text-foreground">reto</strong>: tu nombre con la inicial del apellido
          y tus puntos, en el ranking. Si te bajás, desaparecés del ranking.
        </Li>
        <Li>
          Si reservás una <strong className="text-foreground">clase</strong>: tu nombre aparece en la lista de
          esa clase, para el gimnasio.
        </Li>
      </ul>
      <P>
        <strong className="text-foreground">Lo que tu gimnasio nunca ve:</strong> tu peso, tus fotos, tus comidas,
        tus condiciones de salud, tus conversaciones con el AI Coach ni tus planes. Tampoco le damos tu cuenta
        ni tu contraseña.
      </P>
      <P>
        El gimnasio también puede mostrar su logo y su color dentro de la app mientras seas su socio. Si dejás
        el gimnasio, todo esto deja de aplicarse y tu gimnasio deja de ver tus datos. Si tenés dudas sobre los
        datos que tu gimnasio tiene de vos, pedíselos a él; si es sobre la app, escribinos a{' '}
        <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </P>

      <H2>Cookies y almacenamiento local</H2>
      <P>
        Usamos cookies técnicas necesarias para mantener tu sesión iniciada (Supabase Auth) y para
        recordar tu idioma. También usamos el almacenamiento del navegador (localStorage) para cosas
        como el entrenamiento que tenés en curso, así no se pierde si te quedás sin conexión. Hoy no
        usamos cookies de publicidad ni de seguimiento entre sitios.
      </P>

      <H2>Seguridad</H2>
      <P>
        Tus datos están protegidos por dos capas: a nivel de aplicación, cada consulta a la base de
        datos queda automáticamente limitada a tu propio usuario; y a nivel de base de datos, con
        Row Level Security de Postgres, que impide que un usuario pueda leer o modificar los datos de
        otro incluso si hubiera un error en el código de la app. Ninguna transmisión ni almacenamiento
        de datos es 100% infalible, pero tomamos medidas razonables para protegerlos.
      </P>

      <H2>Tus derechos</H2>
      <P>
        Podés dejar de recibir las novedades y recordatorios por email cuando quieras, con el link que está al final de
        cada uno.
      </P>
      <P>Desde Ajustes → Cuenta, en cualquier momento podés:</P>
      <ul className="list-disc space-y-1 pl-5">
        <Li>
          <strong className="text-foreground">Exportar</strong> una copia completa de todos tus datos
          en formato JSON.
        </Li>
        <Li>
          <strong className="text-foreground">Eliminar</strong> tu cuenta y todos tus datos de forma
          permanente e inmediata — no hace falta escribirnos para esto.
        </Li>
        <Li>
          <strong className="text-foreground">Corregir</strong> cualquier dato de tu perfil vos mismo,
          editándolo directamente en la app.
        </Li>
      </ul>
      <P>
        Si preferís que gestionemos nosotros alguno de estos pedidos, o tenés cualquier otra consulta
        sobre tus datos, escribinos a{' '}
        <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </P>

      <H2>Cuánto tiempo guardamos tus datos</H2>
      <P>
        Mientras tu cuenta esté activa. Si la eliminás, todos tus datos se borran de forma permanente
        e inmediata (excepto lo que la ley nos obligue a conservar, por ejemplo por motivos
        impositivos si en algún momento hay pagos de por medio).
      </P>

      <H2>Menores de edad</H2>
      <P>
        FORZA AI no está pensada para menores de 13 años. Si sos menor de edad según las leyes de tu
        país, necesitás el permiso de tu padre, madre o tutor para usar la app. Dado que la app maneja
        datos de salud, si sos padre/madre/tutor y creés que un menor a tu cargo cargó datos sin tu
        consentimiento, escribinos y lo eliminamos.
      </P>

      <H2>Cambios a esta política</H2>
      <P>
        Si hacemos cambios importantes, te lo vamos a avisar dentro de la app o por email antes de que
        entren en vigencia. La fecha de arriba siempre indica la última actualización.
      </P>

      <H2>Contacto</H2>
      <P>
        Cualquier duda sobre esta política o tus datos:{' '}
        <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. También podés
        leer nuestros{' '}
        <Link className="underline" href="/terms">
          Términos de Servicio
        </Link>
        .
      </P>
    </div>
  );
}
