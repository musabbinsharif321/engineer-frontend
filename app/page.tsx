'use client';

import { useState, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { AnimatedStatValue } from '@/components/AnimatedStatValue';
import { cn, fixMiliName } from '@/lib/utils';

const emptySubscribe = () => () => {};
function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}
import { 
  TrendingUp, 
  Users, 
  ShoppingCart, 
  User, 
  AlertCircle, 
  Banknote, 
  PackageCheck, 
  TrendingDown, 
  ArrowRight, 
  History, 
  Zap, 
  Receipt, 
  Truck, 
  Package, 
  UserPlus, 
  Wallet, 
  Landmark, 
  BarChart3, 
  BookOpen, 
  Building2, 
  ArrowUpRight, 
  ArrowDownRight, 
  Sparkles, 
  ChevronRight,
  RotateCcw,
  ArrowDownCircle,
  ArrowUpCircle,
  PlusCircle,
  ArrowRightLeft,
  Scale,
  Settings,
  AlertTriangle,
  FileText,
  Percent,
  Layers,
  Layers2,
  Copy,
  Check,
  Search,
  Tag,
  Eye,
  EyeOff
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { api, DashboardStats } from '@/lib/api';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { toast } from 'sonner';
import { formatDigits as formatLocaleDigits, isCementProduct, isRodProduct } from '@/lib/bengaliUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import type { AppLanguage, TranslationKey } from '@/lib/i18n';

const formatMoney = (amount: number | string, lang: AppLanguage): string => {
  const num = Number(amount) || 0;
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN';
  const formatted = Math.abs(num).toLocaleString(locale);
  return num < 0 ? `-৳ ${formatted}` : `৳ ${formatted}`;
};

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  unit?: string;
  total?: number;
}

interface Order {
  id: string;
  orderId?: string;
  customerName?: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod?: string;
  chequeNo?: string;
  items?: OrderItem[];
  notes?: string;
  createdAt: any;
}

interface Purchase {
  id: string;
  supplierName?: string;
  totalPrice?: number;
  totalAmount?: number;
  paidAmount?: number;
  dueAmount?: number;
  paymentMethod?: string;
  items?: any[];
  notes?: string;
  createdAt: any;
}

interface Product {
  id: string;
  name: string;
  category?: string;
  brand?: string;
  stock: number;
  minStock?: number;
  unit?: string;
  sellPrice?: number;
  purchasePrice?: number;
}

interface Customer {
  id: string;
  name: string;
  totalDue?: number;
}

interface Bank {
  id: string;
  name: string;
  balance: number;
}

interface Transaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  accountType?: string;
  createdAt: any;
}

interface ShortcutAction {
  labelKey: TranslationKey;
  subKey: TranslationKey;
  tagKey: TranslationKey;
  href: string;
  icon: any;
  gradient: string;
  iconShadow: string;
  accentBg: string;
  accentBorder: string;
  accentLine: string;
  accentText: string;
}

const allShortcuts: ShortcutAction[] = [
  { 
    labelKey: 'dashboard.shortcutAddCustomer', 
    subKey: 'dashboard.shortcutAddCustomerSub', 
    tagKey: 'dashboard.shortcutAddCustomerTag',
    href: '/customers?action=add', 
    icon: UserPlus, 
    gradient: 'from-emerald-500 to-teal-600',
    iconShadow: 'shadow-emerald-500/25',
    accentBg: 'from-emerald-50/70 via-white to-white',
    accentBorder: 'border-emerald-200/80 hover:border-emerald-500/60 hover:shadow-emerald-500/10',
    accentLine: 'bg-emerald-500',
    accentText: 'group-hover:text-emerald-700',
  },
  { 
    labelKey: 'dashboard.shortcutNewSale', 
    subKey: 'dashboard.shortcutNewSaleSub', 
    tagKey: 'dashboard.shortcutNewSaleTag',
    href: '/orders', 
    icon: ShoppingCart, 
    gradient: 'from-[#9b7524] via-[#b88e2d] to-[#d4af37]',
    iconShadow: 'shadow-amber-500/30',
    accentBg: 'from-amber-50/80 via-white to-white',
    accentBorder: 'border-[#e2d7c5] hover:border-[#b88e2d]/60 hover:shadow-amber-500/10',
    accentLine: 'bg-[#b88e2d]',
    accentText: 'group-hover:text-[#9b7524]',
  },
  { 
    labelKey: 'dashboard.shortcutInvoices', 
    subKey: 'dashboard.shortcutInvoicesSub', 
    tagKey: 'dashboard.shortcutInvoicesTag',
    href: '/invoices', 
    icon: Receipt, 
    gradient: 'from-blue-500 to-indigo-600',
    iconShadow: 'shadow-blue-500/25',
    accentBg: 'from-blue-50/70 via-white to-white',
    accentBorder: 'border-blue-200/80 hover:border-blue-500/60 hover:shadow-blue-500/10',
    accentLine: 'bg-blue-600',
    accentText: 'group-hover:text-blue-700',
  },
  { 
    labelKey: 'dashboard.shortcutPaymentIn', 
    subKey: 'dashboard.shortcutPaymentInSub', 
    tagKey: 'dashboard.shortcutPaymentInTag',
    href: '/transactions?type=income&action=create', 
    icon: ArrowUpCircle, 
    gradient: 'from-teal-500 to-cyan-600',
    iconShadow: 'shadow-teal-500/25',
    accentBg: 'from-teal-50/70 via-white to-white',
    accentBorder: 'border-teal-200/80 hover:border-teal-500/60 hover:shadow-teal-500/10',
    accentLine: 'bg-teal-600',
    accentText: 'group-hover:text-teal-700',
  },
  { 
    labelKey: 'dashboard.shortcutExpenses', 
    subKey: 'dashboard.shortcutExpensesSub', 
    tagKey: 'dashboard.shortcutExpensesTag',
    href: '/expenses', 
    icon: Wallet, 
    gradient: 'from-rose-500 to-pink-600',
    iconShadow: 'shadow-rose-500/25',
    accentBg: 'from-rose-50/70 via-white to-white',
    accentBorder: 'border-rose-200/80 hover:border-rose-500/60 hover:shadow-rose-500/10',
    accentLine: 'bg-rose-600',
    accentText: 'group-hover:text-rose-700',
  },
  { 
    labelKey: 'dashboard.shortcutDues', 
    subKey: 'dashboard.shortcutDuesSub', 
    tagKey: 'dashboard.shortcutDuesTag',
    href: '/customers/dues', 
    icon: Users, 
    gradient: 'from-purple-500 to-violet-600',
    iconShadow: 'shadow-purple-500/25',
    accentBg: 'from-purple-50/70 via-white to-white',
    accentBorder: 'border-purple-200/80 hover:border-purple-500/60 hover:shadow-purple-500/10',
    accentLine: 'bg-purple-600',
    accentText: 'group-hover:text-purple-700',
  },
];

const getDate = (val: any): Date => {
  if (!val) return new Date();
  if (typeof val.toDate === 'function') return val.toDate();
  if (val.seconds) return new Date(val.seconds * 1000);
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
};

