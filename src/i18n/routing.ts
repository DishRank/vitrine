import { defineRouting } from 'next-intl/routing';
import { locales, defaultLocale } from './config';

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'as-needed',
  // Les hreflang viennent des métadonnées des pages (fr/en seulement) ; l'en-tête
  // Link automatique annonçait encore es/de/it.
  alternateLinks: false,
});
