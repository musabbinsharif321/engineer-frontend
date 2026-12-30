'use client';

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { api, ShopSettingsData } from '@/lib/api';
import { useShopSettings } from '@/lib/shopSettingsContext';
import {
  BarChart3, Users, Landmark, FileText, ShoppingCart, 
  TrendingUp, RefreshCcw, Calendar, Search, 
  Wallet, Truck, PieChart, Printer, Scale,
  Plus, Percent, ArrowRight, ArrowLeft, Clock,
  CheckCircle2, ShoppingBag, Layers, DollarSign,
  Filter, ArrowUpDown, ChevronDown, Check,
  Building, AlertCircle, Eye, EyeOff, Package,
  TrendingDown, FileSpreadsheet, ArrowUpRight,
  ArrowDownRight, ShieldCheck, Download
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  format, isToday, isYesterday, isSameWeek, isSameMonth, isSameYear,
  startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  startOfYear, endOfYear, subDays, subMonths
} from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { printElement } from '@/lib/printUtils';
import { formatDigits } from '@/lib/bengaliUtils';
import { useLanguage } from '@/lib/languageContext';
import { translate, type AppLanguage } from '@/lib/i18n';

interface ReportOrderItem {
  productId?: string;
  name: string;
  price: number;
  quantity: number;
  unit: string;
  total: number;
  buyPrice?: number;
}

interface ReportOrder {
  id: string;
  invoiceNo?: string;
  customerName?: string;
  customerPhone?: string;
  customerId?: string;
  totalAmount: number;
  goodsNetRevenue?: number;
  paidAmount: number;
  dueAmount: number;
  profit?: number;
  costAmount?: number;
  paymentMethod?: string;
  items: ReportOrderItem[];
  createdAt: any;
  notes?: string;
}

interface ReportPurchase {
  id: string;
  invoiceNo?: string;
  supplierName?: string;
  supplierPhone?: string;
  supplierId?: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod?: string;
  items: ReportOrderItem[];
  createdAt: any;
}

interface ReportExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  paymentMethod?: string;
  isIncludedInLandedCost?: boolean;
  synthType?: 'ship' | 'labor';
  synthInvNo?: string;
}

interface ReportCapitalEntry {
  id: string;
  ownerName: string;
  category: string;
  amount: number;
  date: string;
  paymentMethod: string;
  bankName?: string;
  note?: string;
}

interface ReportProduct {
  id: string;
  name: string;
  sku?: string;
  category: string;
  brand?: string;
  stock: number;
  unit: string;
  buyPrice: number;
  sellPrice: number;
}

interface ReportParty {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  businessName?: string;
  totalDue: number;
  advanceBalance: number;
}

interface ReportBank {
  id: string;
  name: string;
  accNo: string;
  branch?: string;
  balance: number;
}

type DatePreset = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';

function MasterReportsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { shopName } = useShopSettings();
  const { lang, t, td } = useLanguage();
  const rawTab = searchParams ? searchParams.get('tab') : null;

  const fmtDig = useCallback((val: string | number | undefined | null): string => formatDigits(val, lang), [lang]);
  const fmtNum = useCallback((amount: number | undefined | null): string => {
    if (amount === undefined || amount === null || isNaN(amount)) return formatDigits('0', lang);
    return formatDigits(Math.round(amount).toLocaleString('en-IN'), lang);
  }, [lang]);
  const fmtDec = useCallback((amount: number | undefined | null, decimals: number = 2): string => {
    if (amount === undefined || amount === null || isNaN(amount)) return formatDigits('0', lang);
    const val = Number(amount);
    const formatted = val % 1 === 0 ? val.toLocaleString('en-IN') : val.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: decimals });
    return formatDigits(formatted, lang);
  }, [lang]);
  const fmtDate = useCallback((dateVal: Date | string | undefined | null, pattern: string = 'dd MMMM yyyy'): string => {
    if (!dateVal) return '—';
    try {
      const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
      if (isNaN(d.getTime())) return String(dateVal);
      const raw = format(d, pattern, { locale: lang === 'en' ? enUS : bn });
      return formatDigits(raw, lang);
    } catch {
      return '—';
    }
  }, [lang]);
  const fmtTime = useCallback((dateVal: Date | string | undefined | null): string => {
    if (!dateVal) return '';
    try {
      const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
      if (isNaN(d.getTime())) return '';
      const raw = format(d, 'hh:mm a', { locale: lang === 'en' ? enUS : bn })
        .replace('AM', translate(lang, 'reports.amLabel'))
        .replace('PM', translate(lang, 'reports.pmLabel'));
      return formatDigits(raw, lang);
    } catch {
      return '';
    }
  }, [lang]);
  const getExpenseTitle = (e: ReportExpense) => {
    if (e.synthType === 'ship') return t('reports.synthShipTitle', { invNo: e.synthInvNo || '' });
    if (e.synthType === 'labor') return t('reports.synthLaborTitle', { invNo: e.synthInvNo || '' });
    return e.title;
  };

  // Resolve aliases to canonical tabs
  const resolveTab = (t: string | null): string => {
    if (!t || t === 'hub') return 'hub';
    if (t === 'sales' || t === 'daily_sales') return 'sales';
    if (t === 'purchases' || t === 'trade_register') return 'purchases';
    if (t === 'profit_loss' || t === 'income_statement' || t === 'balance_sheet') return 'profit_loss';
    if (t === 'stock' || t === 'stock_sheet' || t === 'inventory') return 'stock';
    if (t === 'dues' || t === 'due_customers') return 'dues';
    if (t === 'daily_closing' || t === 'daily_topsheet' || t === 'bank_list') return 'daily_closing';
    return 'hub';
  };

  const [activeTab, setActiveTab] = useState<string>(resolveTab(rawTab));

  useEffect(() => {
    setActiveTab(resolveTab(rawTab));
  }, [rawTab]);

  const handleTabChange = (newTab: string) => {
    setActiveTab(newTab);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', newTab);
    router.replace(`/reports?${params.toString()}`);
  };

  // Live Data States
  const [orders, setOrders] = useState<ReportOrder[]>([]);
  const [saleReturns, setSaleReturns] = useState<ReportOrder[]>([]);
  const [purchases, setPurchases] = useState<ReportPurchase[]>([]);
  const [expenses, setExpenses] = useState<ReportExpense[]>([]);
  const [capitals, setCapitals] = useState<ReportCapitalEntry[]>([]);
  const [products, setProducts] = useState<ReportProduct[]>([]);
  const [customers, setCustomers] = useState<ReportParty[]>([]);
  const [suppliers, setSuppliers] = useState<ReportParty[]>([]);
  const [banks, setBanks] = useState<ReportBank[]>([]);
  const [totalCash, setTotalCash] = useState<number>(0);
  const [settings, setSettings] = useState<ShopSettingsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Date Filtering States
  const [datePreset, setDatePreset] = useState<DatePreset>('this_month');
  const [startDate, setStartDate] = useState<string>(() => format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState<string>(() => format(endOfDay(new Date()), 'yyyy-MM-dd'));
  const [closingDate, setClosingDate] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));

  // Sub-tab / Search States
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [stockCategoryFilter, setStockCategoryFilter] = useState<string>('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [purchaseSubTab, setPurchaseSubTab] = useState<'purchases' | 'expenses' | 'expense_summary'>('purchases');
  const [duesSubTab, setDuesSubTab] = useState<'customers' | 'suppliers'>('customers');

  // Bank Modal states
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankName, setBankName] = useState('');
  const [bankAccNo, setBankAccNo] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankBalance, setBankBalance] = useState<number>(0);
  const [isSubmittingBank, setIsSubmittingBank] = useState(false);

  // Fetch all core system data
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [txList, partyList, prodList, expList, bankList, cashRes, setRes] = await Promise.all([
        api.transactions.list({ include_historical: true }).catch(() => []),
        api.parties.list().catch(() => []),
        api.inventory.list().catch(() => []),
        api.expenses.list().catch(() => []),
        api.banks.list().catch(() => []),
        api.dashboard.getStats().catch(() => ({ totalCash: 0 })),
        api.settings.get().catch(() => null)
      ]);

      const safeTx = Array.isArray(txList) ? txList : [];
      const safeParties = Array.isArray(partyList) ? partyList : [];
      const safeProds = Array.isArray(prodList) ? prodList : [];
      const safeExp = Array.isArray(expList) ? expList : [];
      const safeBanks = Array.isArray(bankList) ? bankList : [];

      if (setRes) setSettings(setRes);
      setTotalCash(Number(cashRes?.totalCash || 0));

      // 1. Map Products with lookup
      const prodCostMap = new Map<string, number>();
      const mappedProds: ReportProduct[] = safeProds.map((p: any) => {
        const buyPrice = Number(p.purchase_price || 0);
        const sellPrice = Number(p.sell_price || 0);
        prodCostMap.set(String(p.id), buyPrice);
        prodCostMap.set((p.name || '').trim().toLowerCase(), buyPrice);
        return {
          id: String(p.id),
          name: p.name,
          sku: p.sku || '',
          category: p.category_name || 'সাধারণ',
          brand: p.brand || '',
          stock: Number(p.stock || 0),
          unit: p.unit || 'পিস',
          buyPrice,
          sellPrice
        };
      });
      setProducts(mappedProds);

      // 2. Map Sales Orders
      const salesOrders: ReportOrder[] = safeTx
        .filter((t: any) =>
          t.transaction_type === 'sale' &&
          !['pending', 'draft', 'cancelled', 'rejected'].includes((t.status || '').toLowerCase()) &&
          !(t.notes || '').includes('isHistoricalLedger')
        )
        .map((t: any) => {
          const items: ReportOrderItem[] = (t.items || []).map((i: any) => {
            let buyPrice = Number(i.buy_price || 0);
            if (!buyPrice) {
              const pId = String(i.product || i.product_id || '');
              buyPrice = prodCostMap.get(pId) || prodCostMap.get((i.product_name || '').trim().toLowerCase()) || 0;
            }
            return {
              productId: String(i.product || i.product_id || ''),
              name: i.product_name,
              price: Number(i.price || 0),
              quantity: Number(i.quantity || 0),
              unit: i.unit || 'পিস',
              total: Number(i.total || (Number(i.price || 0) * Number(i.quantity || 0))),
              buyPrice
            };
          });

          // Calculate cost, goods net revenue (excluding pass-through customer shipping/labor) & profit
          const totalCost = items.reduce((sum, item) => sum + ((item.buyPrice || 0) * item.quantity), 0);
          const totalAmt = Number(t.total_amount || 0);
          const subAmt = Number(t.subtotal || 0);
          const discAmt = Number(t.discount || 0);
          const goodsNetRevenue = subAmt > 0 ? Math.max(0, subAmt - discAmt) : totalAmt;
          const computedProfit = t.profit !== undefined && t.profit !== null
            ? Number(t.profit)
            : Math.round((goodsNetRevenue - totalCost) * 100) / 100;

          return {
            id: String(t.id || t.invoice_no),
            invoiceNo: t.invoice_no || String(t.id || ''),
            customerName: t.party_name || '',
            customerPhone: t.party_phone || '',
            customerId: String(t.party || ''),
            totalAmount: totalAmt,
            goodsNetRevenue,
            paidAmount: Number(t.paid_amount || 0),
            dueAmount: Number(t.due_amount || 0),
            costAmount: totalCost,
            profit: computedProfit,
            paymentMethod: t.payment_method || 'cash',
            items,
            createdAt: t.created_at,
            notes: t.notes || ''
          };
        });
      setOrders(salesOrders);

      // 2b. Map Sale Returns (so returned sales revenue & COGS are deducted in P&L)
      const mappedSaleReturns: ReportOrder[] = safeTx
        .filter((t: any) =>
          t.transaction_type === 'sale_return' &&
          !['pending', 'draft', 'cancelled', 'rejected'].includes((t.status || '').toLowerCase()) &&
          !(t.notes || '').includes('isHistoricalLedger')
        )
        .map((t: any) => {
          const items: ReportOrderItem[] = (t.items || []).map((i: any) => {
            let buyPrice = Number(i.buy_price || 0);
            if (!buyPrice) {
              const pId = String(i.product || i.product_id || '');
              buyPrice = prodCostMap.get(pId) || prodCostMap.get((i.product_name || '').trim().toLowerCase()) || 0;
            }
            return {
              productId: String(i.product || i.product_id || ''),
              name: i.product_name,
              price: Number(i.price || 0),
              quantity: Number(i.quantity || 0),
              unit: i.unit || 'পিস',
              total: Number(i.total || (Number(i.price || 0) * Number(i.quantity || 0))),
              buyPrice
            };
          });
          const totalCost = items.reduce((sum, item) => sum + ((item.buyPrice || 0) * item.quantity), 0);
          const totalAmt = Number(t.total_amount || 0);
          const subAmt = Number(t.subtotal || 0);
          const discAmt = Number(t.discount || 0);
          const goodsNetRevenue = subAmt > 0 ? Math.max(0, subAmt - discAmt) : totalAmt;
          return {
            id: String(t.id || t.invoice_no),
            invoiceNo: t.invoice_no || String(t.id || ''),
            customerName: t.party_name || '',
            customerPhone: t.party_phone || '',
            customerId: String(t.party || ''),
            totalAmount: totalAmt,
            goodsNetRevenue,
            paidAmount: Number(t.paid_amount || 0),
            dueAmount: Number(t.due_amount || 0),
            costAmount: totalCost,
            profit: Math.round((goodsNetRevenue - totalCost) * 100) / 100,
            paymentMethod: t.payment_method || 'cash',
            items,
            createdAt: t.created_at,
            notes: t.notes || ''
          };
        });
      setSaleReturns(mappedSaleReturns);

      // 3. Map Purchases
      const purchaseTx: ReportPurchase[] = safeTx
        .filter((t: any) =>
          t.transaction_type === 'purchase' &&
          !['pending', 'draft', 'cancelled', 'rejected'].includes((t.status || '').toLowerCase()) &&
          !(t.notes || '').includes('isHistoricalLedger')
        )
        .map((t: any) => ({
          id: String(t.id || t.invoice_no),
          invoiceNo: t.invoice_no || String(t.id || ''),
          supplierName: t.party_name || '',
          supplierPhone: t.party_phone || '',
          supplierId: String(t.party || ''),
          totalAmount: Number(t.total_amount || 0),
          paidAmount: Number(t.paid_amount || 0),
          dueAmount: Number(t.due_amount || 0),
          paymentMethod: t.payment_method || 'cash',
          items: (t.items || []).map((i: any) => ({
            name: i.product_name,
            price: Number(i.price || 0),
            quantity: Number(i.quantity || 0),
            unit: i.unit || 'পিস',
            total: Number(i.total || (Number(i.price || 0) * Number(i.quantity || 0)))
          })),
          createdAt: t.created_at
        }));
      setPurchases(purchaseTx);

      // 4. Map Expenses per-invoice dynamically:
      // - Purchases recorded while WAC & Auto Landed Cost were active on THAT invoice (`wacApplied !== false && isLandedAuto`)
      //   already have their freight/labor capitalized in product COGS, so exclude duplicate Expense rows.
      // - Purchases recorded while WAC was OFF (`wacApplied === false`) or Auto Landed Cost was OFF (`isLandedAuto === false`)
      //   did NOT capitalize freight/labor into COGS, so keep/synthesize their freight & labor in Operating Expenses
      //   regardless of whether global WAC is toggled ON or OFF later.
      const landedPurchaseInvoiceNos = new Set<string>();
      const nonLandedPurchaseCosts: { invNo: string; invUpper: string; date: string; shippingCost: number; laborCost: number }[] = [];

      safeTx.forEach((t: any) => {
        if (
          t.transaction_type === 'purchase' &&
          !['pending', 'draft', 'cancelled', 'rejected'].includes((t.status || '').toLowerCase()) &&
          !(t.notes || '').includes('isHistoricalLedger')
        ) {
          let isLandedAuto = true;
          let invoiceWacApplied = true;
          let shipCost = 0;
          let labCost = 0;
          if (t.notes && typeof t.notes === 'string' && t.notes.trim().startsWith('{')) {
            try {
              const meta = JSON.parse(t.notes.split('\n')[0]);
              const flag = meta.isLandedCostAuto;
              if (flag === false || flag === 'false' || flag === 0) {
                isLandedAuto = false;
              }
              const wacFlag = meta.wacApplied;
              if (wacFlag === false || wacFlag === 'false' || wacFlag === 0) {
                invoiceWacApplied = false;
              }
              shipCost = Number(meta.shippingCost || meta.transportCost || 0);
              labCost = Number(meta.laborCost || 0);
            } catch {}
          }
          const invRaw = String(t.invoice_no || t.id || '').trim();
          const invUpper = invRaw.toUpperCase();
          if (invoiceWacApplied && isLandedAuto) {
            if (invUpper) landedPurchaseInvoiceNos.add(invUpper);
          } else if (shipCost > 0 || labCost > 0) {
            const txDateStr = typeof t.created_at === 'string' && t.created_at.length >= 10
              ? t.created_at.slice(0, 10)
              : format(new Date(), 'yyyy-MM-dd');
            nonLandedPurchaseCosts.push({
              invNo: invRaw,
              invUpper,
              date: txDateStr,
              shippingCost: shipCost,
              laborCost: labCost,
            });
          }
        }
      });

      const extractInvoiceUpperFromExpense = (e: any): string => {
        const titleStr = String(e.title || '');
        const notesStr = String(e.notes || '');
        const combined = `${titleStr} ${notesStr}`;
        const m1 = combined.match(/(?:INV|PUR)-[A-Za-z0-9-]+/i);
        if (m1) return m1[0].trim().toUpperCase();
        const m2 = combined.match(/চালান(?:\s*নং)?[:\s]*#?\s*([A-Za-z0-9-]+)/i);
        if (m2 && m2[1]) return m2[1].trim().toUpperCase();
        if (notesStr.trim().startsWith('{')) {
          try {
            const metaE = JSON.parse(notesStr.split('\n')[0]);
            const candidate = metaE.invoiceNo || metaE.invoice_no || metaE.invoiceId || metaE.invoice_id;
            if (candidate) return String(candidate).trim().toUpperCase();
          } catch {}
        }
        return '';
      };

      const coveredShippingInvNos = new Set<string>();
      const coveredLaborInvNos = new Set<string>();

      const mappedExp: ReportExpense[] = safeExp.map((e: any) => {
        const titleStr = String(e.title || '');
        const notesStr = String(e.notes || '');
        const matchedInv = extractInvoiceUpperFromExpense(e);
        if (matchedInv) {
          if (titleStr.includes('পরিবহন') || titleStr.includes('ভাড়া') || notesStr.includes('isShippingExpense')) {
            coveredShippingInvNos.add(matchedInv);
          }
          if (titleStr.includes('লেবার') || titleStr.includes('আনলোড') || titleStr.includes('লোডিং') || notesStr.includes('isLaborExpense')) {
            coveredLaborInvNos.add(matchedInv);
          }
        }
        const isIncludedInLandedCost = Boolean(matchedInv && landedPurchaseInvoiceNos.has(matchedInv));
        return {
          id: String(e.id),
          title: e.title,
          category: e.category_name || 'পরিচালন ব্যয়',
          amount: Number(e.amount || 0),
          date: e.date || format(new Date(), 'yyyy-MM-dd'),
          paymentMethod: e.payment_method || 'cash',
          isIncludedInLandedCost
        };
      });

      // Synthesize non-landed purchase freight & labor expenses if not already recorded in Expense table
      nonLandedPurchaseCosts.forEach((nl) => {
        if (nl.shippingCost > 0 && (!nl.invUpper || !coveredShippingInvNos.has(nl.invUpper))) {
          mappedExp.push({
            id: `pur-ship-${nl.invNo}`,
            title: '',
            synthType: 'ship',
            synthInvNo: nl.invNo,
            category: 'পরিবহন ও গাড়ি ভাড়া',
            amount: nl.shippingCost,
            date: nl.date,
            paymentMethod: 'cash',
            isIncludedInLandedCost: false,
          });
        }
        if (nl.laborCost > 0 && (!nl.invUpper || !coveredLaborInvNos.has(nl.invUpper))) {
          mappedExp.push({
            id: `pur-lab-${nl.invNo}`,
            title: '',
            synthType: 'labor',
            synthInvNo: nl.invNo,
            category: 'লেবার ও আনলোডিং খরচ',
            amount: nl.laborCost,
            date: nl.date,
            paymentMethod: 'cash',
            isIncludedInLandedCost: false,
          });
        }
      });

      setExpenses(mappedExp);

      // 5. Map Customers & Suppliers
      const custs: ReportParty[] = safeParties
        .filter((p: any) => p.party_type === 'customer' || p.party_type === 'both')
        .map((p: any) => ({
          id: String(p.id),
          name: p.name,
          phone: p.phone || '',
          address: p.address || '',
          businessName: p.business_name || '',
          totalDue: Number(p.total_due || 0),
          advanceBalance: Number(p.advance_balance || 0)
        }));
      setCustomers(custs);

      const supps: ReportParty[] = safeParties
        .filter((p: any) => p.party_type === 'supplier' || p.party_type === 'both')
        .map((p: any) => ({
          id: String(p.id),
          name: p.name,
          phone: p.phone || '',
          address: p.address || '',
          businessName: p.business_name || '',
          totalDue: Number(p.total_due || 0),
          advanceBalance: Number(p.advance_balance || 0)
        }));
      setSuppliers(supps);

      // 6. Map Banks
      const mappedBanks: ReportBank[] = safeBanks.map((b: any) => ({
        id: String(b.id),
        name: b.name,
        accNo: b.account_number || '',
        branch: b.branch || '',
        balance: Number(b.balance || 0)
      }));
      setBanks(mappedBanks);

      // 7. Map Capital / Add Money Entries (টাকা যোগ)
      const mappedCapitals: ReportCapitalEntry[] = [];
      safeTx.forEach((t: any) => {
        if (t.status === 'cancelled' || t.status === 'rejected') return;
        const rawNoteStr = String(t.notes || '');
        let meta: any = {};
        if (rawNoteStr.startsWith('{')) {
          const firstLine = rawNoteStr.split('\n')[0];
          try {
            meta = JSON.parse(firstLine);
          } catch {
            // ignore non-json
          }
        }
        const isTransfer =
          meta.isTransfer === true ||
          rawNoteStr.includes('[ব্যালেন্স ট্রান্সফার') ||
          rawNoteStr.includes('ক্যাশ টু ব্যাংক') ||
          rawNoteStr.includes('ব্যাংক টু ক্যাশ') ||
          rawNoteStr.includes('ব্যাংক টু ব্যাংক');
        const isAddMoney =
          !isTransfer &&
          (meta.isAddMoney === true ||
            meta.category === 'টাকা যোগ' ||
            rawNoteStr.includes('[টাকা যোগ') ||
            t.transaction_type === 'contra');

        if (!isAddMoney) return;

        const categoryLabel = String(meta.addMoneyCategory || '');
        const isCapitalEntry =
          categoryLabel.includes('মূলধন') ||
          categoryLabel.toLowerCase().includes('owner capital') ||
          rawNoteStr.includes('মালিকের মূলধন') ||
          rawNoteStr.includes('Owner Capital');

        if (!isCapitalEntry) return;

        const ownerName =
          (meta.ownerName && String(meta.ownerName).trim()) ||
          (t.party_name && String(t.party_name).trim()) ||
          (meta.partyName && String(meta.partyName).trim()) ||
          '';

        const dateStr =
          meta.date ||
          (t.created_at ? format(new Date(t.created_at), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));

        mappedCapitals.push({
          id: String(t.id),
          ownerName,
          category: categoryLabel,
          amount: Number(t.paid_amount || t.total_amount || 0),
          date: dateStr,
          paymentMethod: t.payment_method || 'cash',
          bankName: t.cheque_bank || '',
          note: meta.userNote || '',
        });
      });
      setCapitals(mappedCapitals);

    } catch (err) {
      console.error('Failed to load reports data:', err);
      toast.error(t('reports.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Date Range Quick Preset Handler
  const applyDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'today') {
      const todayStr = format(now, 'yyyy-MM-dd');
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'yesterday') {
      const yestStr = format(subDays(now, 1), 'yyyy-MM-dd');
      setStartDate(yestStr);
      setEndDate(yestStr);
    } else if (preset === 'this_week') {
      setStartDate(format(startOfWeek(now, { weekStartsOn: 6 }), 'yyyy-MM-dd'));
      setEndDate(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'this_month') {
      setStartDate(format(startOfMonth(now), 'yyyy-MM-dd'));
      setEndDate(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'last_month') {
      const prevMonth = subMonths(now, 1);
      setStartDate(format(startOfMonth(prevMonth), 'yyyy-MM-dd'));
      setEndDate(format(endOfMonth(prevMonth), 'yyyy-MM-dd'));
    } else if (preset === 'this_year') {
      setStartDate(format(startOfYear(now), 'yyyy-MM-dd'));
      setEndDate(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'all') {
      setStartDate('2020-01-01');
      setEndDate(format(now, 'yyyy-MM-dd'));
    }
  };

  // Helper to test if a record falls within the active start & end date
  const isInDateRange = useCallback((recordDate: any) => {
    if (!recordDate) return false;
    let dStr = '';
    if (typeof recordDate === 'string') {
      dStr = recordDate.slice(0, 10);
    } else if (recordDate instanceof Date) {
      dStr = format(recordDate, 'yyyy-MM-dd');
    }
    if (!dStr) return false;
    return dStr >= startDate && dStr <= endDate;
  }, [startDate, endDate]);

  // Filtered Datasets based on Date Range
  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (!isInDateRange(o.createdAt)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCust = (o.customerName || '').toLowerCase().includes(q);
        const matchesInv = (o.invoiceNo || '').toLowerCase().includes(q);
        const matchesPhone = (o.customerPhone || '').includes(q);
        if (!matchesCust && !matchesInv && !matchesPhone) return false;
      }
      return true;
    });
  }, [orders, isInDateRange, searchQuery]);

  const filteredSaleReturns = useMemo(() => {
    return saleReturns.filter(r => {
      if (!isInDateRange(r.createdAt)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCust = (r.customerName || '').toLowerCase().includes(q);
        const matchesInv = (r.invoiceNo || '').toLowerCase().includes(q);
        const matchesPhone = (r.customerPhone || '').includes(q);
        if (!matchesCust && !matchesInv && !matchesPhone) return false;
      }
      return true;
    });
  }, [saleReturns, isInDateRange, searchQuery]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter(p => {
      if (!isInDateRange(p.createdAt)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSupp = (p.supplierName || '').toLowerCase().includes(q);
        const matchesInv = (p.invoiceNo || '').toLowerCase().includes(q);
        if (!matchesSupp && !matchesInv) return false;
      }
      return true;
    });
  }, [purchases, isInDateRange, searchQuery]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter(e => {
      if (!isInDateRange(e.date)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = e.title.toLowerCase().includes(q);
        const matchesCat = e.category.toLowerCase().includes(q);
        if (!matchesTitle && !matchesCat) return false;
      }
      return true;
    });
  }, [expenses, isInDateRange, searchQuery]);

  // SALES REPORT METRICS
  const salesMetrics = useMemo(() => {
    let totalSales = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let totalProfit = 0;
    let totalCost = 0;

    filteredOrders.forEach(o => {
      totalSales += o.totalAmount;
      totalPaid += o.paidAmount;
      totalDue += o.dueAmount;
      totalProfit += (o.profit || 0);
      totalCost += (o.costAmount || 0);
    });

    const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;
    return {
      count: filteredOrders.length,
      totalSales: Math.round(totalSales),
      totalPaid: Math.round(totalPaid),
      totalDue: Math.round(totalDue),
      totalProfit: Math.round(totalProfit),
      totalCost: Math.round(totalCost),
      profitMargin: Math.round(profitMargin * 10) / 10
    };
  }, [filteredOrders]);

  // PURCHASES & EXPENSES METRICS
  const purchaseExpenseMetrics = useMemo(() => {
    let totalPurchases = 0;
    let purchasesPaid = 0;
    let purchasesDue = 0;
    filteredPurchases.forEach(p => {
      totalPurchases += p.totalAmount;
      purchasesPaid += p.paidAmount;
      purchasesDue += p.dueAmount;
    });

    let totalExp = 0;
    filteredExpenses.forEach(e => {
      totalExp += e.amount;
    });

    return {
      purchaseCount: filteredPurchases.length,
      totalPurchases: Math.round(totalPurchases),
      purchasesPaid: Math.round(purchasesPaid),
      purchasesDue: Math.round(purchasesDue),
      expenseCount: filteredExpenses.length,
      totalExpenses: Math.round(totalExp),
      totalOutflow: Math.round(purchasesPaid + totalExp)
    };
  }, [filteredPurchases, filteredExpenses]);

  // EXPENSE SUMMARY BY CATEGORY
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    filteredExpenses.forEach(e => {
      const cat = e.category || 'সাধারণ';
      const existing = map.get(cat) || { count: 0, total: 0 };
      map.set(cat, { count: existing.count + 1, total: existing.total + e.amount });
    });
    return Array.from(map.entries()).map(([category, data]) => ({
      category,
      count: data.count,
      total: Math.round(data.total)
    })).sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  // EXPENSE SUMMARY BY CATEGORY FOR P&L (excludes purchase shipping/labor already in COGS)
  const pnlExpenseByCategory = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    filteredExpenses
      .filter(e => !e.isIncludedInLandedCost)
      .forEach(e => {
        const cat = e.category || 'সাধারণ';
        const existing = map.get(cat) || { count: 0, total: 0 };
        map.set(cat, { count: existing.count + 1, total: existing.total + e.amount });
      });
    return Array.from(map.entries()).map(([category, data]) => ({
      category,
      count: data.count,
      total: Math.round(data.total)
    })).sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  // PROFIT & LOSS / INCOME STATEMENT METRICS
  const pnlMetrics = useMemo(() => {
    const rawGoodsRevenue = filteredOrders.reduce((sum, o) => sum + (o.goodsNetRevenue ?? o.totalAmount), 0);
    const returnedGoodsRevenue = filteredSaleReturns.reduce((sum, r) => sum + (r.goodsNetRevenue ?? r.totalAmount), 0);
    const returnedCogs = filteredSaleReturns.reduce((sum, r) => sum + (r.costAmount || 0), 0);

    const grossRevenue = Math.round(Math.max(0, rawGoodsRevenue - returnedGoodsRevenue));
    const cogs = Math.round(Math.max(0, salesMetrics.totalCost - returnedCogs));
    const grossProfit = Math.round(grossRevenue - cogs);
    const grossMargin = grossRevenue > 0 ? Math.round((grossProfit / grossRevenue) * 1000) / 10 : 0;

    let excludedLandedCostExpenses = 0;
    let operatingExpensesRaw = 0;
    filteredExpenses.forEach(e => {
      if (e.isIncludedInLandedCost) {
        excludedLandedCostExpenses += e.amount;
      } else {
        operatingExpensesRaw += e.amount;
      }
    });

    const operatingExpenses = Math.round(operatingExpensesRaw);
    const netProfit = Math.round(grossProfit - operatingExpenses);
    const netMargin = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 1000) / 10 : 0;

    return {
      grossRevenue,
      cogs,
      grossProfit,
      grossMargin,
      operatingExpenses,
      excludedLandedCostExpenses: Math.round(excludedLandedCostExpenses),
      netProfit,
      netMargin
    };
  }, [filteredOrders, filteredSaleReturns, salesMetrics, filteredExpenses]);

  // CAPITAL / MULDHON METRICS (FROM টাকা যোগ)
  const capitalMetrics = useMemo(() => {
    let totalCapital = 0;
    let periodCapital = 0;
    const ownerMap = new Map<string, { ownerName: string; count: number; total: number; periodTotal: number }>();

    capitals.forEach(c => {
      totalCapital += c.amount;
      const inRange = (!startDate || c.date >= startDate) && (!endDate || c.date <= endDate);
      if (inRange) {
        periodCapital += c.amount;
      }
      const key = c.ownerName.trim() || '__unspecified__';
      const existing = ownerMap.get(key) || { ownerName: key, count: 0, total: 0, periodTotal: 0 };
      existing.count += 1;
      existing.total += c.amount;
      if (inRange) existing.periodTotal += c.amount;
      ownerMap.set(key, existing);
    });

    const ownerSummaries = Array.from(ownerMap.values()).sort((a, b) => b.total - a.total);

    return {
      totalCapital: Math.round(totalCapital),
      periodCapital: Math.round(periodCapital),
      ownerSummaries,
    };
  }, [capitals, startDate, endDate]);

  // INVENTORY & STOCK METRICS
  const inventoryMetrics = useMemo(() => {
    let totalStockCost = 0;
    let totalStockRetail = 0;
    let totalItemsQty = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    products.forEach(p => {
      const stock = Math.max(0, p.stock || 0);
      totalItemsQty += stock;
      totalStockCost += stock * (p.buyPrice || 0);
      totalStockRetail += stock * (p.sellPrice || 0);
      if (stock === 0) outOfStockCount++;
      else if (stock <= 5) lowStockCount++;
    });

    const potentialProfit = Math.round(totalStockRetail - totalStockCost);
    return {
      totalProducts: products.length,
      totalItemsQty: Math.round(totalItemsQty),
      totalStockCost: Math.round(totalStockCost),
      totalStockRetail: Math.round(totalStockRetail),
      potentialProfit,
      lowStockCount,
      outOfStockCount
    };
  }, [products]);

  // Filtered Products for Stock Table
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      if (stockCategoryFilter !== 'all' && p.category !== stockCategoryFilter) return false;
      if (stockStatusFilter === 'in_stock' && p.stock <= 0) return false;
      if (stockStatusFilter === 'low_stock' && (p.stock <= 0 || p.stock > 5)) return false;
      if (stockStatusFilter === 'out_of_stock' && p.stock > 0) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesSku = (p.sku || '').toLowerCase().includes(q);
        const matchesBrand = (p.brand || '').toLowerCase().includes(q);
        if (!matchesName && !matchesSku && !matchesBrand) return false;
      }
      return true;
    });
  }, [products, stockCategoryFilter, stockStatusFilter, searchQuery]);

  // Unique Product Categories for Dropdown
  const productCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  // DUES & BALANCES METRICS
  const duesMetrics = useMemo(() => {
    let totalCustomerDue = 0;
    let totalCustomerAdvance = 0;
    let dueCustomerCount = 0;
    customers.forEach(c => {
      if (c.totalDue > 0) {
        totalCustomerDue += c.totalDue;
        dueCustomerCount++;
      }
      if (c.advanceBalance > 0) totalCustomerAdvance += c.advanceBalance;
    });

    let totalSupplierDue = 0;
    let dueSupplierCount = 0;
    suppliers.forEach(s => {
      if (s.totalDue > 0) {
        totalSupplierDue += s.totalDue;
        dueSupplierCount++;
      }
    });

    const netReceivable = Math.round(totalCustomerDue - totalSupplierDue);
    return {
      totalCustomerDue: Math.round(totalCustomerDue),
      totalCustomerAdvance: Math.round(totalCustomerAdvance),
      dueCustomerCount,
      totalSupplierDue: Math.round(totalSupplierDue),
      dueSupplierCount,
      netReceivable
    };
  }, [customers, suppliers]);

  // FINANCIAL POSITION (ASSETS, LIABILITIES & CLOSING EQUITY)
  const financialPosition = useMemo(() => {
    const totalBankBalance = Math.round(banks.reduce((sum, b) => sum + (b.balance || 0), 0));
    const cashInHand = Math.round(totalCash || 0);
    const stockValue = Math.round(inventoryMetrics.totalStockCost || 0);
    const customerReceivable = Math.round(duesMetrics.totalCustomerDue || 0);
    const totalAssets = cashInHand + totalBankBalance + stockValue + customerReceivable;

    const supplierPayable = Math.round(duesMetrics.totalSupplierDue || 0);
    const customerAdvance = Math.round(duesMetrics.totalCustomerAdvance || 0);
    const totalLiabilities = supplierPayable + customerAdvance;

    const netWorth = totalAssets - totalLiabilities;
    const closingEquity = capitalMetrics.totalCapital + pnlMetrics.netProfit;

    return {
      cashInHand,
      totalBankBalance,
      stockValue,
      customerReceivable,
      totalAssets,
      supplierPayable,
      customerAdvance,
      totalLiabilities,
      netWorth,
      closingEquity,
    };
  }, [banks, totalCash, inventoryMetrics, duesMetrics, capitalMetrics, pnlMetrics]);

  // Filtered Customers & Suppliers for Due tables
  const filteredDueCustomers = useMemo(() => {
    return customers
      .filter(c => c.totalDue > 0 || c.advanceBalance > 0)
      .filter(c => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();
        return c.name.toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.address || '').toLowerCase().includes(q);
      })
      .sort((a, b) => b.totalDue - a.totalDue);
  }, [customers, searchQuery]);

  const filteredDueSuppliers = useMemo(() => {
    return suppliers
      .filter(s => s.totalDue > 0)
      .filter(s => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();
        return s.name.toLowerCase().includes(q) || (s.phone || '').includes(q);
      })
      .sort((a, b) => b.totalDue - a.totalDue);
  }, [suppliers, searchQuery]);

  // DAILY CASH & BANK CLOSING METRICS
  const dailyClosingMetrics = useMemo(() => {
    const isClosingDay = (d: any) => {
      if (!d) return false;
      const str = typeof d === 'string' ? d.slice(0, 10) : format(d, 'yyyy-MM-dd');
      return str === closingDate;
    };

    let dayCashSales = 0;
    let dayTotalSales = 0;
    const dayOrders = orders.filter(o => isClosingDay(o.createdAt));
    dayOrders.forEach(o => {
      dayTotalSales += o.totalAmount;
      if (o.paymentMethod === 'cash') dayCashSales += o.paidAmount;
    });

    let dayCashPurchases = 0;
    const dayPurchases = purchases.filter(p => isClosingDay(p.createdAt));
    dayPurchases.forEach(p => {
      if (p.paymentMethod === 'cash') dayCashPurchases += p.paidAmount;
    });

    let dayCashExpenses = 0;
    const dayExp = expenses.filter(e => isClosingDay(e.date));
    dayExp.forEach(e => {
      if (e.paymentMethod === 'cash') dayCashExpenses += e.amount;
    });

    const dayCashIn = dayCashSales;
    const dayCashOut = dayCashPurchases + dayCashExpenses;
    const netDayCashFlow = dayCashIn - dayCashOut;

    let totalBankBalance = 0;
    banks.forEach(b => { totalBankBalance += b.balance; });

    return {
      dayOrdersCount: dayOrders.length,
      dayTotalSales: Math.round(dayTotalSales),
      dayCashSales: Math.round(dayCashSales),
      dayCashPurchases: Math.round(dayCashPurchases),
      dayCashExpenses: Math.round(dayCashExpenses),
      dayCashIn: Math.round(dayCashIn),
      dayCashOut: Math.round(dayCashOut),
      netDayCashFlow: Math.round(netDayCashFlow),
      totalBankBalance: Math.round(totalBankBalance)
    };
  }, [orders, purchases, expenses, banks, closingDate]);

  // Bank Add/Edit handler
  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim()) {
      toast.error(t('reports.bankNameRequired'));
      return;
    }
    try {
      setIsSubmittingBank(true);
      await api.banks.create({
        name: bankName.trim(),
        account_number: bankAccNo.trim(),
        branch: bankBranch.trim(),
        balance: Number(bankBalance || 0)
      });
      toast.success(t('reports.bankAddedSuccess'));
      setBankModalOpen(false);
      setBankName('');
      setBankAccNo('');
      setBankBranch('');
      setBankBalance(0);
      loadAllData();
    } catch {
      toast.error(t('reports.bankSaveError'));
    } finally {
      setIsSubmittingBank(false);
    }
  };

  // Business info fallback
  const shopTitle = settings?.business_name || t('reports.myBusinessFallback');
  const shopPhone = settings?.phone || '';
  const shopAddress = settings?.address || '';

  // Trigger Print for Report Container
  const handlePrint = (_reportName: string) => {
    printElement('printable-report-area');
  };

  return (
    <Shell>
      <div className="space-y-6 animate-in fade-in duration-300 font-bengali pb-16">
        
        {/* HEADER SECTION */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center font-bold">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  {t('reports.pageTitle')}
                </h1>
                <p className="text-xs text-slate-500 font-semibold">
                  {t('reports.pageSubtitle', { shop: shopTitle })}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab !== 'hub' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTabChange('hub')}
                className="h-9 px-3.5 rounded-xl border-slate-200 hover:bg-slate-50 font-bold text-xs text-slate-700 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 mr-1 text-orange-500" /> {t('reports.allReportsHub')}
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={loadAllData}
              disabled={loading}
              className="h-9 px-3 rounded-xl border-slate-200 hover:bg-slate-50 font-bold text-xs text-slate-700 cursor-pointer"
              title={t('reports.refreshTitle')}
            >
              <RefreshCcw className={cn("w-3.5 h-3.5 mr-1 text-slate-500", loading && "animate-spin")} />
              {t('reports.refresh')}
            </Button>

            {activeTab !== 'hub' && (
              <Button
                size="sm"
                onClick={() => handlePrint(activeTab)}
                className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                {t('reports.printReport')}
              </Button>
            )}
          </div>
        </div>

        {/* TOP TABS NAVIGATION */}
        <div className="bg-slate-100/90 p-1.5 rounded-2xl flex flex-nowrap md:flex-wrap overflow-x-auto no-scrollbar gap-1 border border-slate-200/80">
          {[
            { id: 'hub', label: t('reports.tabHub'), icon: Layers },
            { id: 'sales', label: t('reports.tabSales'), icon: ShoppingBag },
            { id: 'purchases', label: t('reports.tabPurchases'), icon: ShoppingCart },
            { id: 'profit_loss', label: t('reports.tabProfitLoss'), icon: TrendingUp },
            { id: 'stock', label: t('reports.tabStock'), icon: Package },
            { id: 'dues', label: t('reports.tabDues'), icon: Users },
            { id: 'daily_closing', label: t('reports.tabDailyClosing'), icon: Landmark }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer select-none whitespace-nowrap shrink-0",
                  isActive
                    ? "bg-white text-orange-600 shadow-sm shadow-slate-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive ? "text-orange-500" : "text-slate-400")} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* COMMON DATE FILTER BAR (Shown on sub-reports requiring date filtering) */}
        {activeTab !== 'hub' && activeTab !== 'stock' && activeTab !== 'dues' && activeTab !== 'daily_closing' && (
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5 sm:pb-0">
              <span className="text-xs font-black text-slate-500 mr-1 flex items-center gap-1 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> {t('reports.periodLabel')}
              </span>
              {[
                { id: 'today', label: t('reports.presetToday') },
                { id: 'yesterday', label: t('reports.presetYesterday') },
                { id: 'this_week', label: t('reports.presetThisWeek') },
                { id: 'this_month', label: t('reports.presetThisMonth') },
                { id: 'last_month', label: t('reports.presetLastMonth') },
                { id: 'this_year', label: t('reports.presetThisYear') },
                { id: 'all', label: t('reports.presetAll') },
                { id: 'custom', label: t('reports.presetCustom') }
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => applyDatePreset(p.id as DatePreset)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0",
                    datePreset === p.id
                      ? "bg-orange-500 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Custom Range Inputs */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1 bg-slate-50 px-2 py-1.5 sm:py-1 rounded-xl border border-slate-200 min-w-0">
                <span className="text-[11px] font-bold text-slate-400 shrink-0">{t('reports.startLabel')}</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => {
                    setStartDate(e.target.value);
                    setDatePreset('custom');
                  }}
                  className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer min-w-0 w-full sm:w-auto"
                />
              </div>
              <span className="hidden sm:inline text-slate-400 font-bold text-xs">—</span>
              <div className="flex items-center gap-1 bg-slate-50 px-2 py-1.5 sm:py-1 rounded-xl border border-slate-200 min-w-0">
                <span className="text-[11px] font-bold text-slate-400 shrink-0">{t('reports.endLabel')}</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => {
                    setEndDate(e.target.value);
                    setDatePreset('custom');
                  }}
                  className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer min-w-0 w-full sm:w-auto"
                />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* 1. REPORT HUB (OVERVIEW DASHBOARD) */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'hub' && (
          <div className="space-y-6 erp-tab-enter">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              
              {/* CARD 1: SALES & PROFIT */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-black bg-emerald-100/70 text-emerald-800 px-2 py-0.5 rounded-full">
                      {t('reports.hubSalesMarginBadge', { pct: fmtDec(salesMetrics.profitMargin, 1) })}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubSalesTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubSalesDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubSalesTotalLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(salesMetrics.totalSales)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubSalesProfitLabel')}</span>
                      <span className="font-black text-emerald-600 font-mono">+৳{fmtNum(salesMetrics.totalProfit)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">{t('reports.invoicesCount', { count: fmtDig(salesMetrics.count) })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('sales')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

              {/* CARD 2: PURCHASES & EXPENSES */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
                      <ShoppingCart className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-black bg-sky-100/70 text-sky-800 px-2 py-0.5 rounded-full">
                      {t('reports.hubPurchasesBadge')}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubPurchasesTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubPurchasesDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubPurchasesTotalLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(purchaseExpenseMetrics.totalPurchases)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubPurchasesExpenseLabel')}</span>
                      <span className="font-black text-rose-600 font-mono">৳{fmtNum(purchaseExpenseMetrics.totalExpenses)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">{t('reports.purchaseInvoicesCount', { count: fmtDig(purchaseExpenseMetrics.purchaseCount) })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('purchases')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

              {/* CARD 3: PROFIT & LOSS */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <span className={cn(
                      "text-[11px] font-black px-2 py-0.5 rounded-full",
                      pnlMetrics.netProfit >= 0 ? "bg-purple-100/70 text-purple-800" : "bg-rose-100/70 text-rose-800"
                    )}>
                      {t('reports.hubPnlNetBadge', { pct: fmtDig(pnlMetrics.netMargin) })}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubPnlTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubPnlDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubPnlGrossProfitLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(pnlMetrics.grossProfit)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubPnlNetProfitLabel')}</span>
                      <span className={cn(
                        "font-black font-mono",
                        pnlMetrics.netProfit >= 0 ? "text-emerald-600" : "text-rose-600"
                      )}>
                        {pnlMetrics.netProfit >= 0 ? '+' : ''}৳{fmtNum(pnlMetrics.netProfit)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">{t('reports.hubPnlFooter')}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('profit_loss')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

              {/* CARD 4: INVENTORY & STOCK */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                      <Package className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-black bg-amber-100/70 text-amber-800 px-2 py-0.5 rounded-full">
                      {t('reports.hubStockCountBadge', { count: fmtDig(inventoryMetrics.totalProducts) })}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubStockTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubStockDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubStockCostLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(inventoryMetrics.totalStockCost)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubStockRetailLabel')}</span>
                      <span className="font-black text-amber-600 font-mono">৳{fmtNum(inventoryMetrics.totalStockRetail)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-rose-500">{t('reports.hubLowStockFooter', { count: fmtDig(inventoryMetrics.lowStockCount) })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('stock')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

              {/* CARD 5: DUES & PARTIES */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-black bg-rose-100/70 text-rose-800 px-2 py-0.5 rounded-full">
                      {t('reports.hubDuesBadge')}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubDuesTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubDuesDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubDuesCustomerLabel')}</span>
                      <span className="font-black text-rose-600 font-mono">৳{fmtNum(duesMetrics.totalCustomerDue)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubDuesSupplierLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(duesMetrics.totalSupplierDue)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">{t('reports.hubDuesCustomerFooter', { count: fmtDig(duesMetrics.dueCustomerCount) })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('dues')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

              {/* CARD 6: DAILY CASH & BANK CLOSING */}
              <Card className="border-slate-200/90 rounded-2xl bg-white p-5 shadow-xs hover:shadow-md transition-all group flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
                      <Landmark className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-black bg-teal-100/70 text-teal-800 px-2 py-0.5 rounded-full">
                      {t('reports.hubClosingBadge')}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-orange-600 transition-colors">
                      {t('reports.hubClosingTitle')}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-1">
                      {t('reports.hubClosingDesc')}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubClosingCashLabel')}</span>
                      <span className="font-black text-teal-600 font-mono">৳{fmtNum(totalCash)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block">{t('reports.hubClosingBankLabel')}</span>
                      <span className="font-black text-slate-800 font-mono">৳{fmtNum(dailyClosingMetrics.totalBankBalance)}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">{t('reports.bankAccountsCount', { count: fmtDig(banks.length) })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleTabChange('daily_closing')}
                    className="h-8 rounded-lg text-xs font-bold border-slate-200 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 cursor-pointer"
                  >
                    {t('reports.viewReport')} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </Card>

            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* PRINTABLE CONTAINER WRAPPER FOR SUB-REPORTS */}
        {/* ------------------------------------------------------------- */}
        {activeTab !== 'hub' && (
          <div id="printable-report-area" className="space-y-6">

            {/* PRINT WATERMARK / HEADER (Visible when printed) */}
            <div className="hidden print:block pb-4 mb-4 border-b border-slate-300 text-center">
              <h1 className="text-2xl font-black text-slate-900">{shopTitle}</h1>
              {shopAddress && <p className="text-xs text-slate-600">{shopAddress}</p>}
              {shopPhone && <p className="text-xs text-slate-600">{t('reports.phoneLabel', { phone: fmtDig(shopPhone) })}</p>}
              <div className="mt-2 pt-2 border-t border-slate-200 flex justify-between text-[11px] text-slate-500">
                <span>{t('reports.reportLabel', { name: activeTab === 'sales' ? t('reports.reportNameSales') : activeTab === 'purchases' ? t('reports.reportNamePurchases') : activeTab === 'profit_loss' ? t('reports.reportNamePnl') : activeTab === 'stock' ? t('reports.reportNameStock') : activeTab === 'dues' ? t('reports.reportNameDues') : t('reports.reportNameClosing') })}</span>
                <span>{t('reports.dateRangeLabel', { start: fmtDate(startDate), end: fmtDate(endDate) })}</span>
              </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 2. SALES & PROFIT REPORT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'sales' && (
              <div className="space-y-5 erp-tab-enter">
                {/* 5 KPI Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiTotalSales')}</span>
                    <span className="text-xl font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(salesMetrics.totalSales)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.invoicesCount', { count: fmtDig(salesMetrics.count) })}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-emerald-600 block">{t('reports.kpiTotalPaid')}</span>
                    <span className="text-xl font-black text-emerald-600 font-mono block mt-1">৳ {fmtNum(salesMetrics.totalPaid)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiCashBankReceipts')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-rose-600 block">{t('reports.kpiNewDue')}</span>
                    <span className="text-xl font-black text-rose-600 font-mono block mt-1">৳ {fmtNum(salesMetrics.totalDue)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiDueInvoicesSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 shadow-xs">
                    <span className="text-[11px] font-black text-emerald-800 block">{t('reports.kpiEarnedProfit')}</span>
                    <span className="text-xl font-black text-emerald-700 font-mono block mt-1">+৳ {fmtNum(salesMetrics.totalProfit)}</span>
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">{t('reports.kpiLiveMargin', { pct: fmtDec(salesMetrics.profitMargin, 1) })}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiProductCost')}</span>
                    <span className="text-xl font-black text-slate-700 font-mono block mt-1">৳ {fmtNum(salesMetrics.totalCost)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiCogsSub')}</span>
                  </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <Input
                      type="text"
                      placeholder={t('reports.searchSalesPlaceholder')}
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs rounded-lg bg-slate-50 border-slate-200 font-bold"
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {t('reports.showingFilteredInvoices', { count: fmtDig(filteredOrders.length) })}
                  </span>
                </div>

                {/* Sales Mobile Card View */}
                <div className="md:hidden space-y-2.5">
                  {filteredOrders.length === 0 ? (                           
                    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                      {t('reports.noSalesFound')}
                    </div>
                  ) : (
                    <>
                      {filteredOrders.map((o) => (
                        <div key={o.id} className={cn("bg-white rounded-2xl border border-slate-200/90 border-l-4 p-3.5 shadow-xs space-y-2.5", o.dueAmount > 0 ? "border-l-rose-500" : "border-l-emerald-500")}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-xs font-black text-indigo-600">#{fmtDig(o.invoiceNo || o.id.slice(0, 8))}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {o.paymentMethod === 'bank' ? t('reports.pmBank') : o.paymentMethod === 'Split' ? t('reports.pmMixed') : t('reports.pmCash')}
                                </span>
                              </div>
                              <p className="text-sm font-black text-slate-900 truncate mt-0.5">{o.customerName || t('reports.walkinCustomer')}</p>
                              <p className="text-[10px] text-slate-500 font-medium">
                                {fmtDate(o.createdAt, 'dd/MM/yyyy')} • {fmtTime(o.createdAt)} • {t('reports.itemsShortCount', { count: fmtDig(o.items?.length || 0) })}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-black text-slate-900 font-mono">৳{fmtNum(o.totalAmount)}</p>
                              <span className={cn(
                                "inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-black font-mono",
                                (o.profit || 0) >= 0 ? "text-emerald-700 bg-emerald-50" : "text-rose-700 bg-rose-50"
                              )}>
                                {t('reports.profitColon')} {(o.profit || 0) >= 0 ? '+' : ''}৳{fmtNum(o.profit)}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                            <div className="bg-emerald-50/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                              <span className="text-slate-600 font-semibold">{t('reports.paidColon')}</span>
                              <span className="font-black text-emerald-700 font-mono">৳{fmtNum(o.paidAmount)}</span>
                            </div>
                            <div className="bg-rose-50/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                              <span className="text-slate-600 font-semibold">{t('reports.dueColon')}</span>
                              <span className="font-black text-rose-600 font-mono">{o.dueAmount > 0 ? `৳${fmtNum(o.dueAmount)}` : '—'}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                      <div className="bg-slate-900 text-white rounded-xl p-3.5 space-y-2 text-xs">
                        <p className="font-black text-amber-300">{t('reports.grandTotalInvoices', { count: fmtDig(filteredOrders.length) })}</p>
                        <div className="grid grid-cols-2 gap-2 font-mono">
                          <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.totalSalesShort')}</span><span className="font-black">৳{fmtNum(salesMetrics.totalSales)}</span></div>
                          <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.totalPaidShort')}</span><span className="font-black text-emerald-400">৳{fmtNum(salesMetrics.totalPaid)}</span></div>
                          <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.totalDueShort')}</span><span className="font-black text-rose-400">৳{fmtNum(salesMetrics.totalDue)}</span></div>
                          <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.totalProfitShort')}</span><span className="font-black text-emerald-300">+৳{fmtNum(salesMetrics.totalProfit)}</span></div>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Sales Table (Desktop) */}
                <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50/80 text-[11px]">
                      <TableRow>
                        <TableHead className="w-10 text-center font-black">#</TableHead>
                        <TableHead className="font-black">{t('reports.colDateTime')}</TableHead>
                        <TableHead className="font-black">{t('reports.colInvoiceNo')}</TableHead>
                        <TableHead className="font-black">{t('reports.colCustomerName')}</TableHead>
                        <TableHead className="text-center font-black">{t('reports.colItems')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colTotalBill')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colPaid')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colDue')}</TableHead>
                        <TableHead className="text-right font-black text-emerald-700">{t('reports.colProfit')}</TableHead>
                        <TableHead className="text-center font-black">{t('reports.colMethod')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOrders.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="text-center py-12 text-slate-400 font-bold text-xs">
                            {t('reports.noSalesFound')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredOrders.map((o, idx) => (
                          <TableRow key={o.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                            <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                            <TableCell className="font-medium text-slate-600">
                              {fmtDate(o.createdAt, 'dd/MM/yyyy')} <span className="text-[10px] text-slate-400">{fmtTime(o.createdAt)}</span>
                            </TableCell>
                            <TableCell className="font-mono font-bold text-indigo-600">
                              #{fmtDig(o.invoiceNo || o.id.slice(0, 8))}
                            </TableCell>
                            <TableCell className="font-bold text-slate-900">
                              {o.customerName || t('reports.walkinCustomer')}
                              {o.customerPhone && <span className="text-[10px] text-slate-400 block">{fmtDig(o.customerPhone)}</span>}
                            </TableCell>
                            <TableCell className="text-center font-bold text-slate-600">{t('reports.qtyTi', { count: fmtDig(o.items?.length || 0) })}</TableCell>
                            <TableCell className="text-right font-black text-slate-900 font-mono">৳{fmtNum(o.totalAmount)}</TableCell>
                            <TableCell className="text-right font-bold text-emerald-600 font-mono">৳{fmtNum(o.paidAmount)}</TableCell>
                            <TableCell className="text-right font-bold text-rose-600 font-mono">
                              {o.dueAmount > 0 ? `৳${fmtNum(o.dueAmount)}` : '—'}
                            </TableCell>
                            <TableCell className="text-right font-black font-mono">
                              <span className={cn(
                                "px-1.5 py-0.5 rounded text-[11px]",
                                (o.profit || 0) >= 0 ? "text-emerald-700 bg-emerald-50" : "text-rose-700 bg-rose-50"
                              )}>
                                {(o.profit || 0) >= 0 ? '+' : ''}৳{fmtNum(o.profit)}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                {o.paymentMethod === 'bank' ? t('reports.pmBank') : o.paymentMethod === 'Split' ? t('reports.pmMixed') : t('reports.pmCash')}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                    {filteredOrders.length > 0 && (
                      <tfoot className="bg-slate-50 font-black text-xs border-t-2 border-slate-200">
                        <tr>
                          <td colSpan={5} className="py-3 px-4 text-slate-700">{t('reports.grandTotalInvoices', { count: fmtDig(filteredOrders.length) })}</td>
                          <td className="py-3 px-4 text-right font-mono text-slate-900">৳{fmtNum(salesMetrics.totalSales)}</td>
                          <td className="py-3 px-4 text-right font-mono text-emerald-600">৳{fmtNum(salesMetrics.totalPaid)}</td>
                          <td className="py-3 px-4 text-right font-mono text-rose-600">৳{fmtNum(salesMetrics.totalDue)}</td>
                          <td className="py-3 px-4 text-right font-mono text-emerald-700">+৳{fmtNum(salesMetrics.totalProfit)}</td>
                          <td></td>
                        </tr>
                      </tfoot>
                    )}
                  </Table>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 3. PURCHASES & EXPENSES REPORT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'purchases' && (
              <div className="space-y-5 erp-tab-enter">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiTotalPurchases')}</span>
                    <span className="text-xl font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(purchaseExpenseMetrics.totalPurchases)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.purchaseInvoicesCount', { count: fmtDig(purchaseExpenseMetrics.purchaseCount) })}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-emerald-600 block">{t('reports.kpiSupplierPaid')}</span>
                    <span className="text-xl font-black text-emerald-600 font-mono block mt-1">৳ {fmtNum(purchaseExpenseMetrics.purchasesPaid)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiPaidMoneySub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-rose-600 block">{t('reports.kpiSupplierDue')}</span>
                    <span className="text-xl font-black text-rose-600 font-mono block mt-1">৳ {fmtNum(purchaseExpenseMetrics.purchasesDue)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiPayableSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/40 shadow-xs">
                    <span className="text-[11px] font-black text-amber-900 block">{t('reports.kpiTotalExpenses')}</span>
                    <span className="text-xl font-black text-amber-700 font-mono block mt-1">৳ {fmtNum(purchaseExpenseMetrics.totalExpenses)}</span>
                    <span className="text-[10px] text-amber-600 font-bold block mt-1">{t('reports.entriesCount', { count: fmtDig(purchaseExpenseMetrics.expenseCount) })}</span>
                  </div>
                </div>

                {/* Sub-tab selection */}
                <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                  <button
                    onClick={() => setPurchaseSubTab('purchases')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      purchaseSubTab === 'purchases' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {t('reports.subTabPurchases', { count: fmtDig(filteredPurchases.length) })}
                  </button>
                  <button
                    onClick={() => setPurchaseSubTab('expenses')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      purchaseSubTab === 'expenses' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {t('reports.subTabExpenses', { count: fmtDig(filteredExpenses.length) })}
                  </button>
                  <button
                    onClick={() => setPurchaseSubTab('expense_summary')}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                      purchaseSubTab === 'expense_summary' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {t('reports.subTabExpenseSummary')}
                  </button>
                </div>

                {/* Tab Content 1: Purchases Table */}
                {purchaseSubTab === 'purchases' && (
                  <>
                  {/* Purchases Mobile Card View */}
                  <div className="md:hidden space-y-2.5">
                    {filteredPurchases.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                        {t('reports.noPurchasesFound')}
                      </div>
                    ) : (
                      <>
                        {filteredPurchases.map((p) => (
                          <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-xs font-black text-indigo-600">#{fmtDig(p.invoiceNo || p.id.slice(0, 8))}</span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                    {p.paymentMethod === 'bank' ? t('reports.pmBank') : t('reports.pmCash')}
                                  </span>
                                </div>
                                <p className="text-sm font-black text-slate-900 truncate mt-0.5">{p.supplierName || t('reports.supplierFallback')}</p>
                                <p className="text-[10px] text-slate-500 font-medium">
                                  {fmtDate(p.createdAt, 'dd/MM/yyyy')} • {t('reports.itemsShortCount', { count: fmtDig(p.items?.length || 0) })}
                                </p>
                              </div>
                              <p className="text-sm font-black text-slate-900 font-mono shrink-0">৳{fmtNum(p.totalAmount)}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                              <div className="bg-emerald-50/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                                <span className="text-slate-600 font-semibold">{t('reports.paymentMadeColon')}</span>
                                <span className="font-black text-emerald-700 font-mono">৳{fmtNum(p.paidAmount)}</span>
                              </div>
                              <div className="bg-rose-50/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                                <span className="text-slate-600 font-semibold">{t('reports.dueColon')}</span>
                                <span className="font-black text-rose-600 font-mono">{p.dueAmount > 0 ? `৳${fmtNum(p.dueAmount)}` : '—'}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="bg-slate-900 text-white rounded-xl p-3.5 space-y-2 text-xs">
                          <p className="font-black text-amber-300">{t('reports.grandTotalPurchases', { count: fmtDig(filteredPurchases.length) })}</p>
                          <div className="grid grid-cols-3 gap-2 font-mono">
                            <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.totalShort')}</span><span className="font-black">৳{fmtNum(purchaseExpenseMetrics.totalPurchases)}</span></div>
                            <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.paidOutShort')}</span><span className="font-black text-emerald-400">৳{fmtNum(purchaseExpenseMetrics.purchasesPaid)}</span></div>
                            <div><span className="text-slate-400 text-[10px] block font-bengali">{t('reports.dueShort')}</span><span className="font-black text-rose-400">৳{fmtNum(purchaseExpenseMetrics.purchasesDue)}</span></div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-50/80 text-[11px]">
                        <TableRow>
                          <TableHead className="w-10 text-center font-black">#</TableHead>
                          <TableHead className="font-black">{t('reports.colDate')}</TableHead>
                          <TableHead className="font-black">{t('reports.colChalanNo')}</TableHead>
                          <TableHead className="font-black">{t('reports.colSupplier')}</TableHead>
                          <TableHead className="text-center font-black">{t('reports.colItems')}</TableHead>
                          <TableHead className="text-right font-black">{t('reports.colTotalBill')}</TableHead>
                          <TableHead className="text-right font-black">{t('reports.colPaidOut')}</TableHead>
                          <TableHead className="text-right font-black">{t('reports.colDue')}</TableHead>
                          <TableHead className="text-center font-black">{t('reports.colMethod')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPurchases.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={9} className="text-center py-10 text-slate-400 font-bold text-xs">
                              {t('reports.noPurchasesFound')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredPurchases.map((p, idx) => (
                            <TableRow key={p.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                              <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                              <TableCell className="font-medium text-slate-600">{fmtDate(p.createdAt, 'dd/MM/yyyy')}</TableCell>
                              <TableCell className="font-mono font-bold text-indigo-600">#{fmtDig(p.invoiceNo || p.id.slice(0, 8))}</TableCell>
                              <TableCell className="font-bold text-slate-900">{p.supplierName || t('reports.supplierFallback')}</TableCell>
                              <TableCell className="text-center font-bold text-slate-600">{t('reports.qtyTi', { count: fmtDig(p.items?.length || 0) })}</TableCell>
                              <TableCell className="text-right font-black text-slate-900 font-mono">৳{fmtNum(p.totalAmount)}</TableCell>
                              <TableCell className="text-right font-bold text-emerald-600 font-mono">৳{fmtNum(p.paidAmount)}</TableCell>
                              <TableCell className="text-right font-bold text-rose-600 font-mono">
                                {p.dueAmount > 0 ? `৳${fmtNum(p.dueAmount)}` : '—'}
                              </TableCell>
                              <TableCell className="text-center">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {p.paymentMethod === 'bank' ? t('reports.pmBank') : t('reports.pmCash')}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                      {filteredPurchases.length > 0 && (
                        <tfoot className="bg-slate-50 font-black text-xs border-t-2 border-slate-200">
                          <tr>
                            <td colSpan={5} className="py-3 px-4 text-slate-700">{t('reports.grandTotalPurchases', { count: fmtDig(filteredPurchases.length) })}</td>
                            <td className="py-3 px-4 text-right font-mono text-slate-900">৳{fmtNum(purchaseExpenseMetrics.totalPurchases)}</td>
                            <td className="py-3 px-4 text-right font-mono text-emerald-600">৳{fmtNum(purchaseExpenseMetrics.purchasesPaid)}</td>
                            <td className="py-3 px-4 text-right font-mono text-rose-600">৳{fmtNum(purchaseExpenseMetrics.purchasesDue)}</td>
                            <td></td>
                          </tr>
                        </tfoot>
                      )}
                    </Table>
                  </div>
                  </>
                )}

                {/* Tab Content 2: Operating Expenses Table */}
                {purchaseSubTab === 'expenses' && (
                  <>
                  {/* Expenses Mobile Card View */}
                  <div className="md:hidden space-y-2.5">
                    {filteredExpenses.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                        {t('reports.noExpensesFound')}
                      </div>
                    ) : (
                      <>
                        {filteredExpenses.map((e) => (
                          <div key={e.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-black text-slate-900 truncate">{getExpenseTitle(e)}</p>
                              <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                                <span className="text-slate-500 font-medium">{fmtDate(e.date, 'dd/MM/yyyy')}</span>
                                <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold">{td(e.category)}</span>
                                <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full font-bold">{e.paymentMethod === 'bank' ? t('reports.pmBank') : t('reports.pmCashShort')}</span>
                              </div>
                            </div>
                            <p className="text-sm font-black text-rose-600 font-mono shrink-0">৳{fmtNum(e.amount)}</p>
                          </div>
                        ))}
                        <div className="bg-slate-900 text-white rounded-xl p-3.5 flex items-center justify-between text-xs">
                          <span className="font-black text-amber-300">{t('reports.grandTotalExpensesShort', { count: fmtDig(filteredExpenses.length) })}</span>
                          <span className="font-black text-rose-400 font-mono text-sm">৳{fmtNum(purchaseExpenseMetrics.totalExpenses)}</span>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-50/80 text-[11px]">
                        <TableRow>
                          <TableHead className="w-10 text-center font-black">#</TableHead>
                          <TableHead className="font-black">{t('reports.colDate')}</TableHead>
                          <TableHead className="font-black">{t('reports.colExpenseDesc')}</TableHead>
                          <TableHead className="font-black">{t('reports.colCategory')}</TableHead>
                          <TableHead className="text-right font-black">{t('reports.colAmount')}</TableHead>
                          <TableHead className="text-center font-black">{t('reports.colMethod')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredExpenses.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 font-bold text-xs">
                              {t('reports.noExpensesFound')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredExpenses.map((e, idx) => (
                            <TableRow key={e.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                              <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                              <TableCell className="font-medium text-slate-600">{fmtDate(e.date, 'dd/MM/yyyy')}</TableCell>
                              <TableCell className="font-bold text-slate-900">{getExpenseTitle(e)}</TableCell>
                              <TableCell>
                                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-bold">
                                  {td(e.category)}
                                </span>
                              </TableCell>
                              <TableCell className="text-right font-black text-rose-600 font-mono">৳{fmtNum(e.amount)}</TableCell>
                              <TableCell className="text-center">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {e.paymentMethod === 'bank' ? t('reports.pmBank') : t('reports.pmCashShort')}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                      {filteredExpenses.length > 0 && (
                        <tfoot className="bg-slate-50 font-black text-xs border-t-2 border-slate-200">
                          <tr>
                            <td colSpan={4} className="py-3 px-4 text-slate-700">{t('reports.grandTotalOpExpenses', { count: fmtDig(filteredExpenses.length) })}</td>
                            <td className="py-3 px-4 text-right font-mono text-rose-600">৳{fmtNum(purchaseExpenseMetrics.totalExpenses)}</td>
                            <td></td>
                          </tr>
                        </tfoot>
                      )}
                    </Table>
                  </div>
                  </>
                )}

                {/* Tab Content 3: Expense by Category Summary */}
                {purchaseSubTab === 'expense_summary' && (
                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
                    <h3 className="text-sm font-black text-slate-900 mb-4">{t('reports.expenseByCategoryTitle')}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {expenseByCategory.map((c, i) => {
                        const pct = purchaseExpenseMetrics.totalExpenses > 0 ? (c.total / purchaseExpenseMetrics.totalExpenses) * 100 : 0;
                        return (
                          <div key={i} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
                            <div className="flex justify-between items-center">
                              <span className="font-black text-slate-800 text-xs">{td(c.category)}</span>
                              <span className="text-[11px] font-bold text-slate-400">{t('reports.expensesCountShort', { count: fmtDig(c.count) })}</span>
                            </div>
                            <div className="flex justify-between items-baseline">
                              <span className="text-lg font-black text-rose-600 font-mono">৳ {fmtNum(c.total)}</span>
                              <span className="text-xs font-bold text-slate-500">{fmtDig(Math.round(pct))}%</span>
                            </div>
                            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-rose-500 h-full rounded-full" style={{ width: `${Math.min(100, Math.max(5, pct))}%` }}></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 4. PROFIT & LOSS / INCOME STATEMENT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'profit_loss' && (
              <div className="space-y-6 max-w-4xl mx-auto erp-tab-enter">

                {/* Top 4 Executive KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiNetSalesRev')}</span>
                    <span className="text-lg font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(pnlMetrics.grossRevenue)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiSelectedPeriod')}</span>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-emerald-800 block">{t('reports.kpiGrossProfit')}</span>
                    <span className="text-lg font-black text-emerald-700 font-mono block mt-1">৳ {fmtNum(pnlMetrics.grossProfit)}</span>
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">{t('reports.kpiGrossMargin', { pct: fmtDig(pnlMetrics.grossMargin) })}</span>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-rose-200 bg-rose-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-rose-800 block">{t('reports.kpiOpExpenses')}</span>
                    <span className="text-lg font-black text-rose-700 font-mono block mt-1">৳ {fmtNum(pnlMetrics.operatingExpenses)}</span>
                    <span className="text-[10px] text-rose-600 font-bold block mt-1">{t('reports.categoriesCountShort', { count: fmtDig(expenseByCategory.length) })}</span>
                  </div>
                  <div className={cn(
                    "p-4 rounded-xl border shadow-xs",
                    pnlMetrics.netProfit >= 0 ? "border-teal-200 bg-teal-50/40" : "border-rose-300 bg-rose-50/60"
                  )}>
                    <span className={cn("text-[11px] font-bold block", pnlMetrics.netProfit >= 0 ? "text-teal-800" : "text-rose-800")}>
                      {t('reports.kpiNetProfitLoss')}
                    </span>
                    <span className={cn("text-lg font-black font-mono block mt-1", pnlMetrics.netProfit >= 0 ? "text-teal-700" : "text-rose-700")}>
                      {pnlMetrics.netProfit >= 0 ? '+' : ''}৳ {fmtNum(pnlMetrics.netProfit)}
                    </span>
                    <span className={cn("text-[10px] font-bold block mt-1", pnlMetrics.netProfit >= 0 ? "text-teal-600" : "text-rose-600")}>
                      {t('reports.kpiNetMargin', { pct: fmtDig(pnlMetrics.netMargin) })}
                    </span>
                  </div>
                </div>

                {/* Official Income Statement Document */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 md:p-8 space-y-6">
                  
                  {/* Title & Period */}
                  <div className="text-center pb-4 border-b border-slate-200 space-y-1">
                    <p className="text-xs font-black text-[#8c6b1c] uppercase tracking-wider">{shopName || t('reports.myBusinessFallback')}</p>
                    <h2 className="text-xl font-black text-slate-900">{t('reports.pnlDocTitle')}</h2>
                    <p className="text-[11px] text-slate-500 font-bold">
                      {t('reports.pnlDocSubtitle', { start: fmtDate(startDate), end: fmtDate(endDate) })}
                    </p>
                  </div>

                  {/* Section 1: Revenue */}
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200 font-black text-xs text-slate-800">
                      <span>{t('reports.pnlSec1Title')}</span>
                      <span>{t('reports.pnlAmountCol')}</span>
                    </div>
                    <div className="pl-4 pr-3 flex justify-between items-center text-xs text-slate-700">
                      <span>{t('reports.pnlGrossSalesRev')}</span>
                      <span className="font-mono font-bold">৳ {fmtNum(pnlMetrics.grossRevenue)}</span>
                    </div>
                    <div className="pl-4 pr-3 flex justify-between items-center text-xs font-black text-slate-900 pt-1.5 border-t border-slate-100">
                      <span>{t('reports.pnlNetRevenue')}</span>
                      <span className="font-mono text-sm">৳ {fmtNum(pnlMetrics.grossRevenue)}</span>
                    </div>
                  </div>

                  {/* Section 2: Cost of Goods Sold */}
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200 font-black text-xs text-slate-800">
                      <span>{t('reports.pnlSec2Title')}</span>
                      <span>{t('reports.pnlAmountCol')}</span>
                    </div>
                    <div className="pl-4 pr-3 flex justify-between items-center text-xs text-slate-700">
                      <span>{t('reports.pnlProductPurchaseCost')}</span>
                      <span className="font-mono font-bold text-rose-700">- ৳ {fmtNum(pnlMetrics.cogs)}</span>
                    </div>
                  </div>

                  {/* Section 3: Gross Profit */}
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                    <div>
                      <span className="font-black text-emerald-950 text-sm block">{t('reports.pnlSec3Title')}</span>
                      <span className="text-[11px] text-emerald-700 font-semibold">{t('reports.pnlSec3Sub', { pct: fmtDig(pnlMetrics.grossMargin) })}</span>
                    </div>
                    <span className="text-xl font-black text-emerald-700 font-mono">
                      ৳ {fmtNum(pnlMetrics.grossProfit)}
                    </span>
                  </div>

                  {/* Section 4: Operating Expenses */}
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200 font-black text-xs text-slate-800">
                      <span>{t('reports.pnlSec4Title')}</span>
                      <span>{t('reports.pnlAmountCol')}</span>
                    </div>
                    {pnlExpenseByCategory.length === 0 ? (
                      <div className="pl-4 text-xs text-slate-400 font-medium">{t('reports.pnlNoOpExpenses')}</div>
                    ) : (
                      pnlExpenseByCategory.map((c, i) => (
                        <div key={i} className="pl-4 pr-3 flex justify-between items-center text-xs text-slate-700">
                          <span>{td(c.category)}</span>
                          <span className="font-mono font-medium text-slate-800">৳ {fmtNum(c.total)}</span>
                        </div>
                      ))
                    )}
                    {pnlMetrics.excludedLandedCostExpenses > 0 && (
                      <div className="pl-4 pr-3 text-[11px] text-slate-500 font-medium">
                        {t('reports.pnlLandedCostNote', { amount: fmtNum(pnlMetrics.excludedLandedCostExpenses) })}
                      </div>
                    )}
                    <div className="pl-4 pr-3 flex justify-between items-center text-xs font-black text-rose-700 pt-1.5 border-t border-slate-100">
                      <span>{t('reports.pnlTotalOpExpenses')}</span>
                      <span className="font-mono text-sm">- ৳ {fmtNum(pnlMetrics.operatingExpenses)}</span>
                    </div>
                  </div>

                  {/* Section 5: Net Profit / Loss */}
                  <div className={cn(
                    "p-4 rounded-xl border flex justify-between items-center",
                    pnlMetrics.netProfit >= 0 ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-600" : "bg-rose-600 text-white border-rose-700"
                  )}>
                    <div>
                      <span className="font-black text-base block">{t('reports.pnlSec5Title')}</span>
                      <span className="text-xs opacity-90 font-medium">{t('reports.pnlSec5Sub', { pct: fmtDig(pnlMetrics.netMargin) })}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black font-mono block">
                        {pnlMetrics.netProfit >= 0 ? '+' : ''}৳ {fmtNum(pnlMetrics.netProfit)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider font-bold opacity-80">
                        {pnlMetrics.netProfit >= 0 ? t('reports.pnlNetProfitTag') : t('reports.pnlNetLossTag')}
                      </span>
                    </div>
                  </div>

                  {/* Section 6: Owner's Capital & Equity Reconciliation */}
                  <div className="space-y-3.5 pt-4 border-t border-slate-200">
                    <div className="flex justify-between items-center bg-indigo-50/80 p-3 rounded-lg border border-indigo-200 font-black text-xs text-indigo-950">
                      <span>{t('reports.pnlSec6Title')}</span>
                      <span>{t('reports.pnlAmountCol')}</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="pl-4 pr-3 flex justify-between items-center text-slate-700">
                        <span>{t('reports.pnlTotalCapitalRow')}</span>
                        <span className="font-mono font-bold text-slate-900">৳ {fmtNum(capitalMetrics.totalCapital)}</span>
                      </div>
                      <div className="pl-4 pr-3 flex justify-between items-center text-slate-700">
                        <span>{pnlMetrics.netProfit >= 0 ? t('reports.pnlPeriodProfitRow') : t('reports.pnlPeriodLossRow')}</span>
                        <span className={cn("font-mono font-bold", pnlMetrics.netProfit >= 0 ? "text-emerald-700" : "text-rose-700")}>
                          {pnlMetrics.netProfit >= 0 ? '+' : ''}৳ {fmtNum(pnlMetrics.netProfit)}
                        </span>
                      </div>
                      <div className="pl-4 pr-3 py-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100 flex justify-between items-center font-black text-indigo-950">
                        <span>{t('reports.pnlClosingEquityRow')}</span>
                        <span className="font-mono text-base text-indigo-800">৳ {fmtNum(financialPosition.closingEquity)}</span>
                      </div>
                    </div>

                    {/* Owner-wise Capital Summary */}
                    {capitalMetrics.ownerSummaries.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400 font-medium">
                        {t('reports.pnlNoCapitalHint')}
                      </div>
                    ) : (
                      <div className="space-y-2 pt-1">
                        <h4 className="text-xs font-black text-slate-700">{t('reports.pnlOwnerCapitalTitle')}</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {capitalMetrics.ownerSummaries.map((owner, idx) => {
                            const sharePct = capitalMetrics.totalCapital > 0
                              ? Math.round((owner.total / capitalMetrics.totalCapital) * 1000) / 10
                              : 0;
                            const displayOwnerName = owner.ownerName === '__unspecified__'
                              ? t('reports.unspecifiedCapitalFallback')
                              : (owner.ownerName || t('reports.ownerCapitalFallback'));
                            return (
                              <div key={idx} className="p-3.5 rounded-xl border border-indigo-100 bg-indigo-50/30 flex items-center justify-between">
                                <div>
                                  <span className="font-black text-slate-900 text-xs block">{displayOwnerName}</span>
                                  <span className="text-[10px] text-indigo-600 font-bold">{t('reports.pnlSharePct', { pct: fmtDig(sharePct) })}</span>
                                </div>
                                <div className="text-right">
                                  <span className="text-sm font-black text-indigo-700 font-mono block">৳ {fmtNum(owner.total)}</span>
                                  <span className="text-[10px] text-slate-400 font-bold">{t('reports.pnlTotalCapitalLabel')}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 7: Assets & Liabilities Snapshot (Balance Sheet Position) */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-200 font-black text-xs text-slate-800">
                      <span>{t('reports.pnlSec7Title')}</span>
                      <span>{t('reports.pnlLiveStatusCol')}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Assets */}
                      <div className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/20 space-y-2.5 text-xs">
                        <div className="font-black text-emerald-900 border-b border-emerald-100 pb-1.5">{t('reports.pnlAssetsHeading')}</div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlCashInHand')}</span>
                          <span className="font-mono font-bold">৳ {fmtNum(financialPosition.cashInHand)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlBankBalance')}</span>
                          <span className="font-mono font-bold">৳ {fmtNum(financialPosition.totalBankBalance)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlStockAtCost')}</span>
                          <span className="font-mono font-bold">৳ {fmtNum(financialPosition.stockValue)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlCustomerReceivable')}</span>
                          <span className="font-mono font-bold">৳ {fmtNum(financialPosition.customerReceivable)}</span>
                        </div>
                        <div className="flex justify-between font-black text-emerald-800 pt-1.5 border-t border-emerald-200">
                          <span>{t('reports.pnlTotalAssets')}</span>
                          <span className="font-mono text-sm">৳ {fmtNum(financialPosition.totalAssets)}</span>
                        </div>
                      </div>

                      {/* Liabilities & Net Worth */}
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5 text-xs">
                        <div className="font-black text-slate-800 border-b border-slate-200 pb-1.5">{t('reports.pnlLiabilitiesHeading')}</div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlSupplierPayable')}</span>
                          <span className="font-mono font-bold text-rose-700">৳ {fmtNum(financialPosition.supplierPayable)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>{t('reports.pnlCustomerAdvance')}</span>
                          <span className="font-mono font-bold text-rose-700">৳ {fmtNum(financialPosition.customerAdvance)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-rose-800 pt-1 border-t border-slate-200">
                          <span>{t('reports.pnlTotalLiabilities')}</span>
                          <span className="font-mono">৳ {fmtNum(financialPosition.totalLiabilities)}</span>
                        </div>
                        <div className="flex justify-between font-black text-indigo-900 pt-2 border-t border-slate-300">
                          <span>{t('reports.pnlNetWorth')}</span>
                          <span className="font-mono text-sm text-indigo-700">৳ {fmtNum(financialPosition.netWorth)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 5. INVENTORY & STOCK VALUATION REPORT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'stock' && (
              <div className="space-y-5 erp-tab-enter">
                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiActiveProducts')}</span>
                    <span className="text-xl font-black text-slate-900 font-mono block mt-1">{t('reports.qtyTi', { count: fmtDig(inventoryMetrics.totalProducts) })}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiCatalogSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-emerald-600 block">{t('reports.kpiStockCost')}</span>
                    <span className="text-xl font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(inventoryMetrics.totalStockCost)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiStockCostSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-sky-600 block">{t('reports.kpiStockRetail')}</span>
                    <span className="text-xl font-black text-sky-700 font-mono block mt-1">৳ {fmtNum(inventoryMetrics.totalStockRetail)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.kpiStockRetailSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/40 shadow-xs">
                    <span className="text-[11px] font-black text-amber-900 block">{t('reports.kpiPotentialProfit')}</span>
                    <span className="text-xl font-black text-amber-700 font-mono block mt-1">৳ {fmtNum(inventoryMetrics.potentialProfit)}</span>
                    <span className="text-[10px] text-amber-600 font-bold block mt-1">{t('reports.kpiPotentialProfitSub')}</span>
                  </div>
                </div>

                {/* Filter and Search Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative w-64">
                      <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <Input
                        type="text"
                        placeholder={t('reports.searchStockPlaceholder')}
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="pl-9 h-9 text-xs rounded-lg bg-slate-50 border-slate-200 font-bold"
                      />
                    </div>

                    <Select value={stockCategoryFilter} onValueChange={(val: any) => setStockCategoryFilter(val || 'all')}>
                      <SelectTrigger className="h-9 w-40 text-xs font-bold rounded-lg bg-slate-50 border-slate-200">
                        <SelectValue placeholder={t('reports.allCategories')}>
                          {stockCategoryFilter === 'all' ? t('reports.allCategories') : td(stockCategoryFilter)}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="font-bengali text-xs">
                        <SelectItem value="all">{t('reports.allCategories')}</SelectItem>
                        {productCategories.map(cat => (
                          <SelectItem key={cat} value={cat}>{td(cat)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={stockStatusFilter} onValueChange={(v: any) => setStockStatusFilter(v)}>
                      <SelectTrigger className="h-9 w-36 text-xs font-bold rounded-lg bg-slate-50 border-slate-200">
                        <SelectValue placeholder={t('reports.stockStatusPlaceholder')}>
                          {stockStatusFilter === 'all'
                            ? t('reports.statusAllProducts')
                            : stockStatusFilter === 'in_stock'
                              ? t('reports.statusInStock')
                              : stockStatusFilter === 'low_stock'
                                ? t('reports.statusLowStockOption')
                                : t('reports.statusOutOfStockOption')}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="font-bengali text-xs">
                        <SelectItem value="all">{t('reports.statusAllProducts')}</SelectItem>
                        <SelectItem value="in_stock">{t('reports.statusInStock')}</SelectItem>
                        <SelectItem value="low_stock">{t('reports.statusLowStockOption')}</SelectItem>
                        <SelectItem value="out_of_stock">{t('reports.statusOutOfStockOption')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <span className="text-xs font-bold text-slate-500">
                    {t('reports.showingProductsCount', { count: fmtDig(filteredProducts.length) })}
                  </span>
                </div>

                {/* Stock Mobile Card View */}
                <div className="md:hidden space-y-2.5">
                  {filteredProducts.length === 0 ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                      {t('reports.noProductsFound')}
                    </div>
                  ) : (
                    filteredProducts.map((p) => {
                      const costTotal = (p.stock || 0) * (p.buyPrice || 0);
                      const retailTotal = (p.stock || 0) * (p.sellPrice || 0);
                      const potProfit = retailTotal - costTotal;
                      return (
                        <div key={p.id} className={cn("bg-white rounded-2xl border border-slate-200/90 border-l-4 p-3.5 shadow-xs space-y-2.5", p.stock <= 0 ? "border-l-rose-500" : p.stock <= 5 ? "border-l-amber-500" : "border-l-emerald-500")}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-black text-slate-900 truncate">{p.name}</p>
                              <p className="text-[10px] text-slate-500 font-medium">
                                {td(p.category)}{p.brand ? ` • ${p.brand}` : ''}
                              </p>
                            </div>
                            <span className={cn(
                              "px-2 py-0.5 rounded-full text-[11px] font-black font-mono shrink-0",
                              p.stock <= 0 ? "bg-rose-100 text-rose-700" :
                              p.stock <= 5 ? "bg-amber-100 text-amber-700" :
                              "bg-emerald-50 text-emerald-700"
                            )}>
                              {fmtDec(p.stock, 1)} {td(p.unit)}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
                              <span className="text-[10px] text-slate-500 block">{t('reports.buySellRateLabel')}</span>
                              <span className="font-bold text-slate-800 font-mono">৳{fmtNum(p.buyPrice)} / ৳{fmtNum(p.sellPrice)}</span>
                            </div>
                            <div className="bg-emerald-50/60 rounded-lg px-2.5 py-1.5">
                              <span className="text-[10px] text-slate-500 block">{t('reports.stockValueProfitLabel')}</span>
                              <span className="font-black text-slate-900 font-mono">৳{fmtNum(costTotal)}</span>
                              <span className="text-[10px] font-bold text-emerald-700 font-mono ml-1">(+৳{fmtNum(potProfit)})</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Stock Table (Desktop) */}
                <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-slate-50/80 text-[11px]">
                      <TableRow>
                        <TableHead className="w-10 text-center font-black">#</TableHead>
                        <TableHead className="font-black">{t('reports.colProductName')}</TableHead>
                        <TableHead className="font-black">{t('reports.colCategory')}</TableHead>
                        <TableHead className="font-black">{t('reports.colBrand')}</TableHead>
                        <TableHead className="text-center font-black">{t('reports.colCurrentStock')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colBuyPrice')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colSellPrice')}</TableHead>
                        <TableHead className="text-right font-black">{t('reports.colStockCostVal')}</TableHead>
                        <TableHead className="text-right font-black text-emerald-700">{t('reports.colPotentialProfit')}</TableHead>
                        <TableHead className="text-center font-black">{t('reports.colStatus')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProducts.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="text-center py-10 text-slate-400 font-bold text-xs">
                            {t('reports.noProductsFound')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredProducts.map((p, idx) => {
                          const costTotal = (p.stock || 0) * (p.buyPrice || 0);
                          const retailTotal = (p.stock || 0) * (p.sellPrice || 0);
                          const potProfit = retailTotal - costTotal;

                          return (
                            <TableRow key={p.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                              <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                              <TableCell className="font-bold text-slate-900">
                                {p.name}
                                {p.sku && <span className="text-[10px] text-slate-400 font-mono block">SKU: {p.sku}</span>}
                              </TableCell>
                              <TableCell className="font-medium text-slate-600">{td(p.category)}</TableCell>
                              <TableCell className="font-medium text-slate-600">{p.brand || '—'}</TableCell>
                              <TableCell className="text-center font-black font-mono">
                                <span className={cn(
                                  "px-2 py-0.5 rounded-full text-xs",
                                  p.stock <= 0 ? "bg-rose-100 text-rose-700" :
                                  p.stock <= 5 ? "bg-amber-100 text-amber-700" :
                                  "bg-emerald-50 text-emerald-700"
                                )}>
                                  {fmtDec(p.stock, 1)} {td(p.unit)}
                                </span>
                              </TableCell>
                              <TableCell className="text-right font-medium text-slate-700 font-mono">৳{fmtNum(p.buyPrice)}</TableCell>
                              <TableCell className="text-right font-bold text-slate-900 font-mono">৳{fmtNum(p.sellPrice)}</TableCell>
                              <TableCell className="text-right font-black text-slate-900 font-mono">৳{fmtNum(costTotal)}</TableCell>
                              <TableCell className="text-right font-bold text-emerald-600 font-mono">
                                +৳{fmtNum(potProfit)}
                              </TableCell>
                              <TableCell className="text-center">
                                {p.stock <= 0 ? (
                                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">{t('reports.badgeStockOut')}</span>
                                ) : p.stock <= 5 ? (
                                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded">{t('reports.badgeLowStock')}</span>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">{t('reports.badgeSufficient')}</span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 6. DUES & AGING SUMMARY REPORT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'dues' && (
              <div className="space-y-5 erp-tab-enter">
                {/* 3 KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white p-5 rounded-xl border border-rose-200 bg-rose-50/30 shadow-xs">
                    <span className="text-xs font-black text-rose-800 block">{t('reports.kpiCustomerReceivables')}</span>
                    <span className="text-2xl font-black text-rose-700 font-mono block mt-1">৳ {fmtNum(duesMetrics.totalCustomerDue)}</span>
                    <span className="text-[11px] text-slate-500 font-bold block mt-1">{t('reports.dueCustomersSub', { count: fmtDig(duesMetrics.dueCustomerCount) })}</span>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-xs font-black text-slate-700 block">{t('reports.kpiSupplierPayables')}</span>
                    <span className="text-2xl font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(duesMetrics.totalSupplierDue)}</span>
                    <span className="text-[11px] text-slate-500 font-bold block mt-1">{t('reports.dueSuppliersSub', { count: fmtDig(duesMetrics.dueSupplierCount) })}</span>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-teal-200 bg-teal-50/30 shadow-xs">
                    <span className="text-xs font-black text-teal-800 block">{t('reports.kpiNetBalance')}</span>
                    <span className="text-2xl font-black text-teal-700 font-mono block mt-1">
                      {duesMetrics.netReceivable >= 0 ? '+' : ''}৳ {fmtNum(duesMetrics.netReceivable)}
                    </span>
                    <span className="text-[11px] text-teal-600 font-bold block mt-1">{t('reports.kpiNetBalanceSub')}</span>
                  </div>
                </div>

                {/* Sub-tab Switcher & Search */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDuesSubTab('customers')}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                        duesSubTab === 'customers' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      {t('reports.subTabDueCustomers', { count: fmtDig(filteredDueCustomers.length) })}
                    </button>
                    <button
                      onClick={() => setDuesSubTab('suppliers')}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                        duesSubTab === 'suppliers' ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                    >
                      {t('reports.subTabDueSuppliers', { count: fmtDig(filteredDueSuppliers.length) })}
                    </button>
                  </div>

                  <div className="relative w-64">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <Input
                      type="text"
                      placeholder={t('reports.searchDuesPlaceholder')}
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="pl-9 h-8 text-xs rounded-lg bg-white border-slate-200 font-bold"
                    />
                  </div>
                </div>

                {/* Table: Customers with Dues */}
                {duesSubTab === 'customers' && (
                  <>
                  {/* Customers Dues Mobile Card View */}
                  <div className="md:hidden space-y-2.5">
                    {filteredDueCustomers.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                        {t('reports.noCustomerDues')}
                      </div>
                    ) : (
                      filteredDueCustomers.map((c) => (
                        <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-black text-slate-900 truncate">{c.name}</p>
                              <p className="text-[11px] font-mono text-slate-500">{fmtDig(c.phone || '—')}</p>
                              {c.address && <p className="text-[10px] text-slate-400 truncate">{c.address}</p>}
                            </div>
                            <div className="text-right shrink-0">
                              {c.totalDue > 0 && <p className="text-sm font-black text-rose-600 font-mono">৳{fmtNum(c.totalDue)}</p>}
                              {c.advanceBalance > 0 && <p className="text-[11px] font-bold text-emerald-600 font-mono">{t('reports.advanceColon')} ৳{fmtNum(c.advanceBalance)}</p>}
                            </div>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <Link href="/customers" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                              {t('reports.viewLedgerArrow')}
                            </Link>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-50/80 text-[11px]">
                        <TableRow>
                          <TableHead className="w-10 text-center font-black">#</TableHead>
                          <TableHead className="font-black">{t('reports.colCustomerFullName')}</TableHead>
                          <TableHead className="font-black">{t('reports.colMobilePhone')}</TableHead>
                          <TableHead className="font-black">{t('reports.colAddressArea')}</TableHead>
                          <TableHead className="text-right font-black text-rose-600">{t('reports.colCurrentDue')}</TableHead>
                          <TableHead className="text-right font-black text-emerald-600">{t('reports.colAdvanceDeposit')}</TableHead>
                          <TableHead className="text-center font-black">{t('reports.colLedger')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDueCustomers.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center py-10 text-slate-400 font-bold text-xs">
                              {t('reports.noCustomerDues')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredDueCustomers.map((c, idx) => (
                            <TableRow key={c.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                              <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                              <TableCell className="font-bold text-slate-900">{c.name}</TableCell>
                              <TableCell className="font-mono text-slate-600">{fmtDig(c.phone || '—')}</TableCell>
                              <TableCell className="text-slate-600">{c.address || '—'}</TableCell>
                              <TableCell className="text-right font-black text-rose-600 font-mono">
                                {c.totalDue > 0 ? `৳${fmtNum(c.totalDue)}` : '—'}
                              </TableCell>
                              <TableCell className="text-right font-bold text-emerald-600 font-mono">
                                {c.advanceBalance > 0 ? `৳${fmtNum(c.advanceBalance)}` : '—'}
                              </TableCell>
                              <TableCell className="text-center">
                                <Link href={`/customers`}>
                                  <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-indigo-600 hover:text-indigo-800 font-bold">
                                    {t('reports.viewLedgerArrow')}
                                  </Button>
                                </Link>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  </>
                )}

                {/* Table: Suppliers with Dues */}
                {duesSubTab === 'suppliers' && (
                  <>
                  {/* Suppliers Dues Mobile Card View */}
                  <div className="md:hidden space-y-2.5">
                    {filteredDueSuppliers.length === 0 ? (
                      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 font-bold text-xs">
                        {t('reports.noSupplierDues')}
                      </div>
                    ) : (
                      filteredDueSuppliers.map((s) => (
                        <div key={s.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-black text-slate-900 truncate">{s.name}</p>
                              {s.businessName && <p className="text-[11px] text-slate-600 truncate">{s.businessName}</p>}
                              <p className="text-[11px] font-mono text-slate-500">{fmtDig(s.phone || '—')}</p>
                            </div>
                            <p className="text-sm font-black text-rose-600 font-mono shrink-0">৳{fmtNum(s.totalDue)}</p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex justify-end">
                            <Link href="/suppliers" className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
                              {t('reports.viewLedgerArrow')}
                            </Link>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-50/80 text-[11px]">
                        <TableRow>
                          <TableHead className="w-10 text-center font-black">#</TableHead>
                          <TableHead className="font-black">{t('reports.colSupplierFullName')}</TableHead>
                          <TableHead className="font-black">{t('reports.colBusinessOrg')}</TableHead>
                          <TableHead className="font-black">{t('reports.colMobilePhone')}</TableHead>
                          <TableHead className="text-right font-black text-rose-600">{t('reports.colCurrentPayable')}</TableHead>
                          <TableHead className="text-center font-black">{t('reports.colLedger')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDueSuppliers.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-10 text-slate-400 font-bold text-xs">
                              {t('reports.noSupplierDues')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredDueSuppliers.map((s, idx) => (
                            <TableRow key={s.id} className="text-xs hover:bg-slate-50/60 border-b border-slate-100">
                              <TableCell className="text-center font-bold text-slate-400">{fmtDig(idx + 1)}</TableCell>
                              <TableCell className="font-bold text-slate-900">{s.name}</TableCell>
                              <TableCell className="text-slate-600">{s.businessName || '—'}</TableCell>
                              <TableCell className="font-mono text-slate-600">{fmtDig(s.phone || '—')}</TableCell>
                              <TableCell className="text-right font-black text-rose-600 font-mono">
                                ৳{fmtNum(s.totalDue)}
                              </TableCell>
                              <TableCell className="text-center">
                                <Link href={`/suppliers`}>
                                  <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-indigo-600 hover:text-indigo-800 font-bold">
                                    {t('reports.viewLedgerArrow')}
                                  </Button>
                                </Link>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  </>
                )}
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* 7. DAILY CASH & BANK CLOSING REPORT */}
            {/* ------------------------------------------------------------- */}
            {activeTab === 'daily_closing' && (
              <div className="space-y-6 erp-tab-enter">
                
                {/* Date Picker Bar for Daily Closing */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-700">{t('reports.selectClosingDate')}</span>
                    <input
                      type="date"
                      value={closingDate}
                      onChange={e => setClosingDate(e.target.value)}
                      className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-900 cursor-pointer outline-none"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setClosingDate(format(new Date(), 'yyyy-MM-dd'))}
                      className="h-8 text-xs font-bold rounded-lg"
                    >
                      {t('reports.todayBtn')}
                    </Button>
                  </div>
                  <span className="text-xs font-bold text-slate-500">
                    {t('reports.dateColon', { date: fmtDate(closingDate, 'dd MMMM yyyy (EEEE)') })}
                  </span>
                </div>

                {/* 5 Cash & Bank KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                    <span className="text-[11px] font-bold text-slate-500 block">{t('reports.kpiDayTotalSales')}</span>
                    <span className="text-xl font-black text-slate-900 font-mono block mt-1">৳ {fmtNum(dailyClosingMetrics.dayTotalSales)}</span>
                    <span className="text-[10px] text-slate-400 font-bold block mt-1">{t('reports.invoicesCount', { count: fmtDig(dailyClosingMetrics.dayOrdersCount) })}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-emerald-800 block">{t('reports.kpiDayCashIn')}</span>
                    <span className="text-xl font-black text-emerald-700 font-mono block mt-1">৳ {fmtNum(dailyClosingMetrics.dayCashIn)}</span>
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">{t('reports.kpiDayCashInSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-rose-200 bg-rose-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-rose-800 block">{t('reports.kpiDayCashOut')}</span>
                    <span className="text-xl font-black text-rose-700 font-mono block mt-1">৳ {fmtNum(dailyClosingMetrics.dayCashOut)}</span>
                    <span className="text-[10px] text-rose-600 font-bold block mt-1">{t('reports.kpiDayCashOutSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-teal-200 bg-teal-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-teal-800 block">{t('reports.kpiCurrentCashInHand')}</span>
                    <span className="text-xl font-black text-teal-700 font-mono block mt-1">৳ {fmtNum(totalCash)}</span>
                    <span className="text-[10px] text-teal-600 font-bold block mt-1">{t('reports.kpiLiveCashboxSub')}</span>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-blue-200 bg-blue-50/30 shadow-xs">
                    <span className="text-[11px] font-bold text-blue-800 block">{t('reports.kpiTotalBankBalance')}</span>
                    <span className="text-xl font-black text-blue-700 font-mono block mt-1">৳ {fmtNum(dailyClosingMetrics.totalBankBalance)}</span>
                    <span className="text-[10px] text-blue-600 font-bold block mt-1">{t('reports.bankAccountsCount', { count: fmtDig(banks.length) })}</span>
                  </div>
                </div>

                {/* Bank Accounts Section with Add Bank Button */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{t('reports.bankAccountsTitle')}</h3>
                      <p className="text-xs text-slate-500 font-medium">{t('reports.bankAccountsSubtitle')}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => setBankModalOpen(true)}
                      className="h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> {t('reports.addNewBankBtn')}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {banks.length === 0 ? (
                      <div className="col-span-full py-8 text-center text-xs text-slate-400 font-bold">
                        {t('reports.noBanksAdded')}
                      </div>
                    ) : (
                      banks.map(b => (
                        <div key={b.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between">
                          <div className="space-y-1">
                            <span className="font-black text-slate-900 text-xs block">{b.name}</span>
                            <span className="text-[11px] text-slate-500 font-mono block">{t('reports.accNoColon', { accNo: b.accNo || '—' })}</span>
                            {b.branch && <span className="text-[10px] text-slate-400 block">{t('reports.branchSuffix', { branch: b.branch })}</span>}
                          </div>
                          <div className="text-right">
                            <span className="text-base font-black text-blue-700 font-mono block">৳ {fmtNum(b.balance)}</span>
                            <span className="text-[10px] text-slate-400 font-bold block">{t('reports.currentBalanceLabel')}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* NEW BANK MODAL */}
      <Dialog open={bankModalOpen} onOpenChange={setBankModalOpen}>
        <DialogContent className="sm:max-w-[420px] font-bengali">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900">{t('reports.addBankModalTitle')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveBank} className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{t('reports.bankNameLabel')} <span className="text-rose-500">*</span></Label>
              <Input
                type="text"
                placeholder={t('reports.bankNamePlaceholder')}
                value={bankName}
                onChange={e => setBankName(e.target.value)}
                required
                className="h-9 text-xs rounded-lg font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{t('reports.bankAccNoLabel')}</Label>
              <Input
                type="text"
                placeholder={t('reports.bankAccNoPlaceholder')}
                value={bankAccNo}
                onChange={e => setBankAccNo(e.target.value)}
                className="h-9 text-xs rounded-lg font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{t('reports.bankBranchLabel')}</Label>
              <Input
                type="text"
                placeholder={t('reports.bankBranchPlaceholder')}
                value={bankBranch}
                onChange={e => setBankBranch(e.target.value)}
                className="h-9 text-xs rounded-lg font-bold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-bold text-slate-700">{t('reports.bankOpeningBalanceLabel')}</Label>
              <Input
                type="number"
                placeholder={t('reports.zeroPlaceholder')}
                value={bankBalance || ''}
                onChange={e => setBankBalance(Number(e.target.value) || 0)}
                className="h-9 text-xs rounded-lg font-bold"
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setBankModalOpen(false)} className="rounded-lg text-xs font-bold">
                {t('reports.cancel')}
              </Button>
              <Button type="submit" size="sm" disabled={isSubmittingBank} className="rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white">
                {isSubmittingBank ? t('reports.saving') : t('reports.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function ReportsLoadingFallback() {
  const { t } = useLanguage();
  return (
    <Shell>
      <div className="flex items-center justify-center min-h-[60vh] font-bengali text-slate-400 font-bold text-sm">
        {t('reports.loadingReports')}
      </div>
    </Shell>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<ReportsLoadingFallback />}>
      <MasterReportsContent />
    </Suspense>
  );
}
