/**
 * Nombres de días y rutinas ("Día 1 · Pecho y tríceps") en los otros idiomas. Son texto libre (los escribe la persona o la IA),
 * así que sólo se traducen si se reconocen TODAS las palabras: ante la duda queda como está, nunca a medias.
 */

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type Kind = 'noun' | 'adj' | 'join' | 'other';

// Claves sin acentos y en minúsculas.
const PHRASES: Record<string, [string, Kind]> = {
  lunes: ['monday', 'other'], martes: ['tuesday', 'other'], miercoles: ['wednesday', 'other'], jueves: ['thursday', 'other'],
  viernes: ['friday', 'other'], sabado: ['saturday', 'other'], domingo: ['sunday', 'other'],
  dia: ['day', 'other'], semana: ['week', 'other'], sesion: ['session', 'noun'], rutina: ['routine', 'noun'],
  'cuerpo completo': ['full body', 'noun'], 'cuerpo entero': ['full body', 'noun'], 'full body': ['full body', 'noun'],
  fullbody: ['full body', 'noun'], 'tren superior': ['upper body', 'noun'], 'tren inferior': ['lower body', 'noun'],
  'parte superior': ['upper body', 'noun'], 'parte inferior': ['lower body', 'noun'],
  'cadena posterior': ['posterior chain', 'noun'], 'cadena anterior': ['anterior chain', 'noun'],
  'descanso activo': ['active rest', 'noun'], 'recuperacion activa': ['active recovery', 'noun'],
  pecho: ['chest', 'noun'], pectorales: ['chest', 'noun'], espalda: ['back', 'noun'], hombro: ['shoulders', 'noun'],
  hombros: ['shoulders', 'noun'], deltoides: ['delts', 'noun'], biceps: ['biceps', 'noun'], triceps: ['triceps', 'noun'],
  brazo: ['arms', 'noun'], brazos: ['arms', 'noun'], antebrazos: ['forearms', 'noun'], trapecio: ['traps', 'noun'],
  trapecios: ['traps', 'noun'], pierna: ['legs', 'noun'], piernas: ['legs', 'noun'], cuadriceps: ['quads', 'noun'],
  isquios: ['hamstrings', 'noun'], isquiotibiales: ['hamstrings', 'noun'], femoral: ['hamstrings', 'noun'],
  femorales: ['hamstrings', 'noun'], gluteo: ['glutes', 'noun'], gluteos: ['glutes', 'noun'], gemelos: ['calves', 'noun'],
  pantorrillas: ['calves', 'noun'], aductores: ['adductors', 'noun'], abdomen: ['abs', 'noun'], abdominales: ['abs', 'noun'],
  abs: ['abs', 'noun'], core: ['core', 'noun'], torso: ['upper body', 'noun'], empuje: ['push', 'noun'],
  empujes: ['push', 'noun'], tiron: ['pull', 'noun'], tirones: ['pull', 'noun'], traccion: ['pull', 'noun'],
  push: ['push', 'noun'], pull: ['pull', 'noun'], legs: ['legs', 'noun'], upper: ['upper', 'noun'], lower: ['lower', 'noun'],
  fuerza: ['strength', 'noun'], hipertrofia: ['hypertrophy', 'noun'], volumen: ['volume', 'noun'], potencia: ['power', 'noun'],
  resistencia: ['endurance', 'noun'], cardio: ['cardio', 'noun'], hiit: ['HIIT', 'noun'], movilidad: ['mobility', 'noun'],
  descanso: ['rest', 'noun'], recuperacion: ['recovery', 'noun'], tecnica: ['technique', 'noun'],
  pesado: ['heavy', 'adj'], pesada: ['heavy', 'adj'], pesadas: ['heavy', 'adj'], liviano: ['light', 'adj'],
  liviana: ['light', 'adj'], ligero: ['light', 'adj'], ligera: ['light', 'adj'],
  y: ['&', 'join'], e: ['&', 'join'], con: ['with', 'join'],
};

