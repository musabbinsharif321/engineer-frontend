'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, ShopSettingsData } from './api';
import { useAuth } from './authContext';

const CACHE_KEY = 'dokan_shop_settings_cache';

export const DEFAULT_SHOP_NAME = 'HTS GHOR';

const DEFAULT_SETTINGS: ShopSettingsData = {
  business_name: DEFAULT_SHOP_NAME,
  phone: '০১৭১২-০১৪২২৫',
  currency: '৳',
  weighted_average_cost_enabled: true,
  default_language: 'bn',
  print_language: 'follow_ui',
};

interface ShopSettingsContextType {
  settings: ShopSettingsData;
  shopName: string;
  isLoading: boolean;
  refreshSettings: () => Promise<ShopSettingsData>;
  updateSettings: (data: Partial<ShopSettingsData>) => Promise<ShopSettingsData>;
}

const ShopSettingsContext = createContext<ShopSettingsContextType>({
  settings: DEFAULT_SETTINGS,
  shopName: DEFAULT_SHOP_NAME,
  isLoading: false,
  refreshSettings: async () => DEFAULT_SETTINGS,
  updateSettings: async () => DEFAULT_SETTINGS,
});

export function ShopSettingsProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [settings, setSettings] = useState<ShopSettingsData>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(cached) };
        }
      } catch {
        // Ignore malformed cache
      }
    }
    return DEFAULT_SETTINGS;
  });
  const [isLoading, setIsLoading] = useState(true);

  const persistAndSet = useCallback((data: ShopSettingsData) => {
    const merged = { ...DEFAULT_SETTINGS, ...data };
    setSettings(merged);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
      } catch {
        // Ignore storage quota errors
      }
      const name = merged.business_name?.trim() || DEFAULT_SHOP_NAME;
      let isEn = false;
      try {
        isEn = localStorage.getItem('hts_ghor_lang') === 'en';
      } catch {}
      document.title = `${name} - ${isEn ? 'Smart Business ERP' : 'স্মার্ট বিজনেস ইআরপি'}`;
    }
    return merged;
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await api.settings.get();
      return persistAndSet(data);
    } catch {
      return settings;
    } finally {
      setIsLoading(false);
    }
  }, [persistAndSet]);

  useEffect(() => {
    if (!isAuthenticated || !user || user.role === 'customer' || user.role === 'engineer') {
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem(CACHE_KEY);
        } catch {
          // Ignore
        }
      }
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    api.settings
      .get()
      .then((data) => {
        if (!cancelled) persistAndSet(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user, persistAndSet]);

  // Sync across browser tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CACHE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setSettings({ ...DEFAULT_SETTINGS, ...parsed });
        } catch {
          // Ignore
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const updateSettings = useCallback(async (data: Partial<ShopSettingsData>) => {
    let targetId = settings.id;
    if (!targetId) {
      const fresh = await api.settings.get();
      targetId = fresh.id || 1;
    }
    const updated = await api.settings.update(targetId, data);
    return persistAndSet(updated);
  }, [settings.id, persistAndSet]);

  const effectiveSettings = isAuthenticated && user ? settings : DEFAULT_SETTINGS;
  const shopName = effectiveSettings.business_name?.trim() || DEFAULT_SHOP_NAME;

  return (
    <ShopSettingsContext.Provider
      value={{
        settings: effectiveSettings,
        shopName,
        isLoading: isAuthenticated && user ? isLoading : false,
        refreshSettings,
        updateSettings,
      }}
    >
      {children}
    </ShopSettingsContext.Provider>
  );
}

export function useShopSettings() {
  return useContext(ShopSettingsContext);
}
