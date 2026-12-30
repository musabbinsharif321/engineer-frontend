'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo } from 'react';
import { Shell } from '@/components/Shell';
import { api } from '@/lib/api';
import { 
  Receipt, Phone, MapPin, Search, Printer, FileDown, 
  FileSpreadsheet, ArrowUpRight, ArrowDownRight, Users, 
  Wallet, ChevronRight, Eye, RefreshCw, Filter, Building2,
  CheckCircle2, DollarSign, X, Lock, EyeOff
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatDigits as formatLocaleDigits, toEnglishDigits } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import Link from 'next/link';
import { toast } from 'sonner';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, type TranslationKey, type TranslationParams } from '@/lib/i18n';

interface CustomerDueItem {
  id: string;
  name: string;
  phone: string;
  address: string;
  businessName: string;
  dueAmount: number;
  advanceAmount: number;
  totalSales: number;
  totalPaid: number;
  invoiceCount: number;
  customerType?: string;
  joinedDate?: string;
}

export default function CustomerDuesPage() {
  const { shopName, settings: shopSettings } = useShopSettings();
  const { lang, effectivePrintLang, t, formatDigits } = useLanguage();
  const tp = (key: TranslationKey, params?: TranslationParams) => translate(effectivePrintLang, key, params);

  const fmtCurrency = (amount: number | string | undefined | null, targetLang: 'bn' | 'en' = lang): string => {
    if (amount === undefined || amount === null || isNaN(Number(amount))) return formatLocaleDigits('0', targetLang);
    const num = Math.round(Number(amount));
    return formatLocaleDigits(num.toLocaleString('en-IN'), targetLang);
  };

  const fmtDate = (dateVal: Date | string | undefined | null, pattern: string = 'dd MMMM - yyyy', targetLang: 'bn' | 'en' = lang) => {
    if (!dateVal) return '—';
    try {
      const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
      if (isNaN(d.getTime())) return String(dateVal);
      const raw = format(d, pattern, { locale: targetLang === 'bn' ? bn : enUS });
      return formatLocaleDigits(raw, targetLang);
    } catch {
      return '—';
    }
  };

  const [customers, setCustomers] = useState<CustomerDueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'due' | 'advance'>('due');
  const [sortBy, setSortBy] = useState<'due_desc' | 'due_asc' | 'name_asc'>('due_desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Waive / Write-off state
  const [waiveCustomer, setWaiveCustomer] = useState<CustomerDueItem | null>(null);
  const [waiveAmount, setWaiveAmount] = useState<number>(0);
  const [waiveReason, setWaiveReason] = useState<string>('');
  const [waivePassword, setWaivePassword] = useState<string>('');
  const [showWaivePassword, setShowWaivePassword] = useState<boolean>(false);
  const [isWaiving, setIsWaiving] = useState(false);

  const getWaivePin = () => {
    if (typeof window !== 'undefined') {
      return toEnglishDigits(localStorage.getItem('waive_pin') || localStorage.getItem('commission_pin') || '1234').trim();
    }
    return '1234';
  };

  const handleOpenWaive = (c: CustomerDueItem) => {
    setWaiveCustomer(c);
    setWaiveAmount(Number(Number(c.dueAmount).toFixed(2)));
    setWaiveReason(t('dues.defaultWaiveReason'));
    setWaivePassword('');
    setShowWaivePassword(false);
  };

  const handleConfirmWaive = async () => {
    if (!waiveCustomer || waiveAmount <= 0) {
      toast.error(t('dues.toastInvalidWaiveAmount'));
      return;
    }
    const currentPin = getWaivePin();
    if (!waivePassword.trim() || toEnglishDigits(waivePassword).trim() !== currentPin) {
      toast.error(t('dues.toastWrongWaivePin'));
      return;
    }
    try {
      setIsWaiving(true);
      // Clean precision: if user waives close to full dueAmount, waive exact remaining due
      const finalWaiveAmount = Math.abs(waiveCustomer.dueAmount - waiveAmount) < 0.5 ? waiveCustomer.dueAmount : waiveAmount;

      const metaJson = JSON.stringify({
        partyId: waiveCustomer.id,
        partyName: waiveCustomer.name,
        partyPhone: waiveCustomer.phone || '',
        partyAddress: waiveCustomer.address || '',
        partyType: 'customer',
        businessName: waiveCustomer.businessName || '',
        discountAmount: finalWaiveAmount,
        previousBalance: waiveCustomer.dueAmount,
        isWaiveOff: true,
        userNote: waiveReason || t('dues.defaultWaiveReason')
      });

      const payload: any = {
        party: Number(waiveCustomer.id),
        party_name: waiveCustomer.name,
        party_phone: waiveCustomer.phone || '',
        party_address: waiveCustomer.address || '',
        transaction_type: 'payment_in' as const,
        total_amount: 0,
        paid_amount: 0,
        discount: finalWaiveAmount,
        due_amount: 0,
        payment_method: 'cash',
        status: 'completed',
        notes: metaJson + '\n' + (waiveReason || t('dues.defaultWaiveNoteShort'))
      };

      await api.transactions.create(payload);
      toast.success(t('dues.toastWaiveSuccess', { name: waiveCustomer.name, amount: formatDigits(Number(finalWaiveAmount).toFixed(2)) }));
      setWaiveCustomer(null);
      await loadDuesData();
    } catch (err: any) {
      console.error(err);
      toast.error(t('dues.toastWaiveError', { error: err.message || 'Error' }));
    } finally {
      setIsWaiving(false);
    }
  };

  const loadDuesData = async () => {
    try {
      setLoading(true);
      const partyList = await api.parties.list({ party_type: 'customer' });

      // Build customer due records directly from synced party balances (instant load)
      const mapped: CustomerDueItem[] = partyList.map(c => {
        let dueAmount = Number(c.total_due || 0);
        let advanceAmount = Number(c.advance_balance || 0);

        // Clean floating-point precision residues and fractional paisa (< 0.5 Taka)
        if (Math.abs(dueAmount) < 0.5) dueAmount = 0;
        if (Math.abs(advanceAmount) < 0.5) advanceAmount = 0;

        const totalSales = Number(c.total_sales || 0);
        const totalPaid = Math.max(0, totalSales - dueAmount);

        const addressParts = [
          c.address,
          (c as any).thana,
          (c as any).district
        ].filter(Boolean);
        const formattedAddress = addressParts.length > 0 ? addressParts.join(', ') : (c.address || '—');

        return {
          id: String(c.id),
          name: c.name,
          phone: c.phone || '00000000000',
          address: formattedAddress,
          businessName: c.business_name || '',
          dueAmount,
          advanceAmount,
          totalSales,
          totalPaid,
          invoiceCount: 0,
          customerType: c.customer_type || 'খুচরা গ্রাহক',
          joinedDate: c.joined_date
        };
      });

      setCustomers(mapped);
    } catch (e) {
      console.error('Error loading dues:', e);
      toast.error(t('dues.toastLoadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function init() {
      await loadDuesData();
    }
    init();
    return () => {
      ignore = true;
    };
  }, []);

  // Separate due list and advance deposit list (strictly customers with >= 1 Taka due/advance)
  const dueCustomers = useMemo(() => {
    return customers.filter(c => Math.round(c.dueAmount) > 0);
  }, [customers]);

  const advanceCustomers = useMemo(() => {
    return customers.filter(c => Math.round(c.advanceAmount) > 0);
  }, [customers]);

  const totalDueSum = useMemo(() => {
    return dueCustomers.reduce((acc, c) => acc + Math.round(c.dueAmount), 0);
  }, [dueCustomers]);

  const totalAdvanceSum = useMemo(() => {
    return advanceCustomers.reduce((acc, c) => acc + Math.round(c.advanceAmount), 0);
  }, [advanceCustomers]);

  // Filtered & Sorted list for Screen Display
  const displayedCustomers = useMemo(() => {
    let list = customers;
    if (activeTab === 'due') {
      list = dueCustomers;
    } else if (activeTab === 'advance') {
      list = advanceCustomers;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(c => 
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.businessName.toLowerCase().includes(q)
      );
    }

    return [...list].sort((a, b) => {
      if (activeTab === 'advance') {
        if (sortBy === 'due_desc') return b.advanceAmount - a.advanceAmount;
        if (sortBy === 'due_asc') return a.advanceAmount - b.advanceAmount;
      } else {
        if (sortBy === 'due_desc') return b.dueAmount - a.dueAmount;
        if (sortBy === 'due_asc') return a.dueAmount - b.dueAmount;
      }
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name, lang === 'bn' ? 'bn' : 'en');
      return 0;
    });
  }, [customers, dueCustomers, advanceCustomers, activeTab, searchQuery, sortBy]);

  const totalItems = displayedCustomers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedCustomers = displayedCustomers.slice(startIndex, endIndex);

  const handlePrint = () => {
    printElement('customer-dues-printable-sheet');
  };

  const handleExportCSV = () => {
    let csvContent = `\uFEFF${t('dues.csvHeader')}\n`;
    
    customers.forEach((c, idx) => {
      const name = `"${c.name.replace(/"/g, '""')}"`;
      const biz = `"${c.businessName.replace(/"/g, '""')}"`;
      const addr = `"${c.address.replace(/"/g, '""')}"`;
      const phone = `"${c.phone}"`;
      csvContent += `${idx + 1},${name},${biz},${addr},${phone},${c.dueAmount},${c.advanceAmount}\n`;
    });

    csvContent += `\n,,${t('dues.csvTotalDue')},,,,${totalDueSum}\n`;
    csvContent += `,,${t('dues.csvTotalAdvance')},,,,${totalAdvanceSum}\n`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const safeFileShopName = (shopName || t('dues.csvDefaultShopName')).replace(/\s+/g, '_');
    link.setAttribute('download', `${safeFileShopName}_${t('dues.csvFileSuffix')}_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(t('dues.toastCsvDownloaded'));
  };

  return (
    <Shell>
      {/* ========================================================================= */}
      {/* 🖥️ SCREEN VIEW: INTERACTIVE DASHBOARD & MANAGEMENT TABLE */}
      {/* ========================================================================= */}
      <div className="space-y-6 font-bengali print:hidden pb-12">
        
        {/* TOP BREADCRUMB & HEADER ACTION BAR */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
              <Link href="/customers" className="hover:text-blue-600 transition-colors">{t('dues.breadcrumbCustomers')}</Link>
              <span>&gt;</span>
              <span className="text-slate-700">{t('dues.breadcrumbDuesList')}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2 sm:gap-2.5 mt-1">
              <Receipt className="w-6 h-6 sm:w-7 sm:h-7 text-rose-600 shrink-0" /> {t('dues.pageTitle')}
            </h1>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              {t('dues.pageSubtitle')}
            </p>
          </div>

          {/* ACTION BUTTONS */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <Button
              onClick={handlePrint}
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold h-9 sm:h-11 px-3.5 sm:px-5 rounded-xl shadow-md shadow-slate-900/20 active:scale-95 transition-all text-xs cursor-pointer"
            >
              <Printer className="w-4 h-4 mr-1.5" /> {t('dues.btnPrint')}
            </Button>

            <Button
              onClick={handlePrint}
              variant="outline"
              className="h-9 sm:h-11 px-3 sm:px-4 rounded-xl border-slate-300 text-slate-700 bg-white font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              <FileDown className="w-4 h-4 mr-1.5 text-rose-600" /> {t('dues.btnPdf')}
            </Button>

            <Button
              onClick={handleExportCSV}
              variant="outline"
              className="h-9 sm:h-11 px-3 sm:px-4 rounded-xl border-slate-300 text-slate-700 bg-white font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" /> {t('dues.btnExcel')}
            </Button>

            <Button
              onClick={loadDuesData}
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              title={t('dues.refreshTitle')}
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin text-blue-600")} />
            </Button>
          </div>
        </div>

        {/* 4 TOP SUMMARY STAT CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <Card className="bg-white border-2 border-slate-100 rounded-2xl p-3 sm:p-4 shadow-2xs hover:border-rose-200 transition-all">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold flex-shrink-0">
                <Users className="w-4.5 h-4.5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('dues.statDueCustomers')}</p>
                <h3 className="text-base sm:text-2xl font-black text-rose-600 mt-0.5 truncate">
                  {formatDigits(dueCustomers.length)} {t('dues.personUnit') && <span className="text-[11px] sm:text-xs font-bold text-slate-400">{t('dues.personUnit')}</span>}
                </h3>
              </div>
            </div>
          </Card>

          <Card className="bg-white border-2 border-slate-100 rounded-2xl p-3 sm:p-4 shadow-2xs hover:border-rose-300 transition-all">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-100/70 text-rose-700 flex items-center justify-center font-bold flex-shrink-0">
                <Wallet className="w-4.5 h-4.5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('dues.statTotalReceivable')}</p>
                <h3 className="text-base sm:text-2xl font-black text-rose-700 mt-0.5 truncate">
                  ৳ {fmtCurrency(totalDueSum)}
                </h3>
              </div>
            </div>
          </Card>

          <Card className="bg-white border-2 border-slate-100 rounded-2xl p-3 sm:p-4 shadow-2xs hover:border-emerald-200 transition-all">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold flex-shrink-0">
                <ArrowUpRight className="w-4.5 h-4.5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('dues.statAdvanceCustomers')}</p>
                <h3 className="text-base sm:text-2xl font-black text-emerald-600 mt-0.5 truncate">
                  {formatDigits(advanceCustomers.length)} {t('dues.personUnit') && <span className="text-[11px] sm:text-xs font-bold text-slate-400">{t('dues.personUnit')}</span>}
                </h3>
              </div>
            </div>
          </Card>

          <Card className="bg-white border-2 border-slate-100 rounded-2xl p-3 sm:p-4 shadow-2xs hover:border-emerald-300 transition-all">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center font-bold flex-shrink-0">
                <Receipt className="w-4.5 h-4.5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('dues.statTotalAdvance')}</p>
                <h3 className="text-base sm:text-2xl font-black text-emerald-700 mt-0.5 truncate">
                  ৳ {fmtCurrency(totalAdvanceSum)}
                </h3>
              </div>
            </div>
          </Card>
        </div>

        {/* SEARCH & FILTER CONTROLS BAR */}
        <Card className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-3 sm:p-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-2.5 sm:gap-3">
            
            {/* Search Input */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder={t('dues.searchPlaceholder')}
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="pl-9 rounded-xl h-10 bg-slate-50/50 border-slate-200 text-xs font-bold w-full"
              />
            </div>

            {/* Segmented Tab Buttons */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 w-full md:w-auto overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => { setActiveTab('due'); setCurrentPage(1); }}
                className={cn(
                  "px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 md:flex-initial text-center whitespace-nowrap",
                  activeTab === 'due' 
                    ? "bg-white text-rose-700 shadow-xs border border-rose-200" 
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {t('dues.tabDueList', { count: formatDigits(dueCustomers.length) })}
              </button>
              
              <button
                type="button"
                onClick={() => { setActiveTab('advance'); setCurrentPage(1); }}
                className={cn(
                  "px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 md:flex-initial text-center whitespace-nowrap",
                  activeTab === 'advance' 
                    ? "bg-white text-emerald-700 shadow-xs border border-emerald-200" 
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {t('dues.tabAdvanceList', { count: formatDigits(advanceCustomers.length) })}
              </button>

              <button
                type="button"
                onClick={() => { setActiveTab('all'); setCurrentPage(1); }}
                className={cn(
                  "px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 md:flex-initial text-center whitespace-nowrap",
                  activeTab === 'all' 
                    ? "bg-white text-slate-900 shadow-xs border border-slate-200" 
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {t('dues.tabAllCustomers', { count: formatDigits(customers.length) })}
              </button>
            </div>

            {/* Sort Dropdown */}
            <div className="w-full md:w-48 shrink-0">
              <Select value={sortBy} onValueChange={(val: any) => { setSortBy(val); setCurrentPage(1); }}>
                <SelectTrigger className="rounded-xl h-10 bg-slate-50/50 border-slate-200 text-xs font-bold">
                  <SelectValue>
                    {sortBy === 'due_desc'
                      ? (activeTab === 'advance' ? t('dues.sortHighestAdvance') : t('dues.sortHighestDue'))
                      : sortBy === 'due_asc'
                        ? (activeTab === 'advance' ? t('dues.sortLowestAdvance') : t('dues.sortLowestDue'))
                        : t('dues.sortNameAsc')}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="font-bengali text-xs font-bold">
                  <SelectItem value="due_desc">
                    {activeTab === 'advance' ? t('dues.sortHighestAdvance') : t('dues.sortHighestDue')}
                  </SelectItem>
                  <SelectItem value="due_asc">
                    {activeTab === 'advance' ? t('dues.sortLowestAdvance') : t('dues.sortLowestDue')}
                  </SelectItem>
                  <SelectItem value="name_asc">{t('dues.sortNameAsc')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

          </div>
        </Card>

        {/* DATA TABLE CONTAINER */}
        <Card className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
          <CardContent className="p-0">
            {/* Mobile Card List (md:hidden) */}
            <div className="md:hidden p-3 space-y-2.5 bg-slate-50/50">
              {loading ? (
                <div className="text-center py-16 text-slate-400 font-bold text-sm">{t('dues.loading')}</div>
              ) : displayedCustomers.length === 0 ? (
                <div className="text-center py-16 text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
                  <Receipt className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="font-bold text-sm">{t('dues.noRecords')}</p>
                </div>
              ) : (
                paginatedCustomers.map((c, idx) => (
                  <div
                    key={c.id}
                    className={cn(
                      "rounded-2xl bg-white border border-slate-200/90 border-l-4 shadow-xs overflow-hidden",
                      c.dueAmount > 0 ? "border-l-rose-500" : c.advanceAmount > 0 ? "border-l-emerald-500" : "border-l-slate-300"
                    )}
                  >
                    <div className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                              #{formatDigits(startIndex + idx + 1)}
                            </span>
                            <span className="font-black text-slate-900 text-sm truncate">{c.name}</span>
                          </div>
                          {c.businessName && c.businessName !== c.name && (
                            <p className="text-[11px] text-slate-500 font-semibold truncate mt-0.5">{c.businessName}</p>
                          )}
                        </div>
                        <div className="text-right flex-shrink-0 font-mono font-black text-sm">
                          {c.dueAmount > 0 ? (
                            <span className="text-rose-600">৳ {fmtCurrency(c.dueAmount)}</span>
                          ) : c.advanceAmount > 0 ? (
                            <span className="text-emerald-600">৳ {fmtCurrency(c.advanceAmount)} {t('dues.advanceSuffix')}</span>
                          ) : (
                            <span className="text-slate-400">{t('dues.zeroAmount')}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span className="truncate">{c.address || t('dues.noAddress')}</span>
                        {c.phone ? (
                          <a
                            href={`tel:${c.phone}`}
                            className="font-mono font-bold text-blue-700 hover:underline flex-shrink-0"
                          >
                            {formatDigits(c.phone)}
                          </a>
                        ) : (
                          <span className="font-mono font-bold text-slate-400 flex-shrink-0">—</span>
                        )}
                      </div>
                    </div>

                    <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2 flex items-center justify-end gap-2">
                      {c.dueAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleOpenWaive(c)}
                          className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-xs transition-colors border border-rose-200/80 cursor-pointer active:scale-95"
                        >
                          <DollarSign className="w-3.5 h-3.5 text-rose-600" />
                          <span>{t('dues.btnWaive')}</span>
                        </button>
                      )}
                      <Link
                        href={`/customers/${c.id}`}
                        className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-bold text-xs transition-colors shadow-2xs active:scale-95"
                      >
                        <Eye className="w-3.5 h-3.5" /> {t('dues.btnViewLedger')}
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <TableRow>
                    <TableHead className="w-14 text-center font-black text-xs py-3.5">{t('dues.colSl')}</TableHead>
                    <TableHead className="font-black text-xs">{t('dues.colCustomerBusiness')}</TableHead>
                    <TableHead className="font-black text-xs">{t('dues.colAddress')}</TableHead>
                    <TableHead className="font-black text-xs text-center">{t('dues.colMobile')}</TableHead>
                    <TableHead className="font-black text-xs text-right">{t('dues.colDueOrAdvance')}</TableHead>
                    <TableHead className="w-24 text-center font-black text-xs">{t('dues.colAction')}</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-20 text-slate-400 font-bold text-sm">
                        {t('dues.loading')}
                      </TableCell>
                    </TableRow>
                  ) : displayedCustomers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-20">
                        <div className="flex flex-col items-center justify-center text-slate-400">
                          <Receipt className="w-10 h-10 mb-2 opacity-20" />
                          <p className="font-bold text-sm">{t('dues.noRecords')}</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedCustomers.map((c, idx) => (
                      <TableRow 
                        key={c.id}
                        className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors text-xs"
                      >
                        <TableCell className="text-center font-mono font-bold text-slate-600 py-3.5">
                          {formatDigits(startIndex + idx + 1)}
                        </TableCell>
                        <TableCell>
                          <div>
                            <span className="font-black text-slate-900 block text-[13px]">{c.name}</span>
                            {c.businessName && c.businessName !== c.name && (
                              <span className="text-[11px] text-slate-500 font-semibold block">{c.businessName}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-700 max-w-[200px] truncate" title={c.address}>
                          {c.address || '—'}
                        </TableCell>
                        <TableCell className="text-center font-mono font-bold text-slate-800">
                          {formatDigits(c.phone)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-black text-sm">
                          {c.dueAmount > 0 ? (
                            <span className="text-rose-600">৳ {fmtCurrency(c.dueAmount)}</span>
                          ) : c.advanceAmount > 0 ? (
                            <span className="text-emerald-600">৳ {fmtCurrency(c.advanceAmount)} {t('dues.advanceSuffix')}</span>
                          ) : (
                            <span className="text-slate-400">{t('dues.zeroAmount')}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {c.dueAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => handleOpenWaive(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-[11px] transition-colors border border-rose-200/80 cursor-pointer shadow-2xs"
                                title={t('dues.btnWaiveTitle')}
                              >
                                <DollarSign className="w-3 h-3 text-rose-600" />
                                <span>{t('dues.btnWaive')}</span>
                              </button>
                            )}
                            <Link 
                              href={`/customers/${c.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] transition-colors"
                            >
                              <Eye className="w-3 h-3" /> {t('dues.btnLedgerShort')}
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* TABLE SUMMARY FOOTER */}
            {!loading && displayedCustomers.length > 0 && (
              <div className="bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold text-slate-700">
                <div>
                  {t('dues.footerShowing', { total: formatDigits(totalItems), start: formatDigits(startIndex + 1), end: formatDigits(endIndex) })}
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span>
                    {t('dues.footerTotalDue')} <strong className="text-rose-600">৳ {fmtCurrency(displayedCustomers.reduce((a, b) => a + b.dueAmount, 0))}</strong>
                  </span>
                  {activeTab !== 'due' && (
                    <span>
                      {t('dues.footerTotalAdvance')} <strong className="text-emerald-600">৳ {fmtCurrency(displayedCustomers.reduce((a, b) => a + b.advanceAmount, 0))}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Pagination Controls Footer */}
            {!loading && totalItems > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 border-t border-slate-200/80 bg-white text-xs font-semibold text-slate-500">
                <div>
                  {t('dues.pageOf', { page: formatDigits(validCurrentPage), totalPages: formatDigits(totalPages) })}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={validCurrentPage <= 1}
                    onClick={() => setCurrentPage(1)}
                    className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                    title={t('dues.firstPageTitle')}
                  >
                    «
                  </Button>
                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={validCurrentPage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                    title={t('dues.prevPageTitle')}
                  >
                    ‹
                  </Button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - validCurrentPage) <= 1)
                    .map((page, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev && page - prev > 1;
                      return (
                        <React.Fragment key={page}>
                          {showEllipsis && <span className="text-slate-400 px-1 text-xs">...</span>}
                          <Button
                            variant={validCurrentPage === page ? "default" : "outline"}
                            onClick={() => setCurrentPage(page)}
                            className={cn(
                              "w-7 h-7 rounded-lg text-xs font-bold p-0",
                              validCurrentPage === page
                                ? "bg-blue-600 hover:bg-blue-700 text-white"
                                : "border-slate-200 text-slate-600 hover:bg-slate-100"
                            )}
                          >
                            {formatDigits(page)}
                          </Button>
                        </React.Fragment>
                      );
                    })}

                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={validCurrentPage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                    title={t('dues.nextPageTitle')}
                  >
                    ›
                  </Button>
                  <Button 
                    variant="outline" 
                    size="icon" 
                    disabled={validCurrentPage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className="w-7 h-7 rounded-lg border-slate-200 text-xs text-slate-600 disabled:opacity-40"
                    title={t('dues.lastPageTitle')}
                  >
                    »
                  </Button>

                  <Select 
                    value={String(pageSize)} 
                    onValueChange={(val) => {
                      setPageSize(Number(val));
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className="w-24 h-7 rounded-lg border-slate-200 text-xs font-bold ml-2">
                      <SelectValue>{t('dues.perPageOption', { count: formatDigits(pageSize) })}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="font-bengali text-xs">
                      <SelectItem value="10">{t('dues.perPageOption', { count: formatDigits(10) })}</SelectItem>
                      <SelectItem value="25">{t('dues.perPageOption', { count: formatDigits(25) })}</SelectItem>
                      <SelectItem value="50">{t('dues.perPageOption', { count: formatDigits(50) })}</SelectItem>
                      <SelectItem value="100">{t('dues.perPageOption', { count: formatDigits(100) })}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

      </div>

      {/* ========================================================================= */}
      {/* 🖨️ A4 PRINTABLE DUE & ADVANCE SHEET (EXACT 1-TO-1 MATCH WITH USER PHOTO) */}
      {/* ========================================================================= */}
      <div 
        id="customer-dues-printable-sheet" 
        className="hidden print:block font-bengali text-black text-[12px] leading-tight p-0 m-0"
        style={{ color: '#000000', backgroundColor: '#ffffff', width: '100%', minHeight: '275mm', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
      >
        
        {/* ========================================================= */}
        {/* SECTION 1: বাকী তালিকা (DUE CUSTOMER LIST) */}
        {/* ========================================================= */}
        <div className="space-y-0">
          
          {/* HEADER BOX */}
          <div style={{ border: '1px solid #000000', padding: '5px 8px', textAlign: 'center', backgroundColor: '#ffffff' }}>
            <h1 style={{ fontSize: '15px', fontWeight: 900, margin: 0, padding: 0 }}>
              {shopName}{shopSettings.address ? `, ${shopSettings.address}` : ''}
            </h1>
            <p style={{ fontSize: '12px', fontWeight: 700, margin: '2px 0 0 0' }}>
              {tp('dues.printDueListTitle', { date: fmtDate(new Date(), 'dd MMMM - yyyy', effectivePrintLang) })}
            </p>
          </div>

          {/* TABLE: BAKI LIST */}
          <div className="overflow-x-auto">
          <table 
            style={{ 
              width: '100%', 
              borderCollapse: 'collapse', 
              border: '1px solid #000000',
              marginTop: '-1px',
              fontSize: '11.5px'
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#ffffff' }}>
                <th style={{ width: '6%', border: '1px solid #000000', padding: '4px 3px', textAlign: 'center', fontWeight: 800 }}>
                  {tp('dues.printColSl')}
                </th>
                <th style={{ width: '34%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'left', fontWeight: 800 }}>
                  {tp('dues.printColName')}
                </th>
                <th style={{ width: '24%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'center', fontWeight: 800 }}>
                  {tp('dues.printColAddress')}
                </th>
                <th style={{ width: '18%', border: '1px solid #000000', padding: '4px 4px', textAlign: 'center', fontWeight: 800 }}>
                  {tp('dues.printColMobile')}
                </th>
                <th style={{ width: '18%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'right', fontWeight: 800 }}>
                  {tp('dues.printColAmount')}
                </th>
              </tr>
            </thead>

            <tbody>
              {dueCustomers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ border: '1px solid #000000', padding: '12px', textAlign: 'center', fontWeight: 700 }}>
                    {tp('dues.printNoDueCustomers')}
                  </td>
                </tr>
              ) : (
                dueCustomers.map((c, i) => (
                  <tr key={c.id} style={{ pageBreakInside: 'avoid' }}>
                    <td style={{ border: '1px solid #000000', padding: '3px 3px', textAlign: 'center', fontWeight: 700 }}>
                      {formatLocaleDigits(i + 1, effectivePrintLang)}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'left', fontWeight: 700 }}>
                      {c.name}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'center', fontWeight: 600 }}>
                      {c.address || '—'}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 4px', textAlign: 'center', fontWeight: 600, fontFamily: 'monospace' }}>
                      {formatLocaleDigits(c.phone || '00000000000', effectivePrintLang)}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'right', fontWeight: 700 }}>
                      {fmtCurrency(c.dueAmount, effectivePrintLang)}
                    </td>
                  </tr>
                ))
              )}

              {/* TOTAL DUE FOOTER ROW */}
              <tr style={{ fontWeight: 900 }}>
                <td 
                  colSpan={4} 
                  style={{ 
                    border: '1px solid #000000', 
                    padding: '4px 6px', 
                    textAlign: 'center', 
                    fontWeight: 800,
                    fontSize: '12px'
                  }}
                >
                  {tp('dues.printTotalDueRow')}
                </td>
                <td 
                  style={{ 
                    border: '1px solid #000000', 
                    padding: '4px 6px', 
                    textAlign: 'right', 
                    fontWeight: 900,
                    fontSize: '12px'
                  }}
                >
                  {fmtCurrency(totalDueSum, effectivePrintLang)}
                </td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 2: ADVANCE DEPOSIT LIST */}
        {/* ========================================================= */}
        {advanceCustomers.length > 0 && (
          <div className="space-y-0" style={{ marginTop: '-1px' }}>
            
            {/* HEADER BOX */}
            <div style={{ border: '1px solid #000000', marginTop: '-1px', padding: '4px 8px', textAlign: 'center', backgroundColor: '#ffffff' }}>
              <h2 style={{ fontSize: '14px', fontWeight: 900, margin: 0, padding: 0 }}>
                {shopName}{shopSettings.address ? `, ${shopSettings.address}` : ''}
              </h2>
              <p style={{ fontSize: '12px', fontWeight: 700, margin: '2px 0 0 0' }}>
                {tp('dues.printAdvanceTitle')}
              </p>
            </div>

            {/* TABLE: ADVANCE LIST */}
            <table 
              style={{ 
                width: '100%', 
                borderCollapse: 'collapse', 
                border: '1px solid #000000',
                marginTop: '-1px',
                fontSize: '11.5px'
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#ffffff' }}>
                  <th style={{ width: '6%', border: '1px solid #000000', padding: '4px 3px', textAlign: 'center', fontWeight: 800 }}>
                    {tp('dues.printColSl')}
                  </th>
                  <th style={{ width: '34%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'left', fontWeight: 800 }}>
                    {tp('dues.printColName')}
                  </th>
                  <th style={{ width: '24%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'center', fontWeight: 800 }}>
                    {tp('dues.printColAddress')}
                  </th>
                  <th style={{ width: '18%', border: '1px solid #000000', padding: '4px 4px', textAlign: 'center', fontWeight: 800 }}>
                    {tp('dues.printColMobile')}
                  </th>
                  <th style={{ width: '18%', border: '1px solid #000000', padding: '4px 6px', textAlign: 'right', fontWeight: 800 }}>
                    {tp('dues.printColAmount')}
                  </th>
                </tr>
              </thead>

              <tbody>
                {advanceCustomers.map((c, i) => (
                  <tr key={c.id} style={{ pageBreakInside: 'avoid' }}>
                    <td style={{ border: '1px solid #000000', padding: '3px 3px', textAlign: 'center', fontWeight: 700 }}>
                      {formatLocaleDigits(i + 1, effectivePrintLang)}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'left', fontWeight: 700 }}>
                      {c.name}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'center', fontWeight: 600 }}>
                      {c.address || '—'}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 4px', textAlign: 'center', fontWeight: 600, fontFamily: 'monospace' }}>
                      {formatLocaleDigits(c.phone || '00000000000', effectivePrintLang)}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '3px 6px', textAlign: 'right', fontWeight: 700 }}>
                      {fmtCurrency(c.advanceAmount, effectivePrintLang)}
                    </td>
                  </tr>
                ))}

                {/* TOTAL ADVANCE FOOTER ROW */}
                <tr style={{ fontWeight: 900 }}>
                  <td 
                    colSpan={4} 
                    style={{ 
                      border: '1px solid #000000', 
                      padding: '4px 6px', 
                      textAlign: 'center', 
                      fontWeight: 800,
                      fontSize: '12px'
                    }}
                  >
                    {tp('dues.printTotalAdvanceRow')}
                  </td>
                  <td 
                    style={{ 
                      border: '1px solid #000000', 
                      padding: '4px 6px', 
                      textAlign: 'right', 
                      fontWeight: 900,
                      fontSize: '12px'
                    }}
                  >
                    {fmtCurrency(totalAdvanceSum, effectivePrintLang)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* DEVELOPER BRANDING FOOTER (PRINT - ALWAYS AT BOTTOM) */}
        <div 
          data-has-dev-footer="true" 
          style={{ 
            marginTop: 'auto', 
            paddingTop: '6px', 
            borderTop: '1px solid #e2e8f0', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between', 
            fontSize: '9px', 
            fontWeight: 400, 
            color: '#64748b',
            pageBreakInside: 'avoid',
            userSelect: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.webp" alt="HTS GHOR" style={{ height: '14px', width: '14px', objectFit: 'contain', opacity: 0.65, filter: 'grayscale(100%)', borderRadius: '2px' }} />
            <span style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#64748b', fontSize: '7px', fontWeight: 700, padding: '0.5px 3px', borderRadius: '2px', textTransform: 'uppercase' }}>SYS</span>
            <span>{tp('dues.printDevPoweredBy')} <strong style={{ color: '#475569', fontWeight: 600 }}>Hasanah Tech Solution</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'monospace', fontSize: '8.5px' }}>
            <span>www.hasanahtech.vercel.app</span>
            <span style={{ color: '#cbd5e1' }}>•</span>
            <span>{tp('dues.printDevHotline')} <strong style={{ color: '#475569', fontWeight: 600 }}>{formatLocaleDigits('01349345353', effectivePrintLang)}</strong></span>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 🪙 WAIVE / WRITE-OFF CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      <Dialog open={Boolean(waiveCustomer)} onOpenChange={(open) => { if (!open) setWaiveCustomer(null); }}>
        <DialogContent className="max-w-md bg-white rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </span>
              <span>{t('dues.waiveModalTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          {waiveCustomer && (
            <div className="space-y-4 py-2">
              {/* Customer summary card */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">{t('dues.waiveCustomerName')}</span>
                  <span className="text-sm font-black text-slate-900">{waiveCustomer.name}</span>
                </div>
                {waiveCustomer.businessName && (
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500 font-bold">{t('dues.waiveBusinessName')}</span>
                    <span className="text-xs font-bold text-slate-700">{waiveCustomer.businessName}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500 font-bold">{t('dues.waiveCurrentDue')}</span>
                  <span className="text-sm font-black text-rose-600">৳ {fmtCurrency(waiveCustomer.dueAmount)}</span>
                </div>
              </div>

              {/* Waive amount input */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">{t('dues.waiveAmountLabel')}</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">৳</span>
                  <Input
                    type="number"
                    step="any"
                    value={waiveAmount || ''}
                    onChange={(e) => setWaiveAmount(Number(e.target.value) || 0)}
                    className="pl-8 rounded-xl font-mono font-black text-sm h-10 border-slate-200"
                    placeholder={formatDigits('0')}
                    max={waiveCustomer.dueAmount}
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setWaiveAmount(Number(Number(waiveCustomer.dueAmount).toFixed(2)))}
                    className="text-[11px] font-bold text-blue-600 hover:underline bg-blue-50 px-2 py-0.5 rounded cursor-pointer"
                  >
                    {t('dues.waiveFullDueBtn', { amount: formatDigits(Number(waiveCustomer.dueAmount).toFixed(2)) })}
                  </button>
                  {Math.round(waiveCustomer.dueAmount) > 20 && (
                    <button
                      type="button"
                      onClick={() => setWaiveAmount(20)}
                      className="text-[11px] font-bold text-slate-600 hover:underline bg-slate-100 px-2 py-0.5 rounded cursor-pointer"
                    >
                      {t('dues.waiveTakaBtn', { amount: formatDigits(20) })}
                    </button>
                  )}
                  {Math.round(waiveCustomer.dueAmount) > 10 && (
                    <button
                      type="button"
                      onClick={() => setWaiveAmount(10)}
                      className="text-[11px] font-bold text-slate-600 hover:underline bg-slate-100 px-2 py-0.5 rounded cursor-pointer"
                    >
                      {t('dues.waiveTakaBtn', { amount: formatDigits(10) })}
                    </button>
                  )}
                </div>
              </div>

              {/* Reason input */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">{t('dues.waiveReasonLabel')}</Label>
                <Input
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  className="rounded-xl text-xs font-bold h-10 border-slate-200"
                  placeholder={t('dues.waiveReasonPlaceholder')}
                />
              </div>

              {/* Security PIN input */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-600" />
                    {t('dues.waivePinLabel')}
                  </Label>
                  <span className="text-[10px] text-slate-400 font-semibold">{t('dues.waivePinHint')}</span>
                </div>
                <div className="relative">
                  <Input
                    type={showWaivePassword ? "text" : "password"}
                    value={waivePassword}
                    onChange={(e) => setWaivePassword(e.target.value)}
                    placeholder={t('dues.waivePinPlaceholder')}
                    data-no-bangla="true"
                    name="password"
                    autoComplete="off"
                    className="no-bangla rounded-xl text-xs font-bold h-10 border-slate-200 pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWaivePassword(!showWaivePassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showWaivePassword ? t('dues.hidePasswordTitle') : t('dues.showPasswordTitle')}
                  >
                    {showWaivePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {waivePassword && toEnglishDigits(waivePassword).trim() !== getWaivePin() ? (
                  <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1 mt-1">
                    {t('dues.waivePinError')}
                  </p>
                ) : waivePassword ? (
                  <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                    {t('dues.waivePinValid')}
                  </p>
                ) : null}
              </div>

              {/* Result explanation */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11.5px] font-bold text-amber-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {t('dues.waiveExplanationBefore', { waive: formatDigits(waiveAmount) })}<strong>৳{formatDigits(Math.max(0, Math.round(waiveCustomer.dueAmount - waiveAmount)))}</strong>{t('dues.waiveExplanationAfter')}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWaiveCustomer(null)}
              disabled={isWaiving}
              className="rounded-xl text-xs font-bold h-9"
            >
              {t('dues.btnCancel')}
            </Button>
            <Button
              type="button"
              onClick={handleConfirmWaive}
              disabled={isWaiving || waiveAmount <= 0 || !waivePassword.trim() || toEnglishDigits(waivePassword).trim() !== getWaivePin()}
              className="rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white h-9 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isWaiving ? t('dues.btnWaiving') : t('dues.btnConfirmWaive')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

