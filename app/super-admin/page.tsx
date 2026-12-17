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
import { toBengaliDigits } from '@/lib/bengaliUtils';
import { doc, onSnapshot } from 'firebase/firestore';
import { DEFAULT_HP_ERP_PLANS, hpDb, type HpErpPlansSetting } from '@/lib/hasanahPayFirebase';

export default function SuperAdminPage() {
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
      toast.error(err?.message || 'দোকানের তালিকা লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isDeveloper) return;
    let cancelled = false;
    api.adminShops
      .list()
      .then((data) => {
        if (!cancelled) setShops(data);
      })
      .catch((err: any) => {
        if (!cancelled) toast.error(err?.message || 'দোকানের তালিকা লোড করা যায়নি');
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
        toast.success(`${shop.name}-এ প্রবেশ করা হচ্ছে...`);
        enterShopSession(res.token, res.user);
      }
    } catch (err: any) {
      toast.error(err?.message || 'দোকানে প্রবেশ করা যায়নি');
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
      toast.success(`"${managingShop.name}"-এর সাবস্ক্রিপশন আপডেট হয়েছে!`);
      setManagingShop(null);
    } catch (err: any) {
      toast.error(err?.message || 'আপডেট করা যায়নি');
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
      toast.error('দোকানের নাম দিন।');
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
      toast.success(`"${name.trim()}" দোকান তৈরি করা হয়েছে!`);
      setIsCreateOpen(false);
      setName('');
      setOwnerName('');
      setOwnerPhone('');
      setOwnerEmail('');
      setPassword('');
      loadShops();
    } catch (err: any) {
      toast.error(err?.message || 'দোকান তৈরি করা যায়নি');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (shop: TenantShopData) => {
    try {
      const updated = await api.adminShops.update(shop.id, { is_active: !shop.is_active });
      setShops((prev) => prev.map((s) => (s.id === shop.id ? updated : s)));
      toast.success(updated.is_active ? `${shop.name} চালু করা হয়েছে` : `${shop.name} লক/বন্ধ করা হয়েছে`);
    } catch (err: any) {
      toast.error(err?.message || 'স্ট্যাটাস পরিবর্তন করা যায়নি');
    }
  };

  const handleDeleteShop = async (shop: TenantShopData) => {
    if (shop.id === 1) {
      toast.error('ডিফল্ট মাস্টার দোকান ডিলিট করা যাবে না।');
      return;
    }
    if (!confirm(`আপনি কি নিশ্চিত "${shop.name}" দোকানটি ডিলিট করতে চান? এর সব ডাটা মুছে যাবে!`)) {
      return;
    }
    try {
      await api.adminShops.delete(shop.id);
      setShops((prev) => prev.filter((s) => s.id !== shop.id));
      toast.success('দোকান মুছে ফেলা হয়েছে।');
    } catch (err: any) {
      toast.error(err?.message || 'ডিলিট করা যায়নি');
    }
  };

  if (!isDeveloper) {
    return (
      <Shell>
        <div className="max-w-md mx-auto my-16 p-6 bg-white rounded-3xl border border-rose-200 text-center space-y-2 font-bengali">
          <ShieldCheck className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-black text-slate-900">অনুমতি নেই</h2>
          <p className="text-xs text-slate-500">এই পেজটি শুধুমাত্র Super Admin (Developer)-এর জন্য সংরক্ষিত।</p>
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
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
              onClick={logout}
              className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-black cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              লগআউট
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-amber-600" />
              সুপার অ্যাডমিন — সকল ক্লায়েন্ট দোকান
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              এখান থেকে সব ক্লায়েন্টের দোকান দেখতে, নতুন দোকান তৈরি করতে এবং প্ল্যান ও মেয়াদ নিয়ন্ত্রণ করতে পারবেন।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadShops} className="rounded-xl text-xs font-bold cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> রিফ্রেশ
            </Button>
            <Button onClick={() => setIsCreateOpen(true)} className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer">
              <Plus className="w-4 h-4 mr-1.5" /> নতুন দোকান তৈরি
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="rounded-2xl border-slate-200 bg-white">
            <CardContent className="p-4">
              <p className="text-[11px] font-bold text-slate-500">মোট দোকান</p>
              <p className="text-2xl font-black text-slate-900 mt-1">{toBengaliDigits(shops.length)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-emerald-200 bg-emerald-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] font-bold text-emerald-700">সক্রিয় (Active)</p>
              <p className="text-2xl font-black text-emerald-800 mt-1">{toBengaliDigits(activeCount)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-amber-200 bg-amber-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] font-bold text-amber-700">ফ্রি ট্রায়াল</p>
              <p className="text-2xl font-black text-amber-800 mt-1">{toBengaliDigits(trialCount)}</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-rose-200 bg-rose-50/40">
            <CardContent className="p-4">
              <p className="text-[11px] font-bold text-rose-700">বন্ধ / মেয়াদ শেষ</p>
              <p className="text-2xl font-black text-rose-800 mt-1">{toBengaliDigits(lockedCount)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Subscription Plans & Hasanah Pay Gateway Pricing */}
        <Card className="rounded-2xl border-amber-200/80 bg-white">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-600" />
                সাবস্ক্রিপশন প্ল্যান ও দাম
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  মাসিক: ৳ {toBengaliDigits(planConfig?.monthly?.price ?? erpPlans.monthlyPrice)}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  বাৎসরিক: ৳ {toBengaliDigits(planConfig?.yearly?.price ?? erpPlans.yearlyPrice)}
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold">
                  লাইফটাইম: ৳ {toBengaliDigits(planConfig?.lifetime?.price ?? erpPlans.lifetimePrice)}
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
                    }).catch(() => toast.error('প্ল্যান লোড করা যায়নি'));
                  }
                }}
                className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 mr-1.5" />
                দাম ও লেখা এডিট করুন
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
          placeholder="দোকানের নাম, মালিকের নাম, ফোন বা ইমেইল দিয়ে খুঁজুন..."
          className="h-10 rounded-xl bg-white border-slate-200 text-xs"
        />

        {/* Shops List */}
        <div className="space-y-3">
          {loading ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm">লোড হচ্ছে...</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-400 font-bold text-sm bg-white rounded-2xl border border-slate-200">
              কোনো দোকান পাওয়া যায়নি
            </div>
          ) : (
            filtered.map((shop) => (
              <Card key={shop.id} className="rounded-2xl border-slate-200 bg-white shadow-2xs">
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                        {shop.is_subscription_valid ? '✓ সক্রিয়' : shop.is_active ? 'মেয়াদ শেষ' : '🔒 বন্ধ'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                        {shop.plan_type === 'lifetime'
                          ? 'Lifetime'
                          : `${shop.plan_type} (${toBengaliDigits(shop.days_remaining)} দিন বাকি)`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      মালিক: <strong>{shop.owner_name || '—'}</strong> • {shop.owner_phone || '—'} • {shop.owner_email || '—'}
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> ইউজার: {toBengaliDigits(shop.users_count || 0)}
                      </span>
                      <span>চালান/লেনদেন: {toBengaliDigits(shop.transactions_count || 0)}</span>
                    </p>
                  </div>

                  {/* Clean Professional Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      disabled={enteringShopId === shop.id}
                      onClick={() => handleEnterShop(shop)}
                      className="h-9 px-3.5 text-xs font-black rounded-xl bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                      {enteringShopId === shop.id ? 'ঢুকছে...' : 'দোকানে ঢুকুন'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openManageModal(shop)}
                      className="h-9 px-3.5 text-xs font-bold rounded-xl border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100 cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5 mr-1.5 text-amber-700" />
                      প্ল্যান ও মেয়াদ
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
                          <Lock className="w-3.5 h-3.5 mr-1.5" /> বন্ধ করুন
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5 mr-1.5" /> চালু করুন
                        </>
                      )}
                    </Button>
                    {shop.id !== 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteShop(shop)}
                        className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                        title="দোকান মুছুন"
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
        <DialogContent className="max-w-md rounded-2xl p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-amber-600" />
              সাবস্ক্রিপশন ও মেয়াদ — {managingShop?.name}
            </DialogTitle>
          </DialogHeader>

          {managingShop && (
            <form onSubmit={handleSaveManage} className="space-y-4">
              {/* Plan Selector */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">প্ল্যান নির্বাচন করুন</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'trial', label: 'ট্রায়াল' },
                      { id: 'monthly', label: 'মাসিক' },
                      { id: 'yearly', label: 'বাৎসরিক' },
                      { id: 'lifetime', label: 'লাইফটাইম' },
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
                      <Label className="text-xs font-bold text-slate-700">সরাসরি দিন সেট করুন</Label>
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
                        placeholder="যেমন: 30"
                        className="h-10 rounded-xl text-xs font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> মেয়াদ শেষের তারিখ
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
                      মেয়াদ শেষ (০ দিন)
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(7, 'trial')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      ৭ দিন
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(30, 'monthly')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      ৩০ দিন
                    </button>
                    <button type="button" onClick={() => applyDaysPreset(365, 'yearly')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                      ৩৬৫ দিন
                    </button>
                  </div>
                </>
              )}

              {/* Active Status Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-700">দোকানের অ্যাক্সেস স্ট্যাটাস</span>
                <button
                  type="button"
                  onClick={() => setEditActive((v) => !v)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-black cursor-pointer',
                    editActive ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  )}
                >
                  {editActive ? '✓ চালু (Active)' : '🔒 বন্ধ (Locked)'}
                </button>
              </div>

              {/* Custom Per-Shop Discounted Pricing */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2.5">
                <p className="text-[11px] font-black text-emerald-900">
                  ক্লায়েন্ট-ভিত্তিক বিশেষ ডিসকাউন্ট রেট (খালি রাখলে অফিশিয়াল দাম থাকবে)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">মাসিক (৳)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomMonthly}
                      onChange={(e) => setEditCustomMonthly(e.target.value)}
                      placeholder="অফিশিয়াল"
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">বাৎসরিক (৳)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomYearly}
                      onChange={(e) => setEditCustomYearly(e.target.value)}
                      placeholder="অফিশিয়াল"
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px] font-bold text-slate-600">লাইফটাইম (৳)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editCustomLifetime}
                      onChange={(e) => setEditCustomLifetime(e.target.value)}
                      placeholder="অফিশিয়াল"
                      className="h-9 rounded-lg text-xs font-bold bg-white"
                    />
                  </div>
                </div>
                <Input
                  value={editDiscountNote}
                  onChange={(e) => setEditDiscountNote(e.target.value)}
                  placeholder="ডিসকাউন্ট ব্যাজ (যেমন: স্পেশাল ছাড় / VIP অফার)"
                  className="h-9 rounded-lg text-xs bg-white"
                />
              </div>

              {/* Admin Note */}
              <div className="space-y-1">
                <Label className="text-xs font-bold text-slate-700">নোট (ঐচ্ছিক)</Label>
                <Input
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="ক্লায়েন্ট সম্পর্কে কোনো নোট..."
                  className="h-9 rounded-xl text-xs"
                />
              </div>

              <Button type="submit" disabled={savingManage} className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer">
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {savingManage ? 'সেভ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Create New Client Shop Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md rounded-2xl p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900">নতুন ক্লায়েন্ট দোকান তৈরি করুন</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateShop} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-bold">দোকানের নাম *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: মেসার্স রহমান ট্রেডার্স" required />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">মালিকের নাম</Label>
                <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="নাম" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-bold">মোবাইল</Label>
                <Input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="017XXXXXXXX" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold">লগইন ইমেইল</Label>
              <Input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="client@gmail.com" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold">পাসওয়ার্ড</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="পাসওয়ার্ড" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs font-bold">প্ল্যান</Label>
                <select
                  value={planType}
                  onChange={(e) => setPlanType(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
                >
                  <option value="trial">ফ্রি ট্রায়াল</option>
                  <option value="monthly">মাসিক (৩০ দিন)</option>
                  <option value="yearly">বাৎসরিক (৩৬৫ দিন)</option>
                  <option value="lifetime">লাইফটাইম</option>
                </select>
              </div>
              {planType === 'trial' && (
                <div className="space-y-1">
                  <Label className="text-xs font-bold">ট্রায়াল দিন</Label>
                  <Input type="number" min={1} value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value) || 7)} />
                </div>
              )}
            </div>
            <Button type="submit" disabled={creating} className="w-full h-10 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl cursor-pointer">
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {creating ? 'তৈরি হচ্ছে...' : 'দোকান তৈরি করুন'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Subscription Plans & Texts Modal */}
      <Dialog open={isPlanEditorOpen} onOpenChange={setIsPlanEditorOpen}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl p-5 font-bengali bg-white">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-600" />
              সাবস্ক্রিপশন প্ল্যানের দাম ও লেখা পরিবর্তন করুন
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
                  toast.success('সাবস্ক্রিপশন প্ল্যানের দাম ও লেখা সেভ হয়েছে');
                } catch (err: any) {
                  toast.error(err?.message || 'সেভ করা যায়নি');
                } finally {
                  setSavingPlanConfig(false);
                }
              }}
              className="space-y-4 mt-2"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(['monthly', 'yearly', 'lifetime'] as const).map((key) => {
                  const item = planDraft[key];
                  const label = key === 'monthly' ? 'মাসিক (Monthly)' : key === 'yearly' ? 'বাৎসরিক (Yearly)' : 'লাইফটাইম (Lifetime)';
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
                          চালু
                        </label>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-bold">দাম (৳)</Label>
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
                        <Label className="text-[11px] font-bold">শিরোনাম (Title)</Label>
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
                        <Label className="text-[11px] font-bold">সাব-টাইটেল</Label>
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
                        <Label className="text-[11px] font-bold">ব্যাজ (যেমন: জনপ্রিয় / সেরা ভ্যালু)</Label>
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
                        <Label className="text-[11px] font-bold">সুবিধাসমূহ (প্রতি লাইনে ১টি)</Label>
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
                {savingPlanConfig ? 'সেভ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      </main>
    </div>
  );
}
