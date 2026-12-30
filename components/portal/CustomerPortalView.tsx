'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Eye,
  FileText,
  Filter,
  Landmark,
  Layers,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import type { PortalCustomerProfile, PortalCustomerTransaction } from '@/lib/api';
import { useLanguage } from '@/lib/languageContext';
import { InvoiceReceiptModal } from './InvoiceReceiptModal';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  fmtQty,
  fmtRodWeight,
  fmtTaka,
  getChequeCountdown,
  paymentMethodLabel,
  printCustomerStatement,
  txTypeLabel,
} from './portalUtils';

export type CustomerTab = 'overview' | 'ledger' | 'sites' | 'payments';

interface CustomerPortalViewProps {
  profile: PortalCustomerProfile;
  activeTab: CustomerTab;
  setActiveTab: (tab: CustomerTab) => void;
}

export function CustomerPortalView({
  profile,
  activeTab,
  setActiveTab,
}: CustomerPortalViewProps) {
  const { lang, t, td } = useLanguage();
  const c = profile.shop.currency || '৳';

  // Ledger filters
  const [selectedSiteId, setSelectedSiteId] = useState<string>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | 'sale' | 'payment_in' | 'sale_return'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedTxIds, setExpandedTxIds] = useState<Record<number, boolean>>({});
  const [receiptTx, setReceiptTx] = useState<PortalCustomerTransaction | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);

  const toggleExpandTx = (id: number) => {
    setExpandedTxIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetFilters = () => {
    setSelectedSiteId('all');
    setTxTypeFilter('all');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    selectedSiteId !== 'all' ||
    txTypeFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  const filteredTxs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profile.transactions.filter((tx) => {
      if (selectedSiteId !== 'all' && String(tx.site_id || '') !== selectedSiteId) return false;
      if (txTypeFilter !== 'all' && tx.transaction_type !== txTypeFilter) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      if (q) {
        const matchInvoice = (tx.invoice_no || '').toLowerCase().includes(q);
        const matchSite = (tx.site_name || '').toLowerCase().includes(q);
        const matchItems = (tx.items || []).some((it) =>
          (it.product_name || '').toLowerCase().includes(q)
        );
        const matchNote = (tx.note || '').toLowerCase().includes(q);
        if (!matchInvoice && !matchSite && !matchItems && !matchNote) return false;
      }
      return true;
    });
  }, [profile.transactions, selectedSiteId, txTypeFilter, searchQuery, dateFrom, dateTo]);

  const paidPercent = useMemo(() => {
    const total = Number(profile.summary.total_sales || 0);
    const paid = Number(profile.summary.total_paid || 0);
    if (total <= 0) return paid > 0 ? 100 : 0;
    return Math.min(100, Math.max(0, Math.round((paid / total) * 100)));
  }, [profile.summary]);

  const creditUsagePercent = useMemo(() => {
    const limit = Number(profile.summary.credit_limit || 0);
    const due = Number(profile.summary.total_due || 0);
    if (limit <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((due / limit) * 100)));
  }, [profile.summary]);

  const siteSummaries = useMemo(() => {
    if (profile.site_summaries && profile.site_summaries.length > 0) {
      return profile.site_summaries;
    }
    return profile.sites.map((s) => ({
      ...s,
      total_sales: 0,
      total_paid: 0,
      total_due: 0,
      tx_count: profile.transactions.filter((t) => t.site_id === s.id).length,
      rod_kg: 0,
      cement_bags: 0,
    }));
  }, [profile.site_summaries, profile.sites, profile.transactions]);

  const monthlyTrend = profile.monthly_trend || [];
  const hasTrendData = monthlyTrend.some((m) => m.sales > 0 || m.paid > 0);
  const bankAccounts = profile.shop.bank_accounts || [];

  const telUrl = buildTelUrl(profile.shop.phone);
  const waGeneralUrl = buildWhatsAppUrl(
    profile.shop.phone,
    t('portal.waGeneralMsg', { name: profile.name, phone: profile.phone })
  );
  const waOrderUrl = buildWhatsAppUrl(
    profile.shop.phone,
    t('portal.waOrderMsg', { name: profile.name })
  );

  const handleCopyAccount = async (accNumber: string) => {
    try {
      await navigator.clipboard.writeText(accNumber);
      setCopiedAccount(accNumber);
      toast.success(t('portal.accountCopiedToast'));
      setTimeout(() => setCopiedAccount(null), 2000);
    } catch {
      toast.error(t('portal.copyFailedToast'));
    }
  };

  const handleOpenSiteLedger = (siteId: number) => {
    setSelectedSiteId(String(siteId));
    setActiveTab('ledger');
  };

  const handlePrintFilteredStatement = () => {
    const parts: string[] = [];
    if (selectedSiteId !== 'all') {
      const s = profile.sites.find((x) => String(x.id) === selectedSiteId);
      if (s) parts.push(t('portal.filterSitePart', { name: s.name }));
    }
    if (txTypeFilter !== 'all') parts.push(t('portal.filterTypePart', { type: txTypeLabel(txTypeFilter, lang) }));
    if (dateFrom || dateTo) parts.push(t('portal.filterDatePart', { from: dateFrom || '...', to: dateTo || '...' }));
    if (searchQuery.trim()) parts.push(t('portal.filterSearchPart', { query: searchQuery.trim() }));
    printCustomerStatement(profile, filteredTxs, parts.length ? parts.join(' • ') : t('portal.allTransactionsLabel'), lang);
  };

  return (
    <div className="space-y-5">
      {/* ==================== OVERVIEW TAB ==================== */}
      {activeTab === 'overview' && (
        <>
          {/* Hero Balance Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f293a] via-[#15364c] to-[#3f3012] text-white p-5 sm:p-6 shadow-lg">
            <div className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#d4af37]/15 blur-2xl" />
            <div className="pointer-events-none absolute -left-10 -bottom-14 w-40 h-40 rounded-full bg-emerald-400/10 blur-2xl" />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              {/* Left: Identity & Balance */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-amber-200">
                    <Building2 className="w-3 h-3" /> {t('portal.customerProfileBadge')}
                  </span>
                  {profile.summary.total_due <= 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> {t('portal.noDueBadge')}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                    {profile.name}
                    {profile.business_name ? (
                      <span className="text-amber-200 font-bold text-base sm:text-lg">
                        {' '}({profile.business_name})
                      </span>
                    ) : null}
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200/90 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-amber-300" /> {profile.phone}
                    </span>
                    {profile.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-300" /> {profile.address}
                      </span>
                    )}
                  </div>
                </div>

                {/* Paid Ratio Progress */}
                <div className="pt-1 max-w-md space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-200">
                    <span>{t('portal.totalPaymentRateLabel')}</span>
                    <span className="font-bold text-emerald-300">{t('portal.paidPercentLabel', { percent: paidPercent })}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#d4af37] transition-all duration-500"
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                  {profile.summary.credit_limit > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-200">
                        <span>{t('portal.creditLimitParen', { amount: fmtTaka(profile.summary.credit_limit, c) })}</span>
                        <span
                          className={`font-bold ${
                            creditUsagePercent >= 85 ? 'text-rose-300' : 'text-amber-200'
                          }`}
                        >
                          {t('portal.usedPercentLabel', { percent: creditUsagePercent })}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            creditUsagePercent >= 85 ? 'bg-rose-400' : 'bg-amber-300'
                          }`}
                          style={{ width: `${creditUsagePercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Net Due Box & Quick Actions */}
              <div className="flex flex-col sm:items-end gap-3 lg:min-w-[260px]">
                <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl px-4 py-3.5 sm:text-right w-full sm:w-auto">
                  <p className="text-[11px] font-semibold text-amber-200">
                    {profile.summary.total_due > 0
                      ? t('portal.currentTotalDueLabel')
                      : profile.summary.advance_balance > 0
                      ? t('portal.currentAdvanceBalanceLabel')
                      : t('portal.currentBalanceLabel')}
                  </p>
                  <p className="text-2xl sm:text-3xl font-black tracking-tight mt-0.5 text-white">
                    {profile.summary.total_due > 0
                      ? fmtTaka(profile.summary.total_due, c)
                      : fmtTaka(profile.summary.advance_balance, c)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {telUrl && (
                    <a
                      href={telUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
                    >
                      <Phone className="w-3.5 h-3.5 text-amber-300" /> {t('portal.callBtn')}
                    </a>
                  )}
                  {waGeneralUrl && (
                    <a
                      href={waGeneralUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-xs transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  {waOrderUrl && (
                    <a
                      href={waOrderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#d4af37] hover:bg-[#c39e2b] text-[#0f293a] text-xs font-extrabold shadow-xs transition"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> {t('portal.newOrderBtn')}
                    </a>
                  )}
                  <button
                    onClick={handlePrintFilteredStatement}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> {t('portal.statementPdfBtn')}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="bg-white rounded-2xl border border-[#e6dcc8] p-3 sm:p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-[#7a6751] truncate">{t('portal.totalPurchasesLabel')}</p>
                <p className="text-base sm:text-xl font-black text-[#0f293a] mt-1 truncate">
                  {fmtTaka(profile.summary.total_sales, c)}
                </p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0f293a]/10 text-[#0f293a] flex items-center justify-center flex-shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200/80 p-3 sm:p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-emerald-800 truncate">{t('portal.totalPaidLabel')}</p>
                <p className="text-base sm:text-xl font-black text-emerald-700 mt-1 truncate">
                  {fmtTaka(profile.summary.total_paid, c)}
                </p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-rose-200/90 p-3 sm:p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-rose-700 truncate">{t('portal.currentDueLabel')}</p>
                <p className="text-base sm:text-xl font-black text-rose-600 mt-1 truncate">
                  {fmtTaka(profile.summary.total_due, c)}
                </p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e6dcc8] p-3 sm:p-4 shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-[#8c6b1c] truncate">{t('portal.advanceBalanceLabel')}</p>
                <p className="text-base sm:text-xl font-black text-[#b88e2d] mt-1 truncate">
                  {fmtTaka(profile.summary.advance_balance, c)}
                </p>
              </div>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-100 text-[#9a741c] flex items-center justify-center flex-shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Material Volume Strip */}
          {profile.material_summary && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl border border-[#e6dcc8] px-4 py-3 flex items-center gap-3 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0f293a] flex items-center justify-center flex-shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-[#7a6751]">{t('portal.totalRodPurchased')}</p>
                  <p className="text-sm font-extrabold text-[#0f293a]">
                    {fmtRodWeight(profile.material_summary.total_rod_kg, lang)}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#e6dcc8] px-4 py-3 flex items-center gap-3 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#9a741c] flex items-center justify-center flex-shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-[#7a6751]">{t('portal.totalCementPurchased')}</p>
                  <p className="text-sm font-extrabold text-[#2e2316]">
                    {t('portal.cementBagsQty', { qty: fmtQty(profile.material_summary.total_cement_bags) })}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#e6dcc8] px-4 py-3 flex items-center gap-3 shadow-2xs">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-[#7a6751]">{t('portal.totalSalesInvoices')}</p>
                  <p className="text-sm font-extrabold text-[#2e2316]">
                    {t('portal.invoicesCountTi', { count: profile.material_summary.total_invoices })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Pending Cheques Alert Banner */}
          {profile.pending_cheques.length > 0 && (
            <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-950 font-extrabold text-xs sm:text-sm">
                  <CreditCard className="w-4 h-4 text-amber-700" />
                  <span>{t('portal.pendingChequesHeading', { count: profile.pending_cheques.length })}</span>
                </div>
                <button
                  onClick={() => setActiveTab('payments')}
                  className="text-xs font-bold text-amber-900 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  {t('portal.detailsLink')} <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                {profile.pending_cheques.slice(0, 4).map((ch, i) => {
                  const cd = getChequeCountdown(ch.due_date, lang);
                  return (
                    <div
                      key={i}
                      className="bg-white rounded-xl border border-amber-200/80 px-3 py-2.5 text-xs flex justify-between items-center gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#2e2316] truncate">
                          {ch.cheque_bank || t('portal.chequeFallback')} #{ch.cheque_number || ch.invoice_no}
                        </p>
                        <p className="text-[11px] text-[#7a6751]">
                          {t('portal.datePrefix', { date: ch.due_date || t('portal.dateNotSet') })}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-black text-amber-900">{fmtTaka(ch.amount, c)}</p>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            cd.tone === 'rose'
                              ? 'bg-rose-100 text-rose-700'
                              : cd.tone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {cd.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Monthly Trend Chart */}
          {hasTrendData && (
            <div className="bg-white rounded-3xl border border-[#e6dcc8] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#b88e2d]" />
                  <h3 className="text-sm font-extrabold text-[#2e2316]">
                    {t('portal.monthlyTrendTitle')}
                  </h3>
                </div>
              </div>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#efe6d6" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6b583e' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6b583e' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e6dcc8',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        fmtTaka(Number(val || 0), c),
                        name === 'sales' ? t('portal.totalBillLabel') : t('portal.legendPaid'),
                      ]}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '11px' }}
                      formatter={(value) => (value === 'sales' ? t('portal.totalBillLabel') : t('portal.legendPaid'))}
                    />
                    <Bar dataKey="sales" fill="#0f293a" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="paid" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Recent Transactions Preview */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#efe6d6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#b88e2d]" />
                <h3 className="text-sm font-extrabold text-[#2e2316]">{t('portal.recentTransactionsTitle')}</h3>
              </div>
              <button
                onClick={() => setActiveTab('ledger')}
                className="text-xs font-bold text-[#9a741c] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                {t('portal.viewAllLedger', { count: profile.transactions.length })} <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {profile.transactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7a6751]">{t('portal.noTransactionsFound')}</div>
            ) : (
              <div className="divide-y divide-[#f2eadc]">
                {profile.transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    onClick={() => setReceiptTx(tx)}
                    className="px-4 sm:px-5 py-3.5 hover:bg-[#fcfaf6] transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-[#0f293a]">{tx.invoice_no}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            tx.transaction_type === 'payment_in'
                              ? 'bg-emerald-100 text-emerald-800'
                              : tx.transaction_type === 'sale_return'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {txTypeLabel(tx.transaction_type, lang)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#7a6751] truncate">
                        {tx.date}
                        {tx.site_name ? ` • ${tx.site_name}` : ''} • {paymentMethodLabel(tx.payment_method, lang)}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {tx.transaction_type === 'payment_in' ? (
                        <p className="text-sm font-black text-emerald-700">
                          + {fmtTaka(tx.paid_amount, c)}
                        </p>
                      ) : (
                        <p className="text-sm font-black text-[#2e2316]">
                          {fmtTaka(tx.total_amount, c)}
                        </p>
                      )}
                      {typeof tx.running_balance === 'number' && (
                        <p className="text-[10px] text-[#7a6751]">
                          {t('portal.balancePrefix')} <span className="font-bold text-[#0f293a]">{fmtTaka(tx.running_balance, c)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== LEDGER TAB ==================== */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f293a]">
                <Filter className="w-3.5 h-3.5 text-[#b88e2d]" />
                <span>{t('portal.ledgerSearchFilterTitle')}</span>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#e6dcc8] text-[11px] font-bold text-[#6b583e] hover:bg-[#faf8f5] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> {t('portal.resetBtn')}
                  </button>
                )}
                <button
                  onClick={handlePrintFilteredStatement}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0f293a] text-white text-[11px] font-bold hover:opacity-95 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> {t('portal.statementPdfBtn')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('portal.searchLedgerPlaceholder')}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>

              {/* Site Dropdown */}
              <select
                value={selectedSiteId}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs font-semibold text-[#2e2316] focus:outline-none focus:border-[#b88e2d]"
              >
                <option value="all">{t('portal.allSitesOption', { count: profile.transactions.length })}</option>
                {profile.sites.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>

              {/* Date From */}
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label={t('portal.startDateAria')}
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>

              {/* Date To */}
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#8c7a64] absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label={t('portal.endDateAria')}
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#e6dcc8] bg-[#faf8f5] text-xs focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
            </div>

            {/* Type Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', label: t('portal.allTransactionsTab') },
                  { id: 'sale', label: t('portal.txTypeSale') },
                  { id: 'payment_in', label: t('portal.txTypePaymentIn') },
                  { id: 'sale_return', label: t('portal.txTypeReturn') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTxTypeFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap shrink-0 ${
                    txTypeFilter === tab.id
                      ? 'bg-[#0f293a] text-white border-[#0f293a]'
                      : 'bg-[#faf8f5] text-[#4a3b2c] border-[#e6dcc8] hover:border-[#b88e2d]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ledger Content */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] shadow-2xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-[#efe6d6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#b88e2d]" />
                <h3 className="text-sm font-extrabold text-[#2e2316]">{t('portal.invoicePaymentLedgerTitle')}</h3>
              </div>
              <span className="text-xs font-bold text-[#7a6751]">{t('portal.transactionsCountTi', { count: filteredTxs.length })}</span>
            </div>

            {filteredTxs.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Receipt className="w-8 h-8 text-[#d4c4a8] mx-auto" />
                <p className="text-xs font-semibold text-[#7a6751]">
                  {t('portal.noFilteredTransactions')}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Accounting Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#faf8f5] text-[#6b583e] border-b border-[#efe6d6]">
                      <tr>
                        <th className="py-3 px-4 text-left">{t('portal.colInvoiceDate')}</th>
                        <th className="py-3 px-3 text-left">{t('portal.colTypeSite')}</th>
                        <th className="py-3 px-3 text-left">{t('portal.colMethod')}</th>
                        <th className="py-3 px-3 text-right">{t('portal.totalBillLabel')}</th>
                        <th className="py-3 px-3 text-right">{t('portal.colDeposit')}</th>
                        <th className="py-3 px-3 text-right">{t('portal.colDue')}</th>
                        <th className="py-3 px-3 text-right">{t('portal.colRunningBalance')}</th>
                        <th className="py-3 px-4 text-right">{t('portal.colAction')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f2eadc]">
                      {filteredTxs.map((tx) => {
                        const isExpanded = !!expandedTxIds[tx.id];
                        const hasItems = tx.items && tx.items.length > 0;
                        return (
                          <React.Fragment key={tx.id}>
                            <tr className="hover:bg-[#fcfaf6] transition">
                              <td className="py-3 px-4">
                                <p className="font-extrabold text-[#0f293a]">{tx.invoice_no}</p>
                                <p className="text-[11px] text-[#7a6751]">{tx.date}</p>
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    tx.transaction_type === 'payment_in'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : tx.transaction_type === 'sale_return'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {txTypeLabel(tx.transaction_type, lang)}
                                </span>
                                {tx.site_name && (
                                  <p className="text-[11px] text-[#8c6b1c] font-semibold mt-0.5 flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> {tx.site_name}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-3 text-[#4a3b2c]">
                                {paymentMethodLabel(tx.payment_method, lang)}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-[#2e2316]">
                                {tx.transaction_type === 'payment_in'
                                  ? '-'
                                  : fmtTaka(tx.total_amount, c)}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-emerald-700">
                                {fmtTaka(tx.paid_amount, c)}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-rose-600">
                                {tx.due_amount > 0 ? fmtTaka(tx.due_amount, c) : '-'}
                              </td>
                              <td className="py-3 px-3 text-right font-black text-[#0f293a]">
                                {typeof tx.running_balance === 'number'
                                  ? fmtTaka(tx.running_balance, c)
                                  : '-'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    onClick={() => setReceiptTx(tx)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#faf8f5] border border-[#e6dcc8] hover:border-[#b88e2d] text-[#0f293a] font-bold cursor-pointer"
                                    title={t('portal.viewReceiptPdfTitle')}
                                  >
                                    <Eye className="w-3.5 h-3.5" /> {t('portal.receiptBtn')}
                                  </button>
                                  {hasItems && (
                                    <button
                                      onClick={() => toggleExpandTx(tx.id)}
                                      className="p-1 rounded-lg border border-[#e6dcc8] hover:bg-[#faf8f5] cursor-pointer"
                                      title={t('portal.viewProductsTitle')}
                                    >
                                      {isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {hasItems && isExpanded && (
                              <tr className="bg-[#fcfaf5]">
                                <td colSpan={8} className="px-6 py-3">
                                  <div className="border border-[#ece2d0] rounded-xl overflow-hidden bg-white">
                                    <table className="w-full text-[11px]">
                                      <thead className="bg-[#faf8f5] text-[#7a6751]">
                                        <tr>
                                          <th className="py-1.5 px-3 text-left">{t('portal.colProductShort')}</th>
                                          <th className="py-1.5 px-2 text-right">{t('portal.colQty')}</th>
                                          <th className="py-1.5 px-2 text-right">{t('portal.colRate')}</th>
                                          <th className="py-1.5 px-3 text-right">{t('portal.colTotal')}</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#f5efe4]">
                                        {tx.items.map((it, idx) => (
                                          <tr key={idx}>
                                            <td className="py-1.5 px-3 font-semibold text-[#2e2316]">
                                              {it.product_name}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {fmtQty(it.quantity)} {td(it.unit)}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {fmtTaka(it.price, c)}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-bold">
                                              {fmtTaka(it.total, c)}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Cards */}
                <div className="md:hidden p-3 space-y-2.5 bg-[#faf8f5]/70">
                  {filteredTxs.map((tx) => {
                    const isExpanded = !!expandedTxIds[tx.id];
                    const hasItems = tx.items && tx.items.length > 0;
                    const borderAccent = tx.transaction_type === 'payment_in'
                      ? 'border-l-emerald-500'
                      : tx.transaction_type === 'sale_return'
                      ? 'border-l-amber-500'
                      : 'border-l-[#0f293a]';
                    return (
                      <div key={tx.id} className={`rounded-2xl bg-white border border-[#e6dcc8] border-l-4 ${borderAccent} shadow-xs overflow-hidden`}>
                        <div className="p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-extrabold text-[#0f293a]">
                                  {tx.invoice_no}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    tx.transaction_type === 'payment_in'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : tx.transaction_type === 'sale_return'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {txTypeLabel(tx.transaction_type, lang)}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#7a6751]">
                                {tx.date} • {paymentMethodLabel(tx.payment_method, lang)}
                              </p>
                              {tx.site_name && (
                                <p className="text-[11px] text-[#8c6b1c] font-semibold flex items-center gap-1">
                                  <MapPin className="w-3 h-3" /> {tx.site_name}
                                </p>
                              )}
                            </div>

                            <div className="text-right flex-shrink-0">
                              {tx.transaction_type === 'payment_in' ? (
                                <p className="text-sm font-black text-emerald-700">
                                  + {fmtTaka(tx.paid_amount, c)}
                                </p>
                              ) : (
                                <>
                                  <p className="text-sm font-black text-[#2e2316]">
                                    {fmtTaka(tx.total_amount, c)}
                                  </p>
                                  <p className="text-[11px] text-[#6b583e]">
                                    {t('portal.depositColon')} <span className="font-bold text-emerald-700">{fmtTaka(tx.paid_amount, c)}</span>
                                    {tx.due_amount > 0 && (
                                      <> • {t('portal.dueColon')} <span className="font-bold text-rose-600">{fmtTaka(tx.due_amount, c)}</span></>
                                    )}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="bg-[#faf8f5] border-t border-[#efe6d6] px-3.5 py-2 flex items-center justify-between gap-2">
                          {typeof tx.running_balance === 'number' ? (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white border border-[#ece2d0] text-[#0f293a]">
                              {t('portal.balancePrefix')} {fmtTaka(tx.running_balance, c)}
                            </span>
                          ) : (
                            <span />
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setReceiptTx(tx)}
                              className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#0f293a] text-white text-[11px] font-bold cursor-pointer active:scale-95"
                            >
                              <Eye className="w-3.5 h-3.5" /> {t('portal.receiptPdfBtn')}
                            </button>
                            {hasItems && (
                              <button
                                onClick={() => toggleExpandTx(tx.id)}
                                className="h-8 w-8 flex items-center justify-center rounded-xl border border-[#e6dcc8] bg-white cursor-pointer"
                                aria-label={t('portal.productListAria')}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {hasItems && isExpanded && (
                          <div className="pt-2 border-t border-dashed border-[#e6dcc8] space-y-1.5">
                            {tx.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between text-xs">
                                <span className="text-[#2e2316] font-semibold">
                                  {it.product_name}{' '}
                                  <span className="text-[#7a6751] font-normal">
                                    ({fmtQty(it.quantity)} {td(it.unit)})
                                  </span>
                                </span>
                                <span className="font-bold text-[#0f293a]">
                                  {fmtTaka(it.total, c)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== SITES TAB ==================== */}
      {activeTab === 'sites' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[#0f293a]">
                {t('portal.sitesHeading', { count: siteSummaries.length })}
              </h3>
              <p className="text-xs text-[#7a6751]">
                {t('portal.sitesSubtitle')}
              </p>
            </div>
          </div>

          {siteSummaries.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#e6dcc8] p-10 text-center space-y-2">
              <MapPin className="w-9 h-9 text-[#d4c4a8] mx-auto" />
              <p className="text-sm font-bold text-[#2e2316]">{t('portal.noSitesTitle')}</p>
              <p className="text-xs text-[#7a6751]">
                {t('portal.noSitesDesc')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {siteSummaries.map((site) => (
                <div
                  key={site.id}
                  className="bg-white rounded-3xl border border-[#e6dcc8] p-5 shadow-2xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-xl bg-[#b88e2d]/15 text-[#9a741c] flex items-center justify-center flex-shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-extrabold text-[#0f293a]">{site.name}</h4>
                          {site.address && (
                            <p className="text-[11px] text-[#7a6751]">{site.address}</p>
                          )}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#faf8f5] border border-[#e6dcc8] text-[11px] font-bold text-[#5c4c3a]">
                        {t('portal.transactionsCountTi', { count: site.tx_count })}
                      </span>
                    </div>

                    {(site.contact_person || site.contact_phone) && (
                      <p className="text-xs text-[#6b583e] bg-[#faf8f5] rounded-xl px-3 py-2">
                        {t('portal.siteRepLabel')} <strong>{site.contact_person || '-'}</strong>
                        {site.contact_phone ? ` • ${site.contact_phone}` : ''}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="bg-[#faf8f5] rounded-xl p-2.5">
                        <p className="text-[10px] font-bold text-[#7a6751]">{t('portal.totalBillLabel')}</p>
                        <p className="text-xs sm:text-sm font-black text-[#0f293a] mt-0.5">
                          {fmtTaka(site.total_sales, c)}
                        </p>
                      </div>
                      <div className="bg-emerald-50/70 rounded-xl p-2.5">
                        <p className="text-[10px] font-bold text-emerald-800">{t('portal.legendPaid')}</p>
                        <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">
                          {fmtTaka(site.total_paid, c)}
                        </p>
                      </div>
                      <div className="bg-rose-50/70 rounded-xl p-2.5">
                        <p className="text-[10px] font-bold text-rose-700">{t('portal.colDue')}</p>
                        <p className="text-xs sm:text-sm font-black text-rose-600 mt-0.5">
                          {fmtTaka(site.total_due, c)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] pt-1">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#0f293a] font-bold">
                        {t('portal.rodLabelColon')} {fmtRodWeight(site.rod_kg, lang)}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-[#8c6b1c] font-bold">
                        {t('portal.cementLabelColon')} {t('portal.cementBagsQty', { qty: fmtQty(site.cement_bags) })}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleOpenSiteLedger(site.id)}
                    className="w-full py-2.5 rounded-xl bg-[#0f293a] hover:bg-[#193b52] text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {t('portal.viewSiteLedgerBtn')} <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== PAYMENTS & CHEQUES TAB ==================== */}
      {activeTab === 'payments' && (
        <div className="space-y-5">
          {/* Pending Cheques */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-5 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#b88e2d]" />
              <h3 className="text-sm font-extrabold text-[#0f293a]">
                {t('portal.pendingChequesListTitle', { count: profile.pending_cheques.length })}
              </h3>
            </div>

            {profile.pending_cheques.length === 0 ? (
              <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-2xl p-4 text-xs text-emerald-800 font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                {t('portal.noPendingCheques')}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {profile.pending_cheques.map((ch, idx) => {
                  const cd = getChequeCountdown(ch.due_date, lang);
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-extrabold text-[#2e2316] truncate">
                          {ch.cheque_bank || t('portal.bankChequeFallback')} #{ch.cheque_number || ch.invoice_no}
                        </p>
                        <p className="text-[11px] text-[#6b583e]">{t('portal.chalanPrefix', { no: ch.invoice_no })}</p>
                        <p className="text-[11px] text-[#6b583e]">
                          {t('portal.datePrefix', { date: '' })}<strong>{ch.due_date || t('portal.dateNotSet')}</strong>
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-black text-amber-900">{fmtTaka(ch.amount, c)}</p>
                        <span
                          className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            cd.tone === 'rose'
                              ? 'bg-rose-100 text-rose-700'
                              : cd.tone === 'amber'
                              ? 'bg-amber-200 text-amber-900'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {cd.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shop Bank / MFS Payment Accounts */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#b88e2d]" />
                <h3 className="text-sm font-extrabold text-[#0f293a]">
                  {t('portal.shopPaymentAccountsTitle')}
                </h3>
              </div>
            </div>

            {bankAccounts.length === 0 ? (
              <p className="text-xs text-[#7a6751] bg-[#faf8f5] rounded-2xl p-4">
                {t('portal.contactShopForPayment')}
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {bankAccounts.map((acc, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#e6dcc8] bg-[#faf8f5] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-extrabold text-[#0f293a] truncate">
                        {acc.bank_name || acc.name}
                      </p>
                      {acc.name && acc.bank_name && acc.name !== acc.bank_name && (
                        <p className="text-[11px] text-[#6b583e] truncate">{acc.name}</p>
                      )}
                      {acc.account_number && (
                        <p className="text-xs font-mono font-bold text-[#2e2316]">
                          {acc.account_number}
                        </p>
                      )}
                      {acc.branch && (
                        <p className="text-[10px] text-[#7a6751]">{t('portal.branchPrefix', { branch: acc.branch })}</p>
                      )}
                    </div>
                    {acc.account_number && (
                      <button
                        onClick={() => handleCopyAccount(acc.account_number)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#e6dcc8] hover:border-[#b88e2d] text-xs font-bold text-[#0f293a] flex-shrink-0 cursor-pointer"
                      >
                        {copiedAccount === acc.account_number ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> {t('portal.copiedBtn')}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> {t('portal.copyBtn')}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Shop Contact Card */}
          <div className="bg-white rounded-3xl border border-[#e6dcc8] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#9a741c]">{t('portal.contactShopLabel')}</p>
              <h4 className="text-base font-extrabold text-[#0f293a]">
                {profile.shop.business_name}
              </h4>
              {profile.shop.address && (
                <p className="text-xs text-[#6b583e]">{profile.shop.address}</p>
              )}
              {profile.shop.phone && (
                <p className="text-xs font-bold text-[#2e2316]">{t('portal.phonePrefix', { phone: profile.shop.phone })}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {telUrl && (
                <a
                  href={telUrl}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f293a] text-white text-xs font-bold"
                >
                  <Phone className="w-3.5 h-3.5" /> {t('portal.callBtn')}
                </a>
              )}
              {waGeneralUrl && (
                <a
                  href={waGeneralUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> {t('portal.whatsappMsgBtn')}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invoice Receipt Modal */}
      <InvoiceReceiptModal
        profile={profile}
        tx={receiptTx}
        onClose={() => setReceiptTx(null)}
      />
    </div>
  );
}