export default function Dashboard() {
  const isMounted = useIsMounted();
  const { lang, t, td, formatDigits } = useLanguage();
  const { shopName, settings: shopSettings } = useShopSettings();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedReport, setCopiedReport] = useState(false);
  const [showTextPreview, setShowTextPreview] = useState(false);
  const [productPriceSearch, setProductPriceSearch] = useState('');
  const [showCashBalance, setShowCashBalance] = useState(false);
  const [showBankBalance, setShowBankBalance] = useState(false);

  const fetchDashboardData = useCallback(() => {
    Promise.all([
      api.dashboard.getStats(),
      api.inventory.list(),
      api.transactions.list()
    ]).then(([statsData, prodList, txList]) => {
      setStats(statsData);
      const safeProdList = Array.isArray(prodList) ? prodList : [];
      setProducts(safeProdList.map(p => ({
        id: String(p.id),
        name: p.name,
        category: p.category_name || (p as any).category || '',
        brand: p.brand || '',
        stock: Number(p.stock || 0),
        minStock: Number(p.min_stock || 10),
        unit: p.unit || 'পিস',
        sellPrice: Number(p.sell_price || 0),
        purchasePrice: Number(p.purchase_price || (p as any).buy_price || 0)
      })));

      const safeTxList = Array.isArray(txList) ? txList : [];
      const safeSaleList = safeTxList.filter(t => t.transaction_type === 'sale' || !t.transaction_type);
      const safePurchaseList = safeTxList.filter(t => t.transaction_type === 'purchase');

      setOrders(safeSaleList.filter(tx => tx.status !== 'pending' && tx.status !== 'draft' && tx.status !== 'cancelled' && tx.status !== 'rejected').map(tx => ({
        id: String(tx.id),
        orderId: tx.invoice_no,
        customerName: tx.party_name || '',
        totalAmount: tx.total_amount,
        paidAmount: tx.paid_amount,
        dueAmount: tx.due_amount,
        paymentMethod: tx.payment_method,
        chequeNo: (tx as any).cheque_no,
        items: (tx.items || []).map((i: any) => ({
          name: i.product_name || i.name || '',
          quantity: Number(i.quantity || 0),
          price: Number(i.price || 0),
          unit: i.unit || 'পিস',
          total: Number(i.total || (Number(i.quantity || 0) * Number(i.price || 0)))
        })),
        notes: tx.notes,
        createdAt: tx.created_at
      })));

      setPurchases(safePurchaseList.filter(tx => tx.status !== 'pending' && tx.status !== 'draft' && tx.status !== 'cancelled' && tx.status !== 'rejected').map(tx => ({
        id: String(tx.id),
        supplierName: tx.party_name || '',
        totalAmount: tx.total_amount,
        paidAmount: tx.paid_amount,
        dueAmount: tx.due_amount,
        paymentMethod: tx.payment_method,
        items: (tx.items || []).map((i: any) => ({
          name: i.product_name || i.name || '',
          quantity: Number(i.quantity || 0),
          price: Number(i.price || 0),
          unit: i.unit || 'পিস'
        })),
        notes: tx.notes,
        createdAt: tx.created_at
      })));

      setAllTransactions(safeTxList);
      setLoading(false);
    }).catch(err => {
      console.error('Error fetching dashboard data:', err);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    fetchDashboardData();
    window.addEventListener('orderUpdated', fetchDashboardData);
    return () => {
      window.removeEventListener('orderUpdated', fetchDashboardData);
    };
  }, [fetchDashboardData]);

  const totalCashBalance = stats?.totalCash ?? 0;
  const totalBankBalance = stats?.totalBank ?? 0;
  const totalDuesAmount = stats?.totalDues ?? 0;
  const totalMonthlySalesVal = stats?.monthlySales ?? 0;
  const totalMonthlyPurchasesVal = stats?.monthlyPurchases ?? 0;
  const lowStockCount = stats?.lowStockCount ?? 0;
  const recentTransactions = stats?.recentTransactions || [];

  // ==================== DAILY REPORT CALCULATION ====================
  const dailyReportData = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const dateFormatted = formatLocaleDigits(format(new Date(), 'dd/MM/yyyy', { locale: lang === 'bn' ? bn : enUS }), lang) + t('dashboard.dateSuffix');

    const safeParseDate = (dVal: any) => {
      if (!dVal) return null;
      try {
        if (dVal instanceof Date) return isNaN(dVal.getTime()) ? null : dVal;
        let str = String(dVal).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
          const [y, m, d] = str.split('-').map(Number);
          return new Date(y, m - 1, d, 12, 0, 0);
        }
        if (str.includes(' ') && !str.includes('T')) {
          str = str.replace(' ', 'T');
        }
        const d = new Date(str);
        return isNaN(d.getTime()) ? null : d;
      } catch {
        return null;
      }
    };

    // Filter today's sales and purchases
    const dayOrders = orders.filter(o => {
      const d = safeParseDate(o.createdAt);
      return d && format(d, 'yyyy-MM-dd') === todayStr;
    });

    const dayPurchases = purchases.filter(p => {
      const d = safeParseDate(p.createdAt);
      return d && format(d, 'yyyy-MM-dd') === todayStr;
    });

    // Filter today's returns (kept separate, NOT deducted from today's fresh sales)
    const dayReturns = allTransactions.filter(t => {
      if (t.status === 'cancelled' || t.status === 'rejected' || t.status === 'draft') return false;
      const d = safeParseDate(t.created_at || t.createdAt);
      const tType = (t.transaction_type || t.type || '').toLowerCase();
      return d && format(d, 'yyyy-MM-dd') === todayStr && tType === 'sale_return';
    });

    // Cheques received today (Only inbound collections: sales, payment_in, income - no double counting)
    let dayChequeAmount = 0;
    allTransactions.forEach(t => {
      if (t.status === 'cancelled' || t.status === 'rejected' || t.status === 'draft') return;
      const d = safeParseDate(t.created_at || t.createdAt);
      if (!d || format(d, 'yyyy-MM-dd') !== todayStr) return;
      
      const tType = (t.transaction_type || t.type || '').toLowerCase();
      if (tType !== 'sale' && tType !== 'payment_in' && tType !== 'income') return;
      
      const pMethod = ((t.payment_method || t.paymentMethod || '') as string).toLowerCase();
      const hasCheque = pMethod.includes('cheque') || pMethod.includes('check') || pMethod.includes('চেক') || 
                        Boolean(t.cheque_number || t.cheque_no || t.chequeNo);
      
      if (hasCheque) {
        let chqAmt = Number((t as any).split_cheque_amount || (t as any).splitChequeAmount || 0);
        if (chqAmt <= 0) {
          chqAmt = Number(t.paid_amount || t.amount || 0);
        }
        dayChequeAmount += chqAmt;
      }
    });

    // Cement metrics
    let cementSoldBags = 0;
    let cementDirectBags = 0;
    dayOrders.forEach(o => {
      (o.items || []).forEach(i => {
        if (isCementProduct(i)) {
          const qty = Number(i.quantity) || 0;
          cementSoldBags += qty;
          const n = (i.name || '').toLowerCase();
          if (n.includes('সরাসরি') || (o.notes || '').toLowerCase().includes('সরাসরি') || (o.notes || '').toLowerCase().includes('direct')) {
            cementDirectBags += qty;
          }
        }
      });
    });

    let cementBoughtBags = 0;
    dayPurchases.forEach(p => {
      (p.items || []).forEach(i => {
        if (isCementProduct(i)) {
          cementBoughtBags += Number(i.quantity) || 0;
        }
      });
    });

    let dayCementReturnBags = 0;
    dayReturns.forEach(r => {
      (r.items || []).forEach((i: any) => {
        if (isCementProduct(i)) {
          dayCementReturnBags += Number(i.quantity) || 0;
        }
      });
    });

    const cementProducts = products.filter(p => isCementProduct(p));
    const totalCementStockBags = cementProducts.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);

    const realCementList: { name: string; stock: number }[] = [];
    cementProducts.forEach(p => {
      const brand = (p.brand || '').trim();
      const name = (p.name || '').trim();
      const displayName = (brand && !name.toLowerCase().includes(brand.toLowerCase()))
        ? `${brand} ${name}`
        : name;
      const stock = Number(p.stock) || 0;
      const existing = realCementList.find(b => b.name.toLowerCase() === displayName.toLowerCase());
      if (existing) {
        existing.stock += stock;
      } else {
        realCementList.push({ name: displayName, stock });
      }
    });

    // Rod metrics
    let rodSoldKg = 0;
    let rodDirectKg = 0;
    dayOrders.forEach(o => {
      (o.items || []).forEach(i => {
        if (isRodProduct(i)) {
          const u = (i.unit || '').toLowerCase();
          const qtyKg = u.includes('টন') ? (Number(i.quantity) || 0) * 1000 : (Number(i.quantity) || 0);
          rodSoldKg += qtyKg;
          const n = (i.name || '').toLowerCase();
          if (n.includes('সরাসরি') || (o.notes || '').toLowerCase().includes('সরাসরি') || (o.notes || '').toLowerCase().includes('direct')) {
            rodDirectKg += qtyKg;
          }
        }
      });
    });

    let rodBoughtKg = 0;
    dayPurchases.forEach(p => {
      (p.items || []).forEach(i => {
        if (isRodProduct(i)) {
          const u = (i.unit || '').toLowerCase();
          rodBoughtKg += u.includes('টন') ? (Number(i.quantity) || 0) * 1000 : (Number(i.quantity) || 0);
        }
      });
    });

    let dayRodReturnKg = 0;
    dayReturns.forEach(r => {
      (r.items || []).forEach((i: any) => {
        if (isRodProduct(i)) {
          const u = (i.unit || '').toLowerCase();
          const qtyKg = u.includes('টন') ? (Number(i.quantity) || 0) * 1000 : (Number(i.quantity) || 0);
          dayRodReturnKg += qtyKg;
        }
      });
    });

    const rodProducts = products.filter(p => isRodProduct(p));
    const totalRodStockKg = rodProducts.reduce((sum, p) => {
      const u = (p.unit || '').toLowerCase();
      return sum + (u.includes('টন') ? (Number(p.stock) || 0) * 1000 : (Number(p.stock) || 0));
    }, 0);

    const formatQtyOrZero = (qty: number) => (qty > 0 ? formatLocaleDigits(qty, lang) : formatLocaleDigits('00', lang));
    const kgLabel = t('dashboard.kgUnit');
    const formatRodVal = (val: number, space: boolean = false) => {
      const sep = space || lang === 'en' ? ' ' : '';
      if (!val || val === 0) return `${formatLocaleDigits('00', lang)}${sep}${kgLabel}`;
      const formatted = val % 1 === 0 ? val.toLocaleString('en-IN') : val.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      return `${formatLocaleDigits(formatted, lang)}${sep}${kgLabel}`;
    };

    const cementBrandLines = realCementList.map(b => t('dashboard.reportBrandStockLine', { name: b.name, qty: formatQtyOrZero(b.stock) }));
    const cementBlockLines = [
      t('dashboard.reportCementSold', { qty: formatQtyOrZero(cementSoldBags) }),
      ...(dayCementReturnBags > 0 ? [t('dashboard.reportCementReturn', { qty: formatQtyOrZero(dayCementReturnBags) })] : []),
      t('dashboard.reportCementBought', { qty: formatQtyOrZero(cementBoughtBags) }),
      t('dashboard.reportCementDirect', { qty: formatQtyOrZero(cementDirectBags) }),
      t('dashboard.reportCementStock', { qty: formatQtyOrZero(totalCementStockBags) }),
      ...cementBrandLines
    ];

    const hasConst = products.some(p => isRodProduct(p) || isCementProduct(p));
    const storeTitle = shopName || t('dashboard.reportFallbackTitle');
    const cashText = totalCashBalance !== 0 ? formatLocaleDigits(Math.round(totalCashBalance).toLocaleString('en-IN'), lang) : formatLocaleDigits('00', lang);
    const chequeText = dayChequeAmount > 0 ? `${formatLocaleDigits(dayChequeAmount.toLocaleString('en-IN'), lang)} ৳/` : `${formatLocaleDigits('0', lang)}/`;

    const fullDailyReportText = `==== ${storeTitle} ====
${t('dashboard.reportDatePrefix', { date: dateFormatted })}

${t('dashboard.reportCashLine', { amount: cashText })}
${t('dashboard.reportChequeLine', { amount: chequeText })}` + (hasConst ? `
${t('dashboard.reportCementHeading')}
${cementBlockLines.join('\n')}

${t('dashboard.reportRodHeading')}

${t('dashboard.reportRodSold', { val: formatRodVal(rodSoldKg) })}
${dayRodReturnKg > 0 ? `${t('dashboard.reportRodReturn', { val: formatRodVal(dayRodReturnKg, true) })}\n` : ''}${t('dashboard.reportRodBought', { val: formatRodVal(rodBoughtKg, true) })}
${t('dashboard.reportRodDirect', { val: formatRodVal(rodDirectKg, true) })}
${t('dashboard.reportRodStock', { val: formatRodVal(totalRodStockKg, true) })}` : `
${t('dashboard.reportStockSummaryHeading')}
${t('dashboard.reportTotalProductTypes', { count: formatLocaleDigits(products.length, lang) })}
${t('dashboard.reportTotalStockQty', { qty: formatLocaleDigits(Math.round(products.reduce((s, p) => s + (Number(p.stock) || 0), 0)).toLocaleString('en-IN'), lang) })}`);

    return {
      dateFormatted,
      totalCashBalance,
      dayChequeAmount,
      cementSoldBags,
      cementBoughtBags,
      cementDirectBags,
      totalCementStockBags,
      realCementList,
      rodSoldKg,
      rodBoughtKg,
      rodDirectKg,
      totalRodStockKg,
      fullDailyReportText,
      formatQtyOrZero,
      formatRodVal
    };
  }, [orders, purchases, allTransactions, products, totalCashBalance, shopName, lang, t]);

  const handleCopyDailyReport = () => {
    if (dailyReportData?.fullDailyReportText) {
      navigator.clipboard.writeText(dailyReportData.fullDailyReportText);
      setCopiedReport(true);
      toast.success(t('dashboard.toastReportCopied'));
      setTimeout(() => setCopiedReport(false), 2500);
    }
  };

  const netProfitVal = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    let monthlyGrossProfit = 0;
    allTransactions.forEach((tx) => {
      if ((tx.transaction_type || '').toLowerCase() !== 'sale') return;
      if (['pending', 'draft', 'cancelled', 'rejected'].includes((tx.status || '').toLowerCase())) return;
      if ((tx.notes || '').includes('isHistoricalLedger')) return;
      const d = getDate(tx.created_at || tx.createdAt);
      if (d.getFullYear() === curYear && d.getMonth() === curMonth) {
        monthlyGrossProfit += Number(tx.profit || 0);
      }
    });
    return Math.max(0, Math.round(monthlyGrossProfit));
  }, [allTransactions]);
  const profitMarginPercent = totalMonthlySalesVal > 0 ? Math.min(100, Math.round((netProfitVal / totalMonthlySalesVal) * 100)) : 0;

  const mapDayName = useCallback((rawName: string) => {
    const dayMap: Record<string, TranslationKey> = {
      'রবি': 'dashboard.daySun', 'sun': 'dashboard.daySun',
      'সোম': 'dashboard.dayMon', 'mon': 'dashboard.dayMon',
      'মঙ্গল': 'dashboard.dayTue', 'tue': 'dashboard.dayTue',
      'বুধ': 'dashboard.dayWed', 'wed': 'dashboard.dayWed',
      'বৃহস্পতি': 'dashboard.dayThu', 'thu': 'dashboard.dayThu',
      'শুক্র': 'dashboard.dayFri', 'fri': 'dashboard.dayFri',
      'শনি': 'dashboard.daySat', 'sat': 'dashboard.daySat',
    };
    const key = dayMap[(rawName || '').trim().toLowerCase()] || dayMap[(rawName || '').trim()];
    return key ? t(key) : rawName;
  }, [t]);

  const weeklyData = useMemo(() => {
    if (stats?.weeklyData && stats.weeklyData.length > 0) {
      return stats.weeklyData.map((d: any) => ({
        name: mapDayName(d.name),
        sales: Number(d['বিক্রয়'] ?? d.sales ?? 0),
        purchases: Number(d['ক্রয়'] ?? d.purchases ?? 0),
      }));
    }
    return [
      { name: t('dashboard.dayMon'), sales: 0, purchases: 0 },
      { name: t('dashboard.dayTue'), sales: 0, purchases: 0 },
      { name: t('dashboard.dayWed'), sales: 0, purchases: 0 },
      { name: t('dashboard.dayThu'), sales: 0, purchases: 0 },
      { name: t('dashboard.dayFri'), sales: 0, purchases: 0 },
      { name: t('dashboard.daySat'), sales: 0, purchases: 0 },
      { name: t('dashboard.daySun'), sales: 0, purchases: 0 },
    ];
  }, [stats, mapDayName, t]);

  // Current Month Rod and Cement Sales Analytics
  const monthlyRodAndCementSales = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const safeParseDate = (dVal: any) => {
      if (!dVal) return null;
      try {
        if (dVal instanceof Date) return isNaN(dVal.getTime()) ? null : dVal;
        let str = String(dVal).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
          const [y, m, d] = str.split('-').map(Number);
          return new Date(y, m - 1, d, 12, 0, 0);
        }
        if (str.includes(' ') && !str.includes('T')) {
          str = str.replace(' ', 'T');
        }
        const d = new Date(str);
        return isNaN(d.getTime()) ? null : d;
      } catch {
        return null;
      }
    };

    let rodTotalAmount = 0;
    let rodTotalKg = 0;
    let cementTotalAmount = 0;
    let cementTotalBags = 0;
    let monthlyTotalUnits = 0;

    orders.forEach(o => {
      const d = safeParseDate(o.createdAt);
      if (!d || d.getFullYear() !== curYear || d.getMonth() !== curMonth) return;

      const items = o.items || [];
      if (items.length > 0) {
        items.forEach(i => {
          const itemTotal = Number(i.total || (Number(i.quantity || 0) * Number(i.price || 0)));
          const qty = Number(i.quantity || 0);
          const u = (i.unit || '').toLowerCase();
          monthlyTotalUnits += qty;

          if (isCementProduct(i)) {
            cementTotalAmount += itemTotal;
            cementTotalBags += qty;
          } else if (isRodProduct(i)) {
            rodTotalAmount += itemTotal;
            rodTotalKg += u.includes('টন') ? qty * 1000 : qty;
          }
        });
      }
    });

    const rodTon = rodTotalKg / 1000;
    const rodTonFormatted = rodTon % 1 === 0 ? rodTon.toLocaleString('en-IN') : rodTon.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    const rodKgFormatted = rodTotalKg % 1 === 0 ? rodTotalKg.toLocaleString('en-IN') : rodTotalKg.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const cementBagsFormatted = cementTotalBags.toLocaleString('en-IN');

    const tonLbl = t('dashboard.tonUnit');
    const kgLbl = t('dashboard.kgUnit');
    const bagLbl = t('dashboard.bagUnit');
    const unitLbl = t('dashboard.unitsUnit');
    const rodDisplayMain = rodTotalKg >= 1000 ? `${formatLocaleDigits(rodTonFormatted, lang)} ${tonLbl}` : `${formatLocaleDigits(rodKgFormatted, lang)} ${kgLbl}`;
    const rodDisplaySub = rodTotalKg >= 1000 ? `${formatLocaleDigits(rodKgFormatted, lang)} ${kgLbl}` : (rodTotalKg > 0 ? `${formatLocaleDigits(rodTonFormatted, lang)} ${tonLbl}` : '');

    return {
      rodTotalAmount,
      rodTotalKg,
      rodTon,
      rodDisplayMain,
      rodDisplaySub,
      rodTonStr: `${formatLocaleDigits(rodTonFormatted, lang)} ${tonLbl}`,
      rodKgStr: `${formatLocaleDigits(rodKgFormatted, lang)} ${kgLbl}`,
      cementTotalAmount,
      cementTotalBags,
      cementBagsStr: `${formatLocaleDigits(cementBagsFormatted, lang)} ${bagLbl}`,
      monthlyTotalUnits,
      monthlyTotalUnitsStr: `${formatLocaleDigits(Math.round(monthlyTotalUnits).toLocaleString('en-IN'), lang)} ${unitLbl}`,
    };
  }, [orders, lang, t]);

  // Last 7 Days Rod & Cement Sales Trend
  const weeklyCategoryTrend = useMemo(() => {
    const days: { dateStr: string; name: string; rodAmount: number; rodKg: number; cementAmount: number; cementBags: number }[] = [];
    const dayNames = [t('dashboard.daySun'), t('dashboard.dayMon'), t('dashboard.dayTue'), t('dashboard.dayWed'), t('dashboard.dayThu'), t('dashboard.dayFri'), t('dashboard.daySat')];
    const now = new Date();

    const safeParseDate = (dVal: any) => {
      if (!dVal) return null;
      try {
        if (dVal instanceof Date) return isNaN(dVal.getTime()) ? null : dVal;
        let str = String(dVal).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
          const [y, m, d] = str.split('-').map(Number);
          return new Date(y, m - 1, d, 12, 0, 0);
        }
        if (str.includes(' ') && !str.includes('T')) {
          str = str.replace(' ', 'T');
        }
        const d = new Date(str);
        return isNaN(d.getTime()) ? null : d;
      } catch {
        return null;
      }
    };

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dStr = format(d, 'yyyy-MM-dd');
      days.push({
        dateStr: dStr,
        name: dayNames[d.getDay()],
        rodAmount: 0,
        rodKg: 0,
        cementAmount: 0,
        cementBags: 0
      });
    }

    orders.forEach(o => {
      const d = safeParseDate(o.createdAt);
      if (!d) return;
      const dStr = format(d, 'yyyy-MM-dd');
      const targetDay = days.find(day => day.dateStr === dStr);
      if (!targetDay) return;

      (o.items || []).forEach(i => {
        const itemTotal = Number(i.total || (Number(i.quantity || 0) * Number(i.price || 0)));
        const qty = Number(i.quantity || 0);
        const u = (i.unit || '').toLowerCase();

        if (isCementProduct(i)) {
          targetDay.cementAmount += itemTotal;
          targetDay.cementBags += qty;
        } else if (isRodProduct(i)) {
          targetDay.rodAmount += itemTotal;
          targetDay.rodKg += u.includes('টন') ? qty * 1000 : qty;
        }
      });
    });

    return days;
  }, [orders, t]);

  // Real Financial Pie Data
  const financialPieData = useMemo(() => {
    return [
      { name: t('dashboard.pieTotalSales'), value: totalMonthlySalesVal, color: '#f97316' },
      { name: t('dashboard.pieTotalPurchases'), value: totalMonthlyPurchasesVal, color: '#6366f1' },
      { name: t('dashboard.pieNetProfit'), value: netProfitVal, color: '#10b981' },
    ];
  }, [totalMonthlySalesVal, totalMonthlyPurchasesVal, netProfitVal, t]);

  // All Products Purchase Price List (from Stock/Inventory Page)
  const productPriceList = useMemo(() => {
    if (products.length === 0) {
      return [];
    }

    return products.map((p) => {
      const name = fixMiliName(p.name);
      const rawUnit = p.unit || (name.includes('রড') ? 'কেজি' : 'ব্যাগ');
      const unitDisplay = td(rawUnit);
      const purchasePrice = Number(p.purchasePrice || 0);
      const stock = Number(p.stock || 0);
      const totalStockVal = purchasePrice * stock;

      return {
        id: p.id,
        name,
        brand: p.brand || '',
        unit: unitDisplay,
        purchasePrice,
        stock,
        totalStockVal,
        purchasePriceFormatted: purchasePrice > 0 ? `${formatLocaleDigits(purchasePrice.toLocaleString('en-IN'), lang)} ৳` : t('dashboard.noRate'),
        stockFormatted: `${formatLocaleDigits(stock.toLocaleString('en-IN'), lang)} ${unitDisplay}`
      };
    });
  }, [products, lang, t, td]);

  const hasConstructionProducts = useMemo(() => {
    return products.some(p => isRodProduct(p) || isCementProduct(p));
  }, [products]);

  const totalStockUnits = useMemo(() => {
    return products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
  }, [products]);

  const filteredProductPrices = useMemo(() => {
    if (!productPriceSearch.trim()) {
      return productPriceList;
    }
    const q = productPriceSearch.trim().toLowerCase();
    return productPriceList.filter(p => 
      p.name.toLowerCase().includes(q) || 
      p.brand.toLowerCase().includes(q) ||
      p.unit.toLowerCase().includes(q)
    );
  }, [productPriceList, productPriceSearch]);

  // Real Low Stock Warning List
  const lowStockAlertList = useMemo(() => {
    const filtered = products.filter(p => (p.stock || 0) <= (p.minStock || 10));
    if (filtered.length === 0) {
      return [];
    }
    return filtered.slice(0, 4).map(p => ({
      name: fixMiliName(p.name),
      stock: t('dashboard.stockRemaining', {
        qty: formatLocaleDigits(p.stock || 0, lang),
        unit: p.unit ? td(p.unit) : t('dashboard.unitFallback'),
      })
    }));
  }, [products, lang, t, td]);

  // Real Recent Sales List
  const recentSalesList = useMemo(() => {
    if (orders.length === 0) {
      return [];
    }

    return orders.slice(0, 5).map(o => {
      const firstItemName = o.items && o.items.length > 0 ? fixMiliName(o.items[0].name) : t('dashboard.productFallback');
      const extraItems = o.items && o.items.length > 1 ? t('dashboard.extraItemsSuffix', { count: formatLocaleDigits(o.items.length - 1, lang) }) : '';
      const itemDesc = `${firstItemName}${extraItems}`;
      
      const d = getDate(o.createdAt);
      const diffMins = Math.max(1, Math.round((new Date().getTime() - d.getTime()) / (1000 * 60)));
      const timeStr = diffMins < 60
        ? t('dashboard.minsAgo', { count: formatLocaleDigits(diffMins, lang) })
        : diffMins < 1440
          ? t('dashboard.hoursAgo', { count: formatLocaleDigits(Math.round(diffMins / 60), lang) })
          : d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB');

      const due = o.dueAmount ?? ((o.totalAmount || 0) - (o.paidAmount || 0));
      const paid = o.paidAmount || 0;
      const statusCode = due <= 0 ? 'paid' : paid > 0 ? 'partial' : 'due';

      return {
        customer: o.customerName || t('dashboard.valuedCustomerFallback'),
        amount: formatMoney(o.totalAmount || 0, lang),
        item: itemDesc,
        time: timeStr,
        statusCode,
        status: td(statusCode),
      };
    });
  }, [orders, lang, t, td]);

  return (
    <Shell>
      {/* ==================== MOBILE APP DASHBOARD (md:hidden) ==================== */}
      <div className="md:hidden space-y-3.5 w-full font-bengali animate-in fade-in duration-300">
        {/* 1. DARK GOLD-OLIVE HERO WALLET CARD */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2d2410] via-[#4c3a12] to-[#745919] text-white p-4 shadow-xl border border-amber-500/20">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 text-amber-300 text-[10px] font-bold border border-amber-400/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {t('dashboard.liveCashBalance')}
            </span>
            <span className="text-[11px] font-bold text-amber-100/80">
              {dailyReportData?.dateFormatted || `${formatDigits(new Date().toLocaleDateString('en-GB'))}${t('dashboard.dateSuffix')}`}
            </span>
          </div>

          <div className="mb-3">
            <p className="text-[11px] font-semibold text-amber-100/75 mb-0.5">{t('dashboard.cashBalanceTitle')}</p>
            <div
              onClick={() => setShowCashBalance(prev => !prev)}
              className="inline-flex items-center gap-2 cursor-pointer select-none"
            >
              <h2 className="text-[26px] font-black tracking-tight leading-none text-white">
                {showCashBalance ? <AnimatedStatValue value={formatMoney(totalCashBalance, lang)} /> : '৳ ••••••'}
              </h2>
              <span className="text-amber-200/70">
                {showCashBalance ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div
              onClick={() => setShowBankBalance(prev => !prev)}
              className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 p-2.5 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-100/80 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Landmark className="w-3 h-3 text-sky-300" /> {t('dashboard.bankBalanceTitle')}
                </span>
                {showBankBalance ? <EyeOff className="w-3 h-3 opacity-70" /> : <Eye className="w-3 h-3 opacity-70" />}
              </div>
              <p className="text-sm font-black text-white truncate">
                {showBankBalance ? <AnimatedStatValue value={formatMoney(totalBankBalance, lang)} /> : '৳ ••••••'}
              </p>
            </div>

            <Link
              href="/customers/dues"
              className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 p-2.5 active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-1 text-[10px] font-bold text-amber-100/80 mb-1">
                <Banknote className="w-3 h-3 text-rose-300" />
                <span>{t('dashboard.totalDuesTitle')}</span>
              </div>
              <p className="text-sm font-black text-amber-300 truncate">
                <AnimatedStatValue value={formatMoney(totalDuesAmount, lang)} />
              </p>
            </Link>
          </div>
        </div>

        {/* 2. 2-COLUMN MONTHLY STAT CARDS */}
        <div className="grid grid-cols-2 gap-2.5">
          {hasConstructionProducts ? (
            <>
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500">{t('dashboard.monthlyRodSalesShort')}</span>
                  <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-lg font-black text-slate-900 leading-tight"><AnimatedStatValue value={monthlyRodAndCementSales.rodDisplayMain} /></p>
                {monthlyRodAndCementSales.rodDisplaySub && (
                  <p className="text-[10px] font-semibold text-slate-400 mt-0.5 truncate">{monthlyRodAndCementSales.rodDisplaySub}</p>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500">{t('dashboard.monthlyCementShort')}</span>
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                    <PackageCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-lg font-black text-slate-900 leading-tight"><AnimatedStatValue value={monthlyRodAndCementSales.cementBagsStr} /></p>
                <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{t('dashboard.thisMonthTotal')}</p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500">{t('dashboard.monthlySalesShort')}</span>
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-lg font-black text-slate-900 leading-tight"><AnimatedStatValue value={monthlyRodAndCementSales.monthlyTotalUnitsStr} /></p>
                <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{t('dashboard.thisMonthTotal')}</p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[11px] font-bold text-slate-500">{t('dashboard.totalStockProducts')}</span>
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                    <PackageCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-lg font-black text-slate-900 leading-tight">
                  <AnimatedStatValue value={t('dashboard.stockUnitsValue', { qty: formatDigits(Math.round(totalStockUnits).toLocaleString('en-IN')) })} />
                </p>
                <p className="text-[10px] font-semibold text-slate-400 mt-0.5">{t('dashboard.itemTypesCount', { count: formatDigits(products.length) })}</p>
              </div>
            </>
          )}
        </div>

        {/* 3. QUICK SHORTCUTS (3x2 APP ICON TILES) */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-[#b88e2d]" />
              <h3 className="text-xs font-black text-slate-900">{t('dashboard.quickShortcutsTitle')}</h3>
            </div>
            <span className="text-[10px] font-semibold text-slate-400">{t('dashboard.oneTapAction')}</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {allShortcuts.slice(0, 6).map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl bg-[#faf8f5] border border-slate-100 active:scale-95 transition-transform"
              >
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center text-white shadow-sm bg-gradient-to-br",
                  action.gradient
                )}>
                  <action.icon className="w-4.5 h-4.5" />
                </div>
                <span className="text-[11px] font-bold text-slate-800 text-center leading-tight line-clamp-1">
                  {t(action.labelKey)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* 4. DAILY CLOSING SUMMARY COMPACT CARD */}
        {dailyReportData && (
          <div className="rounded-3xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-2.5">
                <p className="text-[10px] font-bold text-emerald-700">
                  {hasConstructionProducts ? t('dashboard.cementSaleStockLabel') : t('dashboard.totalProductTypesLabel')}
                </p>
                <p className="text-xs font-black text-slate-900 mt-0.5">
                  {hasConstructionProducts
                    ? `${dailyReportData.formatQtyOrZero(dailyReportData.cementSoldBags)} / ${dailyReportData.formatQtyOrZero(dailyReportData.totalCementStockBags)} ${t('dashboard.bagUnit')}`
                    : t('dashboard.itemsCountLabel', { count: formatDigits(products.length) })}
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-2.5">
                <p className="text-[10px] font-bold text-amber-800">
                  {hasConstructionProducts ? t('dashboard.rodSaleStockLabel') : t('dashboard.totalStockQtyLabel')}
                </p>
                <p className="text-xs font-black text-slate-900 mt-0.5 truncate">
                  {hasConstructionProducts
                    ? `${dailyReportData.formatRodVal(dailyReportData.rodSoldKg)} / ${dailyReportData.formatRodVal(dailyReportData.totalRodStockKg)}`
                    : t('dashboard.stockUnitsValue', { qty: formatDigits(Math.round(totalStockUnits).toLocaleString('en-IN')) })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyDailyReport}
              className="w-full py-2 px-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c5] text-[#8c6b1c] text-[11px] font-black flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform cursor-pointer"
            >
              {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedReport ? t('dashboard.copiedTextReport') : t('dashboard.copyFullTextReport')}</span>
            </button>
          </div>
        )}

        {/* 5. RECENT SALES LIST */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-black text-slate-900">{t('dashboard.recentSalesTitle')}</h3>
            </div>
            <Link href="/invoices" className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-0.5">
              {t('dashboard.seeAll')} <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2">
            {recentSalesList.length > 0 ? recentSalesList.map((sale, i) => (
              <div key={i} className="rounded-2xl bg-[#faf8f5]/90 border border-slate-100 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 truncate">{sale.customer}</p>
                  <p className="text-[10px] font-semibold text-slate-500 truncate mt-0.5">{sale.item} • {sale.time}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs font-black text-slate-900">{sale.amount}</p>
                  <span className={cn(
                    "inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9px] font-black",
                    sale.statusCode === 'paid'
                      ? 'bg-emerald-100 text-emerald-700'
                      : sale.statusCode === 'partial'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-rose-100 text-rose-700'
                  )}>
                    {sale.status}
                  </span>
                </div>
              </div>
            )) : (
              <p className="text-center text-xs text-slate-400 py-4 font-bold">{t('dashboard.noRecentSales')}</p>
            )}
          </div>
        </div>

        {/* 6. LOW STOCK ALERTS */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-black text-rose-700">{t('dashboard.lowStockAlertsTitle')}</h3>
            </div>
            <Link href="/inventory/low-stock" className="text-[11px] font-bold text-rose-600 inline-flex items-center gap-0.5">
              {t('dashboard.seeAll')} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-1.5">
            {lowStockAlertList.length > 0 ? lowStockAlertList.map((item, i) => (
              <div key={i} className="rounded-xl bg-rose-50/60 border border-rose-100 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 truncate">{item.name}</span>
                <span className="text-[10px] font-black text-rose-600 bg-white border border-rose-200 px-2 py-0.5 rounded-full flex-shrink-0">
                  {item.stock}
                </span>
              </div>
            )) : (
              <div className="py-3 text-center text-xs text-emerald-600 font-bold bg-emerald-50/60 rounded-xl border border-emerald-100">
                {t('dashboard.noLowStockMobile')}
              </div>
            )}
          </div>
        </div>

        {/* 7. PRODUCT PRICE LIST */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-black text-slate-900">{t('dashboard.productPriceListMobile')}</h3>
            </div>
            <Link href="/inventory" className="text-[11px] font-bold text-amber-700 inline-flex items-center gap-0.5">
              {t('dashboard.stockShortLink')} <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={productPriceSearch}
              onChange={(e) => setProductPriceSearch(e.target.value)}
              placeholder={t('dashboard.searchProductPlaceholder')}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[#faf8f5] border border-slate-200 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5 max-h-72 overflow-y-auto custom-scrollbar">
            {filteredProductPrices.slice(0, 8).map((p) => (
              <div key={p.id} className="rounded-xl bg-[#faf8f5]/90 border border-slate-100 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{p.name}</p>
                  <p className="text-[10px] font-semibold text-slate-400">{t('dashboard.stockColon', { val: p.stockFormatted })}</p>
                </div>
                <span className="text-xs font-black text-amber-700 flex-shrink-0">{p.purchasePriceFormatted}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== DESKTOP DASHBOARD (hidden md:block) ==================== */}
      <div className="hidden md:block space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500 w-full font-bengali">
        
        {/* ==================== STAT CARDS WITH UNIQUE MINI GRAPHS ==================== */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-5">
          {/* CARD 1: CASH BALANCE (Smooth Curved Area Chart) */}
          <StatCard 
            className="col-span-2 sm:col-span-1"
            title={t('dashboard.cashBalanceTitle')} 
            value={formatMoney(totalCashBalance, lang)} 
            icon={Wallet} 
            trend={totalCashBalance < 0 ? t('dashboard.deficitTrend') : t('dashboard.cashTrend')} 
            trendUp={totalCashBalance >= 0} 
            description={totalCashBalance < 0 ? t('dashboard.cashDeficitDesc') : t('dashboard.cashDrawerDesc')}
            bg={totalCashBalance < 0 ? 'bg-gradient-to-br from-rose-500 to-red-600' : 'bg-gradient-to-br from-emerald-500 to-teal-500'}
            iconBg={totalCashBalance < 0 ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}
            badgeBg={totalCashBalance < 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}
            graphType="area"
            strokeColor={totalCashBalance < 0 ? '#ef4444' : '#10b981'}
            gradId="cashGrad"
            graphData={weeklyData.map(d => ({ v: d.sales }))}
            isMaskable={true}
            isRevealed={showCashBalance}
            onToggleReveal={() => setShowCashBalance(prev => !prev)}
            hideBalanceTooltip={t('dashboard.hideBalanceTooltip')}
            showBalanceTooltip={t('dashboard.showBalanceTooltip')}
          />

          {/* CARD 2: BANK BALANCE (Stepped Line Chart) */}
          <StatCard 
            title={t('dashboard.bankBalanceTitle')} 
            value={formatMoney(totalBankBalance, lang)} 
            icon={Landmark} 
            trend={totalBankBalance < 0 ? t('dashboard.deficitTrend') : t('dashboard.bankDepositTrend')} 
            trendUp={totalBankBalance >= 0} 
            description={totalBankBalance < 0 ? t('dashboard.bankNegativeDesc') : t('dashboard.bankDepositDesc')}
            bg={totalBankBalance < 0 ? 'bg-gradient-to-br from-rose-500 to-red-600' : 'bg-gradient-to-br from-blue-600 to-indigo-600'}
            iconBg={totalBankBalance < 0 ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-600'}
            badgeBg={totalBankBalance < 0 ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'}
            graphType="step"
            strokeColor={totalBankBalance < 0 ? '#ef4444' : '#3b82f6'}
            graphData={weeklyData.map(d => ({ v: d.purchases }))}
            isMaskable={true}
            isRevealed={showBankBalance}
            onToggleReveal={() => setShowBankBalance(prev => !prev)}
            hideBalanceTooltip={t('dashboard.hideBalanceTooltip')}
            showBalanceTooltip={t('dashboard.showBalanceTooltip')}
          />

          {/* CARD 3: TOTAL DUES (Pillar Bar Histogram Chart) */}
          <StatCard 
            title={t('dashboard.totalDuesTitle')} 
            value={formatMoney(totalDuesAmount, lang)} 
            icon={Banknote} 
            trend={t('dashboard.customerDuesTrend')} 
            trendUp={false} 
            description={t('dashboard.customerDuesDesc')}
            bg="bg-gradient-to-br from-rose-500 to-pink-600"
            iconBg="bg-rose-100 text-rose-600"
            badgeBg="bg-rose-100 text-rose-700"
            graphType="bar"
            strokeColor="#f43f5e"
            graphData={weeklyData.map(d => ({ v: Math.max(0, d.sales - d.purchases) }))}
          />

          {/* CARD 4 & 5: DYNAMICALLY ADAPT FOR GENERAL VS CONSTRUCTION STORES */}
          {hasConstructionProducts ? (
            <>
              {/* CARD 4: MONTHLY ROD SALES */}
              <StatCard 
                title={t('dashboard.monthlyRodSalesTitle')} 
                value={monthlyRodAndCementSales.rodDisplayMain} 
                subValue={monthlyRodAndCementSales.rodDisplaySub || undefined}
                icon={TrendingUp} 
                trend={t('dashboard.rodSalesTrend')} 
                trendUp={true} 
                description={t('dashboard.monthlyRodDesc')}
                bg="bg-gradient-to-br from-[#8c6b1c] via-[#b88e2d] to-[#d4af37]"
                iconBg="bg-amber-100/90 text-amber-800"
                badgeBg="bg-amber-100 text-amber-800"
                graphType="double-line"
                strokeColor="#b88e2d"
                graphData={weeklyCategoryTrend.map(d => ({ v: d.rodKg, t: d.rodKg * 0.7 }))}
              />

              {/* CARD 5: MONTHLY CEMENT SALES */}
              <StatCard 
                title={t('dashboard.monthlyCementSalesTitle')} 
                value={monthlyRodAndCementSales.cementBagsStr} 
                icon={PackageCheck} 
                trend={t('dashboard.cementSalesTrend')} 
                trendUp={true} 
                description={t('dashboard.monthlyCementDesc')}
                bg="bg-gradient-to-br from-amber-500 via-amber-600 to-yellow-600"
                iconBg="bg-amber-100 text-amber-800"
                badgeBg="bg-amber-100 text-amber-800"
                graphType="segmented-bars"
                graphData={weeklyCategoryTrend.map(d => ({ v: d.cementBags }))}
              />
            </>
          ) : (
            <>
              {/* CARD 4: MONTHLY TOTAL UNITS SOLD */}
              <StatCard 
                title={t('dashboard.monthlySalesQtyTitle')} 
                value={monthlyRodAndCementSales.monthlyTotalUnitsStr} 
                icon={TrendingUp} 
                trend={t('dashboard.totalSalesTrend')} 
                trendUp={true} 
                description={t('dashboard.monthlySalesQtyDesc')}
                bg="bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-700"
                iconBg="bg-indigo-100 text-indigo-700"
                badgeBg="bg-indigo-100 text-indigo-800"
                graphType="double-line"
                strokeColor="#6366f1"
                graphData={weeklyData.map(d => ({ v: d.sales, t: d.purchases }))}
              />

              {/* CARD 5: TOTAL CURRENT INVENTORY UNITS */}
              <StatCard 
                title={t('dashboard.shopTotalStockTitle')} 
                value={t('dashboard.stockUnitsValue', { qty: formatDigits(Math.round(totalStockUnits).toLocaleString('en-IN')) })} 
                icon={PackageCheck} 
                trend={t('dashboard.itemTypesCount', { count: formatDigits(products.length) })} 
                trendUp={true} 
                description={t('dashboard.activeProductsStockDesc')}
                bg="bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700"
                iconBg="bg-emerald-100 text-emerald-800"
                badgeBg="bg-emerald-100 text-emerald-800"
                graphType="segmented-bars"
                graphData={weeklyData.map(d => ({ v: d.purchases }))}
              />
            </>
          )}
        </div>

        {/* ==================== QUICK SHORTCUTS ROW (FULL WIDTH BALANCED 6-COL TILES) ==================== */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-4.5 shadow-sm space-y-3 font-bengali w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#8c6b1c] via-[#b88e2d] to-[#d4af37] text-white flex items-center justify-center font-bold shadow-xs flex-shrink-0">
                <Zap className="w-4 h-4 fill-white/20" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 leading-none">{t('dashboard.quickShortcutsFullTitle')}</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                    {t('dashboard.actionsCountBadge', { count: formatDigits(allShortcuts.length) })}
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-1">{t('dashboard.quickShortcutsSubtitle')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-slate-400 font-medium">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/60">
                <Sparkles className="w-3 h-3 text-[#b88e2d]" /> {t('dashboard.oneClickDirectAccess')}
              </span>
            </div>
          </div>

          {/* Full-width Balanced Grid - 6 columns on lg, 3 on sm, 2 on xs - ZERO empty space */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 w-full">
            {allShortcuts.map((action) => (
              <Link 
                key={action.href} 
                href={action.href}
                className={cn(
                  "group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border bg-gradient-to-b transition-all duration-300 shadow-2xs hover:shadow-md hover:-translate-y-0.5 overflow-hidden",
                  action.accentBg,
                  action.accentBorder
                )}
              >
                {/* Top subtle accent highlight bar */}
                <div className={cn("absolute top-0 left-0 right-0 h-1 transition-all duration-300 opacity-60 group-hover:opacity-100", action.accentLine)} />

                {/* Top Row: Icon + Tag Badge */}
                <div className="flex items-center justify-between gap-1.5 mb-2.5">
                  <div className={cn(
                    "w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-white shadow-xs transition-transform duration-300 group-hover:scale-110 bg-gradient-to-br flex-shrink-0",
                    action.gradient,
                    action.iconShadow
                  )}>
                    <action.icon className="w-4 h-4" />
                  </div>

                  <span className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-slate-600 border border-slate-200/70 shadow-2xs group-hover:border-slate-300 transition-colors">
                    {t(action.tagKey)}
                  </span>
                </div>

                {/* Bottom Content: Title + Subtitle + Micro hover arrow */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className={cn(
                      "text-xs sm:text-[13px] font-black text-slate-900 tracking-tight transition-colors leading-snug truncate",
                      action.accentText
                    )}>
                      {t(action.labelKey)}
                    </h4>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 opacity-0 group-hover:opacity-100 flex-shrink-0" />
                  </div>

                  <p className="text-[9.5px] sm:text-[10px] text-slate-400 group-hover:text-slate-600 font-medium leading-tight truncate">
                    {t(action.subKey)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* ==================== TOP ANALYSIS ROW: WEEKLY CHART + TALL DAILY REPORT ==================== */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          {/* Main Area Chart: Weekly Trends */}
          <div className="col-span-12 lg:col-span-7 bg-white rounded-2xl sm:rounded-[2.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-200/80 font-bengali flex flex-col justify-between">
            <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div>
                <h3 className="font-black text-[#2e2316] text-base">{t('dashboard.weeklyAnalysisTitle')}</h3>
                <p className="text-xs font-semibold text-slate-400">{t('dashboard.weeklyAnalysisSubtitle')}</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-[#c6972c]" />
                  <span className="text-xs font-bold text-slate-600">{t('dashboard.chartSales')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-emerald-600" />
                  <span className="text-xs font-bold text-slate-600">{t('dashboard.chartPurchases')}</span>
                </div>
                <span className="px-3 py-1 bg-[#fbf5e6] text-[#8c6b1c] rounded-lg text-[10px] font-black uppercase tracking-widest border border-[#e6d29f]">{t('dashboard.thisWeekBadge')}</span>
              </div>
            </div>
            <div className="p-4 sm:p-6 flex-1 min-h-[320px] w-full min-w-0">
              {isMounted && (
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                  <AreaChart data={weeklyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c6972c" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#c6972c" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gPurchase" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} className="font-bold" dy={10} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => t('dashboard.yAxisK', { val: formatDigits((v / 1000).toFixed(0)) })} dx={-8} />
                    <Tooltip contentStyle={{ borderRadius: '14px', border: '1px solid #e8dfd0', boxShadow: '0 20px 40px -10px rgba(184,142,45,0.15)', fontSize: '12px', fontWeight: 700, padding: '10px 16px' }} itemStyle={{ color: '#2e2316' }} />
                    <Area type="monotone" dataKey="sales" name={t('dashboard.chartSales')} stroke="#c6972c" strokeWidth={3} fillOpacity={1} fill="url(#gSales)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: '#c6972c' }} />
                    <Area type="monotone" dataKey="purchases" name={t('dashboard.chartPurchases')} stroke="#059669" strokeWidth={3} fillOpacity={1} fill="url(#gPurchase)" dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: '#059669' }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Daily Report: Tall Card Beside Weekly Chart */}
          <div className="col-span-12 lg:col-span-5 bg-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-200/80 flex flex-col justify-between font-bengali">
            {/* Header Banner (Light & Premium) */}
            <div className="bg-gradient-to-r from-slate-50 via-white to-amber-50/40 p-4 sm:p-4.5 flex items-center justify-between gap-2 border-b border-slate-200/80">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="bg-amber-500 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full shadow-xs">
                    {shopName}
                  </span>
                  {shopSettings.address && (
                    <span className="bg-sky-50 text-sky-700 text-[10px] font-bold border border-sky-200 px-2 py-0.5 rounded-full">
                      {shopSettings.address}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-1.5">
                    <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shadow-2xs">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                    <span>{t('dashboard.dailyReportTitle')}</span>
                  </h3>
                  <span className="text-[10px] sm:text-[10.5px] text-amber-900 font-bold bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md">
                    {dailyReportData.dateFormatted}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleCopyDailyReport}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] px-2.5 py-1.5 rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                  title={t('dashboard.copyTooltip')}
                >
                  {copiedReport ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedReport ? t('dashboard.copiedShort') : t('dashboard.copyShort')}</span>
                </button>

                <button
                  onClick={() => setShowTextPreview(!showTextPreview)}
                  className="bg-white hover:bg-slate-100 text-slate-700 font-bold text-[10px] px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-2xs transition-all cursor-pointer"
                  title={t('dashboard.previewTooltip')}
                >
                  {showTextPreview ? t('dashboard.hideBtn') : t('dashboard.previewBtn')}
                </button>

                <Link
                  href="/reports?tab=daily_sales"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] px-2.5 py-1.5 rounded-xl shadow-xs transition-all flex items-center gap-1"
                  title={t('dashboard.fullReportTooltip')}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Collapsible Raw Text Preview (Light & Clean) */}
            {showTextPreview && (
              <div className="bg-slate-50 text-slate-800 p-3 border-b border-slate-200 font-mono text-[10.5px] whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                <div className="flex justify-between items-center text-slate-500 border-b border-slate-200 pb-1.5 mb-1.5 font-bengali text-[10px]">
                  <span className="font-bold text-slate-700">{t('dashboard.whatsappFormatLabel')}</span>
                  <button
                    onClick={handleCopyDailyReport}
                    className="text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> {t('dashboard.copyShort')}
                  </button>
                </div>
                {dailyReportData.fullDailyReportText}
              </div>
            )}

            {/* Tall Vertical Body: Cash & Cheque on Top, Cement & Rod Below */}
            <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
              {/* 0. Cash & Cheque Collection Summary */}
              <div className="grid grid-cols-2 gap-2">
                <div 
                  onClick={() => setShowCashBalance(prev => !prev)}
                  className="bg-gradient-to-br from-emerald-50/80 to-teal-50/50 border border-emerald-200/90 hover:border-emerald-400 rounded-2xl p-2.5 flex items-center justify-between shadow-2xs cursor-pointer select-none transition-all group"
                  title={showCashBalance ? t('dashboard.hideCashTooltip') : t('dashboard.showCashTooltip')}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-[9.5px] font-bold text-emerald-800 leading-none">{t('dashboard.cashBalanceItem')}</p>
                      {showCashBalance ? (
                        <EyeOff className="w-2.5 h-2.5 text-emerald-600 opacity-60 group-hover:opacity-100" />
                      ) : (
                        <Eye className="w-2.5 h-2.5 text-emerald-600 opacity-60 group-hover:opacity-100" />
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-black text-emerald-700 mt-1">
                      {showCashBalance ? (
                        dailyReportData.totalCashBalance !== 0 ? `${formatDigits(Math.round(dailyReportData.totalCashBalance).toLocaleString('en-IN'))} ৳` : `${formatDigits('00')} ৳`
                      ) : (
                        <span className="font-mono text-emerald-700/80 tracking-wider text-xs font-black">•••• ৳</span>
                      )}
                    </p>
                  </div>
                  <div className="w-7 h-7 rounded-lg bg-emerald-100/90 text-emerald-700 flex items-center justify-center shrink-0">
                    <Wallet className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="bg-gradient-to-br from-indigo-50/80 to-amber-50/50 border border-indigo-200/90 rounded-2xl p-2.5 flex items-center justify-between shadow-2xs">
                  <div>
                    <p className="text-[9.5px] font-bold text-indigo-800 leading-none">{t('dashboard.chequeCollectionItem')}</p>
                    <p className="text-xs sm:text-sm font-black text-indigo-700 mt-1">
                      {dailyReportData.dayChequeAmount > 0 ? `${formatDigits(dailyReportData.dayChequeAmount.toLocaleString('en-IN'))} ৳/` : `${formatDigits('0')}/`}
                    </p>
                  </div>
                  <div className="w-7 h-7 rounded-lg bg-indigo-100/90 text-indigo-700 flex items-center justify-center shrink-0">
                    <Receipt className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {hasConstructionProducts ? (
                <>
                  {/* 1. Cement Closing */}
                  <div className="bg-gradient-to-br from-blue-50/60 via-white to-sky-50/40 border border-blue-200/80 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-blue-200/60 pb-1.5">
                      <span className="font-black text-blue-950 text-xs flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        {t('dashboard.cementClosingTitle')}
                      </span>
                      <span className="text-[9px] font-black bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md">
                        {t('dashboard.bagCalculationBadge')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                      <div className="bg-white border border-blue-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelSale')}</p>
                        <p className="text-xs sm:text-sm font-black text-blue-700 mt-1">
                          {dailyReportData.formatQtyOrZero(dailyReportData.cementSoldBags)}
                        </p>
                      </div>
                      <div className="bg-white border border-emerald-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelReceipt')}</p>
                        <p className="text-xs sm:text-sm font-black text-emerald-700 mt-1">
                          {dailyReportData.formatQtyOrZero(dailyReportData.cementBoughtBags)}
                        </p>
                      </div>
                      <div className="bg-white border border-amber-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelDirect')}</p>
                        <p className="text-xs sm:text-sm font-black text-amber-700 mt-1">
                          {dailyReportData.formatQtyOrZero(dailyReportData.cementDirectBags)}
                        </p>
                      </div>
                      <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-indigo-900 leading-none">{t('dashboard.labelStock')}</p>
                        <p className="text-xs sm:text-sm font-black text-indigo-700 mt-1">
                          {dailyReportData.formatQtyOrZero(dailyReportData.totalCementStockBags)}
                        </p>
                      </div>
                    </div>

                    {dailyReportData.realCementList.length > 0 && (
                      <div className="bg-white/80 border border-blue-100 rounded-xl p-2 space-y-1 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500">{t('dashboard.brandWiseStockLabel')}</p>
                        <div className="flex flex-wrap gap-1">
                          {dailyReportData.realCementList.map((b, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1 text-[9px] font-bold bg-blue-50 text-blue-900 border border-blue-200/80 px-1.5 py-0.5 rounded-md">
                              <span>{b.name}:</span>
                              <span className="font-black text-blue-700">{dailyReportData.formatQtyOrZero(b.stock)} {t('dashboard.bagUnit')}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Rod Closing */}
                  <div className="bg-gradient-to-br from-orange-50/60 via-white to-amber-50/40 border border-orange-200/80 rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-orange-200/60 pb-1.5">
                      <span className="font-black text-orange-950 text-xs flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-orange-600" />
                        {t('dashboard.rodRingClosingTitle')}
                      </span>
                      <span className="text-[9px] font-black bg-orange-100 text-orange-800 px-2 py-0.5 rounded-md">
                        {t('dashboard.kgCalculationBadge')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                      <div className="bg-white border border-orange-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelSale')}</p>
                        <p className="text-xs sm:text-sm font-black text-orange-700 mt-1">
                          {dailyReportData.formatRodVal(dailyReportData.rodSoldKg)}
                        </p>
                      </div>
                      <div className="bg-white border border-emerald-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelReceipt')}</p>
                        <p className="text-xs sm:text-sm font-black text-emerald-700 mt-1">
                          {dailyReportData.formatRodVal(dailyReportData.rodBoughtKg, true)}
                        </p>
                      </div>
                      <div className="bg-white border border-amber-100 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-slate-500 leading-none">{t('dashboard.labelDirect')}</p>
                        <p className="text-xs sm:text-sm font-black text-amber-700 mt-1">
                          {dailyReportData.formatRodVal(dailyReportData.rodDirectKg, true)}
                        </p>
                      </div>
                      <div className="bg-amber-50/80 border border-amber-300 rounded-xl p-1.5 shadow-2xs">
                        <p className="text-[8.5px] font-bold text-amber-900 leading-none">{t('dashboard.labelStock')}</p>
                        <p className="text-xs sm:text-sm font-black text-amber-800 mt-1">
                          {dailyReportData.formatRodVal(dailyReportData.totalRodStockKg, true)}
                        </p>
                      </div>
                    </div>

                    <div className="bg-white/80 border border-orange-100 rounded-xl p-2 flex items-center justify-between text-xs shadow-2xs">
                      <span className="text-[9.5px] font-bold text-slate-600">{t('dashboard.totalRodRingStockLabel')}</span>
                      <span className="font-black text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md text-[10px]">
                        {dailyReportData.formatRodVal(dailyReportData.totalRodStockKg, true)}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                /* Universal Products Stock & Daily Summary */
                <div className="bg-gradient-to-br from-indigo-50/60 via-white to-blue-50/40 border border-indigo-200/80 rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-indigo-200/60 pb-1.5">
                    <span className="font-black text-indigo-950 text-xs flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-indigo-600" />
                      {t('dashboard.shopStockSummaryTitle')}
                    </span>
                    <span className="text-[9px] font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md">
                      {t('dashboard.liveStockBadge')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-white border border-indigo-100 rounded-xl p-2 shadow-2xs">
                      <p className="text-[9.5px] font-bold text-slate-500 leading-none">{t('dashboard.productTypesTitle')}</p>
                      <p className="text-sm sm:text-base font-black text-indigo-700 mt-1">
                        {t('dashboard.countTi', { count: formatDigits(products.length) })}
                      </p>
                    </div>
                    <div className="bg-white border border-emerald-100 rounded-xl p-2 shadow-2xs">
                      <p className="text-[9.5px] font-bold text-slate-500 leading-none">{t('dashboard.totalStockQtyLabel')}</p>
                      <p className="text-sm sm:text-base font-black text-emerald-700 mt-1">
                        {t('dashboard.stockUnitsValue', { qty: formatDigits(Math.round(totalStockUnits).toLocaleString('en-IN')) })}
                      </p>
                    </div>
                  </div>

                  {products.length > 0 && (
                    <div className="bg-white/80 border border-indigo-100 rounded-xl p-2 space-y-1 shadow-2xs">
                      <p className="text-[8.5px] font-bold text-slate-500">{t('dashboard.topStockProductsLabel')}</p>
                      <div className="flex flex-wrap gap-1">
                        {products.slice(0, 5).map((p, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1 text-[9px] font-bold bg-indigo-50 text-indigo-900 border border-indigo-200/80 px-1.5 py-0.5 rounded-md">
                            <span>{p.name}:</span>
                            <span className="font-black text-indigo-700">{formatDigits(p.stock || 0)} {p.unit ? td(p.unit) : t('dashboard.unitFallback')}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ==================== MIDDLE ROW: RECENT SALES + CURRENT STOCK ==================== */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          {/* Recent Sales Table */}
          <div className="col-span-12 lg:col-span-7 bg-white rounded-2xl sm:rounded-[2.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-200/80 font-bengali flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between p-4 sm:p-6 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#b88e2d] to-[#d4af37] flex items-center justify-center shadow-md shadow-[#b88e2d]/20">
                    <History className="w-4 h-4 text-white" />
                  </div>
                  <h3 className="font-black text-[#2e2316] text-base">{t('dashboard.recentSalesTitle')}</h3>
                </div>
                <Link href="/orders" className="flex items-center gap-1 text-xs text-[#9a741c] font-black uppercase tracking-widest hover:text-[#7c5d14] transition-colors font-bengali">
                  {t('dashboard.seeAll')} <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentSalesList.length > 0 ? (
                  recentSalesList.map((sale, i) => (
                    <div key={i} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/80 transition-colors group font-bengali">
                      <div className={cn(
                        "w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 text-white shadow-md transition-transform group-hover:scale-105",
                        i === 0 ? 'bg-orange-500 shadow-orange-200' :
                        i === 1 ? 'bg-indigo-600 shadow-indigo-200' :
                        i === 2 ? 'bg-rose-500 shadow-rose-200' :
                        i === 3 ? 'bg-emerald-500 shadow-emerald-200' :
                        'bg-blue-600 shadow-blue-200'
                      )}>
                        <User className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{sale.customer}</p>
                        <p className="text-[11px] text-slate-500 font-semibold truncate mt-0.5">{sale.item} · {sale.time}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-base font-black text-slate-800">{sale.amount}</p>
                        <span className={cn(
                          "inline-flex text-[10px] font-black px-2.5 py-0.5 rounded-full mt-1",
                          sale.statusCode === 'paid' ? 'bg-emerald-100 text-emerald-700' :
                          sale.statusCode === 'partial' ? 'bg-amber-100 text-amber-700' :
                          'bg-rose-100 text-rose-700'
                        )}>{sale.status}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400 font-medium">
                    {t('dashboard.noRecentSalesDesktop')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Product Purchase Price List (from Stock/Inventory Page) */}
          <div className="col-span-12 lg:col-span-5 bg-white rounded-2xl sm:rounded-[2.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-200/80 flex flex-col font-bengali">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-md shadow-blue-600/20 text-white flex-shrink-0">
                  <Tag className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-black text-slate-800 text-sm">{t('dashboard.productBuyPriceListTitle')}</h3>
                    <span className="text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded-full">
                      {t('dashboard.productsCountBadge', { count: formatDigits(productPriceList.length) })}
                    </span>
                  </div>
                  <p className="text-[10px] font-bold text-slate-400">{t('dashboard.productBuyPriceSubtitle')}</p>
                </div>
              </div>
              <Link href="/inventory" className="text-[11px] font-bold text-blue-600 hover:underline flex-shrink-0">
                {t('dashboard.inventoryLink')}
              </Link>
            </div>

            {/* Quick Search inside Product Prices */}
            {productPriceList.length > 3 && (
              <div className="px-5 pt-3 pb-1 border-b border-slate-50">
                <div className="relative">
                  <input
                    type="text"
                    value={productPriceSearch}
                    onChange={(e) => setProductPriceSearch(e.target.value)}
                    placeholder={t('dashboard.searchBuyPricePlaceholder')}
                    className="w-full text-xs font-medium pl-8 pr-7 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 focus:bg-white focus:outline-none focus:ring-1.5 focus:ring-blue-500 text-slate-800 transition-all placeholder:text-slate-400"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  {productPriceSearch && (
                    <button 
                      onClick={() => setProductPriceSearch('')} 
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs w-4 h-4 flex items-center justify-center"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="p-4 flex-1 space-y-2.5 overflow-y-auto max-h-[380px]">
              {filteredProductPrices.length > 0 ? (
                filteredProductPrices.map((item) => (
                  <div 
                    key={item.id} 
                    className="p-3 rounded-2xl bg-slate-50/70 hover:bg-blue-50/40 border border-slate-200/70 hover:border-blue-200 transition-all duration-200 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-slate-800 text-xs truncate max-w-[210px]">{item.name}</span>
                        {item.brand && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                            {item.brand}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500 font-medium flex-wrap">
                        <span>{t('dashboard.stockLabelColon')} <strong className="text-slate-700 font-bold">{item.stockFormatted}</strong></span>
                        {item.totalStockVal > 0 && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span>{t('dashboard.totalValueLabelColon')} <strong className="text-slate-700 font-bold">{formatMoney(item.totalStockVal, lang)}</strong></span>
                          </>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right flex-shrink-0">
                      <div className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-xl bg-blue-50 text-blue-900 border border-blue-200/80 shadow-2xs">
                        <span className="text-[10px] text-blue-600 font-bold">{t('dashboard.buyPriceLabelColon')}</span>
                        <span className="text-sm font-black text-blue-800">{item.purchasePriceFormatted}</span>
                        {item.purchasePrice > 0 && (
                          <span className="text-[9.5px] text-blue-600 font-bold">/{td(item.unit)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-slate-400 font-medium">
                  {productPriceSearch ? t('dashboard.noMatchingPrice') : t('dashboard.noProductsAddedHint')}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ==================== LOWER ROW: FINANCIAL SUMMARY + STOCK ALERTS ==================== */}
        <div className="grid grid-cols-12 gap-6">
          {/* Monthly Financial Donut Chart Widget (Gol Chart) */}
          <div className="col-span-12 lg:col-span-6 bg-white rounded-2xl sm:rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-200/80 p-4 sm:p-6 flex flex-col justify-between font-bengali">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#b88e2d] to-[#d4af37] text-white flex items-center justify-center shadow-md shadow-[#b88e2d]/20">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-[#2e2316] text-sm">{t('dashboard.monthlySummaryTitle')}</h3>
                  <p className="text-[10px] font-bold text-slate-400">{t('dashboard.monthlySummarySubtitle')}</p>
                </div>
              </div>
              <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3" /> +{formatDigits(profitMarginPercent)}%
              </span>
            </div>

            <div className="flex flex-col items-center py-2 space-y-4">
              {/* Circular Donut Chart */}
              <div className="relative w-44 h-44 flex items-center justify-center min-w-0">
                {isMounted && (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <PieChart>
                      <Pie
                        data={financialPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={72}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                      >
                        {financialPieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-[10px] font-bold text-slate-400">{t('dashboard.pieNetProfit')}</span>
                  <span className="text-sm font-black text-slate-800 mt-0.5">{formatMoney(netProfitVal, lang)}</span>
                  <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md mt-0.5 border border-emerald-100">
                    {t('dashboard.marginLabel', { percent: formatDigits(profitMarginPercent) })}
                  </span>
                </div>
              </div>

              {/* Donut Chart Legend & Breakdown */}
              <div className="w-full space-y-2.5">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-orange-50/70 border border-orange-100">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                    <span className="text-xs font-bold text-slate-700">{t('dashboard.pieTotalSales')}</span>
                  </div>
                  <span className="text-xs font-black text-orange-700">{formatMoney(totalMonthlySalesVal, lang)}</span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                    <span className="text-xs font-bold text-slate-700">{t('dashboard.pieTotalPurchases')}</span>
                  </div>
                  <span className="text-xs font-black text-indigo-700">{formatMoney(totalMonthlyPurchasesVal, lang)}</span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs font-bold text-slate-700">{t('dashboard.pieNetProfit')}</span>
                  </div>
                  <span className="text-xs font-black text-emerald-700">{formatMoney(netProfitVal, lang)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stock Alert Card */}
          <div className="col-span-12 lg:col-span-6 bg-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-200/80 overflow-hidden font-bengali">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500 flex items-center justify-center shadow-md shadow-rose-500/20">
                  <TrendingDown className="w-4 h-4 text-white" />
                </div>
                <p className="text-sm text-slate-800 font-black">{t('dashboard.stockAlertTitle')}</p>
              </div>
              <span className="text-[10px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">{t('dashboard.urgentBadge')}</span>
            </div>
            <div className="p-4 space-y-2">
              {lowStockAlertList.length > 0 ? (
                lowStockAlertList.map((item, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2.5 bg-rose-50/60 hover:bg-rose-50 transition-colors rounded-xl border border-rose-100">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      <p className="text-sm font-bold text-slate-800">{item.name}</p>
                    </div>
                    <span className="text-[11px] text-rose-600 font-black bg-white px-2.5 py-1 rounded-lg shadow-xs border border-rose-200">{item.stock}</span>
                  </div>
                ))
              ) : (
                <div className="py-4 text-center text-xs text-emerald-600 font-bold bg-emerald-50/60 rounded-xl border border-emerald-100">
                  {t('dashboard.noLowStockDesktop')}
                </div>
              )}
              <Link href="/inventory" className="flex items-center justify-center gap-1 text-xs text-indigo-600 font-black hover:text-indigo-800 pt-1.5 transition-colors">
                {t('dashboard.seeAllProducts')} <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

      </div>
    </Shell>
  );
}

function StatCard({ 
  title, 
  value, 
  subValue,
  icon: Icon, 
  trend, 
  trendUp, 
  description, 
  bg, 
  iconBg, 
  badgeBg,
  graphType,
  graphData,
  strokeColor,
  gradId,
  isMaskable,
  isRevealed,
  onToggleReveal,
  className
}: any) {
  const isMounted = useIsMounted();
  const { t } = useLanguage();

  return (
    <div className={cn("relative overflow-hidden rounded-2xl sm:rounded-[2.5rem] bg-white shadow-lg sm:shadow-xl shadow-slate-200/50 border border-slate-200/80 group hover:-translate-y-1 transition-all duration-300 font-bengali flex flex-col justify-between", className)}>
      {/* Accent gradient strip */}
      <div className={cn("absolute top-0 left-0 right-0 h-1.5", bg)} />
      
      <div className="relative p-3.5 sm:p-5 pb-2">
        <div className="flex justify-between items-start mb-2 sm:mb-3 gap-1.5">
          <p className="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">{title}</p>
          <div className={cn("w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-md flex-shrink-0", iconBg)}>
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-h-[28px] sm:min-h-[32px]">
          {isMaskable ? (
            <div 
              onClick={onToggleReveal}
              className="flex items-center gap-1.5 sm:gap-2 cursor-pointer select-none group/val"
              title={isRevealed ? t('dashboard.hideBalanceTooltip') : t('dashboard.showBalanceTooltip')}
            >
              <h3 className={cn(
                "text-lg sm:text-2xl font-black tracking-tight leading-none transition-colors",
                isRevealed ? "text-slate-900" : "text-slate-400 font-mono tracking-wider"
              )}>
                {isRevealed ? <AnimatedStatValue value={value} /> : "৳ ••••••"}
              </h3>
              <span className="text-slate-400 group-hover/val:text-slate-700 transition-colors">
                {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </span>
            </div>
          ) : (
            <h3 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight leading-none">
              <AnimatedStatValue value={value} />
            </h3>
          )}
          {subValue && (
            <span className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md">
              <AnimatedStatValue value={subValue} />
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-2.5">
          <span className={cn(
            "flex items-center gap-0.5 text-[10px] font-black px-2 py-0.5 rounded-lg",
            badgeBg
          )}>
            {trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {trend}
          </span>
          <span className="text-[10px] font-semibold text-slate-400 truncate">{description}</span>
        </div>
      </div>

      {/* Unique Mini Graph Area at the Bottom */}
      <div className="h-14 w-full mt-2 overflow-hidden relative min-w-0">
        {isMounted && graphType === 'area' && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <AreaChart data={graphData} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradId || 'areaGrad'} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.4}/>
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={strokeColor} strokeWidth={2.5} fillOpacity={1} fill={`url(#${gradId || 'areaGrad'})`} />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {isMounted && graphType === 'step' && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <LineChart data={graphData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <Line type="stepAfter" dataKey="v" stroke={strokeColor} strokeWidth={2.5} dot={{ r: 2.5, fill: strokeColor }} />
            </LineChart>
          </ResponsiveContainer>
        )}

        {isMounted && graphType === 'bar' && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <BarChart data={graphData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <Bar dataKey="v" fill={strokeColor} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}

        {isMounted && graphType === 'double-line' && (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <LineChart data={graphData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <Line type="monotone" dataKey="v" stroke={strokeColor} strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="t" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}

        {graphType === 'segmented-bars' && (
          <div className="flex items-end justify-between px-5 h-full pb-2 gap-1.5">
            {graphData.map((d: any, idx: number) => {
              const maxVal = Math.max(...graphData.map((x: any) => Number(x.v) || 0), 10);
              const heightPercent = Math.min(100, Math.max(20, Math.round(((Number(d.v) || 0) / maxVal) * 100)));
              return (
                <div key={idx} className="flex-1 bg-amber-100/60 rounded-md h-full flex items-end overflow-hidden p-0.5">
                  <div 
                    className="w-full rounded-xs transition-all duration-500 bg-amber-500 hover:bg-amber-600" 
                    style={{ height: `${heightPercent}%` }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