/** Cada palabra reconocida (nombrada en inglés) en los demás idiomas: [portugués, francés, italiano, alemán]. */
const OTHERS: Record<string, [string, string, string, string]> = {
  monday: ['segunda', 'lundi', 'lunedì', 'montag'], tuesday: ['terça', 'mardi', 'martedì', 'dienstag'],
  wednesday: ['quarta', 'mercredi', 'mercoledì', 'mittwoch'], thursday: ['quinta', 'jeudi', 'giovedì', 'donnerstag'],
  friday: ['sexta', 'vendredi', 'venerdì', 'freitag'], saturday: ['sábado', 'samedi', 'sabato', 'samstag'],
  sunday: ['domingo', 'dimanche', 'domenica', 'sonntag'],
  day: ['dia', 'jour', 'giorno', 'tag'], week: ['semana', 'semaine', 'settimana', 'woche'],
  session: ['sessão', 'séance', 'sessione', 'einheit'], routine: ['rotina', 'routine', 'scheda', 'plan'],
  'full body': ['corpo inteiro', 'corps entier', 'total body', 'ganzkörper'],
  'upper body': ['parte superior', 'haut du corps', 'parte superiore', 'oberkörper'],
  'lower body': ['parte inferior', 'bas du corps', 'parte inferiore', 'unterkörper'],
  'posterior chain': ['cadeia posterior', 'chaîne postérieure', 'catena posteriore', 'hintere kette'],
  'anterior chain': ['cadeia anterior', 'chaîne antérieure', 'catena anteriore', 'vordere kette'],
  'active rest': ['descanso ativo', 'repos actif', 'riposo attivo', 'aktive pause'],
  'active recovery': ['recuperação ativa', 'récupération active', 'recupero attivo', 'aktive erholung'],
  chest: ['peito', 'pectoraux', 'petto', 'brust'], back: ['costas', 'dos', 'schiena', 'rücken'],
  shoulders: ['ombros', 'épaules', 'spalle', 'schultern'], delts: ['deltoides', 'deltoïdes', 'deltoidi', 'deltamuskeln'],
  biceps: ['bíceps', 'biceps', 'bicipiti', 'bizeps'], triceps: ['tríceps', 'triceps', 'tricipiti', 'trizeps'],
  arms: ['braços', 'bras', 'braccia', 'arme'], forearms: ['antebraços', 'avant-bras', 'avambracci', 'unterarme'],
  traps: ['trapézio', 'trapèzes', 'trapezio', 'nacken'], legs: ['pernas', 'jambes', 'gambe', 'beine'],
  quads: ['quadríceps', 'quadriceps', 'quadricipiti', 'quadrizeps'],
  hamstrings: ['posteriores de coxa', 'ischios', 'femorali', 'beinbeuger'],
  glutes: ['glúteos', 'fessiers', 'glutei', 'gesäß'], calves: ['panturrilhas', 'mollets', 'polpacci', 'waden'],
  adductors: ['adutores', 'adducteurs', 'adduttori', 'adduktoren'], abs: ['abdômen', 'abdos', 'addominali', 'bauch'],
  core: ['core', 'gainage', 'core', 'core'], push: ['empurrar', 'poussée', 'spinta', 'drücken'],
  pull: ['puxar', 'tirage', 'tirata', 'ziehen'], upper: ['superiores', 'haut', 'upper', 'oberkörper'],
  lower: ['inferiores', 'bas', 'lower', 'unterkörper'], strength: ['força', 'force', 'forza', 'kraft'],
  hypertrophy: ['hipertrofia', 'hypertrophie', 'ipertrofia', 'hypertrophie'], volume: ['volume', 'volume', 'volume', 'volumen'],
  power: ['potência', 'puissance', 'potenza', 'schnellkraft'], endurance: ['resistência', 'endurance', 'resistenza', 'ausdauer'],
  cardio: ['cardio', 'cardio', 'cardio', 'cardio'], HIIT: ['HIIT', 'HIIT', 'HIIT', 'HIIT'],
  mobility: ['mobilidade', 'mobilité', 'mobilità', 'mobilität'], rest: ['descanso', 'repos', 'riposo', 'pause'],
  recovery: ['recuperação', 'récupération', 'recupero', 'erholung'], technique: ['técnica', 'technique', 'tecnica', 'technik'],
  heavy: ['pesadas', 'lourdes', 'pesanti', 'schwer'], light: ['leves', 'légères', 'leggere', 'leicht'],
  '&': ['e', 'et', 'e', '&'], with: ['com', 'avec', 'con', 'mit'],
};

