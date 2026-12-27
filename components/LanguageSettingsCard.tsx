'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Globe, CheckCircle2, Printer, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/lib/languageContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { cn } from '@/lib/utils';
import type { AppLanguage, PrintLanguage } from '@/lib/i18n';

interface LanguageSettingsCardProps {
  isAdmin: boolean;
}

export function LanguageSettingsCard({ isAdmin }: LanguageSettingsCardProps) {
  const { lang, printLang, setLang, setPrintLang, t } = useLanguage();
  const { settings: shopSettings, updateSettings } = useShopSettings();
  const [isUpdatingShopDefault, setIsUpdatingShopDefault] = useState(false);
  const [isUpdatingPrintLang, setIsUpdatingPrintLang] = useState(false);

  const shopDefaultLang: AppLanguage =
    shopSettings?.default_language === 'en' ? 'en' : 'bn';

  const handleSelectAppLanguage = async (next: AppLanguage) => {
    if (next === lang) return;
    await setLang(next);
    toast.success(
      next === 'en'
        ? 'App language switched to English!'
        : 'অ্যাপের ভাষা বাংলায় পরিবর্তন করা হয়েছে!'
    );
  };

  const handleChangeShopDefault = async (val: string | null) => {
    if (!val) return;
    const next: AppLanguage = val === 'en' ? 'en' : 'bn';
    try {
      setIsUpdatingShopDefault(true);
      await updateSettings({ default_language: next });
      toast.success(t('language.shopDefaultUpdated'));
    } catch {
      toast.error(t('language.saveFailed'));
    } finally {
      setIsUpdatingShopDefault(false);
    }
  };

  const handleChangePrintLang = async (val: string | null) => {
    if (!val) return;
    const next: PrintLanguage =
      val === 'bn' || val === 'en' ? val : 'follow_ui';
    try {
      setIsUpdatingPrintLang(true);
      await setPrintLang(next);
      toast.success(t('language.printUpdated'));
    } catch {
      toast.error(t('language.saveFailed'));
    } finally {
      setIsUpdatingPrintLang(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
      <CardHeader className="bg-gradient-to-r from-amber-50/80 via-slate-50 to-indigo-50/60 border-b border-slate-100 py-5 px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2.5 text-lg font-black text-slate-900">
              <Globe className="w-5 h-5 text-amber-600" />
              {t('language.sectionTitle')}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
              {t('language.sectionDesc')}
            </CardDescription>
          </div>
          <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
            <Globe className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'বাংলা (BN)' : 'English (EN)'}
          </span>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-5">
        {/* App Language Instant Switcher (All Roles) */}
        <div className="space-y-2.5">
          <div>
            <p className="text-sm font-bold text-slate-800">
              {t('language.appLanguageLabel')}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('language.appLanguageHint')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSelectAppLanguage('bn')}
              className={cn(
                'relative flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer',
                lang === 'bn'
                  ? 'border-amber-500 bg-amber-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              )}
            >
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0',
                  lang === 'bn'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                বাং
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900 text-sm">
                    {t('language.banglaName')}
                  </span>
                  {lang === 'bn' && (
                    <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('language.banglaSub')}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectAppLanguage('en')}
              className={cn(
                'relative flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer',
                lang === 'en'
                  ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              )}
            >
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0',
                  lang === 'en'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                EN
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-slate-900 text-sm">
                    {t('language.englishName')}
                  </span>
                  {lang === 'en' && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('language.englishSub')}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Admin-only Shop Default & Print Language Options */}
        {isAdmin && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                {t('language.shopDefaultLabel')}
              </label>
              <Select
                value={shopDefaultLang}
                onValueChange={handleChangeShopDefault}
                disabled={isUpdatingShopDefault}
              >
                <SelectTrigger className="rounded-xl h-10 bg-slate-50 border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bn">{t('language.banglaName')}</SelectItem>
                  <SelectItem value="en">{t('language.englishName')}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-500">
                {t('language.shopDefaultHint')}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                {t('language.printLanguageLabel')}
              </label>
              <Select
                value={printLang}
                onValueChange={handleChangePrintLang}
                disabled={isUpdatingPrintLang}
              >
                <SelectTrigger className="rounded-xl h-10 bg-slate-50 border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="follow_ui">
                    {t('language.printFollowUi')}
                  </SelectItem>
                  <SelectItem value="bn">
                    {t('language.printAlwaysBn')}
                  </SelectItem>
                  <SelectItem value="en">
                    {t('language.printAlwaysEn')}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-slate-500">
                {t('language.printLanguageHint')}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
