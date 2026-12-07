/**
 * Nombres de días y rutinas ("Día 1 · Pecho y tríceps") al inglés. Son texto libre (los escribe la persona o la IA),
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

const LONGEST = Math.max(...Object.keys(PHRASES).map((k) => k.split(' ').length));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WEEKDAYS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

/** Traduce un tramo sin signos ("Pecho y tríceps"). null = hay algo que no se reconoce. */
function segment(text: string): string | null {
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
  // En inglés el adjetivo va antes: "pierna pesada" → "heavy legs".
  for (let i = 1; i < out.length; i++) {
    if (out[i]!.kind === 'adj' && out[i - 1]!.kind === 'noun') {
      const [noun, adj] = [out[i - 1]!, out[i]!];
      out[i - 1] = { ...adj, upper: noun.upper };
      out[i] = { ...noun, upper: false };
    }
  }
  return out.map((w) => (w.upper || WEEKDAYS.has(w.en) ? cap(w.en) : w.en)).join(' ');
}

export function dayNameToEnglish(name: string): string {
  // Los signos separan tramos y se conservan tal cual.
  const parts = name.split(/(\s*[·:|()/+,&]\s*|\s+[-–—]\s+)/);
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (i % 2 === 1 || !part.trim()) {
      out.push(part);
      continue;
    }
    // "Día de pierna" → "Leg day".
    const dayOf = /^(d[ií]a)\s+de\s+(.+)$/i.exec(part.trim());
    if (dayOf) {
      const what = segment(dayOf[2]!);
      if (what === null) return name;
      out.push(cap(`${what.toLowerCase().replace(/^legs$/, 'leg')} day`));
      continue;
    }
    const done = segment(part);
    if (done === null) return name;
    out.push(done);
  }
  return out.join('');
}
