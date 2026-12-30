'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  HardHat,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  MapPin,
  Receipt,
  RefreshCw,
  ShieldAlert,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, PortalProfile } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';
import { CustomerPortalView, CustomerTab } from '@/components/portal/CustomerPortalView';
import { EngineerPortalView, EngineerTab } from '@/components/portal/EngineerPortalView';

const PWD_BANNER_DISMISS_KEY = 'hts_portal_pwd_hint_dismissed_v1';

export default function PortalPage() {
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const [profiles, setProfiles] = useState<PortalProfile[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Navigation tabs
  const [customerTab, setCustomerTab] = useState<CustomerTab>('overview');
  const [engineerTab, setEngineerTab] = useState<EngineerTab>('overview');

  // Password hint banner
  const [showPwdBanner, setShowPwdBanner] = useState(false);

  // Change password modal
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSelectProfile = (idx: number) => {
    setSelectedIdx(idx);
    setCustomerTab('overview');
    setEngineerTab('overview');
  };

  const loadPortal = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await api.portal.me();
      setProfiles(data.profiles || []);
      if (!isManualRefresh) {
        setSelectedIdx(0);
      }
      if (isManualRefresh) {
        toast.success(t('portal.dataUpdatedToast'));
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : t('portal.loadError');
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.portal.me();
        if (!active) return;
        setProfiles(data.profiles || []);
        setSelectedIdx(0);
        try {
          const dismissed = localStorage.getItem(PWD_BANNER_DISMISS_KEY);
          if (!dismissed) setShowPwdBanner(true);
        } catch {
          // ignore storage errors
        }
      } catch (e: unknown) {
        if (!active) return;
        const msg = e instanceof Error ? e.message : t('portal.loadError');
        setError(msg);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeProfile: PortalProfile | null = profiles[selectedIdx] || null;

  const dismissPwdBanner = () => {
    setShowPwdBanner(false);
    try {
      localStorage.setItem(PWD_BANNER_DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = newPassword.trim();
    if (pwd.length < 6) {
      toast.error(t('portal.pwdMinLengthErr'));
      return;
    }
    if (pwd !== confirmPassword.trim()) {
      toast.error(t('portal.pwdMismatchErr'));
      return;
    }
    try {
      setSavingPwd(true);
      await api.auth.updateProfile({ password: pwd });
      toast.success(t('portal.pwdChangedSuccess'));
      dismissPwdBanner();
      setPwdModalOpen(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('portal.pwdChangeFailed');
      toast.error(msg);
    } finally {
      setSavingPwd(false);
    }
  };

  const pendingChequeCount =
    activeProfile?.portal_type === 'customer' ? activeProfile.pending_cheques.length : 0;

  const customerNavItems: {
    id: CustomerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: t('portal.navOverview'), icon: LayoutDashboard },
    { id: 'ledger', label: t('portal.navLedger'), icon: Receipt },
    { id: 'sites', label: t('portal.navSites'), icon: MapPin },
    { id: 'payments', label: t('portal.navPayments'), icon: CreditCard, badge: pendingChequeCount },
  ];

  const engineerNavItems: {
    id: EngineerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: t('portal.navOverview'), icon: LayoutDashboard },
    { id: 'commissions', label: t('portal.navCommissions'), icon: CheckCircle2 },
    { id: 'payouts', label: t('portal.navPayouts'), icon: Wallet },
    { id: 'clients', label: t('portal.navClients'), icon: Users },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f3] flex flex-col items-center justify-center p-6 font-bengali">
        <div className="w-11 h-11 border-4 border-[#b88e2d] border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-bold text-[#4a3b2c]">{t('portal.loadingPortal')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f7f3] text-[#2e2316] font-bengali pb-24 md:pb-12">
      {/* Top Sticky App Bar */}
      <header className="sticky top-0 z-30 bg-[#0f293a] text-white shadow-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          {/* Brand & Role */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeProfile?.shop?.logo_url || '/logo.webp'}
                alt="Shop Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold truncate leading-tight">
                {activeProfile?.shop?.business_name || t('portal.defaultPortalTitle')}
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-amber-200 font-semibold mt-0.5">
                {activeProfile?.portal_type === 'engineer' ? (
                  <span className="inline-flex items-center gap-1">
                    <HardHat className="w-3.5 h-3.5" /> {t('portal.engineerPortalSubtitle')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5" /> {t('portal.customerPortalSubtitle')}
                  </span>
                )}
                {user?.email && (
                  <span className="opacity-75 hidden sm:inline truncate">• {user.email}</span>
                )}
              </div>
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold transition cursor-pointer"
              title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              aria-label="Toggle language"
            >
              <Languages className="w-3.5 h-3.5 text-amber-300" />
              <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>
            <button
              onClick={() => loadPortal(true)}
              disabled={refreshing}
              className="inline-flex items-center justify-center p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer disabled:opacity-60"
              title={t('portal.refreshLabel')}
              aria-label={t('portal.refreshLabel')}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setPwdModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
              title={t('portal.changePasswordTitle')}
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">{t('portal.passwordShort')}</span>
            </button>
            <button
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-rose-500/90 hover:bg-rose-600 text-xs font-bold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">{t('portal.logoutBtn')}</span>
            </button>
          </div>
        </div>

        {/* Desktop Navigation Bar */}
        {activeProfile && (
          <div className="hidden md:block bg-white text-[#2e2316] border-b border-[#e6dcc8]">
            <div className="max-w-5xl mx-auto px-4 flex items-center gap-1">
              {activeProfile.portal_type === 'customer'
                ? customerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = customerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setCustomerTab(item.id)}
                        className={`relative px-4 py-3 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer border-b-2 ${
                          active
                            ? 'border-[#b88e2d] text-[#0f293a]'
                            : 'border-transparent text-[#6b583e] hover:text-[#0f293a]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#b88e2d]' : ''}`} />
                        <span>{item.label}</span>
                        {item.badge && item.badge > 0 ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                : engineerNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = engineerTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setEngineerTab(item.id)}
                        className={`relative px-4 py-3 text-xs font-extrabold flex items-center gap-2 transition cursor-pointer border-b-2 ${
                          active
                            ? 'border-[#b88e2d] text-[#0f293a]'
                            : 'border-transparent text-[#6b583e] hover:text-[#0f293a]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-[#b88e2d]' : ''}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-3 sm:px-4 pt-4 sm:pt-5 pb-24 md:pb-8 space-y-4">
        {/* Password Security Reminder Banner */}
        {showPwdBanner && activeProfile && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-950 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <p className="font-semibold">
                {t('portal.pwdBannerText')}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => setPwdModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#0f293a] text-white text-[11px] font-bold cursor-pointer"
              >
                {t('portal.changePasswordTitle')}
              </button>
              <button
                onClick={dismissPwdBanner}
                className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-900 cursor-pointer"
                aria-label={t('portal.closeLabel')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Multi-Shop / Multi-Role Switcher */}
        {profiles.length > 1 && (
          <div className="bg-white rounded-2xl border border-[#e6dcc8] p-3 shadow-2xs">
            <p className="text-[11px] font-bold text-[#7a6751] mb-2">
              {t('portal.selectProfilePrompt')}
            </p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {profiles.map((prof, idx) => {
                const isActive = idx === selectedIdx;
                return (
                  <button
                    key={`${prof.portal_type}-${prof.party_id}`}
                    onClick={() => handleSelectProfile(idx)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap flex-shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white border-[#b88e2d] shadow-xs'
                        : 'bg-[#faf8f5] text-[#4a3b2c] border-[#e6dcc8] hover:border-[#b88e2d]'
                    }`}
                  >
                    {prof.portal_type === 'engineer' ? (
                      <HardHat className="w-3.5 h-3.5" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5" />
                    )}
                    <span>{prof.shop.business_name}</span>
                    <span className="opacity-85">
                      ({prof.portal_type === 'engineer' ? t('portal.roleEngineer') : t('portal.roleCustomer')})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-xs sm:text-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
            <button
              onClick={() => loadPortal(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer flex-shrink-0"
            >
              {t('portal.tryAgainBtn')}
            </button>
          </div>
        )}

        {/* Empty Profile State */}
        {!error && !activeProfile && (
          <div className="bg-white border border-[#e6dcc8] rounded-3xl p-10 text-center space-y-2.5 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-[#b88e2d] flex items-center justify-center mx-auto">
              <User className="w-7 h-7" />
            </div>
            <h2 className="text-base font-extrabold text-[#0f293a]">
              {t('portal.noProfileFoundTitle')}
            </h2>
            <p className="text-xs text-[#6b583e] max-w-md mx-auto">
              {t('portal.noProfileFoundDesc', { email: user?.email || '' })}
            </p>
          </div>
        )}

        {/* Active Portal View */}
        {activeProfile && activeProfile.portal_type === 'customer' && (
          <CustomerPortalView
            profile={activeProfile}
            activeTab={customerTab}
            setActiveTab={setCustomerTab}
          />
        )}

        {activeProfile && activeProfile.portal_type === 'engineer' && (
          <EngineerPortalView
            profile={activeProfile}
            activeTab={engineerTab}
            setActiveTab={setEngineerTab}
          />
        )}
      </main>

      {/* Mobile Sticky Bottom Navigation Bar */}
      {activeProfile && (
        <nav
          aria-label={t('portal.portalNavAria')}
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#e6dcc8] shadow-[0_-4px_20px_rgba(15,41,58,0.08)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-4 max-w-lg mx-auto">
            {activeProfile.portal_type === 'customer'
              ? customerNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = customerTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setCustomerTab(item.id)}
                      className={`relative py-2.5 px-1 flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        active ? 'text-[#0f293a]' : 'text-[#7a6751]'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#b88e2d]" />
                      )}
                      <div className="relative">
                        <Icon className={`w-5 h-5 ${active ? 'text-[#b88e2d]' : ''}`} />
                        {item.badge && item.badge > 0 ? (
                          <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                            {item.badge}
                          </span>
                        ) : null}
                      </div>
                      <span className={`text-[10px] ${active ? 'font-extrabold' : 'font-semibold'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })
              : engineerNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = engineerTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setEngineerTab(item.id)}
                      className={`relative py-2.5 px-1 flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        active ? 'text-[#0f293a]' : 'text-[#7a6751]'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#b88e2d]" />
                      )}
                      <Icon className={`w-5 h-5 ${active ? 'text-[#b88e2d]' : ''}`} />
                      <span className={`text-[10px] ${active ? 'font-extrabold' : 'font-semibold'}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
          </div>
        </nav>
      )}

      {/* Change Password Modal */}
      {pwdModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPwdModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xl w-full max-w-md p-4 sm:p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#9a741c] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0f293a]">
                    {t('portal.changePwdModalTitle')}
                  </h3>
                  <p className="text-[11px] text-[#7a6751]">{t('portal.changePwdModalSub')}</p>
                </div>
              </div>
              <button
                onClick={() => setPwdModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
                aria-label={t('portal.closeLabel')}
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#5c4c3a] mb-1">{t('portal.newPasswordLabel')}</label>
                <div className="relative">
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('portal.newPasswordPlaceholder')}
                    required
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e6dcc8] text-sm focus:outline-none focus:border-[#b88e2d]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a6751] cursor-pointer"
                    aria-label={t('portal.showPasswordAria')}
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5c4c3a] mb-1">
                  {t('portal.confirmPasswordLabel')}
                </label>
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('portal.confirmPasswordPlaceholder')}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#e6dcc8] text-sm focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-[#e6dcc8] text-xs font-bold text-[#5c4c3a] cursor-pointer"
                >
                  {t('portal.cancelBtn')}
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white text-xs font-bold shadow cursor-pointer disabled:opacity-60"
                >
                  {savingPwd ? t('portal.savingBtn') : t('portal.savePasswordBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
