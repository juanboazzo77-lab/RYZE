/** Los textos de cada mail, en los seis idiomas de la app. */
import type { MailLocale } from './rules';

export type MailKind = 'welcome' | 'inactive' | 'news';
export const MAIL_KINDS: MailKind[] = ['news', 'welcome', 'inactive'];
export const MAIL_LOCALES: MailLocale[] = ['ES', 'EN', 'PT', 'FR', 'DE', 'IT'];

const STORE = 'https://apps.apple.com/app/id6812473503';
const WEB = 'https://www.forzaai.app';
const PRIVACY = `${WEB}/privacy`;

interface Copy {
  hello: (name: string) => string;
  open: string;
  browser: string;
  reply: string;
  unsubscribe: string;
  welcome: { subject: string; body: string };
  inactive: { subject: string; body: string };
  news: { subject: string; body: string };
}

const COPY: Record<MailLocale, Copy> = {
  ES: {
    hello: (n) => (n ? `Hola ${n},` : 'Hola,'),
    open: 'Abrí la app',
    browser: 'O desde el navegador',
    reply: 'Si algo no te sale, respondé este mail y te ayudamos.',
    unsubscribe: 'No quiero recibir más estos mails',
    welcome: {
      subject: 'Ya estás en Forza AI 💪',
      body: 'Ya tenés tu cuenta. Para arrancar:\n\n1. Completá tus datos, así el plan es para vos.\n2. Armá tu rutina con el coach.\n3. Anotá lo que comas hoy.',
    },
    inactive: {
      subject: 'Tu plan te está esperando',
      body: 'Hace unos días que no entrás. No hace falta empezar de cero: seguí donde quedaste.\n\nHoy alcanza con una sola cosa: anotá una comida o hacé el entrenamiento que te toca.',
    },
    news: {
      subject: 'Novedades en Forza AI',
      body: 'Esto es lo nuevo:\n\n• En cada comida, el botón "Copiar de mi dieta" suma lo que dice tu última dieta.\n• Desde Nutrición podés ver tu dieta guardada o generar otra.\n• Al editar tu rutina, abrís solo el día que querés.\n\nActualizá la app para tenerlo.\n\nDesde ahora te vamos a escribir cada tanto con novedades y actualizamos la política de privacidad para contarlo:',
    },
  },
  EN: {
    hello: (n) => (n ? `Hi ${n},` : 'Hi,'),
    open: 'Open the app',
    browser: 'Or use your browser',
    reply: 'If something is not working, just reply to this email and we will help.',
    unsubscribe: 'I do not want to receive these emails',
    welcome: {
      subject: 'You are in: welcome to Forza AI 💪',
      body: 'Your account is ready. To get started:\n\n1. Fill in your details, so the plan is made for you.\n2. Build your routine with the coach.\n3. Log what you eat today.',
    },
    inactive: {
      subject: 'Your plan is waiting for you',
      body: 'It has been a few days. No need to start over: pick up where you left off.\n\nOne thing is enough today: log a meal or do the workout that is due.',
    },
    news: {
      subject: 'What is new in Forza AI',
      body: 'Here is what is new:\n\n• In each meal, the "Copy from my diet" button adds what your latest diet says.\n• From Nutrition you can see your saved diet or generate another one.\n• When you edit your routine, only the day you choose opens.\n\nUpdate the app to get it.\n\nFrom now on we will write to you from time to time with news, and we updated our privacy policy to say so:',
    },
  },
  PT: {
    hello: (n) => (n ? `Oi ${n},` : 'Oi,'),
    open: 'Abra o app',
    browser: 'Ou pelo navegador',
    reply: 'Se algo não funcionar, responda este e-mail e a gente ajuda.',
    unsubscribe: 'Não quero mais receber estes e-mails',
    welcome: {
      subject: 'Você já está no Forza AI 💪',
      body: 'Sua conta está pronta. Para começar:\n\n1. Complete seus dados, para o plano ser seu.\n2. Monte seu treino com o coach.\n3. Anote o que comer hoje.',
    },
    inactive: {
      subject: 'Seu plano está te esperando',
      body: 'Faz alguns dias que você não entra. Não precisa começar do zero: continue de onde parou.\n\nHoje basta uma coisa: anote uma refeição ou faça o treino do dia.',
    },
    news: {
      subject: 'Novidades no Forza AI',
      body: 'Veja o que há de novo:\n\n• Em cada refeição, o botão "Copiar da minha dieta" adiciona o que diz sua última dieta.\n• Em Nutrição você pode ver sua dieta salva ou gerar outra.\n• Ao editar seu treino, só abre o dia que você escolher.\n\nAtualize o app para ter tudo isso.\n\nA partir de agora vamos te escrever de vez em quando com novidades, e atualizamos a política de privacidade para contar isso:',
    },
  },
  FR: {
    hello: (n) => (n ? `Bonjour ${n},` : 'Bonjour,'),
    open: 'Ouvrir l’application',
    browser: 'Ou depuis le navigateur',
    reply: 'Si quelque chose ne marche pas, répondez à cet e-mail et nous vous aiderons.',
    unsubscribe: 'Je ne veux plus recevoir ces e-mails',
    welcome: {
      subject: 'Bienvenue sur Forza AI 💪',
      body: 'Votre compte est prêt. Pour commencer :\n\n1. Complétez vos informations, pour un plan fait pour vous.\n2. Créez votre programme avec le coach.\n3. Notez ce que vous mangez aujourd’hui.',
    },
    inactive: {
      subject: 'Votre plan vous attend',
      body: 'Cela fait quelques jours. Inutile de repartir de zéro : reprenez où vous en étiez.\n\nAujourd’hui, une seule chose suffit : notez un repas ou faites la séance prévue.',
    },
    news: {
      subject: 'Les nouveautés de Forza AI',
      body: 'Voici les nouveautés :\n\n• Dans chaque repas, le bouton "Copier de mon régime" ajoute ce que prévoit votre dernier régime.\n• Depuis Nutrition, vous pouvez voir votre régime enregistré ou en générer un autre.\n• Quand vous modifiez votre programme, seul le jour choisi s’ouvre.\n\nMettez l’application à jour pour en profiter.\n\nDésormais nous vous écrirons de temps en temps avec les nouveautés, et nous avons mis à jour la politique de confidentialité pour le préciser :',
    },
  },
  DE: {
    hello: (n) => (n ? `Hallo ${n},` : 'Hallo,'),
    open: 'App öffnen',
    browser: 'Oder im Browser',
    reply: 'Wenn etwas nicht klappt, antworte einfach auf diese E-Mail und wir helfen dir.',
    unsubscribe: 'Ich möchte diese E-Mails nicht mehr erhalten',
    welcome: {
      subject: 'Willkommen bei Forza AI 💪',
      body: 'Dein Konto ist bereit. So legst du los:\n\n1. Ergänze deine Angaben, damit der Plan zu dir passt.\n2. Erstelle deinen Trainingsplan mit dem Coach.\n3. Trage ein, was du heute isst.',
    },
    inactive: {
      subject: 'Dein Plan wartet auf dich',
      body: 'Du warst ein paar Tage nicht da. Du musst nicht von vorn anfangen: mach dort weiter, wo du warst.\n\nHeute reicht eine Sache: trage eine Mahlzeit ein oder mach das fällige Training.',
    },
    news: {
      subject: 'Neu bei Forza AI',
      body: 'Das ist neu:\n\n• Bei jeder Mahlzeit übernimmt der Button "Aus meiner Ernährung kopieren", was dein letzter Ernährungsplan vorsieht.\n• Unter Ernährung kannst du deinen gespeicherten Plan ansehen oder einen neuen erstellen.\n• Beim Bearbeiten deines Trainingsplans öffnet sich nur der gewählte Tag.\n\nAktualisiere die App, um alles zu nutzen.\n\nAb jetzt schreiben wir dir ab und zu mit Neuigkeiten und haben dafür unsere Datenschutzerklärung aktualisiert:',
    },
  },
  IT: {
    hello: (n) => (n ? `Ciao ${n},` : 'Ciao,'),
    open: 'Apri l’app',
    browser: 'Oppure dal browser',
    reply: 'Se qualcosa non va, rispondi a questa e-mail e ti aiutiamo.',
    unsubscribe: 'Non voglio più ricevere queste e-mail',
    welcome: {
      subject: 'Sei dentro: benvenuto in Forza AI 💪',
      body: 'Il tuo account è pronto. Per iniziare:\n\n1. Completa i tuoi dati, così il piano è fatto per te.\n2. Crea la tua scheda con il coach.\n3. Segna quello che mangi oggi.',
    },
    inactive: {
      subject: 'Il tuo piano ti aspetta',
      body: 'È da qualche giorno che non entri. Non serve ricominciare da zero: riprendi da dove eri.\n\nOggi basta una cosa: segna un pasto o fai l’allenamento previsto.',
    },
    news: {
      subject: 'Novità in Forza AI',
      body: 'Ecco le novità:\n\n• In ogni pasto, il pulsante "Copia dalla mia dieta" aggiunge quello che prevede la tua ultima dieta.\n• Da Nutrizione puoi vedere la dieta salvata o generarne un’altra.\n• Quando modifichi la scheda, si apre solo il giorno che scegli.\n\nAggiorna l’app per averle.\n\nD’ora in poi ti scriveremo ogni tanto con le novità, e abbiamo aggiornato l’informativa sulla privacy per dirlo:',
    },
  },
};

const firstName = (name: string | null) => (name ?? '').trim().split(/\s+/)[0]!.slice(0, 40);

export function buildMail(
  kind: MailKind,
  args: { locale: MailLocale; name: string | null; unsubscribeUrl: string },
): { subject: string; text: string } {
  const copy = COPY[args.locale] ?? COPY.ES;
  const { subject, body } = copy[kind];
  const text = [
    copy.hello(firstName(args.name)),
    kind === 'news' ? `${body} ${PRIVACY}` : body,
    `${copy.open}: ${STORE}\n${copy.browser}: ${WEB}`,
    copy.reply,
    'Forza AI',
    `—\n${copy.unsubscribe}: ${args.unsubscribeUrl}`,
  ].join('\n\n');
  return { subject, text };
}
