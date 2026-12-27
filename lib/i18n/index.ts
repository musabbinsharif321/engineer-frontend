import { bn, type TranslationDict, type TranslationKey } from './bn';
import { en } from './en';
import type { AppLanguage, PrintLanguage, TranslationParams } from './types';

export { bn, en };
export type { AppLanguage, PrintLanguage, TranslationDict, TranslationKey, TranslationParams };
export { translateDomainValue, getRoleBadgeLabel } from './domainMap';

export const dictionaries: Record<AppLanguage, TranslationDict> = {
  bn,
  en,
};

export function getStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'bn';
  try {
    return localStorage.getItem('hts_ghor_lang') === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

/**
 * Resolves a dot-separated translation key (e.g., "settings.pageTitle")
 * with optional `{param}` interpolation.
 */
export function translate(
  lang: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams
): string {
  const dict = dictionaries[lang] || bn;
  const [section, field] = key.split('.') as [keyof TranslationDict, string];
  const sectionObj = dict[section] as Record<string, string> | undefined;
  let text = sectionObj?.[field];

  if (text === undefined) {
    // Safe fallback to Bangla dictionary
    const fallbackSection = bn[section] as Record<string, string> | undefined;
    text = fallbackSection?.[field] ?? key;
  }

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }

  return text;
}
