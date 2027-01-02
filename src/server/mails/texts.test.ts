import { describe, expect, it } from 'vitest';
import { de } from '@/i18n/dictionaries/de';
import { en } from '@/i18n/dictionaries/en';
import { es } from '@/i18n/dictionaries/es';
import { fr } from '@/i18n/dictionaries/fr';
import { it as itDict } from '@/i18n/dictionaries/it';
import { pt } from '@/i18n/dictionaries/pt';
import { buildMail, MAIL_KINDS, MAIL_LOCALES } from './texts';

const unsubscribeUrl = 'https://www.forzaai.app/api/mails/baja?u=1&t=abc';
const copyMeal = {
  ES: es.nutrition.diet.copyMeal,
  EN: en.nutrition.diet.copyMeal,
  PT: pt.nutrition.diet.copyMeal,
  FR: fr.nutrition.diet.copyMeal,
  DE: de.nutrition.diet.copyMeal,
  IT: itDict.nutrition.diet.copyMeal,
};

describe('buildMail', () => {
  it('cada mail, en cada idioma, trae asunto, link a la app y link de baja', () => {
    for (const kind of MAIL_KINDS) {
      for (const locale of MAIL_LOCALES) {
        const mail = buildMail(kind, { locale, name: null, unsubscribeUrl });
        expect(mail.subject.length, `${kind} ${locale}`).toBeGreaterThan(5);
        expect(mail.text, `${kind} ${locale}`).toContain('https://apps.apple.com/app/id6812473503');
        expect(mail.text, `${kind} ${locale}`).toContain(unsubscribeUrl);
      }
    }
  });

  it('saluda con el primer nombre si lo hay', () => {
    expect(buildMail('welcome', { locale: 'ES', name: '  Ana María Pérez ', unsubscribeUrl }).text.startsWith('Hola Ana,')).toBe(true);
    expect(buildMail('welcome', { locale: 'ES', name: null, unsubscribeUrl }).text.startsWith('Hola,')).toBe(true);
  });

  it('las novedades nombran el botón igual que la app en cada idioma', () => {
    for (const locale of MAIL_LOCALES) {
      expect(buildMail('news', { locale, name: null, unsubscribeUrl }).text, locale).toContain(copyMeal[locale]);
    }
  });

  it('las novedades avisan que cambió la política de privacidad', () => {
    expect(buildMail('news', { locale: 'ES', name: null, unsubscribeUrl }).text).toContain('https://www.forzaai.app/privacy');
  });
});
