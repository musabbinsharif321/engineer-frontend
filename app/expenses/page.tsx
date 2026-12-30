'use client';

import { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { Shell } from '@/components/Shell';
import { api } from '@/lib/api';
import {
  Plus, Search, Filter, ArrowUpRight, ArrowDownRight, Wallet,
  TrendingUp, Calendar, DollarSign, AlertCircle, CheckCircle2, Printer, UploadCloud, X,
  Building2, User, Phone, ShieldCheck, FileText, Check, ArrowLeft, Eye, Edit2,
  FileSpreadsheet, FileDown, Clock, PieChart, ChevronLeft, ChevronRight, Lightbulb,
  Zap, Droplets, Wifi, Smartphone, Home, Users, Truck, Wrench, Coffee, MoreVertical,
  Link as LinkIcon, RefreshCcw, Camera, BarChart3, ChevronDown, Settings, Layers
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format, isToday, isSameMonth, isSameYear } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { BengaliDatePicker } from '@/components/ui/BengaliDatePicker';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';
import {
  DEFAULT_EXPENSE_CATEGORY,
  DEFAULT_FIRST_EXPENSE_CATEGORY,
  STANDARD_EXPENSE_CATEGORY_KEYS,
} from '@/lib/i18n/domainMap';

export interface ExpenseItem {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  time?: string;
  vendor?: string;
  billNo?: string;
  accountNo?: string;
  status: 'paid' | 'due';
  paymentMethod?: 'Cash' | 'Bank';
  bankId?: string;
  note?: string;
  attachmentUrl?: string;
  createdAt: any;
}

interface Bank {
  id: string;
  name: string;
  accNo: string;
  balance: number;
}

// Category Definition Helper
const defaultCategories: Array<{ id: string; name: string; icon: any; color: string }> = [
  { id: 'all', name: STANDARD_EXPENSE_CATEGORY_KEYS.all, icon: Wallet, color: 'bg-emerald-50 text-emerald-700' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.electricity, name: STANDARD_EXPENSE_CATEGORY_KEYS.electricity, icon: Zap, color: 'bg-amber-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.water, name: STANDARD_EXPENSE_CATEGORY_KEYS.water, icon: Droplets, color: 'bg-blue-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.internet, name: STANDARD_EXPENSE_CATEGORY_KEYS.internet, icon: Wifi, color: 'bg-purple-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.mobile, name: STANDARD_EXPENSE_CATEGORY_KEYS.mobile, icon: Smartphone, color: 'bg-pink-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.shopRent, name: STANDARD_EXPENSE_CATEGORY_KEYS.shopRent, icon: Home, color: 'bg-rose-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.staffSalary, name: STANDARD_EXPENSE_CATEGORY_KEYS.staffSalary, icon: Users, color: 'bg-indigo-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.transport, name: STANDARD_EXPENSE_CATEGORY_KEYS.transport, icon: Truck, color: 'bg-teal-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.repair, name: STANDARD_EXPENSE_CATEGORY_KEYS.repair, icon: Wrench, color: 'bg-orange-500 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.refreshment, name: STANDARD_EXPENSE_CATEGORY_KEYS.refreshment, icon: Coffee, color: 'bg-yellow-600 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.general, name: STANDARD_EXPENSE_CATEGORY_KEYS.general, icon: Layers, color: 'bg-slate-600 text-white' },
  { id: STANDARD_EXPENSE_CATEGORY_KEYS.other, name: STANDARD_EXPENSE_CATEGORY_KEYS.other, icon: Layers, color: 'bg-slate-700 text-white' },
];

export default function ExpensePage() {
  const { canModifyData } = useAuth();
  const { isBn, t, td, formatDigits } = useLanguage();
  const fmtNum = useCallback((n: number) => formatDigits(n.toLocaleString(isBn ? 'bn-BD' : 'en-US')), [formatDigits, isBn]);
  const dateLocale = isBn ? bn : enUS;
  const fontClass = isBn ? 'font-bengali' : 'font-sans';
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [dbCategories, setDbCategories] = useState<{ id: number | string; name: string }[]>([]);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isUploadReceiptOpen, setIsUploadReceiptOpen] = useState(false);
  const [selectedExpenseForView, setSelectedExpenseForView] = useState<ExpenseItem | null>(null);

  // Compute all merged categories (default + database + from expenses)
  const allCategories = useMemo(() => {
    const list = defaultCategories.filter(c => c.id !== 'all');
    const existingNames = new Set(list.map(c => c.name.trim().toLowerCase()));

    dbCategories.forEach(dbCat => {
      if (dbCat.name && !existingNames.has(dbCat.name.trim().toLowerCase())) {
        existingNames.add(dbCat.name.trim().toLowerCase());
        list.push({
          id: dbCat.name,
          name: dbCat.name,
          icon: Layers,
          color: 'bg-indigo-600 text-white'
        });
      }
    });

    expenses.forEach(exp => {
      const cat = (exp.category || exp.title || '').trim();
      if (cat && !existingNames.has(cat.toLowerCase())) {
        existingNames.add(cat.toLowerCase());
        list.push({
          id: cat,
          name: cat,
          icon: Layers,
          color: 'bg-slate-600 text-white'
        });
      }
    });

    return list;
  }, [dbCategories, expenses]);

  // Floating Action Menu state (Fixed viewport popup identical to transactions page)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean }>({ top: 0, left: 0, openUp: false });
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);

  const handleToggleMenu = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 200; // flip upward if not enough space at bottom

    setOpenMenuId(id);
    setMenuPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.right - 176,
      openUp
    });
  };

  useEffect(() => {
    const handleDismiss = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-expense-menu]')) {
        setOpenMenuId(null);
      }
    };
    const handleScroll = () => setOpenMenuId(null);

    window.addEventListener('click', handleDismiss);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('click', handleDismiss);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  const [newExpense, setNewExpense] = useState({
    category: DEFAULT_FIRST_EXPENSE_CATEGORY as string,
    amount: 0,
    date: format(new Date(), 'yyyy-MM-dd'),
    status: 'paid' as 'paid' | 'due',
    paymentMethod: 'Cash' as 'Cash' | 'Bank',
    bankId: '',
    notes: '',
  });

  const handleOpenCreateExpense = () => {
    setEditingExpenseId(null);
    setNewExpense({
      category: allCategories[0]?.name || DEFAULT_FIRST_EXPENSE_CATEGORY,
      amount: 0,
      date: format(new Date(), 'yyyy-MM-dd'),
      status: 'paid',
      paymentMethod: 'Cash',
      bankId: banks[0]?.id || '',
      notes: '',
    });
    setIsAddExpenseOpen(true);
  };

  const handleEditExpense = (exp: ExpenseItem) => {
    setEditingExpenseId(exp.id);
    setNewExpense({
      category: exp.category || exp.title || DEFAULT_EXPENSE_CATEGORY,
      amount: exp.amount || 0,
      date: exp.date || format(new Date(), 'yyyy-MM-dd'),
      status: exp.status || 'paid',
      paymentMethod: exp.paymentMethod || 'Cash',
      bankId: exp.bankId || banks[0]?.id || '',
      notes: exp.note || '',
    });
    setIsAddExpenseOpen(true);
  };

  const fetchExpensesAndBanks = useCallback(async () => {
    try {
      const [list, bankList, catList] = await Promise.all([
        api.expenses.list(),
        api.banks.list(),
        api.expenseCategories.list()
      ]);

      const safeList = Array.isArray(list) ? list : [];
      setExpenses(safeList.map(e => ({
        id: String(e.id),
        title: e.title || e.category_name || DEFAULT_EXPENSE_CATEGORY,
        category: e.category_name || e.title || DEFAULT_EXPENSE_CATEGORY,
        amount: Number(e.amount || 0),
        date: e.date || new Date().toISOString().split('T')[0],
        vendor: e.reference_no || '',
        status: 'paid' as const,
        paymentMethod: e.payment_method === 'bank' ? 'Bank' : 'Cash',
        bankId: e.bank_account ? String(e.bank_account) : '',
        note: e.notes || '',
        createdAt: e.date
      })));

      const safeBanks = Array.isArray(bankList) ? bankList : [];
      setBanks(safeBanks.map(b => ({
        id: String(b.id),
        name: b.name,
        accNo: b.account_number || '',
        balance: Number(b.balance || 0)
      })));

      const safeCats = Array.isArray(catList) ? catList : [];
      setDbCategories(safeCats);
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      api.expenses.list(),
      api.banks.list(),
      api.expenseCategories.list()
    ]).then(([list, bankList, catList]) => {
      if (!isMounted) return;
      const safeList = Array.isArray(list) ? list : [];
      setExpenses(safeList.map(e => ({
        id: String(e.id),
        title: e.title || e.category_name || DEFAULT_EXPENSE_CATEGORY,
        category: e.category_name || e.title || DEFAULT_EXPENSE_CATEGORY,
        amount: Number(e.amount || 0),
        date: e.date || new Date().toISOString().split('T')[0],
        vendor: e.reference_no || '',
        status: 'paid' as const,
        paymentMethod: e.payment_method === 'bank' ? 'Bank' : 'Cash',
        bankId: e.bank_account ? String(e.bank_account) : '',
        note: e.notes || '',
        createdAt: e.date
      })));

      const safeBanks = Array.isArray(bankList) ? bankList : [];
      setBanks(safeBanks.map(b => ({
        id: String(b.id),
        name: b.name,
        accNo: b.account_number || '',
        balance: Number(b.balance || 0)
      })));

      const safeCats = Array.isArray(catList) ? catList : [];
      setDbCategories(safeCats);
      setLoading(false);
    }).catch(err => {
      console.error('Error fetching expenses:', err);
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleAddNewCategory = async () => {
    const name = newCategoryInput.trim();
    if (!name) return;
    try {
      const created = await api.expenseCategories.create({ name });
      setDbCategories(prev => [...prev, created]);
      setNewExpense(prev => ({ ...prev, category: created.name }));
      setNewCategoryInput('');
      setIsAddCategoryOpen(false);
      toast.success(t('expenses.toastCategoryCreated', { name }));
    } catch (err: any) {
      setNewExpense(prev => ({ ...prev, category: name }));
      setIsAddCategoryOpen(false);
      setNewCategoryInput('');
      toast.success(t('expenses.toastCategorySelected', { name }));
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory = (newExpense.category || '').trim();
    if (!finalCategory || newExpense.amount <= 0) {
      toast.error(t('expenses.toastValidationError'));
      return;
    }

    try {
      const stats = await api.dashboard.getStats();
      const isBank = newExpense.paymentMethod === 'Bank';
      if (isBank) {
        let availBank = stats.totalBank || 0;
        let bankTitle = t('expenses.methodBankShort');
        if (newExpense.bankId) {
          const selectedBankObj = banks.find(b => String(b.id) === String(newExpense.bankId));
          if (selectedBankObj) {
            availBank = selectedBankObj.balance;
            bankTitle = `'${selectedBankObj.name}'`;
          }
        }
        if (newExpense.amount > availBank) {
          toast.error(t('expenses.toastInsufficientBank', {
            bank: bankTitle,
            avail: fmtNum(availBank),
            amount: fmtNum(newExpense.amount),
          }));
          return;
        }
      } else {
        const availCash = stats.totalCash || 0;
        if (newExpense.amount > availCash) {
          toast.error(t('expenses.toastInsufficientCash', {
            avail: fmtNum(availCash),
            amount: fmtNum(newExpense.amount),
          }));
          return;
        }
      }
    } catch (err) {
      console.warn('Balance pre-check failed:', err);
    }

    try {
      const payload = {
        title: finalCategory,
        category_name: finalCategory,
        amount: newExpense.amount,
        date: newExpense.date,
        payment_method: newExpense.paymentMethod === 'Bank' ? 'bank' : 'cash',
        bank_account: newExpense.paymentMethod === 'Bank' && newExpense.bankId ? Number(newExpense.bankId) : null,
        notes: newExpense.notes?.trim() || '',
      };

      if (editingExpenseId) {
        await api.expenses.update(editingExpenseId, payload);
        toast.success(t('expenses.toastUpdated'));
      } else {
        await api.expenses.create(payload);
        toast.success(t('expenses.toastSaved'));
      }

      setIsAddExpenseOpen(false);
      setEditingExpenseId(null);
      fetchExpensesAndBanks();
    } catch (err: any) {
      console.error(err);
      toast.error(t('expenses.toastSaveError', { error: String(err.message || err) }));
    }
  };


  // Filtered Expenses
  const filteredExpenses = expenses.filter(exp => {
    const matchCategory = selectedCategory === 'all' ? true : (exp.category === selectedCategory || exp.title === selectedCategory);
    const query = (searchQuery || search || '').trim().toLowerCase();
    const matchSearch = !query ||
      exp.title?.toLowerCase().includes(query) ||
      td(exp.title).toLowerCase().includes(query) ||
      exp.vendor?.toLowerCase().includes(query) ||
      exp.billNo?.toLowerCase().includes(query) ||
      exp.category?.toLowerCase().includes(query) ||
      td(exp.category).toLowerCase().includes(query) ||
      exp.note?.toLowerCase().includes(query);
    return matchCategory && matchSearch;
  });

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const totalExpenses = filteredExpenses.length;
  const totalPages = Math.max(1, Math.ceil(totalExpenses / pageSize));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalExpenses);
  const paginatedExpenses = filteredExpenses.slice(startIndex, endIndex);

  // Safe Date Helper
  const safeDate = (val: any): Date | null => {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  // Calculate Stat Cards Numbers
  const todayExpenses = expenses.filter(e => {
    const d = safeDate(e.date || e.createdAt);
    return d ? isToday(d) : false;
  });
  const todaySum = todayExpenses.reduce((a, b) => a + (b.amount || 0), 0);
  const todayCount = todayExpenses.length;

  const monthExpenses = expenses.filter(e => {
    const d = safeDate(e.date || e.createdAt);
    return d ? isSameMonth(d, new Date()) : false;
  });
  const monthSum = monthExpenses.reduce((a, b) => a + (b.amount || 0), 0);
  const monthCount = monthExpenses.length;

  const yearExpenses = expenses.filter(e => {
    const d = safeDate(e.date || e.createdAt);
    return d ? isSameYear(d, new Date()) : false;
  });
  const yearSum = yearExpenses.reduce((a, b) => a + (b.amount || 0), 0);
  const yearCount = yearExpenses.length;

  // Budget Calculations
  const monthlyBudget = 150000;
  const budgetPercentage = Math.min(100, Math.round((monthSum / monthlyBudget) * 100));
  const remainingBudget = Math.max(0, monthlyBudget - monthSum);

  // Category Counts
  const getCategoryCount = (catName: string) => {
    if (catName === 'all') return expenses.length;
    return expenses.filter(e => e.category === catName).length;
  };

  // Donut Chart Category Breakdown (Real Data from Database)
  const currentMonthExpenses = expenses.filter(e => {
    const d = safeDate(e.date || e.createdAt);
    return d ? isSameMonth(d, new Date()) : false;
  });

  const categoryTotals = allCategories.map((c: any) => {
    const total = currentMonthExpenses.filter(e => e.category === c.id || e.category === c.name || e.title === c.name).reduce((a, b) => a + (b.amount || 0), 0);
    const pct = monthSum > 0 ? Math.round((total / monthSum) * 100) : 0;
    return { ...c, total, pct };
  }).filter((c: any) => c.total > 0);

  // Real Due / Unpaid Expenses from Database
  const dueExpensesList = expenses.filter(e => e.status === 'due');

  return (
    <Shell>
      <div className={cn("space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500", fontClass)}>
        
        {/* TOP HEADER BAR */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
          <div>
            <h1 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              {t('expenses.pageTitle')}
            </h1>
            <p className="text-xs text-slate-500 font-semibold mt-1">
              {t('expenses.pageSubtitle')}
            </p>
          </div>

          {/* RIGHT TOP ACTION BUTTONS */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {canModifyData && (
              <Button 
                onClick={handleOpenCreateExpense}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 sm:h-11 px-3.5 sm:px-5 rounded-xl shadow-lg shadow-emerald-600/20 active:scale-95 transition-all text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1" /> {t('expenses.addNewBtn')}
              </Button>
            )}

            <Button 
              variant="outline" 
              onClick={() => setIsUploadReceiptOpen(true)}
              className="h-9 sm:h-11 px-3 sm:px-4 rounded-xl border-slate-200 text-slate-700 bg-white font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              <Camera className="w-4 h-4 mr-1 text-blue-600" /> {t('expenses.receiptPhotoBtn')}
            </Button>

            <Button 
              variant="outline" 
              onClick={() => toast.info(t('expenses.recurringInfoToast'))}
              className="h-9 sm:h-11 px-3 sm:px-4 rounded-xl border-slate-200 text-slate-700 bg-white font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCcw className="w-4 h-4 mr-1 text-indigo-600" /> {t('expenses.recurringBtn')}
            </Button>

            <Button 
              variant="outline" 
              onClick={() => window.print()}
              className="h-9 sm:h-11 px-3 sm:px-4 rounded-xl border-slate-200 text-slate-700 bg-white font-bold text-xs hover:bg-slate-50 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 mr-1 text-slate-600" /> {t('expenses.reportBtn')} <ChevronDown className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>

        {/* TOP 4 STAT CARDS ROW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-5">
          
          {/* CARD 1: Today's Total Expense */}
          <Card className="bg-white border sm:border-2 border-slate-100/80 rounded-2xl p-2.5 sm:p-5 shadow-xs hover:border-emerald-200 transition-all">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold flex-shrink-0">
                <Wallet className="w-4 h-4 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('expenses.todayTotalLabel')}</p>
                <h3 className="text-[15px] sm:text-2xl font-black text-slate-900 mt-0.5 truncate">৳ {fmtNum(todaySum)}</h3>
                <div className="hidden sm:flex items-center gap-2 mt-1">
                  <span className="text-[11px] text-slate-500 font-semibold">{t('expenses.entriesCount', { count: formatDigits(todayCount) })}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* CARD 2: This Month's Expense */}
          <Card className="bg-white border sm:border-2 border-slate-100/80 rounded-2xl p-2.5 sm:p-5 shadow-xs hover:border-blue-200 transition-all">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold flex-shrink-0">
                <Calendar className="w-4 h-4 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('expenses.monthTotalLabel')}</p>
                <h3 className="text-[15px] sm:text-2xl font-black text-blue-700 mt-0.5 truncate">৳ {fmtNum(monthSum)}</h3>
                <div className="hidden sm:flex items-center gap-2 mt-1">
                  <span className="text-[11px] text-slate-500 font-semibold">{t('expenses.entriesCount', { count: formatDigits(monthCount) })}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* CARD 3: This Year's Expense */}
          <Card className="bg-white border sm:border-2 border-slate-100/80 rounded-2xl p-2.5 sm:p-5 shadow-xs hover:border-purple-200 transition-all">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold flex-shrink-0">
                <TrendingUp className="w-4 h-4 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('expenses.yearTotalLabel')}</p>
                <h3 className="text-[15px] sm:text-2xl font-black text-purple-700 mt-0.5 truncate">৳ {fmtNum(yearSum)}</h3>
                <div className="hidden sm:flex items-center gap-2 mt-1">
                  <span className="text-[11px] text-slate-500 font-semibold">{t('expenses.entriesCount', { count: formatDigits(yearCount) })}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* CARD 4: Budget vs Expense (This Month) */}
          <Card className="bg-white border sm:border-2 border-slate-100/80 rounded-2xl p-2.5 sm:p-5 shadow-xs hover:border-amber-200 transition-all">
            <div className="space-y-1.5 sm:space-y-2 min-w-0">
              <div className="flex justify-between items-center gap-1">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">{t('expenses.budgetThisMonth')}</p>
                <span className="text-sm sm:text-xl font-black text-amber-500 shrink-0">{formatDigits(budgetPercentage)}%</span>
              </div>
              
              <p className="text-[11px] sm:text-xs font-bold text-slate-800 truncate">
                ৳ {fmtNum(monthSum)} / ৳ {fmtNum(monthlyBudget)}
              </p>

              {/* PROGRESS BAR */}
              <div className="w-full bg-slate-100 h-2 sm:h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-amber-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${budgetPercentage}%` }}
                ></div>
              </div>

              <p className="hidden sm:block text-[11px] font-bold text-emerald-600 pt-1">
                {t('expenses.remainingBudget', { amount: fmtNum(remainingBudget) })}
              </p>
            </div>
          </Card>

        </div>

        {/* MAIN 3-COLUMN LAYOUT GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* MOBILE HORIZONTAL CATEGORY STRIP (lg:hidden) */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[defaultCategories[0], ...allCategories].map((cat: any) => {
              const isSelected = selectedCategory === cat.id || selectedCategory === cat.name;
              const count = getCategoryCount(cat.id === 'all' ? 'all' : (cat.name || cat.id));
              return (
                <button
                  key={cat.id || cat.name}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id === 'all' ? 'all' : cat.name)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border flex items-center gap-1.5 shrink-0",
                    isSelected
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200"
                  )}
                >
                  <span>{td(cat.name)}</span>
                  <span className={cn("text-[10px] px-1.5 py-0.2 rounded-full", isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>
                    {formatDigits(count)}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsAddCategoryOpen(true)}
              className="px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border border-dashed border-emerald-300 bg-emerald-50/70 text-emerald-700 flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> {t('expenses.addShort')}
            </button>
          </div>

          {/* COLUMN 1 (LEFT ~2.5 COLUMNS): Expense Categories (Desktop Sidebar) */}
          <div className="hidden lg:block lg:col-span-3 space-y-4">
            <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" /> {t('expenses.categoriesTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAddCategoryOpen(true)}
                  className="text-emerald-600 hover:text-emerald-700 text-xs font-bold flex items-center gap-0.5 cursor-pointer"
                  title={t('expenses.addCategoryTooltip')}
                >
                  <Plus className="w-3.5 h-3.5" /> {t('expenses.addShort')}
                </button>
              </div>

              <div className="space-y-1">
                {[defaultCategories[0], ...allCategories].map((cat: any) => {
                  const IconComp = cat.icon || Layers;
                  const isSelected = selectedCategory === cat.id || selectedCategory === cat.name;
                  const count = getCategoryCount(cat.id === 'all' ? 'all' : (cat.name || cat.id));
                  return (
                    <button
                      key={cat.id || cat.name}
                      onClick={() => setSelectedCategory(cat.id === 'all' ? 'all' : cat.name)}
                      className={cn(
                        "w-full flex items-center justify-between p-2.5 rounded-xl font-bold text-xs transition-all",
                        isSelected 
                          ? "bg-emerald-50 text-emerald-700 shadow-xs border border-emerald-200" 
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center text-xs", 
                          isSelected ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
                        )}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span>{td(cat.name)}</span>
                      </div>

                      <span className={cn("px-2 py-0.5 rounded-md text-[11px] font-bold",
                        isSelected ? "bg-emerald-200/60 text-emerald-900" : "bg-slate-100 text-slate-500"
                      )}>
                        {formatDigits(count)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <Button 
                variant="outline" 
                onClick={() => setIsAddCategoryOpen(true)}
                className="w-full h-10 rounded-xl border-slate-200 text-slate-700 font-bold text-xs mt-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> {t('expenses.createNewCategoryBtn')}
              </Button>
            </Card>
          </div>

          {/* COLUMN 2 (CENTER ~6 COLUMNS): Expense Timeline */}
          <div className="lg:col-span-6 space-y-4">
            <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs p-3.5 sm:p-5 space-y-4 sm:space-y-5">
              
              {/* TIMELINE HEADER & SEARCH CONTROLS */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-slate-100 pb-3 sm:pb-4">
                <h3 className="font-black text-slate-900 text-sm sm:text-base">{t('expenses.timelineTitle')}</h3>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-48">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input 
                      placeholder={t('expenses.searchPlaceholder')} 
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="rounded-xl h-9 pl-9 text-xs bg-slate-50/60 border-slate-200"
                    />
                  </div>

                  <Button variant="outline" className="h-9 px-3 rounded-xl border-slate-200 text-slate-600 font-bold text-xs">
                    <Filter className="w-3.5 h-3.5 mr-1" /> {t('expenses.filterBtn')}
                  </Button>

                  <Select value={sortOrder} onValueChange={(v: string | null) => { if (v === 'asc' || v === 'desc') setSortOrder(v); }}>
                    <SelectTrigger className="h-9 w-32 rounded-xl bg-slate-50/60 border-slate-200 text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={cn(fontClass, "text-xs font-bold")}>
                      <SelectItem value="desc">{t('expenses.sortNewest')}</SelectItem>
                      <SelectItem value="asc">{t('expenses.sortOldest')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* TIMELINE EXPENSE LIST */}
              <div className="space-y-4">
                {loading ? (
                  <p className="text-center py-12 text-slate-400 font-bold text-sm">{t('expenses.loading')}</p>
                ) : filteredExpenses.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 space-y-2">
                    <Wallet className="w-10 h-10 mx-auto opacity-20" />
                    <p className="font-bold text-sm">{t('expenses.noHistory')}</p>
                  </div>
                ) : (
                  paginatedExpenses.map((exp) => {
                    const catObj = allCategories.find((c: any) => c.id === exp.category || c.name === exp.category || c.name === exp.title) || defaultCategories[10];
                    const IconComp = catObj?.icon || Layers;
                    const expDate = safeDate(exp.date) || new Date();
                    return (
                      <div 
                        key={exp.id} 
                        onClick={() => setSelectedExpenseForView(exp)}
                        className="flex gap-2.5 sm:gap-4 items-start p-3 sm:p-3.5 hover:bg-slate-100/90 rounded-2xl transition-all border border-slate-200/70 sm:border-slate-100/60 shadow-2xs sm:shadow-none cursor-pointer group"
                      >
                        
                        {/* LEFT DATE STAMP */}
                        <div className="w-11 sm:w-20 text-center flex-shrink-0 pt-0.5">
                          <p className="text-base sm:text-lg font-black text-slate-900 leading-none">
                            {formatDigits(format(expDate, 'dd'))}
                          </p>
                          <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                            {formatDigits(format(expDate, 'MMM, yyyy', { locale: dateLocale }))}
                          </p>
                        </div>

                        {/* CATEGORY ICON CIRCLE */}
                        <div className={cn("w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5", catObj?.color || 'bg-slate-600 text-white')}>
                          <IconComp className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>

                        {/* EXPENSE DETAILS */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="font-black text-slate-900 text-sm group-hover:text-blue-600 transition-colors truncate">{td(exp.title)}</h4>
                              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mt-0.5">
                                <p className="text-[11px] sm:text-xs text-slate-500 font-semibold">{td(exp.category || DEFAULT_EXPENSE_CATEGORY)}</p>
                                {exp.note && (
                                  <span className="text-[10px] sm:text-[11px] text-slate-600 bg-slate-100 border border-slate-200/70 px-1.5 sm:px-2 py-0.5 rounded-md font-medium max-w-[160px] sm:max-w-md truncate" title={exp.note}>
                                    📝 {exp.note}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* AMOUNT & STATUS BADGE */}
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm sm:text-base font-black text-slate-900">
                                ৳ {fmtNum(exp.amount || 0)}
                              </p>
                              <span className={cn("inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 sm:mt-1",
                                exp.status === 'paid' ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                              )}>
                                {td(exp.status)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 3-DOT ACTION MENU BUTTON */}
                        <div className="flex items-center gap-1 flex-shrink-0 self-center" onClick={(e) => e.stopPropagation()}>
                          <button 
                            type="button"
                            onClick={(e) => handleToggleMenu(e, exp.id)}
                            className={cn(
                              "p-2 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer focus:outline-none",
                              openMenuId === exp.id && "bg-slate-200 text-slate-900"
                            )}
                            title={t('expenses.actionMenuTitle')}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>

                      </div>
                    );
                  })
                )}
              </div>

              {/* TIMELINE PAGINATION CONTROLS */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="text-slate-500 font-semibold">
                    {t('expenses.paginationShowing', {
                      total: formatDigits(totalExpenses),
                      start: formatDigits(totalExpenses > 0 ? startIndex + 1 : 0),
                      end: formatDigits(endIndex),
                      page: formatDigits(validCurrentPage),
                      pages: formatDigits(totalPages),
                    })}
                  </span>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 font-bold border-l pl-3 border-slate-200">
                    <span>{t('expenses.perPageLabel')}</span>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="h-7 px-2 rounded-md border border-slate-200 bg-white font-bold text-slate-700 cursor-pointer text-xs"
                    >
                      <option value={5}>{t('expenses.perPageOption', { count: formatDigits(5) })}</option>
                      <option value={10}>{t('expenses.perPageOption', { count: formatDigits(10) })}</option>
                      <option value={20}>{t('expenses.perPageOption', { count: formatDigits(20) })}</option>
                      <option value={50}>{t('expenses.perPageOption', { count: formatDigits(50) })}</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1 font-bold">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={validCurrentPage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 mr-0.5" /> {t('expenses.prevPage')}
                  </Button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === totalPages || Math.abs(p - validCurrentPage) <= 1)
                      .map((page, idx, arr) => {
                        const prev = arr[idx - 1];
                        const showEllipsis = prev && page - prev > 1;
                        return (
                          <div key={page} className="flex items-center gap-1">
                            {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                            <button
                              type="button"
                              onClick={() => setCurrentPage(page)}
                              className={cn(
                                "w-8 h-8 rounded-md text-xs font-bold transition-all border cursor-pointer",
                                validCurrentPage === page
                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                              )}
                            >
                              {formatDigits(page)}
                            </button>
                          </div>
                        );
                      })}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={validCurrentPage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    {t('expenses.nextPage')} <ChevronRight className="w-4 h-4 ml-0.5" />
                  </Button>
                </div>
              </div>

            </Card>
          </div>

          {/* COLUMN 3 (RIGHT ~3.5 COLUMNS): Expense Breakdown, Upcoming Bills & Quick Actions */}
          <div className="lg:col-span-3 space-y-5">
            
            {/* CARD A: Expense Breakdown (This Month) */}
            <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs p-5 space-y-4">
              <h3 className="font-black text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-purple-600" /> {t('expenses.analysisTitle')}
              </h3>

              {/* DYNAMIC CATEGORY BREAKDOWN LIST */}
              <div className="space-y-2.5 text-xs font-semibold">
                {categoryTotals.length === 0 ? (
                  <p className="text-center py-4 text-slate-400 font-bold text-xs">{t('expenses.noMonthEntries')}</p>
                ) : (
                  categoryTotals.map((cat: any) => (
                    <div key={cat.id || cat.name} className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2.5 h-2.5 rounded-full", cat.color.split(' ')[0])}></span>
                        <span className="text-slate-700">{td(cat.name)}</span>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatDigits(cat.pct)}% <span className="text-slate-400 font-normal">(৳ {fmtNum(cat.total)})</span>
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-500">{t('expenses.totalExpenseLabel')}</span>
                <span className="text-lg font-black text-emerald-600">৳ {fmtNum(monthSum)}</span>
              </div>
            </Card>

            {/* CARD B: Upcoming & Due Bills (Real from Database) */}
            <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs p-5 space-y-3">
              <h3 className="font-black text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" /> {t('expenses.upcomingBillsTitle')}
              </h3>

              <div className="space-y-3 text-xs">
                {dueExpensesList.length === 0 ? (
                  <div className="text-center py-6 text-slate-400 space-y-1">
                    <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 opacity-60" />
                    <p className="font-bold text-xs text-slate-600">{t('expenses.noDueBills')}</p>
                    <p className="text-[10px] text-slate-400">{t('expenses.allBillsPaid')}</p>
                  </div>
                ) : (
                  dueExpensesList.map((due) => (
                    <div key={due.id} className="p-3 bg-amber-50/50 border border-amber-200/60 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{td(due.title)}</p>
                        <p className="text-[10px] text-slate-500">{t('expenses.dateColon', { date: formatDigits(due.date) })}</p>
                      </div>
                      <span className="font-black text-rose-600">৳ {fmtNum(due.amount || 0)}</span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* CARD C: Quick Actions (4 Tiles) */}
            <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs p-5 space-y-3">
              <h3 className="font-black text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-600" /> {t('expenses.quickActionsTitle')}
              </h3>

              <div className="grid grid-cols-2 gap-2.5">
                
                <button 
                  onClick={handleOpenCreateExpense}
                  className="p-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-2xl text-center space-y-1.5 transition-all group cursor-pointer"
                >
                  <Plus className="w-5 h-5 mx-auto text-emerald-600 group-hover:scale-110 transition-transform" />
                  <p className="text-[11px] font-black text-emerald-900">{t('expenses.quickAddExpense')}</p>
                </button>

                <button 
                  onClick={() => setIsUploadReceiptOpen(true)}
                  className="p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-2xl text-center space-y-1.5 transition-all group cursor-pointer"
                >
                  <Camera className="w-5 h-5 mx-auto text-blue-600 group-hover:scale-110 transition-transform" />
                  <p className="text-[11px] font-black text-blue-900">{t('expenses.quickUploadBill')}</p>
                </button>

                <button 
                  onClick={() => toast.info(t('expenses.recurringInfoToast'))}
                  className="p-3 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-2xl text-center space-y-1.5 transition-all group cursor-pointer"
                >
                  <RefreshCcw className="w-5 h-5 mx-auto text-purple-600 group-hover:scale-110 transition-transform" />
                  <p className="text-[11px] font-black text-purple-900">{t('expenses.quickRecurring')}</p>
                </button>

                <button 
                  onClick={() => window.print()}
                  className="p-3 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-2xl text-center space-y-1.5 transition-all group cursor-pointer"
                >
                  <BarChart3 className="w-5 h-5 mx-auto text-orange-600 group-hover:scale-110 transition-transform" />
                  <p className="text-[11px] font-black text-orange-900">{t('expenses.quickViewReport')}</p>
                </button>

              </div>
            </Card>

          </div>

        </div>

      </div>

      {/* ADD / EDIT EXPENSE MODAL */}
      <Dialog open={isAddExpenseOpen} onOpenChange={setIsAddExpenseOpen}>
        <DialogContent className={cn("max-w-md rounded-3xl p-4 sm:p-6 bg-white", fontClass)}>
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              {editingExpenseId ? (
                <>
                  <Edit2 className="w-5 h-5 text-amber-600" /> {t('expenses.editModalTitle')}
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 text-emerald-600" /> {t('expenses.addModalTitle')}
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveExpense} className="space-y-4 pt-2">
            
            {/* Category selection */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-700">{t('expenses.categoryLabel')}</Label>
                <button
                  type="button"
                  onClick={() => setIsAddCategoryOpen(true)}
                  className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> {t('expenses.createCategoryInline')}
                </button>
              </div>

              <Select value={newExpense.category} onValueChange={(v: string | null) => {
                if (v === '__add_new__') {
                  setIsAddCategoryOpen(true);
                } else if (v) {
                  setNewExpense({ ...newExpense, category: v });
                }
              }}>
                <SelectTrigger className="rounded-xl h-11 bg-white border-slate-200 text-xs font-bold">
                  <SelectValue placeholder={t('expenses.selectCategoryPlaceholder')} />
                </SelectTrigger>
                <SelectContent className={cn(fontClass, "text-xs font-bold max-h-64")}>
                  {allCategories.map((c: any) => (
                    <SelectItem key={c.id || c.name} value={c.name}>{td(c.name)}</SelectItem>
                  ))}
                  <SelectItem value="__add_new__" className="text-emerald-600 font-bold border-t border-slate-100">
                    {t('expenses.writeNewCategoryOption')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('expenses.amountLabel')}</Label>
              <div className="relative">
                <Input 
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={newExpense.amount || ''}
                  onChange={e => setNewExpense({ ...newExpense, amount: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00" 
                  className="rounded-xl h-11 font-black text-emerald-600 text-base pl-8"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">৳</span>
              </div>
            </div>

            {/* Date */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('expenses.dateLabel')}</Label>
              <BengaliDatePicker 
                value={newExpense.date}
                onChange={val => setNewExpense({ ...newExpense, date: val })}
                placeholder={t('expenses.datePlaceholder')}
                className="w-full"
              />
            </div>

            {/* Payment Method */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('expenses.paymentMethodLabel')}</Label>
              <Select value={newExpense.paymentMethod} onValueChange={(v: string | null) => { if (v === 'Cash' || v === 'Bank') setNewExpense({ ...newExpense, paymentMethod: v }); }}>
                <SelectTrigger className="rounded-xl h-11 bg-white border-slate-200 text-xs font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={cn(fontClass, "text-xs font-bold")}>
                  <SelectItem value="Cash">{t('expenses.methodCash')}</SelectItem>
                  <SelectItem value="Bank">{t('expenses.methodBank')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Bank Account (if Bank selected) */}
            {newExpense.paymentMethod === 'Bank' && (
              <div className="space-y-1.5 animate-in fade-in duration-200">
                <Label className="text-xs font-bold text-slate-700">{t('expenses.bankAccountLabel')}</Label>
                <Select value={newExpense.bankId} onValueChange={(v: string | null) => { if (v) setNewExpense({ ...newExpense, bankId: v }); }}>
                  <SelectTrigger className="rounded-xl h-11 bg-white border-slate-200 text-xs font-bold">
                    <SelectValue placeholder={t('expenses.selectBankPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent className={cn(fontClass, "text-xs font-bold")}>
                    {banks.map(b => (
                      <SelectItem key={b.id} value={b.id}>
                        {t('expenses.bankBalanceOption', {
                          name: b.name,
                          accNo: formatDigits(b.accNo),
                          balance: fmtNum(b.balance),
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Notes / Description */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('expenses.notesLabel')}</Label>
              <textarea
                value={newExpense.notes}
                onChange={e => setNewExpense({ ...newExpense, notes: e.target.value })}
                placeholder={t('expenses.notesPlaceholder')}
                rows={2}
                className="w-full rounded-xl p-3 bg-white border border-slate-200 text-xs font-semibold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all resize-none"
              />
            </div>

            <DialogFooter className="grid grid-cols-2 gap-3 pt-3">
              <Button type="button" variant="outline" onClick={() => { setIsAddExpenseOpen(false); setEditingExpenseId(null); }} className="h-11 rounded-xl font-bold text-slate-600 cursor-pointer">
                {t('expenses.cancel')}
              </Button>
              <Button type="submit" className={cn("h-11 text-white rounded-xl font-bold cursor-pointer", editingExpenseId ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700")}>
                {editingExpenseId ? t('expenses.updateBtn') : t('expenses.saveBtn')}
              </Button>
            </DialogFooter>

          </form>
        </DialogContent>
      </Dialog>

      {/* ADD NEW CATEGORY MODAL */}
      <Dialog open={isAddCategoryOpen} onOpenChange={setIsAddCategoryOpen}>
        <DialogContent className={cn("max-w-xs rounded-2xl p-4 sm:p-5 bg-white", fontClass)}>
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900">
              {t('expenses.newCategoryModalTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <Input
              value={newCategoryInput}
              onChange={e => setNewCategoryInput(e.target.value)}
              placeholder={t('expenses.categoryNamePlaceholder')}
              className="rounded-xl h-10 text-xs font-bold"
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddNewCategory();
                }
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setIsAddCategoryOpen(false)} className="h-9 rounded-xl text-xs font-bold">
                {t('expenses.cancel')}
              </Button>
              <Button onClick={handleAddNewCategory} className="bg-emerald-600 hover:bg-emerald-700 text-white h-9 rounded-xl text-xs font-bold">
                {t('expenses.addBtn')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* UPLOAD RECEIPT MODAL */}
      <Dialog open={isUploadReceiptOpen} onOpenChange={setIsUploadReceiptOpen}>
        <DialogContent className={cn("max-w-md rounded-3xl p-4 sm:p-6 bg-white", fontClass)}>
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Camera className="w-5 h-5 text-blue-600" /> {t('expenses.uploadModalTitle')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2 text-center">
            <div className="border-2 border-dashed border-blue-200 hover:border-blue-400 transition-colors rounded-2xl p-8 bg-blue-50/30 cursor-pointer">
              <UploadCloud className="w-10 h-10 text-blue-500 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-800">{t('expenses.uploadDropPrompt')}</p>
              <p className="text-[10px] text-slate-400 mt-1">{t('expenses.uploadMaxSize')}</p>
            </div>
            <DialogFooter className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setIsUploadReceiptOpen(false)} className="rounded-xl h-10 font-bold text-xs cursor-pointer">
                {t('expenses.cancel')}
              </Button>
              <Button onClick={() => { toast.success(t('expenses.uploadSuccessToast')); setIsUploadReceiptOpen(false); }} className="bg-blue-600 text-white rounded-xl h-10 font-bold text-xs cursor-pointer">
                {t('expenses.uploadBtn')}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>


      {/* VIEW EXPENSE DETAILS MODAL */}
      {selectedExpenseForView && (
        <Dialog open={!!selectedExpenseForView} onOpenChange={() => setSelectedExpenseForView(null)}>
          <DialogContent className={cn("max-w-md rounded-3xl p-4 sm:p-6 bg-white space-y-4", fontClass)}>
            <DialogHeader>
              <DialogTitle className="text-xl font-black text-slate-900 flex items-center justify-between">
                <span>{t('expenses.detailsModalTitle')}</span>
                <span className="text-xs font-mono text-slate-400">{formatDigits(selectedExpenseForView.date)}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="p-4 bg-slate-50 rounded-2xl space-y-3 text-xs border border-slate-100">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">{t('expenses.detailNameLabel')}</span>
                <span className="font-black text-slate-900">{td(selectedExpenseForView.title)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">{t('expenses.detailCategoryLabel')}</span>
                <span className="font-bold text-blue-700">
                  {td(allCategories.find((c: any) => c.id === selectedExpenseForView.category || c.name === selectedExpenseForView.category)?.name || selectedExpenseForView.category || selectedExpenseForView.title)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">{t('expenses.detailAmountLabel')}</span>
                <span className="font-black text-base text-rose-600">৳ {fmtNum(selectedExpenseForView.amount || 0)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">{t('expenses.detailVendorLabel')}</span>
                <span className="font-semibold text-slate-800">{selectedExpenseForView.vendor || '—'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">{t('expenses.detailMethodLabel')}</span>
                <span className="font-bold text-slate-700">{selectedExpenseForView.paymentMethod === 'Bank' ? t('expenses.methodBankShort') : t('expenses.methodCashShort')}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">{t('expenses.detailStatusLabel')}</span>
                <span className={cn("font-bold", selectedExpenseForView.status === 'paid' ? "text-emerald-600" : "text-rose-600")}>
                  {td(selectedExpenseForView.status)}
                </span>
              </div>
              {selectedExpenseForView.note && (
                <div className="pt-2 border-t border-slate-200/60">
                  <span className="text-slate-500 block mb-1">{t('expenses.detailNotesLabel')}</span>
                  <p className="font-semibold text-slate-800 bg-white p-2.5 rounded-xl border border-slate-200/70 whitespace-pre-wrap">{selectedExpenseForView.note}</p>
                </div>
              )}
            </div>

            <DialogFooter className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Button 
                type="button"
                variant="outline"
                onClick={() => {
                  const exp = selectedExpenseForView;
                  setSelectedExpenseForView(null);
                  handleEditExpense(exp);
                }} 
                className="rounded-xl font-bold text-xs text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100"
              >
                <Edit2 className="w-3.5 h-3.5 mr-1 text-amber-600" />
                <span>{t('expenses.editShort')}</span>
              </Button>
              <Button 
                type="button"
                variant="outline"
                onClick={() => window.print()} 
                className="rounded-xl font-bold text-xs text-blue-700 border-blue-300 bg-blue-50 hover:bg-blue-100"
              >
                <Printer className="w-3.5 h-3.5 mr-1 text-blue-600" />
                <span>{t('expenses.printShort')}</span>
              </Button>
              <Button 
                type="button"
                onClick={() => setSelectedExpenseForView(null)} 
                className="bg-slate-900 text-white rounded-xl font-bold text-xs"
              >
                {t('expenses.closeBtn')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* 3-DOT FLOATING ACTIONS PORTAL MENU */}
      {openMenuId && (() => {
        const targetExp = expenses.find(e => e.id === openMenuId);
        if (!targetExp) return null;
        return (
          <div 
            data-expense-menu
            style={{
              position: 'fixed',
              top: menuPos.openUp ? undefined : `${menuPos.top}px`,
              bottom: menuPos.openUp ? `${window.innerHeight - menuPos.top}px` : undefined,
              left: `${menuPos.left}px`,
              zIndex: 999999
            }}
            className={cn("w-44 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 animate-in fade-in-0 zoom-in-95 duration-100", fontClass)}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(null);
                setSelectedExpenseForView(targetExp);
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t('expenses.menuViewDetails')}</span>
            </button>

            {canModifyData && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenMenuId(null);
                  handleEditExpense(targetExp);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Edit2 className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{t('expenses.menuEdit')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(null);
                setSelectedExpenseForView(targetExp);
                setTimeout(() => window.print(), 200);
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t('expenses.menuPrintVoucher')}</span>
            </button>

          </div>
        );
      })()}

    </Shell>
  );
}
