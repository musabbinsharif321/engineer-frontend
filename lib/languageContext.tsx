'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  translate,
  translateDomainValue,
  type AppLanguage,
  type PrintLanguage,
  type TranslationKey,
  type TranslationParams,
} from './i18n';
import { formatDigits as formatDigitsForLang } from './bengaliUtils';
import { api } from './api';
import { useAuth } from './authContext';
import { useShopSettings, DEFAULT_SHOP_NAME } from './shopSettingsContext';

export const LANG_STORAGE_KEY = 'hts_ghor_lang';
export const PRINT_LANG_STORAGE_KEY = 'hts_ghor_print_lang';

interface LanguageContextType {
  lang: AppLanguage;
  isBn: boolean;
  isEn: boolean;
  printLang: PrintLanguage;
  effectivePrintLang: AppLanguage;
  setLang: (next: AppLanguage, options?: { syncBackend?: boolean }) => Promise<void>;
  toggleLang: () => Promise<void>;
  setPrintLang: (next: PrintLanguage, options?: { syncBackend?: boolean }) => Promise<void>;
  t: (key: TranslationKey, params?: TranslationParams) => string;
  td: (value: string | null | undefined) => string;
  formatDigits: (value: string | number | null | undefined) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  lang: 'bn',
  isBn: true,
  isEn: false,
  printLang: 'follow_ui',
  effectivePrintLang: 'bn',
  setLang: async () => {},
  toggleLang: async () => {},
  setPrintLang: async () => {},
  t: (key, params) => translate('bn', key, params),
  td: (value) => translateDomainValue(value, 'bn'),
  formatDigits: (value) => formatDigitsForLang(value, 'bn'),
});

function readStoredLang(): AppLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'bn' || raw === 'en') return raw;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function readStoredPrintLang(): PrintLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PRINT_LANG_STORAGE_KEY);
    if (raw === 'follow_ui' || raw === 'bn' || raw === 'en') return raw;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const { settings: shopSettings, shopName, updateSettings } = useShopSettings();

  // Start with 'bn' on SSR to avoid hydration mismatch, then immediately hydrate from localStorage
  const [lang, setLangState] = useState<AppLanguage>('bn');
  const [printLang, setPrintLangState] = useState<PrintLanguage>('follow_ui');
  const [hasHydratedLocal, setHasHydratedLocal] = useState(false);

  // 1. Hydrate from localStorage on mount
  useEffect(() => {
    const stored = readStoredLang();
    if (stored) {
      setLangState(stored);
    }
    const storedPrint = readStoredPrintLang();
    if (storedPrint) {
      setPrintLangState(storedPrint);
    }
    setHasHydratedLocal(true);
  }, []);

  // 2. Sync from backend user profile / shop settings once authenticated
  useEffect(() => {
    if (!hasHydratedLocal) return;
    if (!isAuthenticated || !user) return;

    const userPref = user.preferred_language;
    const shopDefault = shopSettings?.default_language;

    // If user has an explicit backend preference, respect it when localStorage isn't already explicitly set differently
    if (userPref === 'bn' || userPref === 'en') {
      const stored = readStoredLang();
      if (!stored) {
        setLangState(userPref);
        try {
          localStorage.setItem(LANG_STORAGE_KEY, userPref);
        } catch {}
      }
    } else if (shopDefault === 'bn' || shopDefault === 'en') {
      const stored = readStoredLang();
      if (!stored) {
        setLangState(shopDefault);
        try {
          localStorage.setItem(LANG_STORAGE_KEY, shopDefault);
        } catch {}
      }
    }

    const shopPrint = shopSettings?.print_language;
    if (shopPrint === 'follow_ui' || shopPrint === 'bn' || shopPrint === 'en') {
      setPrintLangState(shopPrint);
      try {
        localStorage.setItem(PRINT_LANG_STORAGE_KEY, shopPrint);
      } catch {}
    }
  }, [
    hasHydratedLocal,
    isAuthenticated,
    user?.id,
    user?.preferred_language,
    shopSettings?.default_language,
    shopSettings?.print_language,
  ]);

  // 3. Apply <html lang>, font class, and document.title whenever lang or shopName changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    html.lang = lang;
    if (lang === 'en') {
      html.classList.remove('font-bengali');
      html.classList.add('font-sans');
    } else {
      html.classList.remove('font-sans');
      html.classList.add('font-bengali');
    }

    const displayShop = shopName?.trim() || DEFAULT_SHOP_NAME;
    const suffix = translate(lang, 'app.titleSuffix');
    document.title = `${displayShop} - ${suffix}`;
  }, [lang, shopName]);

  // 4. Sync language across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LANG_STORAGE_KEY && (e.newValue === 'bn' || e.newValue === 'en')) {
        setLangState(e.newValue);
      }
      if (
        e.key === PRINT_LANG_STORAGE_KEY &&
        (e.newValue === 'follow_ui' || e.newValue === 'bn' || e.newValue === 'en')
      ) {
        setPrintLangState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLang = useCallback(
    async (next: AppLanguage, options?: { syncBackend?: boolean }) => {
      setLangState(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(LANG_STORAGE_KEY, next);
        } catch {}
      }
      const shouldSync = options?.syncBackend !== false;
      if (shouldSync && isAuthenticated && user) {
        try {
          await api.auth.updateProfile({ preferred_language: next });
          refreshUser?.().catch(() => {});
        } catch {
          // Keep instant local switch even if offline/transient error
        }
      }
    },
    [isAuthenticated, user, refreshUser]
  );

  const toggleLang = useCallback(async () => {
    await setLang(lang === 'bn' ? 'en' : 'bn');
  }, [lang, setLang]);

  const setPrintLang = useCallback(
    async (next: PrintLanguage, options?: { syncBackend?: boolean }) => {
      setPrintLangState(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(PRINT_LANG_STORAGE_KEY, next);
        } catch {}
      }
      const shouldSync = options?.syncBackend !== false;
      if (shouldSync && isAuthenticated && user && (user.role === 'admin' || user.role === 'developer')) {
        await updateSettings({ print_language: next });
      }
    },
    [isAuthenticated, user, updateSettings]
  );

  const effectivePrintLang: AppLanguage = printLang === 'follow_ui' ? lang : printLang;

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(lang, key, params),
    [lang]
  );

  const td = useCallback(
    (value: string | null | undefined) => translateDomainValue(value, lang),
    [lang]
  );

  const formatDigits = useCallback(
    (value: string | number | null | undefined) => formatDigitsForLang(value, lang),
    [lang]
  );

  const value = useMemo<LanguageContextType>(
    () => ({
      lang,
      isBn: lang === 'bn',
      isEn: lang === 'en',
      printLang,
      effectivePrintLang,
      setLang,
      toggleLang,
      setPrintLang,
      t,
      td,
      formatDigits,
    }),
    [lang, printLang, effectivePrintLang, setLang, toggleLang, setPrintLang, t, td, formatDigits]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useTranslation() {
  const { t, td, formatDigits, lang, isBn, isEn, printLang, effectivePrintLang } = useLanguage();
  return { t, td, formatDigits, lang, isBn, isEn, printLang, effectivePrintLang };
}