export type DayLanguage = 'en' | 'pt' | 'fr' | 'it' | 'de';
const COLUMN = { pt: 0, fr: 1, it: 2, de: 3 } as const;

const LONGEST = Math.max(...Object.keys(PHRASES).map((k) => k.split(' ').length));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WEEKDAYS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

/** Traduce un tramo sin signos ("Pecho y tríceps"). null = hay algo que no se sabe decir bien. */
function segment(text: string, lang: DayLanguage): string | null {
  const words = text.trim().split(/\s+/);
  const out: { en: string; kind: Kind; upper: boolean }[] = [];
  for (let i = 0; i < words.length; ) {
    let hit = 0;
    for (let n = Math.min(LONGEST, words.length - i); n > 0; n--) {
      const found = PHRASES[fold(words.slice(i, i + n).join(' '))];
      if (!found) continue;
      out.push({ en: found[0], kind: found[1], upper: words[i]![0] !== words[i]![0]!.toLowerCase() });
      hit = n;
      break;
    }
    if (!hit) {
      // Números ("1") y letras sueltas en mayúscula ("A", "B") son etiquetas: quedan igual.
      if (!/^(\d+|[A-Z])$/.test(words[i]!)) return null;
      out.push({ en: words[i]!, kind: 'other', upper: false });
      hit = 1;
    }
    i += hit;
  }
  for (let i = 0; i < out.length; i++) {
    if (out[i]!.kind !== 'adj') continue;
    const noun = out[i - 1];
    if (lang === 'en' && noun?.kind === 'noun') {
      // En inglés el adjetivo va antes: "pierna pesada" → "heavy legs".
      const adj = out[i]!;
      out[i - 1] = { ...adj, upper: noun.upper };
      out[i] = { ...noun, upper: false };
    } else if (lang === 'pt' || lang === 'fr' || lang === 'it') {
      // El adjetivo tiene que concordar: sólo se sabe para "piernas".
      if (noun?.en !== 'legs') return null;
    }
  }
  return out
    .map((w) => {
      const word = lang === 'en' ? w.en : (OTHERS[w.en]?.[COLUMN[lang]] ?? w.en);
      // En alemán los sustantivos y los días van siempre con mayúscula.
      const always = (lang === 'en' && WEEKDAYS.has(w.en)) || (lang === 'de' && (w.kind === 'noun' || w.kind === 'other'));
      return w.upper || always ? cap(word) : word;
    })
    .join(' ');
}

/** "Día de pierna" en cada idioma. */
const DAY_OF: Record<DayLanguage, (what: string) => string> = {
  en: (w) => cap(`${w.toLowerCase().replace(/^legs$/, 'leg')} day`),
  pt: (w) => `Dia de ${w.toLowerCase()}`,
  fr: (w) => `Jour ${w.toLowerCase()}`,
  it: (w) => `Giorno ${w.toLowerCase()}`,
  de: (w) => `${cap(w).replace(/^Beine$/, 'Bein')}-Tag`,
};

export function translateDayName(name: string, lang: DayLanguage): string {
  // Los signos separan tramos y se conservan tal cual.
  const parts = name.split(/(\s*[·:|()/+,&]\s*|\s+[-–—]\s+)/);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (i % 2 === 1 || !part.trim()) {
      out.push(part);
      continue;
    }
    const dayOf = /^(d[ií]a)\s+de\s+(.+)$/i.exec(part.trim());
    const done = segment(dayOf ? dayOf[2]! : part, lang);
    if (done === null) return name;
    out.push(dayOf ? DAY_OF[lang](done) : done);
  }
  return out.join('');
}
