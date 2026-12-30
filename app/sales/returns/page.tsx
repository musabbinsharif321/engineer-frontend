'use client';

import { useState, useEffect, useCallback } from 'react';
import { Shell } from '@/components/Shell';
import { api, TransactionData } from '@/lib/api';
import { 
  RotateCcw, Search, Plus, Package, User, DollarSign, FileText, X, 
  ShoppingCart, AlertCircle, Trash2, ArrowRight, CheckCircle2, RefreshCw, Calendar,
  Filter, ChevronUp, ChevronDown, ArrowLeft, Lightbulb, Printer, Edit2, Eye, Receipt,
  Check, ShieldAlert, Sparkles, ChevronLeft, ChevronRight, Banknote, CreditCard
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { formatProductName } from '@/lib/bengaliUtils';
import { CustomerSearchSelect } from '@/components/CustomerSearchSelect';
import { ProductSearchSelect, ProductOption } from '@/components/ProductSearchSelect';
import { CascadingProductSelector, SelectedProductDetails } from '@/components/CascadingProductSelector';
import { ReturnInvoiceMemo } from '@/components/ReturnInvoiceMemo';
import { SalesReturnDetailsView } from '@/components/SalesReturnDetailsView';
import { BengaliDateRangePicker } from '@/components/ui/BengaliDateRangePicker';
import { printElement } from '@/lib/printUtils';
import { TableRowActionMenu } from '@/components/TableRowActionMenu';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';

interface ReturnEntry {
  id: string;
  invoiceNo?: string;
  customerName: string;
  customerId: string;
  totalReturnValue: number;
  totalNewTakenValue: number;
  netRefundValue: number;
  dueAdjusted: number;
  cashRefundPaid: number;
  paymentMethod?: string;
  bankAccountId?: string;
  returnedItems: ReturnItem[];
  newTakenItems: ReturnItem[];
  reason: string;
  status?: string;
  createdAt: any;
}

interface ReturnItem {
  id: string;
  name: string;
  quantity: number;
  maxQuantity?: number;
  soldQuantity?: number;
  alreadyReturnedQty?: number;
  price: number;
  unit: string;
  condition?: 'good' | 'damaged';
  invoiceNo?: string;
}

interface Product {
  id: string;
  name: string;
  sellPrice: number;
  stock: number;
  unit: string;
  category?: string;
  brand?: string;
  code?: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  totalDue?: number;
}

export default function SalesReturnsPage() {
  const { canEditInvoice, canDeleteInvoice, canCreateInvoice, canApproveInvoice } = useAuth();
  const { lang, isBn, t, td, formatDigits } = useLanguage();
  const COMMON_REASONS = [
    t('salesReturns.reasonExcess'),
    t('salesReturns.reasonWrongSize'),
    t('salesReturns.reasonDamaged'),
    t('salesReturns.reasonProjectDone'),
  ];
  const [returns, setReturns] = useState<ReturnEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'cash_refund' | 'due_adjust'>('all');
  const [filterApprovalStatus, setFilterApprovalStatus] = useState<'all' | 'approved' | 'pending'>('all');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [minRefund, setMinRefund] = useState('');
  const [maxRefund, setMaxRefund] = useState('');

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setFilterType('all');
    setFilterApprovalStatus('all');
    setMinRefund('');
    setMaxRefund('');
  };

  // Pagination States
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [printingReturn, setPrintingReturn] = useState<ReturnEntry | null>(null);
  
  // New Return Modal States
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [returnCart, setReturnCart] = useState<ReturnItem[]>([]);
  const [newTakenCart, setNewTakenCart] = useState<ReturnItem[]>([]);

  const [customerInvoices, setCustomerInvoices] = useState<any[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [itemCondition, setItemCondition] = useState<'good' | 'damaged'>('good');

  // New Taken / Exchange Selector Helpers
  const [selectedExchangeProduct, setSelectedExchangeProduct] = useState<ProductOption | null>(null);
  const [selectedCascadingNewProduct, setSelectedCascadingNewProduct] = useState<SelectedProductDetails | null>(null);
  const [newProdId, setNewProdId] = useState('');
  const [newQty, setNewQty] = useState(1);
  const [newPrice, setNewPrice] = useState(0);

  const [reason, setReason] = useState('');
  const [cashRefundInput, setCashRefundInput] = useState(0);

  // Payment / Cash Refund Entry States
  const [banks, setBanks] = useState<any[]>([]);
  const [cashRefundPaidInput, setCashRefundPaidInput] = useState<number>(0);
  const [settlementMode, setSettlementMode] = useState<'due_adjust' | 'cash' | 'custom'>('due_adjust');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'mobile_banking'>('cash');
  const [bankAccountId, setBankAccountId] = useState<string>('');

  // Fetch Banks
  useEffect(() => {
    api.banks.list().then(res => setBanks(res || [])).catch(() => setBanks([]));
  }, []);

  // View, Edit, Delete States
  const [selectedReturn, setSelectedReturn] = useState<ReturnEntry | null>(null);
  const [isPrintMemoOpen, setIsPrintMemoOpen] = useState(false);
  const [editingReturn, setEditingReturn] = useState<ReturnEntry | null>(null);
  const [deletingReturn, setDeletingReturn] = useState<ReturnEntry | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Helper to extract clean product name
  const cleanProdName = (str: string) => {
    if (!str) return '';
    return str.replace(/\s*\[ড্যামেজ\]/g, '').replace(/\s*\(ইনভ:[^)]+\)/g, '').trim().toLowerCase();
  };

  // Helper to get already returned quantity for an item in an invoice
  const getAlreadyReturnedQty = useCallback((invNo?: string, productId?: string | number | null, prodName?: string, excludeReturnId?: string) => {
    if (!invNo) return 0;
    const targetIdStr = productId ? String(productId) : '';
    const targetCleanName = prodName ? cleanProdName(prodName) : '';

    return returns.reduce((sum, ret) => {
      if (excludeReturnId && String(ret.id) === String(excludeReturnId)) return sum;
      if (ret.invoiceNo && ret.invoiceNo !== invNo) return sum;

      const matchedItems = (ret.returnedItems || []).filter(item => {
        if (targetIdStr && item.id && String(item.id) === targetIdStr) return true;
        if (targetCleanName && cleanProdName(item.name) === targetCleanName) return true;
        return false;
      });

      const returnedInThis = matchedItems.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
      return sum + returnedInThis;
    }, 0);
  }, [returns]);

  // Helper to get returnable items breakdown for an invoice
  const getInvoiceReturnableStatus = (inv: any) => {
    const items = inv.items || [];
    let returnableCount = 0;
    const totalSoldItems = items.length;
    let fullyReturnedCount = 0;

    items.forEach((item: any) => {
      const soldQty = Number(item.quantity || 1);
      const alreadyReturned = getAlreadyReturnedQty(inv.invoice_no, item.product || item.id, item.product_name || item.name, editingReturn?.id);
      const remaining = Math.max(0, soldQty - alreadyReturned);
      if (remaining > 0) {
        returnableCount++;
      } else {
        fullyReturnedCount++;
      }
    });

    return {
      totalSoldItems,
      returnableCount,
      fullyReturnedCount,
      isFullyReturned: totalSoldItems > 0 && returnableCount === 0
    };
  };

  // Function to load all items of an invoice into the return cart
  const loadInvoiceItemsIntoReturnCart = useCallback((invoice: any) => {
    if (!invoice || !invoice.items || invoice.items.length === 0) {
      toast.info(t('salesReturns.toastNoItemsInMemo'));
      setReturnCart([]);
      return;
    }

    const mapped: ReturnItem[] = [];
    let zeroRemainingCount = 0;

    invoice.items.forEach((item: any, idx: number) => {
      const soldQty = Number(item.quantity || 1);
      const alreadyReturned = getAlreadyReturnedQty(invoice.invoice_no, item.product || item.id, item.product_name || item.name, editingReturn?.id);
      const remainingReturnable = Math.max(0, soldQty - alreadyReturned);

      if (remainingReturnable <= 0) {
        zeroRemainingCount++;
      } else {
        mapped.push({
          id: String(item.product || item.id || `ret-${idx}`),
          name: formatProductName(item.product_name || item.name),
          quantity: remainingReturnable,
          maxQuantity: remainingReturnable,
          soldQuantity: soldQty,
          alreadyReturnedQty: alreadyReturned,
          price: Number(item.price || 0),
          unit: item.unit || 'পিস',
          condition: itemCondition,
          invoiceNo: invoice.invoice_no || ''
        });
      }
    });

    setReturnCart(mapped);

    const invLabel = String(invoice.invoice_no || invoice.id);
    if (mapped.length === 0) {
      toast.warning(t('salesReturns.toastMemoFullyReturned', { invoiceNo: invLabel }));
    } else if (zeroRemainingCount > 0) {
      toast.info(t('salesReturns.toastMemoPartialLoaded', { invoiceNo: invLabel, count: formatDigits(mapped.length), returned: formatDigits(zeroRemainingCount) }));
    } else {
      toast.success(t('salesReturns.toastMemoAllLoaded', { invoiceNo: invLabel, count: formatDigits(mapped.length) }));
    }
  }, [getAlreadyReturnedQty, editingReturn?.id, itemCondition, t, formatDigits]);

  // Fetch Customer Invoices when customer is selected
  useEffect(() => {
    let isSubscribed = true;
    if (selectedCustomerId) {
      const custNum = Number(selectedCustomerId);
      api.transactions.list({ transaction_type: 'sale', party: !isNaN(custNum) ? custNum : undefined })
        .then(res => {
          if (!isSubscribed) return;
          const list = res || [];
          setCustomerInvoices(list);
          if (list.length > 0) {
            const firstInv = list[0];
            setSelectedInvoiceId(String(firstInv.id));
            if (!editingReturn && firstInv.items?.length) {
              loadInvoiceItemsIntoReturnCart(firstInv);
            }
          } else {
            setSelectedInvoiceId('');
            setReturnCart([]);
          }
          setLoadingInvoices(false);
        })
        .catch(err => {
          if (!isSubscribed) return;
          console.error('Error fetching customer invoices:', err);
          setCustomerInvoices([]);
          setLoadingInvoices(false);
        });
    }
    return () => {
      isSubscribed = false;
    };
  }, [selectedCustomerId, editingReturn, loadInvoiceItemsIntoReturnCart]);

  const handleEditReturn = (entry: ReturnEntry) => {
    setEditingReturn(entry);
    setSelectedCustomerId(entry.customerId || '');
    setReturnCart(entry.returnedItems || []);
    setNewTakenCart(entry.newTakenItems || []);
    setReason(entry.reason || '');
    setCashRefundPaidInput(entry.cashRefundPaid || 0);
    setPaymentMethod(((entry.paymentMethod as any) || 'cash'));
    setBankAccountId(entry.bankAccountId || '');
    if ((entry.cashRefundPaid || 0) > 0 && (entry.dueAdjusted || 0) > 0) {
      setSettlementMode('custom');
    } else if ((entry.cashRefundPaid || 0) > 0) {
      setSettlementMode('cash');
    } else {
      setSettlementMode('due_adjust');
    }
    setIsOpen(true);
  };

  const handleDeleteReturnConfirm = async () => {
    if (!deletingReturn) return;
    try {
      setIsDeleting(true);
      await api.transactions.delete(deletingReturn.id);
      toast.success(t('salesReturns.toastDeleted'));
      setIsDeleteDialogOpen(false);
      setDeletingReturn(null);
      if (selectedReturn?.id === deletingReturn.id) {
        setSelectedReturn(null);
      }
      await loadReturnsData();
    } catch (err: any) {
      console.error(err);
      toast.error(t('salesReturns.toastDeleteError', { error: err.message || String(err) }));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleApproveReturn = async (r: ReturnEntry) => {
    try {
      await api.transactions.approve(r.id);
      toast.success(t('salesReturns.toastApproved', { invoiceNo: r.invoiceNo || r.id }));
      loadReturnsData();
      if (selectedReturn && selectedReturn.id === r.id) {
        setSelectedReturn({ ...selectedReturn, status: 'approved' });
      }
    } catch (err: any) {
      toast.error(err.message || t('salesReturns.toastApproveError'));
    }
  };

  const handleDirectPrintReturn = (r: ReturnEntry) => {
    setPrintingReturn(r);
    setTimeout(() => {
      printElement('printable-memo-wrapper');
    }, 100);
  };

  const loadReturnsData = async () => {
    try {
      setLoading(true);
      const returnsList = await api.transactions.list({ transaction_type: 'sale_return' });
      const mappedReturns: ReturnEntry[] = returnsList.map(r => {
        let meta: any = {};
        let cleanReason = r.notes || t('salesReturns.defaultReason');
        if (r.notes && r.notes.trim().startsWith('{')) {
          try {
            const idx = r.notes.indexOf('\n');
            const jsonStr = idx !== -1 ? r.notes.substring(0, idx) : r.notes;
            meta = JSON.parse(jsonStr);
            cleanReason = meta.reason || (idx !== -1 ? r.notes.substring(idx + 1) : '');
          } catch {
            meta = {};
          }
        }

        const newItems: ReturnItem[] = (meta.newTakenItems || []).map((i: any) => ({
          id: String(i.id || i.product || ''),
          name: formatProductName(i.name || i.product_name),
          quantity: Number(i.quantity || 1),
          price: Number(i.price || 0),
          unit: i.unit || 'পিস'
        }));

        const calcNewTakenVal = meta.totalNewTakenValue !== undefined 
          ? Number(meta.totalNewTakenValue) 
          : newItems.reduce((s, i) => s + (i.price * i.quantity), 0);

        const totalRetVal = Number(r.total_amount || 0);
        const netRefund = meta.netRefundValue !== undefined ? Number(meta.netRefundValue) : (totalRetVal - calcNewTakenVal);

        let invoiceNo = meta.invoiceNo;
        if (!invoiceNo && r.notes) {
          const invMatch = r.notes.match(/\[মেমো:\s*([^\]]+)\]/);
          if (invMatch) invoiceNo = invMatch[1].trim();
        }
        if (!invoiceNo && r.items && r.items.length > 0) {
          for (const itm of r.items) {
            const m = itm.product_name?.match(/\(ইনভ:([^)]+)\)/);
            if (m) {
              invoiceNo = m[1].trim();
              break;
            }
          }
        }

        return {
          id: String(r.id),
          invoiceNo: invoiceNo,
          customerName: r.party_name || t('salesReturns.generalCustomer'),
          customerId: String(r.party || ''),
          totalReturnValue: totalRetVal,
          totalNewTakenValue: calcNewTakenVal,
          netRefundValue: netRefund,
          dueAdjusted: Number(r.due_amount || 0),
          cashRefundPaid: Number(r.paid_amount || 0),
          paymentMethod: r.payment_method || 'cash',
          bankAccountId: (r as any).bank_account ? String((r as any).bank_account) : '',
          status: r.status || 'pending',
          returnedItems: (r.items || []).map(i => ({
            id: String(i.product || ''),
            name: i.product_name,
            quantity: Number(i.quantity),
            price: Number(i.price),
            unit: i.unit || 'পিস'
          })),
          newTakenItems: newItems,
          reason: cleanReason,
          createdAt: r.created_at
        };
      });

      setReturns(mappedReturns);

      const partyList = await api.parties.list({ party_type: 'customer' });
      setCustomers(partyList.map(p => ({
        id: String(p.id),
        name: p.name,
        phone: p.phone,
        address: p.address || '',
        totalDue: Number(p.total_due || 0)
      })));

      const prodList = await api.inventory.list();
      setProducts(prodList.map(p => ({
        id: String(p.id),
        name: p.name,
        sellPrice: Number(p.sell_price || 0),
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        category: p.category_name || 'সাধারণ',
        brand: p.brand || '',
        code: p.sku || ''
      })));
    } catch (err) {
      console.error('Error loading returns data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    (async () => {
      await loadReturnsData();
    })();
    return () => { ignore = true; };
  }, []);

  const formatDate = (at: any) => {
    if (!at) return '';
    try {
      const date = at?.toDate ? at.toDate() : new Date(at);
      if (isNaN(date.getTime())) return '';
      return formatDigits(format(date, 'dd MMMM yyyy, hh:mm a', { locale: lang === 'bn' ? bn : enUS }));
    } catch {
      return '';
    }
  };

  // Add Item from Previous Invoice
  const handleAddFromInvoiceItem = (invItem: any, invNo?: string) => {
    const itemName = invItem.product_name || invItem.name;
    if (!itemName) return;

    const existingIdx = returnCart.findIndex(i => i.name === itemName && i.condition === itemCondition);
    if (existingIdx > -1) {
      const updated = [...returnCart];
      updated[existingIdx].quantity += 1;
      setReturnCart(updated);
    } else {
      const fallbackId = `ret-${invItem.id || invItem.name || returnCart.length + 1}`;
      setReturnCart([...returnCart, {
        id: String(invItem.product || invItem.id || fallbackId),
        name: itemName,
        quantity: 1,
        price: Number(invItem.price || 0),
        unit: invItem.unit || 'পিস',
        condition: itemCondition,
        invoiceNo: invNo || ''
      }]);
    }
    toast.success(t('salesReturns.toastAddedToReturn', { name: itemName }));
  };

  // Add Item to New Taken Items Cart
  const handleAddNewItem = () => {
    const itemName = selectedExchangeProduct?.name || selectedCascadingNewProduct?.name || products.find(p => p.id === newProdId)?.name;
    if (!itemName) {
      toast.error(t('salesReturns.toastSelectNewProduct'));
      return;
    }

    const itemUnitToUse = selectedExchangeProduct?.unit || selectedCascadingNewProduct?.unit || products.find(p => p.id === newProdId)?.unit || 'পিস';
    const itemId = String(selectedExchangeProduct?.id || selectedCascadingNewProduct?.productId || newProdId || `new-${newTakenCart.length + 1}`);
    const finalPrice = newPrice || selectedExchangeProduct?.sellPrice || selectedCascadingNewProduct?.price || 0;

    const stockAvailable = Number(selectedExchangeProduct?.stock ?? selectedCascadingNewProduct?.stock ?? products.find(p => p.id === newProdId)?.stock ?? 99999);
    if (newQty > stockAvailable) {
      toast.warning(t('salesReturns.toastLowStockWarning', { stock: formatDigits(stockAvailable) }));
    }

    const existingIdx = newTakenCart.findIndex(i => i.name === itemName || String(i.id) === itemId);
    if (existingIdx > -1) {
      const updated = [...newTakenCart];
      updated[existingIdx].quantity += newQty;
      updated[existingIdx].price = finalPrice;
      setNewTakenCart(updated);
    } else {
      setNewTakenCart([...newTakenCart, {
        id: itemId,
        name: itemName,
        quantity: newQty,
        price: finalPrice,
        unit: itemUnitToUse
      }]);
    }
    setSelectedExchangeProduct(null);
    setSelectedCascadingNewProduct(null);
    setNewProdId('');
    setNewQty(1);
    setNewPrice(0);
    toast.success(t('salesReturns.toastNewItemAdded'));
  };

  // Safe rounding helper to prevent float precision digit overflow
  const round2 = (num: any) => Math.round((Number(num) || 0) * 100) / 100;

  // Financial Calculations
  const totalReturnedValue = round2(returnCart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0));
  const totalNewTakenValue = round2(newTakenCart.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0));
  const netRefundValue = round2(totalReturnedValue - totalNewTakenValue);

  const selectedCust = customers.find(c => c.id === selectedCustomerId);
  const currentDue = round2(selectedCust?.totalDue || 0);

  // Settlement calculations based on settlementMode and cash refund inputs
  let dueAdjusted = 0;
  let cashRefundPaid = 0;

  if (netRefundValue > 0) {
    if (settlementMode === 'cash') {
      cashRefundPaid = netRefundValue;
      dueAdjusted = 0;
    } else if (settlementMode === 'due_adjust') {
      dueAdjusted = round2(Math.min(currentDue, netRefundValue));
      cashRefundPaid = round2(Math.max(0, netRefundValue - dueAdjusted));
    } else {
      // custom mode
      cashRefundPaid = Math.min(netRefundValue, Math.max(0, round2(cashRefundPaidInput)));
      dueAdjusted = round2(Math.min(currentDue, Math.max(0, netRefundValue - cashRefundPaid)));
    }
  }

  const customerAdvanceCreated = (netRefundValue > 0 && (dueAdjusted + cashRefundPaid) < netRefundValue)
    ? round2(netRefundValue - dueAdjusted - cashRefundPaid)
    : 0;

  const newCustomerDue = netRefundValue > 0 
    ? round2(Math.max(0, currentDue - dueAdjusted))
    : round2(currentDue + Math.abs(netRefundValue));

  // Active selected invoice object
  const activeInvoice = customerInvoices.find(inv => String(inv.id) === selectedInvoiceId);

  // Submit Returns Form
  const handleSubmitReturnForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (returnCart.length === 0) {
      toast.error(t('salesReturns.toastAddAtLeastOne'));
      return;
    }

    try {
      const defaultReasonAdjust = t('salesReturns.defaultReasonAdjust');
      const metaObj = {
        reason: reason || defaultReasonAdjust,
        invoiceNo: activeInvoice ? activeInvoice.invoice_no : undefined,
        newTakenItems: newTakenCart,
        totalNewTakenValue: totalNewTakenValue,
        netRefundValue: netRefundValue,
        cashRefundPaid: round2(cashRefundPaid),
        dueAdjusted: round2(dueAdjusted),
        settlementMode: settlementMode,
        paymentMethod: cashRefundPaid > 0 ? paymentMethod : 'cash',
        bankAccountId: (cashRefundPaid > 0 && (paymentMethod === 'bank' || paymentMethod === 'mobile_banking') && bankAccountId) ? bankAccountId : undefined,
      };

      const retInvoiceNo = editingReturn ? undefined : `RET-${String(returns.length + 1).padStart(6, '0')}`;
      const payload: any = {
        invoice_no: retInvoiceNo,
        party: Number(selectedCustomerId),
        party_name: selectedCust?.name || t('salesReturns.generalCustomer'),
        party_phone: selectedCust?.phone || '',
        transaction_type: 'sale_return',
        status: 'pending',
        total_amount: round2(totalReturnedValue),
        paid_amount: round2(cashRefundPaid),
        due_amount: round2(dueAdjusted),
        payment_method: cashRefundPaid > 0 ? paymentMethod : 'cash',
        bank_account: (cashRefundPaid > 0 && (paymentMethod === 'bank' || paymentMethod === 'mobile_banking') && bankAccountId) ? Number(bankAccountId) : null,
        items: returnCart.map(item => {
          const numId = Number(item.id);
          const q = round2(item.quantity);
          const p = round2(item.price);
          return {
            product: !isNaN(numId) && numId > 0 ? numId : null,
            product_name: `${item.name}${item.condition === 'damaged' ? ' [ড্যামেজ]' : ''}${item.invoiceNo ? ` (ইনভ:${item.invoiceNo})` : ''}`,
            quantity: q,
            price: p,
            unit: item.unit || 'পিস',
            total: round2(p * q)
          };
        }),
        notes: `${JSON.stringify(metaObj)}\n${reason || defaultReasonAdjust}${activeInvoice ? ` [মেমো: ${activeInvoice.invoice_no}]` : ''}`
      };

      if (editingReturn) {
        await api.transactions.update(editingReturn.id, payload);
        toast.success(t('salesReturns.toastUpdated'));
      } else {
        await api.transactions.create(payload);

        // If new items were taken, submit Sales Transaction for New Taken Items (Stock OUT)
        if (newTakenCart.length > 0) {
          await api.transactions.create({
            party: Number(selectedCustomerId),
            transaction_type: 'sale',
            status: 'pending',
            total_amount: round2(totalNewTakenValue),
            paid_amount: 0,
            due_amount: round2(totalNewTakenValue),
            items: newTakenCart.map(item => {
              const numId = Number(item.id);
              const q = round2(item.quantity);
              const p = round2(item.price);
              return {
                product: !isNaN(numId) && numId > 0 ? numId : null,
                product_name: item.name,
                quantity: q,
                price: p,
                unit: item.unit || 'পিস',
                total: round2(p * q)
              };
            }),
            notes: t('salesReturns.exchangePurchaseNote', { reason: reason || t('salesReturns.defaultReason') })
          });
        }
        toast.success(t('salesReturns.toastCreatedPending'));
      }

      setIsOpen(false);
      setEditingReturn(null);
      setSelectedCustomerId('');
      setReturnCart([]);
      setNewTakenCart([]);
      setReason('');
      setCashRefundPaidInput(0);
      setSettlementMode('due_adjust');
      setPaymentMethod('cash');
      setBankAccountId('');
      loadReturnsData();
    } catch (err: any) {
      console.error(err);
      toast.error(t('salesReturns.toastSubmitError', { error: err.message || String(err) }));
    }
  };

  const filteredReturns = returns.filter(r => {
    const searchLower = search.toLowerCase();
    const matchesSearch = !search ||
      r.customerName.toLowerCase().includes(searchLower) ||
      r.returnedItems.some(i => i.name.toLowerCase().includes(searchLower)) ||
      r.id.toLowerCase().includes(searchLower);

    let matchesDate = true;
    if (startDate || endDate) {
      const d = r.createdAt?.toDate ? r.createdAt.toDate() : new Date(r.createdAt);
      if (!isNaN(d.getTime())) {
        const itemDateStr = format(d, 'yyyy-MM-dd');
        if (startDate && itemDateStr < startDate) matchesDate = false;
        if (endDate && itemDateStr > endDate) matchesDate = false;
      }
    }

    let matchesType = true;
    if (filterType === 'cash_refund') {
      matchesType = (r.cashRefundPaid || 0) > 0;
    } else if (filterType === 'due_adjust') {
      matchesType = (r.dueAdjusted || 0) > 0;
    }

    let matchesApproval = true;
    if (filterApprovalStatus !== 'all') {
      const isPending = r.status === 'pending' || r.status === 'draft' || r.status === 'অপেক্ষমান';
      if (filterApprovalStatus === 'approved' && isPending) matchesApproval = false;
      if (filterApprovalStatus === 'pending' && !isPending) matchesApproval = false;
    }

    let matchesAmount = true;
    const val = r.netRefundValue || r.totalReturnValue || 0;
    if (minRefund && val < parseFloat(minRefund)) matchesAmount = false;
    if (maxRefund && val > parseFloat(maxRefund)) matchesAmount = false;

    return Boolean(matchesSearch) && matchesDate && matchesType && matchesApproval && matchesAmount;
  });

  const totalPages = Math.max(1, Math.ceil(filteredReturns.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredReturns.length);
  const paginatedReturns = filteredReturns.slice(startIndex, endIndex);

  const totalRefundAmountSum = returns.reduce((sum, r) => sum + (r.netRefundValue || r.totalReturnValue || 0), 0);

  return (
    <Shell>
      {selectedReturn ? (
        <div className="space-y-4 animate-in fade-in duration-300">
          <SalesReturnDetailsView
            returnEntry={selectedReturn}
            onBack={() => setSelectedReturn(null)}
            onPrint={() => printElement('printable-memo-wrapper')}
            onEdit={(r) => handleEditReturn(r)}
            onDelete={(r) => { setDeletingReturn(r); setIsDeleteDialogOpen(true); }}
            onApprove={canApproveInvoice ? (r) => handleApproveReturn(r) : undefined}
          />

          {/* Hidden Print Container */}
          {(printingReturn || selectedReturn) && (
            <div className="hidden print:block">
              <ReturnInvoiceMemo
                returnEntry={(printingReturn || selectedReturn) as any}
                showPrintButton={false}
              />
            </div>
          )}
        </div>
      ) : !isOpen ? (
        <div className="space-y-5 animate-in fade-in duration-300 font-bengali pb-10">
          {/* Always render Hidden Print Container if triggered from list table */}
          {printingReturn && !selectedReturn && (
            <div className="hidden print:block">
              <ReturnInvoiceMemo
                returnEntry={printingReturn as any}
                showPrintButton={false}
              />
            </div>
          )}
          
          {/* Top Title & Header Action */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
            <div>
              <h2 className="text-lg md:text-2xl font-black text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-6 h-6 md:w-7 md:h-7 text-blue-600 shrink-0" /> {t('salesReturns.pageTitle')}
              </h2>
              <p className="text-slate-500 text-xs mt-0.5">{t('salesReturns.pageSubtitle')}</p>
            </div>
            
            {canCreateInvoice && (
              <Button 
                onClick={() => {
                  setEditingReturn(null);
                  setSelectedCustomerId('');
                  setReturnCart([]);
                  setNewTakenCart([]);
                  setReason('');
                  setCashRefundPaidInput(0);
                  setSettlementMode('due_adjust');
                  setPaymentMethod('cash');
                  setBankAccountId('');
                  setIsOpen(true);
                }}
                className="w-full md:w-auto justify-center bg-blue-600 hover:bg-blue-700 text-white font-bengali h-10 px-5 rounded-xl md:rounded-md font-bold shadow-md shadow-blue-600/20 active:scale-95 transition-all text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1.5" />{t('salesReturns.createNewBtn')}
              </Button>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-2 gap-2.5 md:gap-4">
            <Card className="border border-slate-200/80 shadow-2xs rounded-2xl md:rounded-md bg-white">
              <CardContent className="p-2.5 md:p-4 flex items-center gap-2.5 md:gap-4 min-w-0">
                <div className="w-8 h-8 md:w-11 md:h-11 rounded-xl md:rounded-md flex items-center justify-center bg-blue-50 text-blue-600 shrink-0">
                  <Package className="w-4 h-4 md:w-5 md:h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider md:tracking-widest font-black text-slate-500 truncate">{t('salesReturns.totalReturnsLabel')}</p>
                  <p className="text-[15px] md:text-xl font-black mt-0.5 text-slate-900 truncate">{t('salesReturns.countTi', { count: formatDigits(returns.length) })}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200/80 shadow-2xs rounded-2xl md:rounded-md bg-white">
              <CardContent className="p-2.5 md:p-4 flex items-center gap-2.5 md:gap-4 min-w-0">
                <div className="w-8 h-8 md:w-11 md:h-11 rounded-xl md:rounded-md flex items-center justify-center bg-rose-50 text-rose-600 shrink-0">
                  <DollarSign className="w-4 h-4 md:w-5 md:h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider md:tracking-widest font-black text-slate-500 truncate">{t('salesReturns.totalReturnValueLabel')}</p>
                  <p className="text-[15px] md:text-xl font-black mt-0.5 text-rose-600 truncate">৳ {formatDigits(totalRefundAmountSum.toLocaleString())}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* FILTER CARD */}
          <Card className="border border-slate-200/80 shadow-2xs rounded-2xl md:rounded-md bg-white p-3 md:p-4 font-bengali space-y-2.5 md:space-y-3">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 md:gap-3">
              
              {/* Unified Search Box + Mobile Filter Trigger */}
              <div className="flex items-center gap-2 flex-1 min-w-0 lg:min-w-[240px]">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder={t('salesReturns.searchPlaceholder')}
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-10 h-10 rounded-xl md:rounded-md bg-slate-50/80 border-slate-200 text-xs font-bold text-slate-900 focus:bg-white transition-all placeholder:text-slate-400"
                  />
                  {search && (
                    <button 
                      onClick={() => setSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex md:hidden items-center gap-1.5 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsFilterExpanded(!isFilterExpanded)}
                    className={cn(
                      "h-10 px-3 rounded-xl border-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer",
                      (isFilterExpanded || startDate || endDate || filterApprovalStatus !== 'all' || minRefund || maxRefund)
                        ? "bg-blue-50 border-blue-200 text-blue-700"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <Filter className="w-3.5 h-3.5 text-blue-600" />
                    {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </Button>
                  {(search || startDate || endDate || filterType !== 'all' || filterApprovalStatus !== 'all' || minRefund || maxRefund) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleResetFilters}
                      className="h-10 px-2.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs cursor-pointer"
                      title={t('salesReturns.resetFiltersTitle')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Bengali Date Range Filter (Desktop Inline) */}
              <div className="hidden md:block">
                <BengaliDateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  placeholder={t('salesReturns.dateFilterPlaceholder')}
                  compact={false}
                />
              </div>

              {/* Approval Status Filter Dropdown (Desktop Inline) */}
              <div className="hidden md:block w-full sm:w-[155px] shrink-0">
                <Select value={filterApprovalStatus} onValueChange={(val) => setFilterApprovalStatus((val as any) || 'all')}>
                  <SelectTrigger className="rounded-md h-10 bg-slate-50/80 border-slate-200 text-xs font-bold text-slate-700">
                    <SelectValue placeholder={t('salesReturns.allApprovals')} />
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs font-bold">
                    <SelectItem value="all">{t('salesReturns.allApprovals')}</SelectItem>
                    <SelectItem value="approved">{t('salesReturns.statusApprovedOption')}</SelectItem>
                    <SelectItem value="pending">{t('salesReturns.statusPendingOption')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Status Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {([
                  { id: 'all', label: t('salesReturns.filterAllReturns') },
                  { id: 'cash_refund', label: t('salesReturns.filterCashRefund') },
                  { id: 'due_adjust', label: t('salesReturns.filterDueAdjust') },
                ] as const).map(p => (
                  <button
                    key={p.id}
                    onClick={() => setFilterType(p.id)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full md:rounded-md text-xs font-bold transition-all border whitespace-nowrap cursor-pointer",
                      filterType === p.id
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* More Filters Toggle (Desktop) */}
              <div className="hidden md:flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFilterExpanded(!isFilterExpanded)}
                  className="h-10 px-3.5 rounded-md border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Filter className="w-3.5 h-3.5 text-blue-600" />
                  <span>{t('salesReturns.moreFilters')}</span>
                  {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </Button>

                {(search || startDate || endDate || filterType !== 'all' || filterApprovalStatus !== 'all' || minRefund || maxRefund) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-10 px-2.5 rounded-md text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center gap-1 cursor-pointer"
                    title={t('salesReturns.resetFiltersTitle')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {/* Collapsible Range + Mobile Date/Approval */}
            {isFilterExpanded && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-200">
                <div className="md:hidden space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('salesReturns.dateFilterPlaceholder')}</Label>
                  <BengaliDateRangePicker
                    startDate={startDate}
                    endDate={endDate}
                    onChange={(start, end) => {
                      setStartDate(start);
                      setEndDate(end);
                    }}
                    placeholder={t('salesReturns.dateFilterPlaceholder')}
                    compact={false}
                  />
                </div>
                <div className="md:hidden space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('salesReturns.allApprovals')}</Label>
                  <Select value={filterApprovalStatus} onValueChange={(val) => setFilterApprovalStatus((val as any) || 'all')}>
                    <SelectTrigger className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold text-slate-700">
                      <SelectValue placeholder={t('salesReturns.allApprovals')} />
                    </SelectTrigger>
                    <SelectContent className="font-bengali text-xs font-bold">
                      <SelectItem value="all">{t('salesReturns.allApprovals')}</SelectItem>
                      <SelectItem value="approved">{t('salesReturns.statusApprovedOption')}</SelectItem>
                      <SelectItem value="pending">{t('salesReturns.statusPendingOption')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('salesReturns.refundRangeLabel')}</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      placeholder={t('salesReturns.minRefundPlaceholder')}
                      value={minRefund}
                      onChange={e => setMinRefund(e.target.value)}
                      className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                    />
                    <span className="text-slate-300 text-xs">-</span>
                    <Input
                      placeholder={t('salesReturns.maxRefundPlaceholder')}
                      value={maxRefund}
                      onChange={e => setMaxRefund(e.target.value)}
                      className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* TABLE OF RETURNS */}
          <Card className="border-0 md:border md:border-slate-200/80 shadow-none md:shadow-2xs rounded-none md:rounded-md bg-transparent md:bg-white overflow-visible md:overflow-hidden">
            <CardContent className="p-0">
              {/* Mobile Card List (md:hidden) */}
              <div className="md:hidden space-y-2.5">
                {loading ? (
                  <div className="text-center py-12 text-slate-500 text-xs font-bold bg-white rounded-2xl border border-slate-200/80">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                    {t('salesReturns.loadingList')}
                  </div>
                ) : filteredReturns.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs font-bold bg-white rounded-2xl border border-slate-200/80">
                    {t('salesReturns.noRecordsFound')}
                  </div>
                ) : (
                  paginatedReturns.map((r) => {
                    const isPendingStatus = r.status === 'pending' || r.status === 'draft' || r.status === 'অপেক্ষমান';
                    return (
                    <div
                      key={r.id}
                      onClick={() => setSelectedReturn(r)}
                      className={cn(
                        "rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden active:scale-[0.99] transition-all cursor-pointer border-l-4",
                        isPendingStatus ? "border-l-amber-500" : "border-l-emerald-500"
                      )}
                    >
                      <div className="p-3.5 pb-2.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-md">
                              #{r.id.slice(0, 8).toUpperCase()}
                            </span>
                            <span className="text-[11px] font-medium text-slate-400 truncate">{formatDate(r.createdAt)}</span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                            {isPendingStatus ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                {t('salesReturns.statusPending')}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {t('salesReturns.statusApproved')}
                              </span>
                            )}
                            <TableRowActionMenu
                              onView={() => setSelectedReturn(r)}
                              onPrint={() => handleDirectPrintReturn(r)}
                              onEdit={() => handleEditReturn(r)}
                              onDelete={() => { setDeletingReturn(r); setIsDeleteDialogOpen(true); }}
                              onApprove={canApproveInvoice ? () => handleApproveReturn(r) : undefined}
                              isPending={isPendingStatus}
                              canEdit={canEditInvoice}
                              canDelete={canDeleteInvoice}
                            />
                          </div>
                        </div>

                        <p className="font-black text-slate-900 text-[15px] truncate">{r.customerName}</p>

                        <div className="bg-slate-50/80 rounded-xl p-2.5 space-y-1 border border-slate-100">
                          {r.returnedItems.map((item, idx) => (
                            <div key={idx} className="text-xs font-bold text-rose-600">
                              {t('salesReturns.mobileReturnPrefix')} {item.name} ({formatDigits(item.quantity)} {td(item.unit)})
                            </div>
                          ))}
                          {r.newTakenItems && r.newTakenItems.length > 0 && r.newTakenItems.map((item, idx) => (
                            <div key={idx} className="text-xs font-bold text-emerald-700">
                              {t('salesReturns.mobileNewPrefix')} {item.name} ({formatDigits(item.quantity)} {td(item.unit)})
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 truncate">
                          {r.dueAdjusted > 0 && (
                            <span className="font-bold text-blue-700 mr-2">{t('salesReturns.dueAdjustedLabel')} ৳ {formatDigits(r.dueAdjusted.toLocaleString())}</span>
                          )}
                          {r.cashRefundPaid > 0 && (
                            <span className="font-bold text-rose-600">{t('salesReturns.cashRefundLabel')} ৳ {formatDigits(r.cashRefundPaid.toLocaleString())}</span>
                          )}
                          {r.dueAdjusted === 0 && r.cashRefundPaid === 0 && (
                            <span className="font-bold text-emerald-600">{t('salesReturns.evenAdjustmentLabel')}</span>
                          )}
                        </div>
                        <span className="font-mono font-black text-rose-600 text-sm shrink-0">
                          ৳ {formatDigits((r.totalReturnValue || r.netRefundValue || 0).toLocaleString())}
                        </span>
                      </div>
                    </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table (hidden md:block) */}
              <div className="hidden md:block">
              <Table>
                <TableHeader className="bg-slate-50/70 border-b border-slate-200">
                  <TableRow>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs">{t('salesReturns.colDateId')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs">{t('salesReturns.colCustomerName')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs">{t('salesReturns.colReturnedItems')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs">{t('salesReturns.colNewTakenItems')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs text-right">{t('salesReturns.colTotalReturnValue')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs text-right">{t('salesReturns.colSettlement')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs text-center">{t('salesReturns.colStatus')}</TableHead>
                    <TableHead className="font-bold text-slate-700 py-3.5 px-4 text-xs text-right w-32">{t('salesReturns.colAction')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-slate-500 text-xs font-bold">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                        {t('salesReturns.loadingList')}
                      </TableCell>
                    </TableRow>
                  ) : filteredReturns.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-slate-400 text-xs font-bold">
                        {t('salesReturns.noRecordsFound')}
                      </TableCell>
                    </TableRow>
                  ) : paginatedReturns.map((r) => (
                    <TableRow 
                      key={r.id} 
                      onClick={() => setSelectedReturn(r)}
                      className="hover:bg-blue-50/60 transition-colors border-b border-slate-100 cursor-pointer group"
                      title={t('salesReturns.rowClickTitle')}
                    >
                      <TableCell className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-xs group-hover:text-blue-600 transition-colors">
                          {formatDate(r.createdAt)}
                        </div>
                        <span className="font-mono text-[10px] text-blue-600 font-bold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          #{r.id.slice(0, 8).toUpperCase()}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <span className="font-bold text-slate-800 text-xs group-hover:text-blue-700 transition-colors">{r.customerName}</span>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="space-y-0.5">
                          {r.returnedItems.map((item, idx) => (
                            <div key={idx} className="text-xs font-bold text-rose-600">
                              • {item.name} ({formatDigits(item.quantity)} {td(item.unit)})
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4">
                        <div className="space-y-0.5">
                          {r.newTakenItems && r.newTakenItems.length > 0 ? (
                            r.newTakenItems.map((item, idx) => (
                              <div key={idx} className="text-xs font-bold text-emerald-700">
                                + {item.name} ({formatDigits(item.quantity)} {td(item.unit)})
                              </div>
                            ))
                          ) : (
                            <span className="text-slate-400 text-xs">{t('salesReturns.noNewItemTaken')}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-black text-rose-600 text-sm py-3 px-4">
                        ৳ {formatDigits((r.totalReturnValue || r.netRefundValue || 0).toLocaleString())}
                      </TableCell>
                      <TableCell className="text-right py-3 px-4">
                        <div className="text-xs">
                          {r.dueAdjusted > 0 && (
                            <span className="block font-bold text-blue-700">{t('salesReturns.dueAdjustedLabel')} ৳ {formatDigits(r.dueAdjusted.toLocaleString())}</span>
                          )}
                          {r.cashRefundPaid > 0 && (
                            <span className="block font-bold text-rose-600">
                              {t('salesReturns.cashRefundLabel')} ৳ {formatDigits(r.cashRefundPaid.toLocaleString())}
                              <span className="text-[10px] text-slate-500 font-normal ml-1">
                                ({r.paymentMethod === 'bank' ? t('salesReturns.methodBankShort') : r.paymentMethod === 'mobile_banking' ? t('salesReturns.methodMobileShort') : t('salesReturns.methodCashShort')})
                              </span>
                            </span>
                          )}
                          {r.dueAdjusted === 0 && r.cashRefundPaid === 0 && (
                            <span className="font-bold text-emerald-600">{t('salesReturns.evenAdjustmentLabel')}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-3 px-4 text-center">
                        {r.status === 'pending' || r.status === 'draft' || r.status === 'অপেক্ষমান' ? (
                          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                            {t('salesReturns.statusPendingOption')}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                            {t('salesReturns.statusApprovedOption')}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right py-3.5 px-6" onClick={(e) => e.stopPropagation()}>
                        <TableRowActionMenu
                          onView={() => setSelectedReturn(r)}
                          onPrint={() => handleDirectPrintReturn(r)}
                          onEdit={() => handleEditReturn(r)}
                          onDelete={() => { setDeletingReturn(r); setIsDeleteDialogOpen(true); }}
                          onApprove={canApproveInvoice ? () => handleApproveReturn(r) : undefined}
                          isPending={r.status === 'pending' || r.status === 'draft' || r.status === 'অপেক্ষমান'}
                          canEdit={canEditInvoice}
                          canDelete={canDeleteInvoice}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </CardContent>

            {/* PAGINATION FOOTER NAVBAR */}
            {filteredReturns.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4 font-bengali text-xs font-semibold">
                <div className="text-slate-600 flex items-center gap-2">
                  {isBn ? (
                    <span>
                      {t('salesReturns.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(filteredReturns.length)}</strong> {t('salesReturns.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('salesReturns.paginationShowingEnd')}
                    </span>
                  ) : (
                    <span>
                      {t('salesReturns.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('salesReturns.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(filteredReturns.length)}</strong> {t('salesReturns.paginationShowingEnd')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <span>{t('salesReturns.perPageLabel')}</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="h-8 rounded-md bg-white border border-slate-200 px-2 font-bold text-xs text-slate-800 outline-none cursor-pointer"
                    >
                      <option value={10}>{t('salesReturns.perPageOption', { count: formatDigits(10) })}</option>
                      <option value={20}>{t('salesReturns.perPageOption', { count: formatDigits(20) })}</option>
                      <option value={50}>{t('salesReturns.perPageOption', { count: formatDigits(50) })}</option>
                      <option value={100}>{t('salesReturns.perPageOption', { count: formatDigits(100) })}</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={validCurrentPage <= 1}
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4 mr-0.5" /> {t('salesReturns.prevPage')}
                    </Button>

                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                        .map((page, idx, arr) => {
                          const prev = arr[idx - 1];
                          const showEllipsis = prev && page - prev > 1;
                          return (
                            <div key={page} className="flex items-center gap-1">
                              {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                              <button
                                onClick={() => setCurrentPage(page)}
                                className={cn(
                                  "w-8 h-8 rounded-md text-xs font-bold transition-all border",
                                  currentPage === page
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
                      className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                    >
                      {t('salesReturns.nextPage')} <ChevronRight className="w-4 h-4 ml-0.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

      ) : (
        /* CREATE / EDIT SALES RETURN VIEW */
        <div className="space-y-4 animate-in fade-in duration-300 font-bengali">
          <div className="w-full bg-slate-100 border-2 border-slate-300 shadow-xl rounded-md overflow-hidden flex flex-col min-h-[calc(100vh-100px)]">
            
            {/* FRAME TOP HEADER BAR */}
            <div className="bg-white border-b border-slate-300 px-6 py-3.5 flex items-center justify-between shadow-xs flex-shrink-0">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => setIsOpen(false)}
                  className="w-9 h-9 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-700 font-bold shadow-xs flex-shrink-0 transition-colors cursor-pointer"
                  title={t('salesReturns.backToListTitle')}
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <span className="text-[10px] font-black tracking-widest text-blue-600 uppercase block">
                    {t('salesReturns.formEyebrow')}
                  </span>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                    {editingReturn ? t('salesReturns.editFormTitle') : t('salesReturns.newFormTitle')}
                  </h1>
                </div>
              </div>

              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsOpen(false)}
                className="h-9 w-9 rounded-md hover:bg-rose-50 hover:text-rose-600 text-slate-500 transition-colors cursor-pointer"
                title={t('salesReturns.closeTitle')}
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* MAIN FORM CONTENT */}
            <form onSubmit={handleSubmitReturnForm} className="p-4 md:p-6 w-full space-y-6 flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* LEFT 8 COLUMNS: FORM STEPS */}
                <div className="lg:col-span-8 space-y-5">
                  
                  {/* STEP 1: Select Customer */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <Label className="text-xs uppercase tracking-wider font-black text-slate-900 flex items-center gap-2">
                          <User className="w-4 h-4 text-blue-600" /> {t('salesReturns.step1Title')}
                        </Label>
                        {selectedCust && (
                          <span className="text-xs font-bold bg-amber-50 text-amber-700 px-3 py-1 rounded-md border border-amber-200">
                            {t('salesReturns.currentTotalDueBadge', { amount: formatDigits((selectedCust.totalDue || 0).toLocaleString()) })}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold text-slate-600">{t('salesReturns.selectCustomerLabel')} <span className="text-rose-500">*</span></Label>
                          <CustomerSearchSelect
                            customers={customers}
                            selectedCustomer={customers.find(c => c.id === selectedCustomerId) || null}
                            onSelectCustomer={(cust) => setSelectedCustomerId(cust ? cust.id : '')}
                            placeholder={t('salesReturns.selectCustomerPlaceholder')}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold text-slate-600">{t('salesReturns.returnDateLabel')}</Label>
                          <Input
                            disabled
                            value={format(new Date(), 'dd MMMM yyyy, hh:mm a', { locale: isBn ? bn : enUS })}
                            className="rounded-md h-10 bg-slate-100 border-slate-200 text-xs font-bold text-slate-600 cursor-not-allowed"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* STEP 2: Returned Products from Sales Invoice */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <Label className="text-xs uppercase tracking-wider font-black text-rose-700 flex items-center gap-2">
                          <RotateCcw className="w-4 h-4 text-rose-600" /> {t('salesReturns.step2Title')}
                        </Label>

                        {/* CONDITION PICKER */}
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-slate-700">{t('salesReturns.defaultConditionLabel')}</span>
                          <button
                            type="button"
                            onClick={() => setItemCondition('good')}
                            className={cn(
                              "px-2.5 py-1 rounded-md font-bold text-xs border transition-all flex items-center gap-1 cursor-pointer",
                              itemCondition === 'good'
                                ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{t('salesReturns.conditionGood')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setItemCondition('damaged')}
                            className={cn(
                              "px-2.5 py-1 rounded-md font-bold text-xs border transition-all flex items-center gap-1 cursor-pointer",
                              itemCondition === 'damaged'
                                ? "bg-rose-600 text-white border-rose-600 shadow-2xs"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>{t('salesReturns.conditionDamaged')}</span>
                          </button>
                        </div>
                      </div>

                      {/* INVOICE-LINKED RETURN VIEW */}
                      <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                        {!selectedCustomerId ? (
                          <div className="text-center py-8 text-slate-500 text-xs font-bold space-y-1">
                            <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                            <p className="text-slate-800">{t('salesReturns.selectCustomerFirstTitle')}</p>
                            <p className="text-[11px] text-slate-400 font-normal">{t('salesReturns.selectCustomerFirstHint')}</p>
                          </div>
                        ) : loadingInvoices ? (
                          <div className="text-center py-8 text-slate-500 text-xs font-bold flex items-center justify-center gap-2">
                            <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
                            {t('salesReturns.loadingCustomerMemos')}
                          </div>
                        ) : customerInvoices.length === 0 ? (
                          <div className="text-center py-6 space-y-2">
                            <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                            <p className="text-xs text-slate-700 font-bold">{t('salesReturns.noCustomerInvoicesTitle')}</p>
                            <p className="text-[11px] text-slate-400">{t('salesReturns.noCustomerInvoicesHint')}</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Invoice Selector */}
                            <div className="space-y-1.5">
                              <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                                <span>{t('salesReturns.selectInvoiceLabel')}</span>
                                {activeInvoice && (
                                  <span className="text-blue-600 font-bold text-[11px]">
                                    {t('salesReturns.totalItemsCount', { count: formatDigits(activeInvoice.items?.length || 0) })}
                                  </span>
                                )}
                              </Label>
                              <Select 
                                value={selectedInvoiceId} 
                                onValueChange={(val: string | null) => {
                                  const nextId = val || '';
                                  setSelectedInvoiceId(nextId);
                                  const found = customerInvoices.find(inv => String(inv.id) === nextId);
                                  if (found) {
                                    loadInvoiceItemsIntoReturnCart(found);
                                  }
                                }}
                              >
                                <SelectTrigger className="h-11 bg-white border-slate-300 font-bold text-xs rounded-lg shadow-2xs">
                                  <SelectValue placeholder={t('salesReturns.selectInvoicePlaceholder')} />
                                </SelectTrigger>
                                <SelectContent className="font-bengali text-xs max-h-64">
                                  {customerInvoices.map((inv) => {
                                    const status = getInvoiceReturnableStatus(inv);
                                    return (
                                      <SelectItem key={inv.id} value={String(inv.id)} className="py-2">
                                        <div className="flex items-center gap-2">
                                          <span className="font-black text-blue-700">#{inv.invoice_no || inv.id}</span>
                                          <span className="text-slate-400">|</span>
                                          <span className="text-slate-600">{formatDate(inv.created_at)}</span>
                                          <span className="text-slate-400">|</span>
                                          <span className="font-bold text-emerald-700">৳{formatDigits((inv.total_amount || 0).toLocaleString())}</span>
                                          <span className="text-slate-400">|</span>
                                          {status.isFullyReturned ? (
                                            <span className="text-rose-600 font-bold text-[10px] bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                                              {t('salesReturns.fullyReturnedBadge')}
                                            </span>
                                          ) : (
                                            <span className="text-emerald-700 font-bold text-[10px] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                              {t('salesReturns.returnableCountBadge', { count: formatDigits(status.returnableCount) })}
                                            </span>
                                          )}
                                        </div>
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Active Invoice Info Card & Quick Action Buttons */}
                            {activeInvoice && (
                              <div className="p-3.5 bg-white border border-blue-200/80 rounded-xl shadow-2xs space-y-2.5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                                      <Receipt className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="font-black text-slate-900 text-xs">{t('salesReturns.memoPrefix', { invoiceNo: activeInvoice.invoice_no || activeInvoice.id })}</span>
                                        <span className="text-[11px] text-slate-500 font-medium">({formatDate(activeInvoice.created_at)})</span>
                                      </div>
                                      <div className="text-[11px] text-slate-600 font-bold mt-0.5">
                                        {t('salesReturns.totalSaleLabel')} <span className="text-emerald-700">৳{formatDigits((activeInvoice.total_amount || 0).toLocaleString())}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => loadInvoiceItemsIntoReturnCart(activeInvoice)}
                                      className="text-xs font-bold text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100 rounded-lg h-8 px-3 cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                                      {t('salesReturns.reloadInvoiceItemsBtn')}
                                    </Button>
                                    {returnCart.length > 0 && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setReturnCart([])}
                                        className="text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg h-8 px-2.5 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                                        {t('salesReturns.clearListBtn')}
                                      </Button>
                                    )}
                                  </div>
                                </div>

                                {getInvoiceReturnableStatus(activeInvoice).isFullyReturned && (
                                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs font-bold flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                    <span>{t('salesReturns.fullyReturnedWarning')}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Return Table & Inline Item Editor */}
                      <div className="border border-slate-200 rounded-xl overflow-x-auto mt-4 bg-white shadow-2xs">
                        <div className="bg-slate-50 px-3 sm:px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                              <RotateCcw className="w-4 h-4 text-rose-600" />
                              {t('salesReturns.returnCartHeading', { count: formatDigits(returnCart.length) })}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-bold">
                            {t('salesReturns.returnCartRemoveHint')}
                          </span>
                        </div>

                        {/* Mobile Returned Items Cart Cards */}
                        <div className="md:hidden divide-y divide-slate-100">
                          {returnCart.length === 0 ? (
                            <div className="text-center py-8 px-4 text-slate-400">
                              <Package className="w-6 h-6 mx-auto text-slate-300 mb-1" />
                              <p className="font-bold text-slate-500 text-xs">{t('salesReturns.emptyReturnCartTitle')}</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">{t('salesReturns.emptyReturnCartHint')}</p>
                            </div>
                          ) : returnCart.map((item, idx) => (
                            <div key={idx} className="p-3.5 space-y-2.5 bg-white">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-black text-slate-900 text-sm">{item.name}</p>
                                  {item.invoiceNo && (
                                    <span className="inline-block mt-0.5 text-[10px] text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-mono font-bold">
                                      {t('salesReturns.memoTagPrefix', { invoiceNo: item.invoiceNo })}
                                    </span>
                                  )}
                                </div>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    const updated = returnCart.filter((_, i) => i !== idx);
                                    setReturnCart(updated);
                                    toast.info(t('salesReturns.toastRemovedFromReturn', { name: item.name }));
                                  }}
                                  className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <span className="text-[10px] font-bold text-slate-500 block mb-1">{t('salesReturns.cartColCondition')}</span>
                                  <select
                                    value={item.condition || 'good'}
                                    onChange={(e) => {
                                      const updated = [...returnCart];
                                      updated[idx].condition = e.target.value as 'good' | 'damaged';
                                      setReturnCart(updated);
                                    }}
                                    className={cn(
                                      "h-9 px-2 rounded-lg font-bold text-xs border outline-none w-full",
                                      item.condition === 'damaged'
                                        ? "bg-rose-50 text-rose-700 border-rose-200 font-black"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200 font-black"
                                    )}
                                  >
                                    <option value="good">{t('salesReturns.conditionGood')}</option>
                                    <option value="damaged">{t('salesReturns.conditionDamaged')}</option>
                                  </select>
                                </div>
                                <div>
                                  <span className="text-[10px] font-bold text-slate-500 block mb-1">{t('salesReturns.cartColUnitPrice')}</span>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={item.price}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      const updated = [...returnCart];
                                      updated[idx].price = val;
                                      setReturnCart(updated);
                                    }}
                                    className="h-9 text-right font-black text-xs rounded-lg border-slate-300"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (item.quantity > 1) {
                                        const updated = [...returnCart];
                                        updated[idx].quantity -= 1;
                                        setReturnCart(updated);
                                      }
                                    }}
                                    className="w-9 h-9 rounded-lg bg-slate-100 active:bg-slate-200 font-black text-sm flex items-center justify-center text-slate-700"
                                  >-</button>
                                  <Input
                                    type="number"
                                    step="any"
                                    min="0.01"
                                    max={item.maxQuantity}
                                    value={item.quantity}
                                    onChange={(e) => {
                                      const entered = parseFloat(e.target.value);
                                      const max = item.maxQuantity || Infinity;
                                      if (!isNaN(entered) && entered > max) {
                                        toast.warning(t('salesReturns.toastMaxReturnQty', { max: formatDigits(max), unit: td(item.unit) }));
                                      }
                                      const val = Math.min(Math.max(0.01, isNaN(entered) ? 0.01 : entered), max);
                                      const updated = [...returnCart];
                                      updated[idx].quantity = Math.round(val * 100) / 100;
                                      setReturnCart(updated);
                                    }}
                                    className="w-16 h-9 text-center font-black text-xs rounded-lg border-slate-300 p-0"
                                  />
                                  <button
                                    type="button"
                                    disabled={item.maxQuantity !== undefined && item.quantity >= item.maxQuantity}
                                    onClick={() => {
                                      const max = item.maxQuantity || Infinity;
                                      if (item.quantity < max) {
                                        const updated = [...returnCart];
                                        updated[idx].quantity += 1;
                                        setReturnCart(updated);
                                      } else {
                                        toast.warning(t('salesReturns.toastMaxReturnQty', { max: formatDigits(max), unit: td(item.unit) }));
                                      }
                                    }}
                                    className={cn(
                                      "w-9 h-9 rounded-lg font-black text-sm flex items-center justify-center",
                                      item.maxQuantity !== undefined && item.quantity >= item.maxQuantity
                                        ? "bg-slate-100 text-slate-300 cursor-not-allowed"
                                        : "bg-slate-100 active:bg-slate-200 text-slate-700"
                                    )}
                                  >+</button>
                                  <span className="text-[11px] text-slate-500 font-bold">{td(item.unit)}</span>
                                </div>
                                <span className="font-mono font-black text-rose-600 text-sm">
                                  ৳ {formatDigits((item.quantity * item.price).toLocaleString('en-IN'))}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="hidden md:block">
                        <Table>
                          <TableHeader className="bg-slate-50/50 text-slate-700 text-xs">
                            <TableRow>
                              <TableHead className="font-bold w-10 text-center">#</TableHead>
                              <TableHead className="font-bold">{t('salesReturns.cartColProductName')}</TableHead>
                              <TableHead className="font-bold w-32">{t('salesReturns.cartColCondition')}</TableHead>
                              <TableHead className="font-bold w-48 text-center">{t('salesReturns.cartColReturnQty')}</TableHead>
                              <TableHead className="font-bold w-32 text-right">{t('salesReturns.cartColUnitPrice')}</TableHead>
                              <TableHead className="font-bold w-32 text-right">{t('salesReturns.cartColTotalPrice')}</TableHead>
                              <TableHead className="w-12 text-center">{t('salesReturns.cartColAction')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody className="text-xs font-bold">
                            {returnCart.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-slate-400 font-normal">
                                  <div className="space-y-1">
                                    <Package className="w-6 h-6 mx-auto text-slate-300 mb-1" />
                                    <p className="font-bold text-slate-500">{t('salesReturns.emptyReturnCartTitle')}</p>
                                    <p className="text-[11px] text-slate-400">{t('salesReturns.emptyReturnCartHint')}</p>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ) : (
                              returnCart.map((item, idx) => (
                                <TableRow key={idx} className="hover:bg-slate-50/80 transition-colors border-b border-slate-100">
                                  <TableCell className="text-center font-semibold text-slate-500">{formatDigits(idx + 1)}</TableCell>
                                  
                                  <TableCell className="py-2.5">
                                    <div className="font-black text-slate-900 text-xs">{item.name}</div>
                                    {item.invoiceNo && (
                                      <span className="inline-block mt-0.5 text-[10px] text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded font-mono font-bold">
                                        {t('salesReturns.memoTagPrefix', { invoiceNo: item.invoiceNo })}
                                      </span>
                                    )}
                                  </TableCell>

                                  <TableCell className="py-2.5">
                                    <select
                                      value={item.condition || 'good'}
                                      onChange={(e) => {
                                        const updated = [...returnCart];
                                        updated[idx].condition = e.target.value as 'good' | 'damaged';
                                        setReturnCart(updated);
                                      }}
                                      className={cn(
                                        "h-8 px-2 rounded-md font-bold text-[11px] border cursor-pointer outline-none w-full",
                                        item.condition === 'damaged'
                                          ? "bg-rose-50 text-rose-700 border-rose-200 font-black"
                                          : "bg-emerald-50 text-emerald-700 border-emerald-200 font-black"
                                      )}
                                    >
                                      <option value="good">{t('salesReturns.conditionGood')}</option>
                                      <option value="damaged">{t('salesReturns.conditionDamaged')}</option>
                                    </select>
                                  </TableCell>

                                  <TableCell className="py-2.5 text-center">
                                    <div className="flex flex-col items-center justify-center gap-0.5">
                                      <div className="flex items-center justify-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (item.quantity > 1) {
                                              const updated = [...returnCart];
                                              updated[idx].quantity -= 1;
                                              setReturnCart(updated);
                                            }
                                          }}
                                          className="w-7 h-7 rounded-md bg-slate-100 hover:bg-slate-200 font-black text-xs flex items-center justify-center cursor-pointer text-slate-700 shrink-0"
                                        >
                                          -
                                        </button>
                                        <Input
                                          type="number"
                                          step="any"
                                          min="0.01"
                                          max={item.maxQuantity}
                                          value={item.quantity}
                                          onChange={(e) => {
                                            const entered = parseFloat(e.target.value);
                                            const max = item.maxQuantity || Infinity;
                                            if (!isNaN(entered) && entered > max) {
                                              toast.warning(t('salesReturns.toastMaxReturnQty', { max: formatDigits(max), unit: td(item.unit) }));
                                            }
                                            const val = Math.min(Math.max(0.01, isNaN(entered) ? 0.01 : entered), max);
                                            const updated = [...returnCart];
                                            updated[idx].quantity = Math.round(val * 100) / 100;
                                            setReturnCart(updated);
                                          }}
                                          className="w-16 h-7 text-center font-black text-xs rounded-md border-slate-300 p-0"
                                        />
                                        <button
                                          type="button"
                                          disabled={item.maxQuantity !== undefined && item.quantity >= item.maxQuantity}
                                          onClick={() => {
                                            const max = item.maxQuantity || Infinity;
                                            if (item.quantity < max) {
                                              const updated = [...returnCart];
                                              updated[idx].quantity += 1;
                                              setReturnCart(updated);
                                            } else {
                                              toast.warning(t('salesReturns.toastMaxReturnQty', { max: formatDigits(max), unit: td(item.unit) }));
                                            }
                                          }}
                                          className={cn(
                                            "w-7 h-7 rounded-md font-black text-xs flex items-center justify-center shrink-0",
                                            item.maxQuantity !== undefined && item.quantity >= item.maxQuantity
                                              ? "bg-slate-100 text-slate-300 cursor-not-allowed"
                                              : "bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                          )}
                                        >
                                          +
                                        </button>
                                        <span className="text-[11px] text-slate-500 font-bold shrink-0 ml-1">{td(item.unit)}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-bold text-center leading-tight">
                                        {item.soldQuantity !== undefined ? (
                                          <span>
                                            {t('salesReturns.soldQtyLabel', { qty: formatDigits(item.soldQuantity) })}
                                            {item.alreadyReturnedQty ? t('salesReturns.prevReturnedSuffix', { qty: formatDigits(item.alreadyReturnedQty) }) : ''}
                                            {' | '}{t('salesReturns.remainingQtyLabel')} <strong className="text-blue-700 font-black">{formatDigits(item.maxQuantity || item.quantity)} {td(item.unit)}</strong>
                                          </span>
                                        ) : item.maxQuantity !== undefined ? (
                                          <span>{t('salesReturns.maxQtyLabel', { qty: formatDigits(item.maxQuantity), unit: td(item.unit) })}</span>
                                        ) : null}
                                      </div>
                                    </div>
                                  </TableCell>

                                  <TableCell className="py-2.5 text-right">
                                    <Input
                                      type="number"
                                      min="0"
                                      step="any"
                                      value={item.price}
                                      onChange={(e) => {
                                        const val = Math.max(0, Number(e.target.value) || 0);
                                        const updated = [...returnCart];
                                        updated[idx].price = val;
                                        setReturnCart(updated);
                                      }}
                                      className="w-20 h-7 text-right font-black text-xs rounded-md border-slate-300 ml-auto"
                                    />
                                  </TableCell>

                                  <TableCell className="py-2.5 text-right text-rose-600 font-black text-xs">
                                    ৳ {formatDigits((item.quantity * item.price).toLocaleString('en-IN'))}
                                  </TableCell>

                                  <TableCell className="py-2.5 text-center">
                                    <Button 
                                      type="button" 
                                      size="icon"
                                      variant="ghost"
                                      title={t('salesReturns.removeItemTitle')}
                                      onClick={() => {
                                        const updated = returnCart.filter((_, i) => i !== idx);
                                        setReturnCart(updated);
                                        toast.info(t('salesReturns.toastRemovedFromReturn', { name: item.name }));
                                      }} 
                                      className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* STEP 3: Exchange Products (Optional) */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <Label className="text-xs uppercase tracking-wider font-black text-emerald-700 flex items-center gap-2">
                          <ShoppingCart className="w-4 h-4 text-emerald-600" /> {t('salesReturns.step3Title')}
                        </Label>
                        <span className="text-[11px] text-slate-400 font-semibold">
                          {t('salesReturns.step3Hint')}
                        </span>
                      </div>

                      {/* Unified Single-Field Product Selector (Search + Dropdown combined) */}
                      <div className="bg-slate-50/90 border border-slate-200/90 rounded-lg p-3 sm:p-4 space-y-3 font-bengali shadow-xs">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                          {/* 1. Single Input Field (Dropdown + Search) */}
                          <div className="md:col-span-5 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                              <span>{t('salesReturns.selectProductLabel')} <span className="text-rose-500">*</span></span>
                              {selectedExchangeProduct && (
                                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  {t('salesReturns.stockBadge', { stock: formatDigits(selectedExchangeProduct.stock ?? 0), unit: td(selectedExchangeProduct.unit || 'পিস') })}
                                </span>
                              )}
                            </Label>
                            <ProductSearchSelect
                              products={products as any}
                              selectedProduct={selectedExchangeProduct}
                              onSelectProduct={(prod) => {
                                setSelectedExchangeProduct(prod);
                                if (prod) {
                                  setNewProdId(prod.id);
                                  setNewPrice(prod.sellPrice || 0);
                                } else {
                                  setNewProdId('');
                                  setNewPrice(0);
                                }
                              }}
                              placeholder={t('salesReturns.searchProductPlaceholder')}
                              onlyInStock={false}
                            />
                          </div>

                          {/* 2. Quantity Input */}
                          <div className="md:col-span-2 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                              <span>{t('salesReturns.qtyLabel')} <span className="text-rose-500">*</span></span>
                              <span className="text-[10px] text-slate-500 font-bold">({td(selectedExchangeProduct?.unit || 'পিস')})</span>
                            </Label>
                            <Input
                              type="number"
                              min="0.01"
                              step="any"
                              value={newQty || ''}
                              onChange={(e) => setNewQty(parseFloat(e.target.value) || 0)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddNewItem();
                                }
                              }}
                              placeholder={t('salesReturns.qtyPlaceholder')}
                              className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                            />
                          </div>

                          {/* 3. Sell Rate Input */}
                          <div className="md:col-span-2 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700">{t('salesReturns.rateLabel')}</Label>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={newPrice || ''}
                              onChange={(e) => setNewPrice(parseFloat(e.target.value) || 0)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddNewItem();
                                }
                              }}
                              placeholder={t('salesReturns.ratePlaceholder')}
                              className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                            />
                          </div>

                          {/* 4. Subtotal Preview */}
                          <div className="md:col-span-1 space-y-1.5">
                            <Label className="text-xs font-bold text-slate-500">{t('salesReturns.totalLabel')}</Label>
                            <div className="h-10 bg-slate-100 border border-slate-200 rounded-md flex items-center justify-center font-black text-slate-800 text-xs px-1 overflow-hidden">
                              ৳{formatDigits(Math.round((newQty * newPrice) * 100) / 100 || 0)}
                            </div>
                          </div>

                          {/* 5. Add to Cart Button */}
                          <div className="md:col-span-2">
                            <Button
                              type="button"
                              onClick={handleAddNewItem}
                              disabled={!selectedExchangeProduct && !newProdId}
                              className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                            >
                              <Plus className="w-4 h-4" /> {t('salesReturns.addToCartBtn')}
                            </Button>
                          </div>
                        </div>
                      </div>

                      {/* New Taken Table (Mobile Cards + Desktop Table) */}
                      <div className="md:hidden border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                        {newTakenCart.length === 0 ? (
                          <div className="text-center py-6 px-4 text-slate-400 text-xs">
                            {t('salesReturns.noNewProductsMsg')}
                          </div>
                        ) : newTakenCart.map((item, idx) => (
                          <div key={idx} className="p-3.5 space-y-2.5 bg-white">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-black text-slate-900 text-sm">{item.name}</p>
                                <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                                  ৳ {formatDigits(item.price.toLocaleString())} / {td(item.unit)}
                                  {item.maxQuantity !== undefined && (
                                    <span className="ml-1.5 text-slate-400">{t('salesReturns.stockInParen', { stock: formatDigits(item.maxQuantity), unit: td(item.unit) })}</span>
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setNewTakenCart(newTakenCart.filter((_, i) => i !== idx))}
                                className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (item.quantity > 1) {
                                      const updated = [...newTakenCart];
                                      updated[idx].quantity -= 1;
                                      setNewTakenCart(updated);
                                    }
                                  }}
                                  className="w-9 h-9 rounded-lg bg-slate-100 active:bg-slate-200 font-black text-sm flex items-center justify-center text-slate-700"
                                >-</button>
                                <Input
                                  type="number"
                                  step="any"
                                  min="0.01"
                                  max={item.maxQuantity}
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const entered = parseFloat(e.target.value);
                                    const max = item.maxQuantity || Infinity;
                                    if (!isNaN(entered) && entered > max) {
                                      toast.warning(t('salesReturns.toastStockLimitWarning', { max: formatDigits(max), unit: td(item.unit) }));
                                    }
                                    const val = Math.min(Math.max(0.01, isNaN(entered) ? 0.01 : entered), max);
                                    const updated = [...newTakenCart];
                                    updated[idx].quantity = Math.round(val * 100) / 100;
                                    setNewTakenCart(updated);
                                  }}
                                  className="w-16 h-9 text-center font-black text-xs rounded-lg border-slate-300 p-0"
                                />
                                <button
                                  type="button"
                                  disabled={item.maxQuantity !== undefined && item.quantity >= item.maxQuantity}
                                  onClick={() => {
                                    const max = item.maxQuantity || Infinity;
                                    if (item.quantity < max) {
                                      const updated = [...newTakenCart];
                                      updated[idx].quantity += 1;
                                      setNewTakenCart(updated);
                                    } else {
                                      toast.warning(t('salesReturns.toastStockLimitWarning', { max: formatDigits(max), unit: td(item.unit) }));
                                    }
                                  }}
                                  className={cn(
                                    "w-9 h-9 rounded-lg font-black text-sm flex items-center justify-center",
                                    item.maxQuantity !== undefined && item.quantity >= item.maxQuantity
                                      ? "bg-slate-100 text-slate-300 cursor-not-allowed"
                                      : "bg-slate-100 active:bg-slate-200 text-slate-700"
                                  )}
                                >+</button>
                                <span className="text-[11px] text-slate-500 font-bold">{td(item.unit)}</span>
                              </div>
                              <span className="font-mono font-black text-emerald-600 text-sm">
                                ৳ {formatDigits((item.quantity * item.price).toLocaleString())}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="hidden md:block border border-slate-200 rounded-md overflow-x-auto">
                        <Table>
                          <TableHeader className="bg-emerald-50/50 text-slate-700 text-xs">
                            <TableRow>
                              <TableHead className="font-bold">#</TableHead>
                              <TableHead className="font-bold">{t('salesReturns.newColProductName')}</TableHead>
                              <TableHead className="text-center font-bold">{t('salesReturns.newColQty')}</TableHead>
                              <TableHead className="text-right font-bold">{t('salesReturns.newColUnitPrice')}</TableHead>
                              <TableHead className="text-right font-bold">{t('salesReturns.newColTotalPrice')}</TableHead>
                              <TableHead className="w-12"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody className="text-xs font-bold">
                            {newTakenCart.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-6 text-slate-400 font-normal">
                                  {t('salesReturns.noNewProductsMsg')}
                                </TableCell>
                              </TableRow>
                            ) : (
                              newTakenCart.map((item, idx) => (
                                <TableRow key={idx} className="hover:bg-slate-50">
                                  <TableCell className="text-center font-semibold text-slate-500">{formatDigits(idx + 1)}</TableCell>
                                  <TableCell className="font-black text-slate-900">{item.name}</TableCell>
                                  <TableCell className="text-center">
                                    <div className="flex flex-col items-center justify-center gap-0.5">
                                      <div className="flex items-center justify-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (item.quantity > 1) {
                                              const updated = [...newTakenCart];
                                              updated[idx].quantity -= 1;
                                              setNewTakenCart(updated);
                                            }
                                          }}
                                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 font-black text-xs flex items-center justify-center cursor-pointer text-slate-700"
                                        >
                                          -
                                        </button>
                                        <Input
                                          type="number"
                                          step="any"
                                          min="0.01"
                                          max={item.maxQuantity}
                                          value={item.quantity}
                                          onChange={(e) => {
                                            const entered = parseFloat(e.target.value);
                                            const max = item.maxQuantity || Infinity;
                                            if (!isNaN(entered) && entered > max) {
                                              toast.warning(t('salesReturns.toastStockLimitWarning', { max: formatDigits(max), unit: td(item.unit) }));
                                            }
                                            const val = Math.min(Math.max(0.01, isNaN(entered) ? 0.01 : entered), max);
                                            const updated = [...newTakenCart];
                                            updated[idx].quantity = Math.round(val * 100) / 100;
                                            setNewTakenCart(updated);
                                          }}
                                          className="w-14 h-6 text-center font-black text-xs rounded border-slate-300 p-0"
                                        />
                                        <button
                                          type="button"
                                          disabled={item.maxQuantity !== undefined && item.quantity >= item.maxQuantity}
                                          onClick={() => {
                                            const max = item.maxQuantity || Infinity;
                                            if (item.quantity < max) {
                                              const updated = [...newTakenCart];
                                              updated[idx].quantity += 1;
                                              setNewTakenCart(updated);
                                            } else {
                                              toast.warning(t('salesReturns.toastStockLimitWarning', { max: formatDigits(max), unit: td(item.unit) }));
                                            }
                                          }}
                                          className={cn(
                                            "w-6 h-6 rounded font-black text-xs flex items-center justify-center",
                                            item.maxQuantity !== undefined && item.quantity >= item.maxQuantity
                                              ? "bg-slate-100 text-slate-300 cursor-not-allowed"
                                              : "bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                          )}
                                        >
                                          +
                                        </button>
                                        <span className="text-[11px] text-slate-500 font-bold ml-1">{td(item.unit)}</span>
                                      </div>
                                      {item.maxQuantity !== undefined && (
                                        <span className="text-[10px] text-slate-400 font-bold">
                                          {t('salesReturns.stockInParen', { stock: formatDigits(item.maxQuantity), unit: td(item.unit) })}
                                        </span>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right">৳ {formatDigits(item.price.toLocaleString())}</TableCell>
                                  <TableCell className="text-right text-emerald-600 font-black">
                                    ৳ {formatDigits((item.quantity * item.price).toLocaleString())}
                                  </TableCell>
                                  <TableCell>
                                    <button 
                                      type="button" 
                                      onClick={() => setNewTakenCart(newTakenCart.filter((_, i) => i !== idx))} 
                                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Reason & Quick Selection Pills */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs">
                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-bold text-slate-700">{t('salesReturns.reasonTitle')}</Label>
                        <span className="text-[11px] text-slate-400 font-semibold">{t('salesReturns.quickSelectHint')}</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {COMMON_REASONS.map((r, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setReason(r)}
                            className={cn(
                              "px-2.5 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer",
                              reason === r
                                ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                            )}
                          >
                            {r}
                          </button>
                        ))}
                      </div>

                      <Input
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                        placeholder={t('salesReturns.reasonPlaceholder')}
                        className="bg-white border-slate-200 text-xs font-bold rounded-md h-10 mt-2"
                      />
                    </CardContent>
                  </Card>
                </div>

                {/* RIGHT 4 COLUMNS: SETTLEMENT & SUMMARY SIDEBAR */}
                <div className="lg:col-span-4 space-y-5">
                  
                  {/* Financial Breakdown Card */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <Label className="text-xs uppercase tracking-wider font-black text-slate-900 border-b border-slate-100 pb-3 block">
                        {t('salesReturns.summaryCardTitle')}
                      </Label>

                      <div className="space-y-3 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500 font-semibold">{t('salesReturns.summaryCurrentDue')}</span>
                          <span className="font-black text-slate-900">৳ {formatDigits(currentDue.toLocaleString())}</span>
                        </div>

                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500 font-semibold">{t('salesReturns.summaryTotalReturned')}</span>
                          <span className="font-black text-rose-600">৳ {formatDigits(totalReturnedValue.toLocaleString())}</span>
                        </div>

                        <div className="flex justify-between py-1 border-b border-slate-100">
                          <span className="text-slate-500 font-semibold">{t('salesReturns.summaryTotalNewTaken')}</span>
                          <span className="font-black text-emerald-600">৳ {formatDigits(totalNewTakenValue.toLocaleString())}</span>
                        </div>

                        <div className="flex justify-between py-2 border-b-2 border-slate-200 bg-slate-50 p-2 rounded-md">
                          <span className="font-black text-slate-900">{t('salesReturns.summaryNetRefund')}</span>
                          <span className={cn("font-black text-base", netRefundValue >= 0 ? "text-rose-600" : "text-emerald-600")}>
                            ৳ {formatDigits(netRefundValue.toLocaleString())}
                          </span>
                        </div>

                        {/* DUE / ADVANCE LIVE SUMMARY */}
                        {netRefundValue > 0 && selectedCust && (
                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1.5 text-xs">
                            <div className="flex justify-between items-center text-slate-700">
                              <span className="font-semibold">{t('salesReturns.liveCurrentDue')}</span>
                              <span className="font-bold font-mono">৳ {formatDigits(currentDue.toLocaleString())}</span>
                            </div>
                            <div className="flex justify-between items-center text-blue-700">
                              <span className="font-bold">{t('salesReturns.liveWillAdjust')}</span>
                              <span className="font-black font-mono">- ৳ {formatDigits(dueAdjusted.toLocaleString())}</span>
                            </div>
                            <div className="pt-1.5 border-t border-slate-200 flex justify-between items-center text-slate-900 font-black">
                              <span>{t('salesReturns.liveRemainingDue')}</span>
                              <span className={cn("font-mono font-black", newCustomerDue > 0 ? "text-blue-700" : "text-emerald-700")}>
                                ৳ {formatDigits(newCustomerDue.toLocaleString())}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* INTERACTIVE PAYMENT & CASH REFUND ENTRY CARD */}
                  <Card className="bg-white border-slate-200/80 rounded-md shadow-xs overflow-hidden">
                    <div className="bg-slate-900 text-white p-3.5 px-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Banknote className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-black tracking-wide">{t('salesReturns.paymentEntryTitle')}</span>
                      </div>
                      {netRefundValue > 0 && (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono font-bold px-2 py-0.5 rounded border border-emerald-500/30">
                          {t('salesReturns.refundBadge', { amount: formatDigits(netRefundValue.toLocaleString()) })}
                        </span>
                      )}
                    </div>

                    <CardContent className="p-4 space-y-4 text-xs font-bengali">
                      {netRefundValue <= 0 ? (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-slate-500 text-center font-medium">
                          {netRefundValue === 0 
                            ? t('salesReturns.evenBalanceNotice')
                            : t('salesReturns.extraTakenNotice', { amount: formatDigits(Math.abs(netRefundValue).toLocaleString()) })
                          }
                        </div>
                      ) : (
                        <>
                          {/* Settlement Mode Selection Pills */}
                          <div>
                            <Label className="text-[11px] font-bold text-slate-700 mb-1.5 block">
                              {t('salesReturns.settlementMethodLabel')}
                            </Label>
                            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                              <button
                                type="button"
                                onClick={() => {
                                  setSettlementMode('due_adjust');
                                  setCashRefundPaidInput(Math.max(0, round2(netRefundValue - currentDue)));
                                }}
                                className={cn(
                                  "py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex flex-col items-center gap-0.5 cursor-pointer text-center",
                                  settlementMode === 'due_adjust'
                                    ? "bg-white text-blue-700 shadow-xs border border-slate-200 font-black"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                <span>{t('salesReturns.modeDueAdjust')}</span>
                                <span className="text-[9px] font-normal text-slate-400">{t('salesReturns.modeDueAdjustSub')}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSettlementMode('cash');
                                  setCashRefundPaidInput(netRefundValue);
                                }}
                                className={cn(
                                  "py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex flex-col items-center gap-0.5 cursor-pointer text-center",
                                  settlementMode === 'cash'
                                    ? "bg-white text-emerald-700 shadow-xs border border-slate-200 font-black"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                <span>{t('salesReturns.modeFullCash')}</span>
                                <span className="text-[9px] font-normal text-slate-400">{t('salesReturns.modeFullCashSub')}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSettlementMode('custom');
                                }}
                                className={cn(
                                  "py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex flex-col items-center gap-0.5 cursor-pointer text-center",
                                  settlementMode === 'custom'
                                    ? "bg-white text-purple-700 shadow-xs border border-slate-200 font-black"
                                    : "text-slate-600 hover:text-slate-900"
                                )}
                              >
                                <span>{t('salesReturns.modeCustomSplit')}</span>
                                <span className="text-[9px] font-normal text-slate-400">{t('salesReturns.modeCustomSplitSub')}</span>
                              </button>
                            </div>
                          </div>

                          {/* Cash Refund Amount Input Box */}
                          <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                                {t('salesReturns.cashRefundInputLabel')}
                              </Label>
                              <span className="text-xs font-black font-mono text-emerald-700">
                                ৳ {formatDigits(cashRefundPaid.toLocaleString())}
                              </span>
                            </div>

                            <Input
                              type="number"
                              step="any"
                              min="0"
                              max={netRefundValue}
                              value={settlementMode === 'cash' ? netRefundValue : settlementMode === 'due_adjust' ? Math.max(0, round2(netRefundValue - currentDue)) : cashRefundPaidInput}
                              onChange={(e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setCashRefundPaidInput(val);
                                if (settlementMode !== 'custom') {
                                  setSettlementMode('custom');
                                }
                              }}
                              placeholder={t('salesReturns.cashRefundInputPlaceholder')}
                              className="bg-white border-slate-300 h-9 text-right font-mono font-black text-sm text-slate-900 rounded-md"
                            />

                            {/* Preset Buttons */}
                            <div className="flex flex-wrap items-center gap-1 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setSettlementMode('custom');
                                  setCashRefundPaidInput(0);
                                }}
                                className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-600 border border-slate-200 cursor-pointer"
                              >
                                {t('salesReturns.presetZeroCash')}
                              </button>

                              {netRefundValue > 0 && currentDue > 0 && netRefundValue > currentDue && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettlementMode('custom');
                                    setCashRefundPaidInput(round2(netRefundValue - currentDue));
                                  }}
                                  className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 text-[10px] font-bold text-blue-700 border border-blue-200 cursor-pointer"
                                >
                                  {t('salesReturns.presetExcessCash', { amount: formatDigits((netRefundValue - currentDue).toLocaleString()) })}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setSettlementMode('cash');
                                  setCashRefundPaidInput(netRefundValue);
                                }}
                                className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 text-[10px] font-bold text-emerald-700 border border-emerald-200 cursor-pointer ml-auto"
                              >
                                {t('salesReturns.presetFullCash', { amount: formatDigits(netRefundValue.toLocaleString()) })}
                              </button>
                            </div>
                          </div>

                          {/* Payment Method & Bank Account Selection (Visible when cash refund > 0) */}
                          {cashRefundPaid > 0 && (
                            <div className="space-y-3 p-3 bg-blue-50/60 border border-blue-200 rounded-lg">
                              <Label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                                {t('salesReturns.paymentMethodSectionTitle')}
                              </Label>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                                {/* Payment Method Dropdown — same as invoice */}
                                <div className="space-y-1">
                                  <Label className="text-[11px] font-bold text-slate-600">{t('salesReturns.paymentMethodLabel')}</Label>
                                  <Select
                                    value={paymentMethod}
                                    onValueChange={(val: any) => {
                                      setPaymentMethod(val);
                                      if (val === 'cash') setBankAccountId('');
                                    }}
                                  >
                                    <SelectTrigger className="rounded-md h-10 bg-white border-slate-200 text-xs font-bold w-full">
                                      <SelectValue>
                                        {paymentMethod === 'cash' ? t('salesReturns.methodCashOption') :
                                         paymentMethod === 'bank' ? t('salesReturns.methodBankOption') :
                                         paymentMethod === 'mobile_banking' ? t('salesReturns.methodMobileOption') : t('salesReturns.methodCashOption')}
                                      </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent className="text-xs font-bold">
                                      <SelectItem value="cash">{t('salesReturns.methodCashOption')}</SelectItem>
                                      <SelectItem value="bank">{t('salesReturns.methodBankOption')}</SelectItem>
                                      <SelectItem value="mobile_banking">{t('salesReturns.methodMobileOptionFull')}</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>

                                {/* Paid Amount Display */}
                                <div className="space-y-1">
                                  <Label className="text-[11px] font-bold text-slate-600">{t('salesReturns.paidAmountLabel')}</Label>
                                  <div className="h-10 rounded-md bg-emerald-50 border border-emerald-200 flex items-center px-3 font-black text-sm text-emerald-700">
                                    ৳ {formatDigits(cashRefundPaid.toLocaleString())}
                                  </div>
                                </div>
                              </div>

                              {/* Bank Account Selector (Bank / Mobile Banking) */}
                              {(paymentMethod === 'bank' || paymentMethod === 'mobile_banking') && (
                                <div className="p-3 bg-white border border-blue-100 rounded-md space-y-2 animate-in fade-in-0">
                                  <p className="font-bold text-blue-900 text-xs flex items-center gap-1">
                                    {paymentMethod === 'bank' ? t('salesReturns.bankAccountHeading') : t('salesReturns.mobileAccountHeading')}
                                  </p>
                                  <div className="space-y-1">
                                    <Label className="text-[10px] font-bold text-slate-600">{t('salesReturns.selectAccountLabel')}</Label>
                                    <Select
                                      value={bankAccountId}
                                      onValueChange={(val: string | null) => setBankAccountId(val === 'none' || !val ? '' : val)}
                                    >
                                      <SelectTrigger className="h-9 rounded-md bg-slate-50 text-xs font-bold border-slate-200">
                                        <SelectValue placeholder={t('salesReturns.selectAccountPlaceholder')} />
                                      </SelectTrigger>
                                      <SelectContent className="text-xs font-bold">
                                        {banks.length > 0 ? (
                                          banks.map((b) => (
                                            <SelectItem key={b.id} value={String(b.id)}>
                                              {b.name}{b.account_number ? ` (${b.account_number})` : ''}{t('salesReturns.bankBalanceSuffix', { balance: formatDigits(Number(b.balance || 0).toLocaleString()) })}
                                            </SelectItem>
                                          ))
                                        ) : (
                                          <SelectItem value="none" disabled>
                                            {t('salesReturns.noBanksAdded')}
                                          </SelectItem>
                                        )}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Live Settlement Summary & Impact */}
                          <div className="p-3.5 bg-slate-900 text-white rounded-lg space-y-2">
                            <p className="text-[10px] uppercase font-black tracking-wider text-slate-400 border-b border-slate-800 pb-1.5">
                              {t('salesReturns.finalSummaryTitle')}
                            </p>

                            <div className="space-y-1.5 text-xs">
                              <div className="flex justify-between items-center text-rose-400">
                                <span className="font-semibold flex items-center gap-1">
                                  {t('salesReturns.finalCashRefund')}
                                </span>
                                <span className="font-mono font-black text-sm">
                                  ৳ {formatDigits(cashRefundPaid.toLocaleString())}
                                  {cashRefundPaid > 0 && (
                                    <span className="text-[10px] ml-1 font-bold text-slate-300">
                                      ({paymentMethod === 'cash' ? t('salesReturns.methodCashShort') : paymentMethod === 'bank' ? t('salesReturns.methodBankShort') : t('salesReturns.methodMobileShort')})
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="flex justify-between items-center text-blue-300">
                                <span className="font-semibold flex items-center gap-1">
                                  {t('salesReturns.finalDueAdjust')}
                                </span>
                                <span className="font-mono font-black">
                                  ৳ {formatDigits(dueAdjusted.toLocaleString())}
                                </span>
                              </div>

                              {customerAdvanceCreated > 0 && (
                                <div className="flex justify-between items-center text-emerald-400">
                                  <span className="font-semibold flex items-center gap-1">
                                    {t('salesReturns.finalAdvanceCreated')}
                                  </span>
                                  <span className="font-mono font-black">
                                    ৳ {formatDigits(customerAdvanceCreated.toLocaleString())}
                                  </span>
                                </div>
                              )}

                              <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs font-bold text-slate-200">
                                <span>{t('salesReturns.finalRemainingDue')}</span>
                                <span className={cn("font-mono font-black text-sm", newCustomerDue > 0 ? "text-amber-400" : "text-emerald-400")}>
                                  ৳ {formatDigits(newCustomerDue.toLocaleString())}
                                </span>
                              </div>
                            </div>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>

                </div>

              </div>

              {/* STICKY BOTTOM ACTION BAR */}
              <div className="sticky bottom-0 md:static z-30 bg-white/95 md:bg-white backdrop-blur-sm md:backdrop-blur-none border-t border-slate-200 md:border-slate-300 px-3.5 py-3 sm:px-6 sm:py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.12)] md:shadow-sm font-bengali flex-shrink-0 mt-4 sm:mt-6 rounded-b-md">
                <div className="hidden sm:flex items-center gap-2 text-slate-500 text-xs font-semibold">
                  <Lightbulb className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span>{t('salesReturns.footerTip')}</span>
                </div>
                <div className="sm:hidden flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                  <span className="font-bold text-slate-500">{t('salesReturns.colReturnedItems')}</span>
                  <span className="font-black text-sm text-rose-600">{t('salesReturns.countTi', { count: formatDigits(returnCart.length) })}</span>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                  <Button 
                    type="button" 
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 sm:flex-initial rounded-xl sm:rounded-md h-11 px-4 sm:px-5 font-bold text-slate-600 border-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    {t('salesReturns.cancelBtn')}
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={returnCart.length === 0}
                    className="flex-[2] sm:flex-initial bg-blue-600 hover:bg-blue-700 text-white rounded-xl sm:rounded-md h-11 px-5 sm:px-6 font-black shadow-md shadow-blue-600/20 active:scale-95 transition-all text-sm cursor-pointer"
                  >
                    {t('salesReturns.submitReturnBtn')}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNIFIED SALES RETURN PRINT MEMO MODAL */}
      <Dialog open={isPrintMemoOpen} onOpenChange={setIsPrintMemoOpen}>
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl p-0 border-none shadow-2xl custom-scrollbar font-bengali">
          <div className="bg-slate-900 p-4 px-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden rounded-t-2xl">
            <DialogHeader className="space-y-0 text-left">
              <DialogTitle className="text-xl font-black flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-400" /> {t('salesReturns.printModalTitle')}
              </DialogTitle>
              <p className="text-slate-400 font-mono text-xs mt-0.5">{t('salesReturns.printModalMemoNo', { id: selectedReturn?.id?.toUpperCase() || '' })}</p>
            </DialogHeader>

            <div className="flex flex-wrap items-center gap-2">
              <Button 
                onClick={() => printElement('printable-memo-wrapper')}
                className="bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl px-4 h-9 shadow-md flex items-center gap-1.5 text-xs active:scale-95 transition-transform cursor-pointer"
              >
                <Printer className="w-4 h-4" /> {t('salesReturns.printMemoBtn')}
              </Button>
            </div>
          </div>

          {selectedReturn && (
            <div className="p-3 sm:p-6 bg-slate-100 max-h-[78vh] overflow-y-auto custom-scrollbar space-y-6 print:max-h-none print:overflow-visible print:p-0 print:bg-white">
              <ReturnInvoiceMemo
                returnEntry={selectedReturn}
                showPrintButton={false}
              />
            </div>
          )}

          <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex justify-between items-center gap-2 print:hidden rounded-b-2xl">
            <div className="text-xs text-slate-500 font-bold truncate">
              {t('salesReturns.printModalFooterNote')}
            </div>
            <Button variant="outline" onClick={() => setIsPrintMemoOpen(false)} className="rounded-xl font-bold text-slate-600 border-slate-200 cursor-pointer shrink-0">
              {t('salesReturns.closeBtn')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE RETURN CONFIRMATION DIALOG */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md rounded-md p-4 sm:p-6 bg-white font-bengali">
          <DialogHeader className="text-center sm:text-left">
            <div className="mx-auto sm:mx-0 w-12 h-12 rounded-md bg-rose-100 text-rose-600 flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <DialogTitle className="text-lg font-black text-slate-900">
              {t('salesReturns.deleteModalTitle')}
            </DialogTitle>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {t('salesReturns.deleteConfirmPrefix')} <span className="font-mono font-bold text-slate-700">#{deletingReturn?.id.slice(0, 8).toUpperCase()}</span> {t('salesReturns.deleteConfirmSuffix')}
              <br /><br />
              <strong className="text-rose-600 block">{t('salesReturns.deleteWarningTitle')}</strong>
              {t('salesReturns.deleteWarningDesc')}
            </p>
          </DialogHeader>

          <DialogFooter className="flex gap-2 pt-4 border-t border-slate-100 mt-4">
            <Button 
              variant="outline" 
              onClick={() => { setIsDeleteDialogOpen(false); setDeletingReturn(null); }} 
              className="rounded-md font-bold flex-1 cursor-pointer"
              disabled={isDeleting}
            >
              {t('salesReturns.cancelShort')}
            </Button>
            <Button 
              onClick={handleDeleteReturnConfirm} 
              disabled={isDeleting}
              className="rounded-md font-black bg-rose-600 hover:bg-rose-700 text-white flex-1 shadow-md shadow-rose-600/20 cursor-pointer"
            >
              {isDeleting ? t('salesReturns.deleting') : t('salesReturns.confirmDeleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
