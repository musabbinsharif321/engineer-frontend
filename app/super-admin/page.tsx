'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, SubscriptionPlansConfig, TenantShopData } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { toast } from 'sonner';
import {
  Calendar,
  CheckCircle2,
  Crown,
  ExternalLink,
  Languages,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Store,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/languageContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_HP_ERP_PLANS, hpDb, type HpErpPlansSetting } from '@/lib/hasanahPayFirebase';

export default function SuperAdminPage() {
  const { lang, toggleLang, t, formatDigits } = useLanguage();
  const { user, isDeveloper, enterShopSession, logout } = useAuth();
  const [shops, setShops] = useState<TenantShopData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [enteringShopId, setEnteringShopId] = useState<number | null>(null);
  const [erpPlans, setErpPlans] = useState<HpErpPlansSetting>(DEFAULT_HP_ERP_PLANS);
  const [planConfig, setPlanConfig] = useState<SubscriptionPlansConfig | null>(null);
  const [isPlanEditorOpen, setIsPlanEditorOpen] = useState(false);
  const [planDraft, setPlanDraft] = useState<SubscriptionPlansConfig | null>(null);
  const [savingPlanConfig, setSavingPlanConfig] = useState(false);

  // Create Shop Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [password, setPassword] = useState('');
  const [planType, setPlanType] = useState<'trial' | 'monthly' | 'yearly' | 'lifetime'>('trial');
  const [trialDays, setTrialDays] = useState(7);

  // Professional Manage Subscription Modal
  const [managingShop, setManagingShop] = useState<TenantShopData | null>(null);
  const [editPlan, setEditPlan] = useState<'trial' | 'monthly' | 'yearly' | 'lifetime'>('trial');
  const [editDays, setEditDays] = useState<string>('7');
  const [editExpiryDate, setEditExpiryDate] = useState<string>('');
  const [editActive, setEditActive] = useState<boolean>(true);
  const [editNotes, setEditNotes] = useState<string>('');
  const [editCustomMonthly, setEditCustomMonthly] = useState<string>('');
  const [editCustomYearly, setEditCustomYearly] = useState<string>('');
  const [editCustomLifetime, setEditCustomLifetime] = useState<string>('');
  const [editDiscountNote, setEditDiscountNote] = useState<string>('');
  const [savingManage, setSavingManage] = useState(false);

  const loadShops = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.adminShops.list();
      setShops(data);
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!isDeveloper) return;
    let cancelled = false;
    api.adminShops
      .list()
      .then((data) => {
        if (!cancelled) setShops(data);
      })
      .catch((err: any) => {
        if (!cancelled) toast.error(err?.message || t('superAdmin.loadError'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    api.auth.subscriptionPlans.get().then((cfg) => {
      if (!cancelled) setPlanConfig(cfg);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isDeveloper]);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(hpDb, 'settings', 'erpPlans'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<HpErpPlansSetting>;
          setErpPlans({
            monthlyPrice: Number(d.monthlyPrice) || DEFAULT_HP_ERP_PLANS.monthlyPrice,
            yearlyPrice: Number(d.yearlyPrice) || DEFAULT_HP_ERP_PLANS.yearlyPrice,
            lifetimePrice: Number(d.lifetimePrice) || DEFAULT_HP_ERP_PLANS.lifetimePrice,
            monthlyEnabled: d.monthlyEnabled ?? true,
            yearlyEnabled: d.yearlyEnabled ?? true,
            lifetimeEnabled: d.lifetimeEnabled ?? true,
          });
        }
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const handleEnterShop = async (shop: TenantShopData) => {
    setEnteringShopId(shop.id);
    try {
      const res = await api.adminShops.impersonate(shop.id);
      if (res?.token && res?.user) {
        toast.success(t('superAdmin.enteringShopToast', { name: shop.name }));
        enterShopSession(res.token, res.user);
      }
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.enterShopError'));
    } finally {
      setEnteringShopId(null);
    }
  };

  const openManageModal = (shop: TenantShopData) => {
    setManagingShop(shop);
    setEditPlan(shop.plan_type);
    setEditActive(shop.is_active);
    setEditNotes(shop.notes || '');
    setEditCustomMonthly(shop.custom_monthly_price != null ? String(shop.custom_monthly_price) : '');
    setEditCustomYearly(shop.custom_yearly_price != null ? String(shop.custom_yearly_price) : '');
    setEditCustomLifetime(shop.custom_lifetime_price != null ? String(shop.custom_lifetime_price) : '');
    setEditDiscountNote(shop.discount_note || '');
    setEditDays(shop.plan_type === 'lifetime' ? '' : String(shop.days_remaining ?? 0));
    const rawDate =
      shop.plan_type === 'trial' ? shop.trial_ends_at : shop.subscription_ends_at;
    if (rawDate) {
      try {
        setEditExpiryDate(new Date(rawDate).toISOString().slice(0, 10));
      } catch {
        setEditExpiryDate('');
      }
    } else {
      setEditExpiryDate('');
    }
  };

  const handleSaveManage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingShop || savingManage) return;
    setSavingManage(true);
    try {
      const payload: any = {
        plan_type: editPlan,
        is_active: editActive,
        notes: editNotes,
        discount_note: editDiscountNote.trim(),
        custom_monthly_price: editCustomMonthly.trim() === '' ? null : Math.max(0, Number(editCustomMonthly) || 0),
        custom_yearly_price: editCustomYearly.trim() === '' ? null : Math.max(0, Number(editCustomYearly) || 0),
        custom_lifetime_price: editCustomLifetime.trim() === '' ? null : Math.max(0, Number(editCustomLifetime) || 0),
      };
      if (editPlan !== 'lifetime') {
        if (editExpiryDate) {
          payload.expiry_date = editExpiryDate;
        } else if (editDays !== '') {
          payload.set_days = Math.max(0, Number(editDays) || 0);
        }
      }
      const updated = await api.adminShops.update(managingShop.id, payload);
      setShops((prev) => prev.map((s) => (s.id === managingShop.id ? updated : s)));
      toast.success(t('superAdmin.subUpdatedToast', { name: managingShop.name }));
      setManagingShop(null);
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.updateError'));
    } finally {
      setSavingManage(false);
    }
  };

  const applyDaysPreset = (days: number, plan?: 'trial' | 'monthly' | 'yearly' | 'lifetime') => {
    if (plan) setEditPlan(plan);
    setEditDays(String(days));
    const d = new Date();
    d.setDate(d.getDate() + days);
    setEditExpiryDate(d.toISOString().slice(0, 10));
  };

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(t('superAdmin.shopNameRequired'));
      return;
    }
    try {
      setCreating(true);
      await api.adminShops.create({
        name: name.trim(),
        owner_name: ownerName.trim(),
        owner_phone: ownerPhone.trim(),
        owner_email: ownerEmail.trim(),
        password: password.trim(),
        plan_type: planType,
        trial_days: trialDays,
      });
      toast.success(t('superAdmin.shopCreatedToast', { name: name.trim() }));
      setIsCreateOpen(false);
      setName('');
      setOwnerName('');
      setOwnerPhone('');
      setOwnerEmail('');
      setPassword('');
      loadShops();
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.createShopError'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (shop: TenantShopData) => {
    try {
      const updated = await api.adminShops.update(shop.id, { is_active: !shop.is_active });
      setShops((prev) => prev.map((s) => (s.id === shop.id ? updated : s)));
      toast.success(updated.is_active ? t('superAdmin.shopActivatedToast', { name: shop.name }) : t('superAdmin.shopLockedToast', { name: shop.name }));
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.statusChangeError'));
    }
  };

  const handleDeleteShop = async (shop: TenantShopData) => {
    if (shop.id === 1) {
      toast.error(t('superAdmin.cannotDeleteMaster'));
      return;
    }
    if (!confirm(t('superAdmin.deleteConfirm', { name: shop.name }))) {
      return;
    }
    try {
      await api.adminShops.delete(shop.id);
      setShops((prev) => prev.filter((s) => s.id !== shop.id));
      toast.success(t('superAdmin.shopDeletedToast'));
    } catch (err: any) {
      toast.error(err?.message || t('superAdmin.deleteError'));
    }
  };

  if (!isDeveloper) {
    return (
      <Shell>
        <div className="max-w-md mx-auto my-16 p-6 bg-white rounded-3xl border border-rose-200 text-center space-y-2 font-bengali">
          <ShieldCheck className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-black text-slate-900">{t('superAdmin.noPermissionTitle')}</h2>
          <p className="text-xs text-slate-500">{t('superAdmin.noPermissionDesc')}</p>
        </div>
      </Shell>
    );
  }

  const filtered = shops.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.owner_name || '').toLowerCase().includes(q) ||
      (s.owner_email || '').toLowerCase().includes(q) ||
      (s.owner_phone || '').toLowerCase().includes(q)
    );
  });

  const activeCount = shops.filter((s) => s.is_subscription_valid).length;
  const trialCount = shops.filter((s) => s.plan_type === 'trial' && s.is_subscription_valid).length;
  const lockedCount = shops.filter((s) => !s.is_subscription_valid).length;

  return (
    <div className="min-h-screen bg-slate-50 font-bengali">
      {/* Dedicated Standalone Super Admin Topbar (Separate from Shop ERP) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/hts-logo.png"
              alt="HTS GHOR"
              className="h-9 w-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-black text-slate-900 truncate">
                  HTS GHOR
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-800">
                  <ShieldCheck className="w-3 h-3" />
                  SUPER ADMIN
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {user?.email || user?.username || 'Developer Portal'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleLang}
              title={lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              className="rounded-xl border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 mr-1.5" />
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={logout}
              className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-black cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              {t('superAdmin.logoutBtn')}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-3 sm:p-6 space-y-4 sm:space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-amber-600 shrink-0" />
              {t('superAdmin.pageTitle')}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('superAdmin.pageSubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadShops} className="h-9 rounded-xl text-xs font-bold cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> {t('superAdmin.refreshBtn')}
            </Button>
            <Button onClick={() => setIsCreateOpen(true)} className="flex-1 sm:flex-initial h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer">
              <Plus className="w-4 h-4 mr-1.5" /> {t('superAdmin.createShopBtn')}
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <Card className="rounded-2xl border-slate-200 bg-white">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 truncate">{t('superAdmin.statTotalShops')}</p>
              <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{formatDigits(shops.length)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-emerald-200 bg-emerald-50/40">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] sm:text-[11px] font-bold text-emerald-700 truncate">{t('superAdmin.statActive')}</p>
              <p className="text-xl sm:text-2xl font-black text-emerald-800 mt-1">{formatDigits(activeCount)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-amber-200 bg-amber-50/40">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] sm:text-[11px] font-bold text-amber-700 truncate">{t('superAdmin.statFreeTrial')}</p>
              <p className="text-xl sm:text-2xl font-black text-amber-800 mt-1">{formatDigits(trialCount)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-rose-200 bg-rose-50/40">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] sm:text-[11px] font-bold text-rose-700 truncate">{t('superAdmin.statLockedExpired')}</p>
              <p className="text-xl sm:text-2xl font-black text-rose-800 mt-1">{formatDigits(lockedCount)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Subscription Plans & Hasanah Pay Gateway Pricing */}
        <Card className="rounded-2xl border-amber-200/80 bg-white">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-600" />
                {t('superAdmin.plansAndPricingTitle')}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('superAdmin.monthlyPriceLabel', { price: formatDigits(planConfig?.monthly?.price ?? erpPlans.monthlyPrice) })}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('superAdmin.yearlyPriceLabel', { price: formatDigits(planConfig?.yearly?.price ?? erpPlans.yearlyPrice) })}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  {t('superAdmin.lifetimePriceLabel', { price: formatDigits(planConfig?.lifetime?.price ?? erpPlans.lifetimePrice) })}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (planConfig) {
                    setPlanDraft(JSON.parse(JSON.stringify(planConfig)));
                    setIsPlanEditorOpen(true);
                  } else {
                    api.auth.subscriptionPlans.get().then((cfg) => {
                      setPlanConfig(cfg);
                      setPlanDraft(JSON.parse(JSON.stringify(cfg)));
                      setIsPlanEditorOpen(true);
                    }).catch(() => toast.error(t('superAdmin.planLoadError')));
                  }
                }}
                className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                {t('superAdmin.editPlansBtn')}
              </Button>
              <a
                href={process.env.NEXT_PUBLIC_HASANAH_PAY_URL || 'https://hasanahpay.vercel.app'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-slate-800 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Hasanah Pay
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Search */}
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('superAdmin.searchPlaceholder')}
          className="h-10 rounded-xl bg-white border-slate-200 text-xs"
        />

        {/* Shops List */}
        <div className="space-y-3">
          {loading ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm">{t('superAdmin.loading')}</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm bg-white rounded-2xl border border-slate-200">
              {t('superAdmin.noShopsFound')}
            </div>
          ) : (
            filtered.map((shop) => (
              <Card key={shop.id} className={cn("rounded-2xl border-slate-200 border-l-4 bg-white shadow-2xs", shop.is_subscription_valid ? "border-l-emerald-500" : "border-l-rose-500")}>
                <CardContent className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Store className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-black bg-slate-900 text-white">
                        Shop #{shop.id}
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">{shop.name}</h3>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-black',
                          shop.is_subscription_valid
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        )}
                      >
                        {shop.is_subscription_valid ? t('superAdmin.statusActiveBadge') : shop.is_active ? t('superAdmin.statusExpiredBadge') : t('superAdmin.statusLockedBadge')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                        {shop.plan_type === 'lifetime'
                          ? 'Lifetime'
                          : t('superAdmin.daysLeftParen', { plan: shop.plan_type, days: formatDigits(shop.days_remaining) })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {t('superAdmin.ownerPrefix')} <strong>{shop.owner_name || '—'}</strong> • {shop.owner_phone || '—'} • {shop.owner_email || '—'}
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> {t('superAdmin.usersCountLabel', { count: formatDigits(shop.users_count || 0) })}
                      </span>
                      <span>{t('superAdmin.transactionsCountLabel', { count: formatDigits(shop.transactions_count || 0) })}</span>
                    </p>
                  </div>

                  {/* Clean Professional Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <Button
                      size="sm"
                      disabled={enteringShopId === shop.id}
                      onClick={() => handleEnterShop(shop)}
                      className="h-9 px-3.5 text-xs font-black rounded-xl bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                      {enteringShopId === shop.id ? t('superAdmin.enteringBtn') : t('superAdmin.enterShopBtn')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openManageModal(shop)}
                      className="h-9 px-3.5 text-xs font-bold rounded-xl border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100 cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5 mr-1.5 text-amber-700" />
                      {t('superAdmin.planValidityBtn')}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleToggleActive(shop)}
                      className={cn(
                        'h-9 px-3.5 text-xs font-black rounded-xl text-white cursor-pointer',
                        shop.is_active ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                      )}
                    >
                      {shop.is_active ? (
                        <>
                          <Lock className="w-3.5 h-3.5 mr-1.5" /> {t('superAdmin.lockBtn')}
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5 mr-1.5" /> {t('superAdmin.unlockBtn')}
                        </>
                      )}
                    </Button>
                    {shop.id !== 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteShop(shop)}
                        className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                        title={t('superAdmin.deleteShopTitle')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

      {/* Professional Manage Subscription Modal */}
      <Dialog open={!!managingShop} onOpenChange={(open) => !open && setManagingShop(null)}>
        <DialogContent className="max-w-md rounded-2xl p-4 sm:p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-600" />
              {t('superAdmin.manageModalTitle', { name: managingShop?.name || '' })}
            </DialogTitle>
          </DialogHeader>

          {managingShop && (
            <form onSubmit={handleSaveManage} className="space-y-4">
              {/* Plan Selector */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">{t('superAdmin.selectPlanLabel')}</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'trial', label: t('superAdmin.planTrial') },
                      { id: 'monthly', label: t('superAdmin.planMonthly') },
                      { id: 'yearly', label: t('superAdmin.planYearly') },
                      { id: 'lifetime', label: t('superAdmin.planLifetime') },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setEditPlan(p.id)}
                      className={cn(
                        'py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1',
                        editPlan === p.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      )}
                    >
                      {p.id === 'lifetime' && <Crown className="w-3 h-3 text-amber-400" />}
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Exact Days or Expiry Date (for non-lifetime) */}
              {editPlan !== 'lifetime' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-700">{t('superAdmin.setDaysLabel')}</Label>
                      <Input
                        type="number"
                        min={0}
                        value={editDays}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditDays(val);
                          if (val !== '' && !isNaN(Number(val))) {
                            const d = new Date();
                            d.setDate(d.getDate() + Math.max(0, Number(val)));
                            setEditExpiryDate(d.toISOString().slice(0, 10));
                          }
                        }}
                        placeholder={t('superAdmin.setDaysPlaceholder')}
                        className="h-10 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {t('superAdmin.expiryDateLabel')}
                      </Label>
                      <Input
                        type="date"
                        value={editExpiryDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditExpiryDate(val);
                          if (val) {
                            const diff = Math.max(
                              0,
                              Math.ceil((new Date(val).getTime() - Date.now()) / 86400000)
                            );
                            setEditDays(String(diff));
                          }
                        }}
                        className="h-10 rounded-xl text-xs font-bold"
                      />
                    </div>
                  </div>

                  {/* Quick Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => applyDaysPreset(0)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer">
                      {t('superAdmin.presetExpired')}
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(7, 'trial')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      {t('superAdmin.preset7Days')}
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(30, 'monthly')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      {t('superAdmin.preset30Days')}
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(365, 'yearly')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      {t('superAdmin.preset365Days')}
                    </button>
                  </div>
                </>
              )}

              {/* Active Status Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-700">{t('superAdmin.accessStatusLabel')}</span>
                <button
                  type="button"
                  onClick={() => setEditActive((v) => !v)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-black cursor-pointer',
                    editActive ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  )}
                >
                  {editActive ? t('superAdmin.accessActive') : t('superAdmin.accessLocked')}
                </button>
              </div>

              {/* Custom Per-Shop Discounted Pricing */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2.5">
                <p className="text-[11px] font-black text-emerald-900">
                  {t('superAdmin.customPricingTitle')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">{t('superAdmin.monthlyTkLabel')}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomMonthly}
                      onChange={(e) => setEditCustomMonthly(e.target.value)}
                      placeholder={t('superAdmin.officialPlaceholder')}
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">{t('superAdmin.yearlyTkLabel')}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomYearly}
                      onChange={(e) => setEditCustomYearly(e.target.value)}
                      placeholder={t('superAdmin.officialPlaceholder')}
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">{t('superAdmin.lifetimeTkLabel')}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomLifetime}
                      onChange={(e) => setEditCustomLifetime(e.target.value)}
                      placeholder={t('superAdmin.officialPlaceholder')}
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                </div>
                <Input
                  value={editDiscountNote}
                  onChange={(e) => setEditDiscountNote(e.target.value)}
                  placeholder={t('superAdmin.discountBadgePlaceholder')}
                  className="h-9 rounded-lg text-xs bg-white"
                />
              </div>

              {/* Admin Note */}
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">{t('superAdmin.noteOptionalLabel')}</Label>
                <Input
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder={t('superAdmin.notePlaceholder')}
                  className="h-9 rounded-xl text-xs"
                />
              </div>

              <Button type="submit" disabled={savingManage} className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer">
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {savingManage ? t('superAdmin.savingBtn') : t('superAdmin.saveChangesBtn')}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Create New Client Shop Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md rounded-2xl p-4 sm:p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900">{t('superAdmin.createModalTitle')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateShop} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-bold">{t('superAdmin.shopNameLabel')}</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('superAdmin.shopNamePlaceholder')} required />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">{t('superAdmin.ownerNameLabel')}</Label>
                <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder={t('superAdmin.ownerNamePlaceholder')} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">{t('superAdmin.mobileLabel')}</Label>
                <Input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="017XXXXXXXX" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold">{t('superAdmin.loginEmailLabel')}</Label>
              <Input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="client@gmail.com" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold">{t('superAdmin.passwordLabel')}</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('superAdmin.passwordPlaceholder')} />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">{t('superAdmin.planLabel')}</Label>
                <select
                  value={planType}
                  onChange={(e) => setPlanType(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
                >
                  <option value="trial">{t('superAdmin.optFreeTrial')}</option>
                  <option value="monthly">{t('superAdmin.optMonthly30')}</option>
                  <option value="yearly">{t('superAdmin.optYearly365')}</option>
                  <option value="lifetime">{t('superAdmin.optLifetime')}</option>
                </select>
              </div>
              {planType === 'trial' && (
                <div className="space-y-1">
                  <Label className="text-xs font-bold">{t('superAdmin.trialDaysLabel')}</Label>
                  <Input type="number" min={1} value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value) || 7)} />
                </div>
              )}
            </div>
            <Button type="submit" disabled={creating} className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer">
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {creating ? t('superAdmin.creatingBtn') : t('superAdmin.createShopSubmitBtn')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Subscription Plans & Texts Modal */}
      <Dialog open={isPlanEditorOpen} onOpenChange={setIsPlanEditorOpen}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl p-4 sm:p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-600" />
              {t('superAdmin.planEditorTitle')}
            </DialogTitle>
          </DialogHeader>
          {planDraft && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingPlanConfig(true);
                try {
                  const saved = await api.auth.subscriptionPlans.update(planDraft);
                  setPlanConfig(saved);
                  setIsPlanEditorOpen(false);
                  toast.success(t('superAdmin.planSavedToast'));
                } catch (err: any) {
                  toast.error(err?.message || t('superAdmin.saveError'));
                } finally {
                  setSavingPlanConfig(false);
                }
              }}
              className="space-y-4 mt-2"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(['monthly', 'yearly', 'lifetime'] as const).map((key) => {
                  const item = planDraft[key];
                  const label = key === 'monthly' ? t('superAdmin.planMonthlyFull') : key === 'yearly' ? t('superAdmin.planYearlyFull') : t('superAdmin.planLifetimeFull');
                  return (
                    <div key={key} className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/60">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-slate-900">{label}</span>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.enabled}
                            onChange={(e) =>
                              setPlanDraft((prev) =>
                                prev ? { ...prev, [key]: { ...prev[key], enabled: e.target.checked } } : prev
                              )
                            }
                          />
                          {t('superAdmin.enabledLabel')}
                        </label>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">{t('superAdmin.priceTkLabel')}</Label>
                        <Input
                          type="number"
                          min={0}
                          value={item.price}
                          onChange={(e) =>
                            setPlanDraft((prev) =>
                              prev ? { ...prev, [key]: { ...prev[key], price: Number(e.target.value) || 0 } } : prev
                            )
                          }
                          className="h-9 text-xs font-bold bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">{t('superAdmin.titleLabel')}</Label>
                        <Input
                          value={item.title}
                          onChange={(e) =>
                            setPlanDraft((prev) =>
                              prev ? { ...prev, [key]: { ...prev[key], title: e.target.value } } : prev
                            )
                          }
                          className="h-9 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">{t('superAdmin.subtitleLabel')}</Label>
                        <Input
                          value={item.subtitle}
                          onChange={(e) =>
                            setPlanDraft((prev) =>
                              prev ? { ...prev, [key]: { ...prev[key], subtitle: e.target.value } } : prev
                            )
                          }
                          className="h-9 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">{t('superAdmin.badgeHintLabel')}</Label>
                        <Input
                          value={item.badge}
                          onChange={(e) =>
                            setPlanDraft((prev) =>
                              prev ? { ...prev, [key]: { ...prev[key], badge: e.target.value } } : prev
                            )
                          }
                          className="h-9 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">{t('superAdmin.featuresHintLabel')}</Label>
                        <textarea
                          rows={4}
                          value={item.features.join('\n')}
                          onChange={(e) =>
                            setPlanDraft((prev) =>
                              prev
                                ? { ...prev, [key]: { ...prev[key], features: e.target.value.split('\n') } }
                                : prev
                            )
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <Button
                type="submit"
                disabled={savingPlanConfig}
                className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {savingPlanConfig ? t('superAdmin.savingBtn') : t('superAdmin.saveChangesBtn')}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      </main>
    </div>
  );
}
