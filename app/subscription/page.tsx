'use client';

import React, { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { collection, doc, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import {
  DEFAULT_HP_ERP_PLANS,
  ensureHasanahPaySession,
  hpAuth,
  hpDb,
  type HpBillingCycle,
  type HpErpPlansSetting,
  type HpPaymentMethodId,
} from '@/lib/hasanahPayFirebase';
import { cn } from '@/lib/utils';
import { toBengaliDigits } from '@/lib/bengaliUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useAuth } from '@/lib/authContext';
import { api } from '@/lib/api';

interface HpUserProfile {
  uid: string;
  clientCode?: string;
  name: string;
  email: string;
  phone: string;
  companyName: string;
  role: 'client' | 'admin';
}

interface HpSubscription {
  id: string;
  clientId: string;
  clientName: string;
  serviceName: string;
  amount: number;
  billingCycle: HpBillingCycle;
  nextDueDate: Timestamp;
  status: 'active' | 'due' | 'pending_verification';
}

interface HpPayment {
  id: string;
  subscriptionId: string;
  serviceName: string;
  method: HpPaymentMethodId;
  senderNumber: string;
  trxId: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: Timestamp | null;
}

export default function SubscriptionPage() {
  const { shopName } = useShopSettings();
  const { user: erpUser, refreshUser } = useAuth();

  const [plans, setPlans] = useState<HpErpPlansSetting>(DEFAULT_HP_ERP_PLANS);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [hpProfile, setHpProfile] = useState<HpUserProfile | null>(null);
  const [subscriptions, setSubscriptions] = useState<HpSubscription[]>([]);
  const [payments, setPayments] = useState<HpPayment[]>([]);
  const [syncingHp, setSyncingHp] = useState(false);

  // 1. Live ERP Plan Prices from Hasanah Pay Admin Panel
  useEffect(() => {
    const unsub = onSnapshot(
      doc(hpDb, 'settings', 'erpPlans'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<HpErpPlansSetting>;
          setPlans({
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

  // 2. Listen to Hasanah Pay Auth & Auto-Sync from ERP User (no separate login required)
  useEffect(() => {
    const unsub = onAuthStateChanged(hpAuth, (user) => {
      setFbUser(user);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!erpUser) return;
    let cancelled = false;
    setSyncingHp(true);
    ensureHasanahPaySession(erpUser).finally(() => {
      if (!cancelled) setSyncingHp(false);
    });
    return () => {
      cancelled = true;
    };
  }, [erpUser]);

  // 3. Load Client Profile, Subscriptions & Payments from Hasanah Pay
  useEffect(() => {
    if (!fbUser) {
      setHpProfile(null);
      setSubscriptions([]);
      setPayments([]);
      return;
    }

    const unsubProfile = onSnapshot(doc(hpDb, 'users', fbUser.uid), (snap) => {
      if (snap.exists()) {
        setHpProfile(snap.data() as HpUserProfile);
      }
    });

    const unsubSubs = onSnapshot(
      query(collection(hpDb, 'subscriptions'), where('clientId', '==', fbUser.uid)),
      (snap) => {
        setSubscriptions(snap.docs.map((d) => d.data() as HpSubscription));
      }
    );

    const unsubPays = onSnapshot(
      query(collection(hpDb, 'payments'), where('clientId', '==', fbUser.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as HpPayment);
        list.sort((a, b) => (b.submittedAt?.toMillis?.() || 0) - (a.submittedAt?.toMillis?.() || 0));
        setPayments(list);
      }
    );

    return () => {
      unsubProfile();
      unsubSubs();
      unsubPays();
    };
  }, [fbUser]);

  const activeSub = subscriptions[0] || null;

  // 3b. Auto-sync approved Hasanah Pay subscription back to Django Shop (updates plan_type & days_remaining)
  useEffect(() => {
    if (!erpUser?.shop || !activeSub || activeSub.status !== 'active') return;
    const hpDueMs = activeSub.nextDueDate?.toMillis?.() || 0;
    const hpDays = hpDueMs
      ? Math.max(0, Math.ceil((hpDueMs - Date.now()) / (1000 * 60 * 60 * 24)))
      : 0;
    const needsSync =
      erpUser.shop.plan_type !== activeSub.billingCycle ||
      (activeSub.billingCycle !== 'lifetime' && hpDays > (erpUser.shop.days_remaining ?? 0));

    if (!needsSync) return;

    let cancelled = false;
    api.auth
      .syncHasanah({
        plan_type: activeSub.billingCycle,
        next_due_date_ms: hpDueMs || undefined,
      })
      .then(() => {
        if (!cancelled) return refreshUser();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeSub, erpUser?.shop?.plan_type, erpUser?.shop?.days_remaining, refreshUser]);

  const getPlanInfo = (cycle: HpBillingCycle) => {
    if (cycle === 'monthly') {
      return {
        serviceName: 'HTS GHOR ERP - Monthly Plan',
        amount: plans.monthlyPrice,
      };
    }
    if (cycle === 'yearly') {
      return {
        serviceName: 'HTS GHOR ERP - Yearly Plan',
        amount: plans.yearlyPrice,
      };
    }
    return {
      serviceName: 'HTS GHOR ERP - Lifetime Plan',
      amount: plans.lifetimePrice,
    };
  };

  // Directly open Hasanah Pay's own /erp-checkout gateway without login
  const handleOpenHasanahPayGateway = (cycle: HpBillingCycle) => {
    const hasanahPayUrl = (process.env.NEXT_PUBLIC_HASANAH_PAY_URL || 'https://hasanahpay.vercel.app')
      .trim()
      .replace(/\/+$/, '');
    const plan = getPlanInfo(cycle);
    const params = new URLSearchParams({
      shopId: String(erpUser?.shop?.id || erpUser?.id || 1),
      shopName: shopName || 'HTS GHOR',
      clientName: erpUser?.full_name || erpUser?.username || shopName || 'ERP Client',
      email: erpUser?.email || '',
      phone: erpUser?.phone || '',
      cycle,
      amount: String(plan.amount),
      serviceName: plan.serviceName,
    });
    window.open(`${hasanahPayUrl}/erp-checkout?${params.toString()}`, '_blank', 'noopener,noreferrer');
  };

  const planCards: {
    cycle: HpBillingCycle;
    title: string;
    subtitle: string;
    price: number;
    enabled: boolean;
    badge?: string;
    features: string[];
    highlight?: boolean;
  }[] = [
    {
      cycle: 'monthly',
      title: 'মাসিক প্ল্যান (Monthly)',
      subtitle: 'প্রতি মাসে রিনিউ করুন',
      price: plans.monthlyPrice,
      enabled: plans.monthlyEnabled,
      features: [
        'সম্পূর্ণ HTS GHOR ERP অ্যাক্সেস',
        'বিক্রয়, ক্রয়, স্টক ও বাকি খাতা',
        'অটো SMS ও WhatsApp লেজার',
        '২৪/৭ অনলাইন সাপোর্ট',
      ],
    },
    {
      cycle: 'yearly',
      title: 'বাৎসরিক প্ল্যান (Yearly)',
      subtitle: '১ বছরের জন্য সাশ্রয়ী প্যাকেজ',
      price: plans.yearlyPrice,
      enabled: plans.yearlyEnabled,
      badge: 'জনপ্রিয়',
      highlight: true,
      features: [
        '১ বছরের সম্পূর্ণ ERP অ্যাক্সেস',
        'সব রিপোর্ট, প্রিন্ট মেমো ও ব্যাকআপ',
        'HTS Assistant AI সহায়িকা',
        'প্রায় ২ মাসের খরচ সাশ্রয়',
      ],
    },
    {
      cycle: 'lifetime',
      title: 'লাইফটাইম প্ল্যান (Lifetime)',
      subtitle: 'একবার পেমেন্ট, আজীবন ব্যবহার',
      price: plans.lifetimePrice,
      enabled: plans.lifetimeEnabled,
      badge: 'সেরা ভ্যালু',
      features: [
        'আজীবন ERP লাইসেন্স (কোনো মাসিক ফি নেই)',
        'সকল ভবিষ্যৎ আপডেট ফ্রি',
        'প্রায়োরিটি টেকনিক্যাল সাপোর্ট',
        'আনলিমিটেড ইনভয়েস ও কাস্টমার',
      ],
    },
  ];

  return (
    <Shell>
      <div className="max-w-6xl mx-auto space-y-6 font-bengali animate-in fade-in duration-300">
        {/* Header Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#2d2410] via-[#4c3a12] to-[#745919] text-white p-5 sm:p-6 shadow-xl border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 text-amber-300 text-[11px] font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Powered by Hasanah Pay Gateway</span>
              {erpUser?.shop?.id && (
                <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-white font-mono text-[10px]">
                  Shop #{erpUser.shop.id}
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {shopName} — সাবস্ক্রিপশন ও পেমেন্ট
            </h1>
            <p className="text-xs sm:text-sm text-amber-100/80 mt-1">
              পছন্দের প্ল্যান বেছে নিলেই লগইন ছাড়া সরাসরি Hasanah Pay গেটওয়ে ওপেন হবে।
            </p>
          </div>

          {hpProfile && (
            <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 p-3.5 sm:min-w-[240px]">
              <p className="text-[11px] text-amber-200 font-bold">
                {hpProfile.clientCode || 'Hasanah Pay Client'}
              </p>
              <p className="text-sm font-black text-white truncate">{hpProfile.name}</p>
              <p className="text-[11px] text-amber-100/80 truncate">{hpProfile.companyName}</p>
            </div>
          )}
        </div>

        {/* Current Plan & Status Banner */}
        {(() => {
          const shopPlan = erpUser?.shop?.plan_type || 'trial';
          const effectiveCycle =
            activeSub?.status === 'active' ? activeSub.billingCycle : shopPlan;
          const isValid =
            activeSub?.status === 'active'
              ? true
              : erpUser?.shop
                ? erpUser.shop.is_subscription_valid
                : true;
          const hpDaysLeft =
            activeSub?.status === 'active' && activeSub.nextDueDate?.toMillis
              ? Math.max(0, Math.ceil((activeSub.nextDueDate.toMillis() - Date.now()) / (1000 * 60 * 60 * 24)))
              : 0;
          const daysLeft = Math.max(erpUser?.shop?.days_remaining ?? 0, hpDaysLeft);

          const planLabel =
            effectiveCycle === 'lifetime'
              ? 'লাইফটাইম প্ল্যান (Lifetime)'
              : effectiveCycle === 'yearly'
                ? 'বাৎসরিক প্ল্যান (Yearly)'
                : effectiveCycle === 'monthly'
                  ? 'মাসিক প্ল্যান (Monthly)'
                  : '৭ দিনের ফ্রি ট্রায়াল (Free Trial)';

          return (
            <Card
              className={cn(
                'border rounded-2xl bg-white shadow-xs',
                isValid ? 'border-emerald-200' : 'border-rose-200'
              )}
            >
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                      activeSub?.status === 'pending_verification'
                        ? 'bg-amber-100 text-amber-700'
                        : isValid
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                    )}
                  >
                    {isValid ? <ShieldCheck className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">আপনার বর্তমান প্ল্যান</p>
                    <p className="text-sm sm:text-base font-black text-slate-900">
                      {planLabel}
                      {effectiveCycle !== 'lifetime' && isValid && (
                        <span className="text-xs font-bold text-emerald-700 ml-2">
                          ({toBengaliDigits(daysLeft)} দিন বাকি)
                        </span>
                      )}
                    </p>
                    {activeSub?.status === 'pending_verification' && (
                      <p className="text-[11px] font-bold text-amber-700 mt-0.5">
                        ⏳ {activeSub.serviceName} — Hasanah Pay অ্যাডমিন অ্যাপ্রুভালের অপেক্ষায় আছে
                      </p>
                    )}
                  </div>
                </div>

                <span
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-black self-start sm:self-auto',
                    activeSub?.status === 'pending_verification'
                      ? 'bg-amber-100 text-amber-800'
                      : isValid
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                  )}
                >
                  {activeSub?.status === 'pending_verification'
                    ? '⏳ ভেরিফিকেশন অপেক্ষমাণ'
                    : isValid
                      ? '✓ সক্রিয় (Active)'
                      : 'মেয়াদ শেষ / বকেয়া'}
                </span>
              </CardContent>
            </Card>
          );
        })()}

        {/* Pricing Plans Grid (Monthly / Yearly / Lifetime) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {planCards
            .filter((p) => p.enabled)
            .map((plan) => {
              const currentCycle =
                activeSub?.status === 'active'
                  ? activeSub.billingCycle
                  : erpUser?.shop?.plan_type;
              const isCurrentPlan =
                currentCycle === plan.cycle && (erpUser?.shop?.is_subscription_valid ?? true);
              const isPendingPlan =
                activeSub?.status === 'pending_verification' &&
                activeSub.billingCycle === plan.cycle;

              return (
                <Card
                  key={plan.cycle}
                  className={cn(
                    'relative rounded-3xl overflow-hidden transition-all flex flex-col justify-between bg-white',
                    isCurrentPlan
                      ? 'border-2 border-emerald-500 shadow-xl shadow-emerald-500/10'
                      : plan.highlight
                        ? 'border-2 border-[#b88e2d] shadow-xl shadow-amber-500/10'
                        : 'border border-slate-200 shadow-sm'
                  )}
                >
                  {isCurrentPlan ? (
                    <div className="bg-emerald-600 text-white text-[11px] font-black text-center py-1 tracking-wide">
                      ✓ আপনার বর্তমান প্ল্যান
                    </div>
                  ) : isPendingPlan ? (
                    <div className="bg-amber-500 text-white text-[11px] font-black text-center py-1 tracking-wide">
                      ⏳ ভেরিফিকেশন অপেক্ষমাণ
                    </div>
                  ) : plan.badge ? (
                    <div className="bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#d4af37] text-white text-[11px] font-black text-center py-1 tracking-wide">
                      {plan.badge}
                    </div>
                  ) : null}

                  <CardContent className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-black text-slate-900">{plan.title}</h2>
                        {plan.cycle === 'lifetime' && <Crown className="w-5 h-5 text-amber-600 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{plan.subtitle}</p>

                      <div className="mt-4 pb-4 border-b border-slate-100">
                        <span className="text-3xl font-black text-slate-900">
                          ৳{toBengaliDigits(plan.price.toLocaleString('en-IN'))}
                        </span>
                        <span className="text-xs font-bold text-slate-500 ml-1.5">
                          / {plan.cycle === 'monthly' ? 'মাস' : plan.cycle === 'yearly' ? 'বছর' : 'আজীবন'}
                        </span>
                      </div>

                      <ul className="mt-4 space-y-2.5">
                        {plan.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs font-semibold text-slate-700">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Button
                      type="button"
                      onClick={() => handleOpenHasanahPayGateway(plan.cycle)}
                      className={cn(
                        'w-full h-11 rounded-2xl font-black text-xs sm:text-sm cursor-pointer shadow-sm',
                        plan.highlight
                          ? 'bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#d4af37] text-white hover:opacity-95'
                          : 'bg-slate-900 hover:bg-slate-800 text-white'
                      )}
                    >
                      <CreditCard className="w-4 h-4 mr-2" />
                      {isCurrentPlan ? 'রিনিউ / পেমেন্ট করুন' : 'পেমেন্ট করুন (Hasanah Pay)'}
                      <ExternalLink className="w-3.5 h-3.5 ml-1.5 opacity-80" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
        </div>

        {syncingHp && !fbUser && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-bold text-amber-800 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Hasanah Pay অ্যাকাউন্টের সাথে সংযোগ হচ্ছে...</span>
          </div>
        )}

        {/* Recent Payments History */}
        {fbUser && payments.length > 0 && (
          <Card className="border border-slate-200 rounded-3xl bg-white shadow-xs">
            <CardContent className="p-5 space-y-3">
              <h3 className="text-sm font-black text-slate-900">আপনার পেমেন্ট হিস্ট্রি (Hasanah Pay)</h3>
              <div className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <div key={pay.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{pay.serviceName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {pay.method.toUpperCase()} • TrxID: {pay.trxId} • {pay.senderNumber}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-slate-900">৳{toBengaliDigits(pay.amount.toLocaleString('en-IN'))}</p>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold',
                          pay.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : pay.status === 'rejected'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                        )}
                      >
                        {pay.status === 'approved' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> অনুমোদিত
                          </>
                        ) : pay.status === 'rejected' ? (
                          <>
                            <XCircle className="w-3 h-3" /> বাতিল
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" /> অপেক্ষমাণ
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Shell>
  );
}
