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
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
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
import { useLanguage } from '@/lib/languageContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useAuth } from '@/lib/authContext';
import { api, type SubscriptionPlansConfig } from '@/lib/api';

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

interface HpInvoice {
  id: string;
  invoiceNumber: string;
  paymentId: string;
  clientId: string;
  clientName: string;
  serviceName: string;
  method: string;
  trxId: string;
  amount: number;
  issuedAt: Timestamp | null;
}

export default function SubscriptionPage() {
  const { lang, t, formatDigits } = useLanguage();
  const { shopName } = useShopSettings();
  const { user: erpUser, refreshUser } = useAuth();

  const [plans, setPlans] = useState<HpErpPlansSetting>(DEFAULT_HP_ERP_PLANS);
  const [planConfig, setPlanConfig] = useState<SubscriptionPlansConfig | null>(null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [hpProfile, setHpProfile] = useState<HpUserProfile | null>(null);
  const [subscriptions, setSubscriptions] = useState<HpSubscription[]>([]);
  const [payments, setPayments] = useState<HpPayment[]>([]);
  const [invoices, setInvoices] = useState<HpInvoice[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [syncDone, setSyncDone] = useState(false);
  const syncingHp = Boolean(erpUser) && !fbUser && !syncDone;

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

  // 1b. Live ERP Plan Prices, Copy & Fresh Shop Discount from Backend
  useEffect(() => {
    api.auth.subscriptionPlans.get().then(setPlanConfig).catch(() => {});
    refreshUser().catch(() => {});
  }, [refreshUser]);

  // 2. Listen to Hasanah Pay Auth & Auto-Sync from ERP User (no separate login required)
  useEffect(() => {
    const unsub = onAuthStateChanged(hpAuth, (user) => {
      setFbUser(user);
      if (!user) {
        setHpProfile(null);
        setSubscriptions([]);
        setPayments([]);
        setInvoices([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!erpUser) return;
    let cancelled = false;
    ensureHasanahPaySession(erpUser).finally(() => {
      if (!cancelled) setSyncDone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [erpUser]);

  // 3. Load Client Profile, Subscriptions & Payments from Hasanah Pay
  useEffect(() => {
    if (!fbUser) return;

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

    const unsubInvs = onSnapshot(
      query(collection(hpDb, 'invoices'), where('clientId', '==', fbUser.uid)),
      (snap) => {
        setInvoices(snap.docs.map((d) => d.data() as HpInvoice));
      }
    );

    return () => {
      unsubProfile();
      unsubSubs();
      unsubPays();
      unsubInvs();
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

  const getOfficialPrice = (cycle: HpBillingCycle) => {
    if (cycle === 'monthly') return planConfig?.monthly?.price ?? plans.monthlyPrice;
    if (cycle === 'yearly') return planConfig?.yearly?.price ?? plans.yearlyPrice;
    return planConfig?.lifetime?.price ?? plans.lifetimePrice;
  };

  const getEffectivePrice = (cycle: HpBillingCycle) => {
    const official = getOfficialPrice(cycle);
    if (cycle === 'monthly' && erpUser?.shop?.custom_monthly_price != null) {
      return erpUser.shop.custom_monthly_price;
    }
    if (cycle === 'yearly' && erpUser?.shop?.custom_yearly_price != null) {
      return erpUser.shop.custom_yearly_price;
    }
    if (cycle === 'lifetime' && erpUser?.shop?.custom_lifetime_price != null) {
      return erpUser.shop.custom_lifetime_price;
    }
    return official;
  };

  const getPlanInfo = (cycle: HpBillingCycle) => {
    if (cycle === 'monthly') {
      return {
        serviceName: 'HTS GHOR ERP - Monthly Plan',
        amount: getEffectivePrice('monthly'),
      };
    }
    if (cycle === 'yearly') {
      return {
        serviceName: 'HTS GHOR ERP - Yearly Plan',
        amount: getEffectivePrice('yearly'),
      };
    }
    return {
      serviceName: 'HTS GHOR ERP - Lifetime Plan',
      amount: getEffectivePrice('lifetime'),
    };
  };

  // Directly open Hasanah Pay's own /erp-checkout gateway without login
  const handleOpenHasanahPayGateway = (cycle: HpBillingCycle) => {
    const hasanahPayUrl = (process.env.NEXT_PUBLIC_HASANAH_PAY_URL || 'https://hasanahpay.vercel.app')
      .trim()
      .replace(/\/+$/, '');
    const plan = getPlanInfo(cycle);
    const rawExpiry =
      erpUser?.shop?.plan_type === 'trial'
        ? erpUser?.shop?.trial_ends_at
        : erpUser?.shop?.subscription_ends_at || erpUser?.shop?.trial_ends_at;
    const currentExpiryMs = rawExpiry ? new Date(rawExpiry).getTime() : 0;
    const params = new URLSearchParams({
      shopId: String(erpUser?.shop?.id || erpUser?.id || 1),
      shopName: shopName || 'HTS GHOR',
      clientName: erpUser?.full_name || erpUser?.username || shopName || 'ERP Client',
      email: erpUser?.email || '',
      phone: erpUser?.phone || '',
      cycle,
      amount: String(plan.amount),
      serviceName: plan.serviceName,
      ...(currentExpiryMs > nowMs ? { currentExpiryMs: String(currentExpiryMs) } : {}),
    });
    window.open(`${hasanahPayUrl}/erp-checkout?${params.toString()}`, '_blank', 'noopener,noreferrer');
  };

  const handleDownloadInvoice = (pay: HpPayment, inv?: HpInvoice) => {
    const invoiceNo = inv?.invoiceNumber || `INV-${(pay.trxId || pay.id).slice(0, 10).toUpperCase()}`;
    const dateMs = inv?.issuedAt?.toMillis?.() || pay.submittedAt?.toMillis?.() || nowMs;
    const dateStr = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateMs));
    const clientDisplay = erpUser?.shop?.name || shopName || 'HTS GHOR Client';
    const ownerDisplay = hpProfile?.name || erpUser?.full_name || erpUser?.username || '';

    const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${t('subscription.invTitle', { no: invoiceNo })}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 32px; color: #0f172a; background: #fff; }
    .box { max-width: 680px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f1f5f9; padding-bottom: 20px; }
    .brand { font-size: 22px; font-weight: 900; color: #0f172a; }
    .sub { font-size: 12px; color: #64748b; margin-top: 4px; }
    .badge { display: inline-block; background: #dcfce7; color: #15803d; font-weight: 800; font-size: 12px; padding: 6px 14px; border-radius: 999px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 24px 0; font-size: 13px; }
    .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .val { font-weight: 700; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b; border-bottom: 1px solid #e2e8f0; padding: 10px 8px; }
    td { padding: 14px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; font-weight: 600; }
    .total { text-align: right; margin-top: 20px; font-size: 18px; font-weight: 900; }
    .foot { margin-top: 28px; padding-top: 16px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 0; } .box { border: none; } }
  </style>
</head>
<body>
  <div class="box">
    <div class="top">
      <div>
        <div class="brand">HTS GHOR ERP</div>
        <div class="sub">${t('subscription.invSubtitle')}</div>
      </div>
      <div style="text-align:right">
        <div class="badge">${t('subscription.invPaidBadge')}</div>
        <div class="sub" style="margin-top:8px"><strong>${invoiceNo}</strong><br/>${t('subscription.invDateLabel')} ${dateStr}</div>
      </div>
    </div>
    <div class="grid">
      <div>
        <div class="label">${t('subscription.invBilledTo')}</div>
        <div class="val">${clientDisplay}</div>
        ${ownerDisplay ? `<div class="sub">${ownerDisplay}</div>` : ''}
      </div>
      <div>
        <div class="label">${t('subscription.invPaymentDetails')}</div>
        <div class="val">${pay.method.toUpperCase()} (${pay.senderNumber})</div>
        <div class="sub">TrxID: <strong>${pay.trxId}</strong></div>
      </div>
    </div>
    <table>
      <thead>
        <tr><th>${t('subscription.invColDesc')}</th><th style="text-align:right">${t('subscription.invColAmount')}</th></tr>
      </thead>
      <tbody>
        <tr>
          <td>${pay.serviceName}</td>
          <td style="text-align:right">BDT ${formatDigits(Number(pay.amount).toLocaleString('en-IN'))}</td>
        </tr>
      </tbody>
    </table>
    <div class="total">${t('subscription.invTotalPaid')} ৳ ${formatDigits(Number(pay.amount).toLocaleString('en-IN'))}</div>
    <div class="foot">${t('subscription.invFooter')}</div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=800,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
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
      title: planConfig?.monthly?.title || t('subscription.monthlyTitle'),
      subtitle: planConfig?.monthly?.subtitle || t('subscription.monthlySubtitle'),
      price: planConfig?.monthly?.price ?? plans.monthlyPrice,
      enabled: planConfig?.monthly?.enabled ?? plans.monthlyEnabled,
      badge: planConfig?.monthly?.badge || undefined,
      features: planConfig?.monthly?.features?.length
        ? planConfig.monthly.features
        : [
            t('subscription.monthlyFeat1'),
            t('subscription.monthlyFeat2'),
            t('subscription.monthlyFeat3'),
            t('subscription.monthlyFeat4'),
          ],
    },
    {
      cycle: 'yearly',
      title: planConfig?.yearly?.title || t('subscription.yearlyTitle'),
      subtitle: planConfig?.yearly?.subtitle || t('subscription.yearlySubtitle'),
      price: planConfig?.yearly?.price ?? plans.yearlyPrice,
      enabled: planConfig?.yearly?.enabled ?? plans.yearlyEnabled,
      badge: planConfig?.yearly?.badge || t('subscription.yearlyBadge'),
      highlight: true,
      features: planConfig?.yearly?.features?.length
        ? planConfig.yearly.features
        : [
            t('subscription.yearlyFeat1'),
            t('subscription.yearlyFeat2'),
            t('subscription.yearlyFeat3'),
            t('subscription.yearlyFeat4'),
          ],
    },
    {
      cycle: 'lifetime',
      title: planConfig?.lifetime?.title || t('subscription.lifetimeTitle'),
      subtitle: planConfig?.lifetime?.subtitle || t('subscription.lifetimeSubtitle'),
      price: planConfig?.lifetime?.price ?? plans.lifetimePrice,
      enabled: planConfig?.lifetime?.enabled ?? plans.lifetimeEnabled,
      badge: planConfig?.lifetime?.badge || t('subscription.lifetimeBadge'),
      features: planConfig?.lifetime?.features?.length
        ? planConfig.lifetime.features
        : [
            t('subscription.lifetimeFeat1'),
            t('subscription.lifetimeFeat2'),
            t('subscription.lifetimeFeat3'),
            t('subscription.lifetimeFeat4'),
          ],
    },
  ];

  return (
    <Shell>
      <div className="max-w-6xl mx-auto space-y-6 font-bengali animate-in fade-in duration-300">
        {/* Header Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-[#2d2410] via-[#4c3a12] to-[#745919] text-white p-4 sm:p-6 shadow-xl border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
              {t('subscription.pageTitleFormat', { shopName })}
            </h1>
            <p className="text-xs sm:text-sm text-amber-100/80 mt-1">
              {t('subscription.pageSubtitle')}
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
              ? Math.max(0, Math.ceil((activeSub.nextDueDate.toMillis() - nowMs) / (1000 * 60 * 60 * 24)))
              : 0;
          const daysLeft = Math.max(erpUser?.shop?.days_remaining ?? 0, hpDaysLeft);

          const hpDueMs =
            activeSub?.status === 'active' && activeSub.nextDueDate?.toMillis
              ? activeSub.nextDueDate.toMillis()
              : 0;
          const shopDueRaw =
            erpUser?.shop?.plan_type === 'trial'
              ? erpUser?.shop?.trial_ends_at
              : erpUser?.shop?.subscription_ends_at || erpUser?.shop?.trial_ends_at;
          const shopDueMs = shopDueRaw ? new Date(shopDueRaw).getTime() : 0;
          const bestDueMs = Math.max(hpDueMs, shopDueMs);
          const expiryLabel =
            bestDueMs > nowMs
              ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'bn-BD', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }).format(new Date(bestDueMs))
              : null;

          const planLabel =
            effectiveCycle === 'lifetime'
              ? t('subscription.planLabelLifetime')
              : effectiveCycle === 'yearly'
                ? t('subscription.planLabelYearly')
                : effectiveCycle === 'monthly'
                  ? t('subscription.planLabelMonthly')
                  : t('subscription.planLabelTrial');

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
                    <p className="text-xs font-bold text-slate-500">{t('subscription.yourCurrentPlan')}</p>
                    <p className="text-sm sm:text-base font-black text-slate-900">
                      {planLabel}
                      {effectiveCycle !== 'lifetime' && isValid && (
                        <span className="text-xs font-bold text-emerald-700 ml-2">
                          {t('subscription.daysRemainingParen', { days: formatDigits(daysLeft) })}
                        </span>
                      )}
                    </p>
                    {effectiveCycle !== 'lifetime' && isValid && expiryLabel && (
                      <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                        {t('subscription.validityBalanceLabel')} <span className="text-emerald-700">{t('subscription.daysCount', { days: formatDigits(daysLeft) })}</span> · {t('subscription.expiresOnLabel')} <span className="text-slate-700">{expiryLabel}</span>
                      </p>
                    )}
                    {activeSub?.status === 'pending_verification' && (
                      <p className="text-[11px] font-bold text-amber-700 mt-0.5">
                        {t('subscription.pendingApprovalNote', { service: activeSub.serviceName })}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={refreshingStatus}
                    onClick={async () => {
                      setRefreshingStatus(true);
                      try {
                        await refreshUser();
                      } finally {
                        setRefreshingStatus(false);
                      }
                    }}
                    className="h-8 rounded-full text-[11px] font-bold border-slate-200 cursor-pointer"
                  >
                    <RefreshCw className={cn('w-3 h-3 mr-1', refreshingStatus && 'animate-spin')} />
                    {t('subscription.refreshBtn')}
                  </Button>
                  <span
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-black',
                      activeSub?.status === 'pending_verification'
                        ? 'bg-amber-100 text-amber-800'
                        : isValid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                    )}
                  >
                    {activeSub?.status === 'pending_verification'
                      ? t('subscription.statusPending')
                      : isValid
                        ? t('subscription.statusActive')
                        : t('subscription.statusExpired')}
                  </span>
                </div>
              </CardContent>
              <div className="px-4 pb-3.5 pt-0 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-slate-100/80 pt-2.5">
                <span>
                  {t('subscription.rolloverNotice')}
                </span>
                {erpUser?.shop?.discount_note && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-black text-emerald-700">
                    🎁 {erpUser.shop.discount_note}
                  </span>
                )}
              </div>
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
                      {t('subscription.badgeCurrentPlan')}
                    </div>
                  ) : isPendingPlan ? (
                    <div className="bg-amber-500 text-white text-[11px] font-black text-center py-1 tracking-wide">
                      {t('subscription.badgePending')}
                    </div>
                  ) : plan.badge ? (
                    <div className="bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#d4af37] text-white text-[11px] font-black text-center py-1 tracking-wide">
                      {plan.badge}
                    </div>
                  ) : null}

                  <CardContent className="p-4 sm:p-6 flex-1 flex flex-col justify-between space-y-4 sm:space-y-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-black text-slate-900">{plan.title}</h2>
                        {plan.cycle === 'lifetime' && <Crown className="w-5 h-5 text-amber-600 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{plan.subtitle}</p>

                      {(() => {
                        const official = getOfficialPrice(plan.cycle);
                        const effective = getEffectivePrice(plan.cycle);
                        const hasDiscount = effective < official;
                        const discountPct = hasDiscount && official > 0
                          ? Math.round(((official - effective) / official) * 100)
                          : 0;
                        return (
                          <div className="mt-4 pb-4 border-b border-slate-100">
                            {hasDiscount && (
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-slate-400 line-through">
                                  ৳{formatDigits(official.toLocaleString('en-IN'))}
                                </span>
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                                  {erpUser?.shop?.discount_note || t('subscription.discountPctOff', { pct: formatDigits(discountPct) })}
                                </span>
                              </div>
                            )}
                            <div>
                              <span className="text-3xl font-black text-slate-900">
                                ৳{formatDigits(effective.toLocaleString('en-IN'))}
                              </span>
                              <span className="text-xs font-bold text-slate-500 ml-1.5">
                                / {plan.cycle === 'monthly' ? t('subscription.perMonth') : plan.cycle === 'yearly' ? t('subscription.perYear') : t('subscription.perLifetime')}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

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
                      {isCurrentPlan ? t('subscription.renewPayBtn') : t('subscription.payHasanahBtn')}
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
            <span>{t('subscription.syncingHp')}</span>
          </div>
        )}

        {/* Recent Payments History & Invoices */}
        {fbUser && (
          <Card className="border border-slate-200 rounded-3xl bg-white shadow-xs">
            <CardContent className="p-3.5 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-600" />
                  {t('subscription.paymentHistoryTitle')}
                </h3>
                <span className="text-[11px] font-bold text-slate-500">
                  {t('subscription.totalCountTi', { count: formatDigits(payments.length) })}
                </span>
              </div>

              {payments.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 text-center text-xs text-slate-500">
                  {t('subscription.noPaymentsYet')}
                </div>
              ) : (
                <div className="space-y-2.5 sm:space-y-0 sm:divide-y sm:divide-slate-100">
                  {payments.map((pay) => {
                    const matchedInv = invoices.find((inv) => inv.paymentId === pay.id);
                    const payDate = pay.submittedAt?.toMillis?.()
                      ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'bn-BD', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }).format(new Date(pay.submittedAt.toMillis()))
                      : '—';
                    return (
                      <div
                        key={pay.id}
                        className={cn(
                          "rounded-2xl sm:rounded-none border sm:border-0 border-slate-200/80 border-l-4 sm:border-l-0 bg-slate-50/40 sm:bg-transparent p-3 sm:p-0 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs",
                          pay.status === 'approved' ? "border-l-emerald-500" : pay.status === 'rejected' ? "border-l-rose-500" : "border-l-amber-500"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{pay.serviceName}</p>
                          <p className="text-[11px] text-slate-500 font-mono mt-0.5 break-all sm:break-normal">
                            {pay.method.toUpperCase()} • TrxID: {pay.trxId} • {pay.senderNumber} • {payDate}
                          </p>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-left sm:text-right">
                            <p className="font-black text-slate-900">৳{formatDigits(pay.amount.toLocaleString('en-IN'))}</p>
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
                                  <CheckCircle2 className="w-3 h-3" /> {t('subscription.statusApproved')}
                                </>
                              ) : pay.status === 'rejected' ? (
                                <>
                                  <XCircle className="w-3 h-3" /> {t('subscription.statusRejected')}
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3" /> {t('subscription.statusPendingShort')}
                                </>
                              )}
                            </span>
                          </div>
                          {pay.status === 'approved' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleDownloadInvoice(pay, matchedInv)}
                              className="h-8 rounded-xl border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 text-[11px] font-black cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 mr-1" />
                              {t('subscription.invoiceBtn')}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Shell>
  );
}
