import type { TechniqueReport } from './schema';

/** Cómo se llama la corrección dentro de las notas del ejercicio, en el idioma de la persona. */
const LABEL: Record<string, string> = {
  ES: 'Técnica',
  EN: 'Technique',
  PT: 'Técnica',
  FR: 'Technique',
  DE: 'Technik',
  IT: 'Tecnica',
};

const MAX = 260;

/**
 * Lo que queda escrito en el ejercicio de la rutina para las semanas siguientes: lo más importante a corregir y en
 * qué enfocarse, corto. El informe completo se ve en la ficha del ejercicio.
 */
export function techniqueNoteText(report: TechniqueReport, locale: string): string {
  const label = LABEL[locale] ?? LABEL.ES!;
  const parts = report.fixes
    .slice(0, 2)
    .map((f) => (f.how || f.problem).trim())
    .filter(Boolean);
  if (report.nextFocus.trim() && !parts.includes(report.nextFocus.trim())) parts.push(report.nextFocus.trim());
  if (parts.length === 0) parts.push(report.summary.trim());
  const text = parts.join(' · ');
  const body = text.length > MAX ? `${text.slice(0, MAX - 1).trimEnd()}…` : text;
  return `${label}: ${body}`;
}

/** Suma el texto a lo que la persona ya tenía escrito en el ejercicio, sin repetirlo. */
export function appendNote(existing: string | null | undefined, add: string): string {
  const current = (existing ?? '').trim();
  if (current.includes(add)) return current;
  return current ? `${current}\n${add}` : add;
}
