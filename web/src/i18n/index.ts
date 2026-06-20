import { en } from './locales/en';
import { uk } from './locales/uk';
import type { Locale, LocaleMessages } from './types';

export const defaultLocale: Locale = 'en';

export const messages: Record<Locale, LocaleMessages> = {
  en,
  uk,
};

export type { Locale, LocaleMessages };
