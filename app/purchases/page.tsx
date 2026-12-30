'use client';

import { useState, useEffect, useMemo } from 'react';
import { Shell } from '@/components/Shell';
import { api } from '@/lib/api';
import { 
  Plus, Search, Edit, Edit2, Trash2, Phone, Building2, DollarSign,
  Receipt, Banknote, Calendar, Lightbulb, AlertCircle, X,
  Truck, Eye, Calculator, CheckCircle2, Package, Filter,
  ChevronUp, ChevronDown, RotateCcw, ArrowLeft, Printer, ArrowUpDown,
  ChevronLeft, ChevronRight
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { cn, formatDualStock } from '@/lib/utils';
import { SupplierSearchSelect } from '@/components/SupplierSearchSelect';
import { ProductSearchSelect, ProductOption } from '@/components/ProductSearchSelect';
import { CascadingProductSelector, SelectedProductDetails } from '@/components/CascadingProductSelector';
import { CartItemQtyInput } from '@/components/CartItemQtyInput';
import { PurchaseInvoiceMemo } from '@/components/PurchaseInvoiceMemo';
import { PurchaseInvoiceDetailsView } from '@/components/PurchaseInvoiceDetailsView';
import { BengaliDateRangePicker } from '@/components/ui/BengaliDateRangePicker';
import { BengaliDatePicker } from '@/components/ui/BengaliDatePicker';
import { printElement } from '@/lib/printUtils';
import { parseProductDetails, toEnglishDigits, formatProductName } from '@/lib/bengaliUtils';
import { TableRowActionMenu } from '@/components/TableRowActionMenu';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';

export interface PurchaseItem {
  id?: string;
  name: string;
  category?: string;
  brand?: string;
  mmSize?: string;
  variant?: string;
  cementType?: 'OPC' | 'PCC' | '';
  unit: string;
  price: number;
  sellPrice?: number;
  quantity: number;
  discount?: number;
}

export interface Supplier {
  id: string;
  name: string;
  businessName?: string;
  supplyType?: string;
  phone?: string;
  address?: string;
  totalDue?: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  brand?: string;
  code?: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  unit: string;
  alertThreshold: number;
}

export interface PurchaseInvoice {
  id: string;
  purchaseId?: string;
  supplierName: string;
  supplierPhone?: string;
  supplierAddress?: string;
  businessName?: string;
  supplierId?: string;
  items: PurchaseItem[];
  subtotal?: number;
  discount?: number;
  commission?: number;
  commissionRate?: number;
  commissionType?: 'flat' | 'per_unit' | 'percentage';
  commissionAdjustment?: 'pending' | 'deduct';
  commissionStatus?: string;
  shippingCost?: number;
  laborCost?: number;
  shippingPayer?: 'shop' | 'supplier';
  laborPayer?: 'shop' | 'supplier';
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: string;
  createdAt: any;
  status?: string;
  purchaseType?: 'rod' | 'cement';
  vehicleNo?: string;
  driverName?: string;
  driverPhone?: string;
  deliveryAddress?: string;
  note?: string;
}

export default function PurchasesPage() {
  const { canEditInvoice, canDeleteInvoice, canCreateInvoice, canApproveInvoice } = useAuth();
  const { settings: shopSettings } = useShopSettings();
  const { t, td, isBn, formatDigits } = useLanguage();
  const isWacEnabled = shopSettings?.weighted_average_cost_enabled !== false;
  const [purchases, setPurchases] = useState<PurchaseInvoice[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'due'>('all');
  const [filterApprovalStatus, setFilterApprovalStatus] = useState<'all' | 'approved' | 'pending'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [minBill, setMinBill] = useState('');
  const [maxBill, setMaxBill] = useState('');

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setFilterStatus('all');
    setFilterApprovalStatus('all');
    setMinBill('');
    setMaxBill('');
  };
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseInvoice | null>(null);
  const [printingPurchase, setPrintingPurchase] = useState<PurchaseInvoice | null>(null);
  const [isPrintMemoOpen, setIsPrintMemoOpen] = useState<boolean>(false);

  // Form & Modal States
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);
  const [purchaseType, setPurchaseType] = useState<'rod' | 'cement'>('rod');
  const [purchaseDate, setPurchaseDate] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isNewSupplier, setIsNewSupplier] = useState(false);
  const [newSupplierData, setNewSupplierData] = useState({ name: '', businessName: '', phone: '', address: '' });

  // Cart & Item Line Selector States
  const [cart, setCart] = useState<PurchaseItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedPurchaseProduct, setSelectedPurchaseProduct] = useState<ProductOption | null>(null);
  const [selectedCascadingProduct, setSelectedCascadingProduct] = useState<SelectedProductDetails | null>(null);
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemPrice, setItemPrice] = useState<number>(0);
  const [itemSellPrice, setItemSellPrice] = useState<number>(0);
  const [itemAlertLimit, setItemAlertLimit] = useState<number>(0);
  const [itemUnit, setItemUnit] = useState<string>('কেজি');

  const handleAddLineItem = async () => {
    const nameToUse = selectedPurchaseProduct?.name || selectedCascadingProduct?.name || (selectedProductId ? products.find(p => p.id === selectedProductId)?.name : '');
    if (!nameToUse) {
      toast.error(t('purchases.toastProductNameRequired'));
      return;
    }

    const isRing = selectedPurchaseProduct?.category === 'রিং' || selectedCascadingProduct?.category === 'রিং' || (nameToUse || '').includes('রিং');
    const unitToUse = selectedPurchaseProduct?.unit || (isRing ? 'কেজি' : (selectedCascadingProduct?.unit || itemUnit || 'পিস'));
    const prodId = selectedPurchaseProduct?.id || (selectedCascadingProduct ? (selectedCascadingProduct.productId || `temp_${Date.now()}`) : (selectedProductId || `temp_${Date.now()}`));

    const newItem: PurchaseItem = {
      id: prodId,
      name: nameToUse,
      category: selectedPurchaseProduct?.category || selectedCascadingProduct?.category,
      brand: (selectedPurchaseProduct as any)?.brand || selectedCascadingProduct?.brand,
      mmSize: selectedCascadingProduct?.mmSize,
      variant: selectedCascadingProduct?.variant || selectedCascadingProduct?.cementType || selectedCascadingProduct?.mmSize,
      cementType: selectedCascadingProduct?.cementType,
      unit: unitToUse,
      price: itemPrice || (selectedPurchaseProduct?.buyPrice || 0),
      sellPrice: itemSellPrice > 0 ? itemSellPrice : (selectedPurchaseProduct?.sellPrice || undefined),
      quantity: itemQty
    };

    setCart(prev => [...prev, newItem]);
    toast.success(t('purchases.toastAddedToCart', { name: nameToUse }));

    setSelectedPurchaseProduct(null);
    setSelectedCascadingProduct(null);
    setSelectedProductId('');
    setItemQty(1);
    setItemPrice(0);
    setItemSellPrice(0);
  };

  const handleAddCategoryProductToCart = handleAddLineItem;
  
  // Category-Specific Purchase Defaults (Rod & Cement isolated from Sales)
  const handleSaveDefaultCharges = () => {
    if (typeof window === 'undefined') return;
    const key = `dokan_purchase_defaults_${purchaseType}`;
    const payload = {
      laborCost: Number(laborCost || 0),
      shippingCost: Number(shippingCost || 0),
      laborPayer: laborPayer || 'shop',
      shippingPayer: shippingPayer || 'shop'
    };
    try {
      localStorage.setItem(key, JSON.stringify(payload));
      const catLabel = purchaseType === 'rod' ? t('purchases.catRodRing') : t('purchases.catCement');
      toast.success(t('purchases.toastDefaultChargesSaved', {
        cat: catLabel,
        labor: formatDigits(laborCost),
        shipping: formatDigits(shippingCost),
        laborPayer: laborPayer === 'supplier' ? t('purchases.payerSupplier') : t('purchases.payerShop'),
        shippingPayer: shippingPayer === 'supplier' ? t('purchases.payerSupplier') : t('purchases.payerShop'),
      }));
    } catch {
      toast.error(t('purchases.toastDefaultChargesError'));
    }
  };

  // Billing, Commission & Payment Extension States
  const [commissionType, setCommissionType] = useState<'flat' | 'per_unit' | 'percentage'>('flat');
  const [commissionRate, setCommissionRate] = useState<number>(0);
  const [commissionAmount, setCommissionAmount] = useState<number>(0);
  const [commissionAdjustment, setCommissionAdjustment] = useState<'pending' | 'deduct'>('pending');
  const [commissionNote, setCommissionNote] = useState<string>('');
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [laborCost, setLaborCost] = useState<number>(0);
  const [shippingPayer, setShippingPayer] = useState<'shop' | 'supplier'>('shop');
  const [laborPayer, setLaborPayer] = useState<'shop' | 'supplier'>('shop');
  const [shippingPaymentStatus, setShippingPaymentStatus] = useState<'pending' | 'paid' | 'partial' | 'overpaid'>('pending');
  const [laborPaymentStatus, setLaborPaymentStatus] = useState<'pending' | 'paid' | 'partial' | 'overpaid'>('pending');
  const [previousShippingPaidAmount, setPreviousShippingPaidAmount] = useState<number>(0);
  const [previousLaborPaidAmount, setPreviousLaborPaidAmount] = useState<number>(0);
  const [isLandedCostAuto, setIsLandedCostAuto] = useState<boolean>(true);

  const [paymentOption, setPaymentOption] = useState<'now' | 'later'>('now');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [bankName, setBankName] = useState<string>('');
  const [accountNo, setAccountNo] = useState<string>('');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [chequeNo, setChequeNo] = useState<string>('');
  const [chequeDate, setChequeDate] = useState<string>('');
  const [savedBanks, setSavedBanks] = useState<{ id: string; name: string; accNo: string; balance: number }[]>([]);
  const [selectedShopBank, setSelectedShopBank] = useState<string>('');
  const [supplierBankName, setSupplierBankName] = useState<string>('');
  const [supplierAccountNo, setSupplierAccountNo] = useState<string>('');
  const [supplierTxnRef, setSupplierTxnRef] = useState<string>('');

  const [vehicleNo, setVehicleNo] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');
  const [driverPhone, setDriverPhone] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [preparedBy, setPreparedBy] = useState<string>('');
  const [authorizedBy, setAuthorizedBy] = useState<string>('');
  const [receivedBy, setReceivedBy] = useState<string>('');
  const [warehouse, setWarehouse] = useState<string>('Main');
  const [purchaseNote, setPurchaseNote] = useState<string>('');

  // Pagination States
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const loadPurchasesData = async () => {
    try {
      setLoading(true);
      const purchaseList = await api.transactions.list({ transaction_type: 'purchase' });
      setPurchases(purchaseList.map(p => {
        let meta: any = {};
        let userNote = p.notes || '';
        if (userNote && typeof userNote === 'string' && userNote.trim().startsWith('{')) {
          try {
            const firstLine = userNote.split('\n')[0];
            meta = JSON.parse(firstLine);
            userNote = userNote.substring(firstLine.length).trim();
          } catch {}
        }
        let detectedType: 'rod' | 'cement' = meta.purchaseType || 'rod';
        if (!meta.purchaseType) {
          const isCement = (p.items || []).some((it: any) => {
            const n = (it.product_name || '').toLowerCase();
            return n.includes('সিমেন্ট') || n.includes('cement') || it.unit === 'বস্তা' || it.unit === 'ব্যাগ';
          });
          if (isCement) detectedType = 'cement';
        }
        const pAny = p as any;
        return {
          id: String(p.id),
          purchaseId: p.invoice_no,
          purchaseType: detectedType,
          supplierName: p.party_name || meta.supplierName || t('purchases.defaultSupplier'),
          supplierPhone: p.party_phone || meta.supplierPhone || '',
          supplierAddress: pAny.party_address || meta.supplierAddress || '',
          supplierId: String(p.party || ''),
          items: (p.items || []).map((i: any) => ({
            name: formatProductName(i.product_name),
            price: i.price,
            quantity: i.quantity,
            unit: i.unit || 'পিস',
            discount: i.discount || 0
          })),
          subtotal: p.subtotal || meta.subtotal,
          discount: p.discount !== undefined ? p.discount : (meta.discount || 0),
          commission: meta.commission !== undefined ? Number(meta.commission) : (meta.commissionAmount !== undefined ? Number(meta.commissionAmount) : undefined),
          commissionRate: meta.commissionRate !== undefined ? Number(meta.commissionRate) : undefined,
          commissionType: meta.commissionType || 'flat',
          commissionAdjustment: meta.commissionAdjustment || 'pending',
          commissionStatus: meta.commissionStatus || 'pending',
          shippingCost: pAny.shipping_cost !== undefined ? pAny.shipping_cost : (meta.shippingCost || 0),
          laborCost: pAny.labor_cost !== undefined ? pAny.labor_cost : (meta.laborCost || 0),
          shippingPayer: meta.shippingPayer || 'shop',
          laborPayer: meta.laborPayer || 'shop',
          transportCost: meta.transportCost || meta.shippingCost || pAny.shipping_cost || 0,
          totalAmount: p.total_amount,
          paidAmount: p.paid_amount,
          dueAmount: p.due_amount,
          paymentStatus: p.due_amount <= 0 ? 'পরিশোধিত' : (p.paid_amount || 0) > 0 ? 'আংশিক' : 'বকেয়া আছে',
          status: p.status || 'pending',
          createdAt: p.created_at,
          vehicleNo: pAny.vehicle_no || meta.vehicleNo || '',
          driverName: pAny.driver_name || meta.driverName || '',
          driverPhone: pAny.driver_phone || meta.driverPhone || '',
          deliveryAddress: pAny.delivery_address || meta.deliveryAddress || '',
          preparedBy: meta.preparedBy || '',
          authorizedBy: meta.authorizedBy || '',
          receivedBy: meta.receivedBy || '',
          warehouse: meta.warehouse || '',
          previousSupplierDue: meta.previousSupplierDue || 0,
          paymentMethod: meta.paymentMethodName || p.payment_method || 'Cash',
          chequeNo: meta.chequeNo || '',
          chequeDate: meta.chequeDate || '',
          notes: p.notes || '',
          shippingStatus: meta.shippingStatus || 'paid',
          laborStatus: meta.laborStatus || 'paid',
          shippingPaidAmount: Number(meta.shippingPaidAmount !== undefined ? meta.shippingPaidAmount : (meta.shippingStatus === 'paid' || !meta.shippingStatus ? (pAny.shipping_cost || meta.shippingCost || 0) : 0)),
          laborPaidAmount: Number(meta.laborPaidAmount !== undefined ? meta.laborPaidAmount : (meta.laborStatus === 'paid' || !meta.laborStatus ? (pAny.labor_cost || meta.laborCost || 0) : 0)),
          note: userNote || meta.userNote || ''
        };
      }));

      const partyList = await api.parties.list({ party_type: 'supplier' });
      setSuppliers(partyList.map(p => ({
        id: String(p.id),
        name: p.name,
        phone: p.phone,
        address: p.address || '',
        businessName: p.business_name || '',
        supplyType: p.supply_type || '',
        totalDue: Number(p.total_due || 0)
      })));

      const prodList = await api.inventory.list();
      setProducts(prodList.map(p => ({
        id: String(p.id),
        name: p.name,
        category: p.category_name || 'সাধারণ',
        brand: p.brand || '',
        code: p.sku || '',
        buyPrice: Number(p.purchase_price || 0),
        sellPrice: Number(p.sell_price || 0),
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        alertThreshold: Number(p.min_stock || 10)
      })));

      const bankList = await api.banks.list();
      setSavedBanks(bankList.map(b => ({
        id: String(b.id),
        name: b.name || b.bank_name || t('purchases.defaultBank'),
        accNo: b.account_number || '',
        balance: Number(b.balance || 0)
      })));
    } catch (err) {
      console.error('Error loading purchases page:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    (async () => {
      await loadPurchasesData();
    })();
    return () => { ignore = true; };
  }, []);

  // Filtered suppliers based on selected Purchase Type (Rod vs Cement)
  const filteredSuppliersByPurchaseType = useMemo(() => {
    if (!purchaseType) return suppliers;

    const rodKeywords = ['rod', 'রড', 'bsrm', 'ksrm', 'aks', 'gph', 'baizid', 'anwar', 'metrocem', 'rsrm', 'ispat', 'steel', 'ইস্পাত', 'স্টীল'];
    const cementKeywords = ['cement', 'সিমেন্ট', 'shah', 'শাহ', 'seven rings', 'সেভেন রিংস', 'bashundhara', 'বসুন্ধরা', 'fresh', 'ফ্রেশ', 'crown', 'ক্রাউন', 'premier', 'প্রিমিয়ার', 'holcim', 'হোলসিম', 'akij', 'আকিজ'];

    return suppliers.filter(s => {
      const sType = (s.supplyType || '').toLowerCase();
      const bName = (s.businessName || '').toLowerCase();
      const sName = (s.name || '').toLowerCase();
      const fullText = `${sType} ${bName} ${sName}`;

      if (purchaseType === 'rod') {
        const isExplicitCementOnly = (sType === 'cement' || sType === 'সিমেন্ট' || cementKeywords.some(k => fullText.includes(k))) && 
                                    !rodKeywords.some(k => fullText.includes(k)) && 
                                    sType !== 'both' && sType !== 'উভয়' && sType !== 'উভয়';
        if (isExplicitCementOnly) return false;
        return true;
      }

      if (purchaseType === 'cement') {
        const isExplicitRodOnly = (sType === 'rod' || sType === 'রড' || rodKeywords.some(k => fullText.includes(k))) && 
                                  !cementKeywords.some(k => fullText.includes(k)) && 
                                  sType !== 'both' && sType !== 'উভয়' && sType !== 'উভয়';
        if (isExplicitRodOnly) return false;
        return true;
      }

      return true;
    });
  }, [suppliers, purchaseType]);

  // Cart Quantities for Commission Helper Calculations
  const rodTotalKg = useMemo(() => {
    return cart.reduce((sum, item) => {
      const n = (item.name || '').toLowerCase();
      const isRod = n.includes('রড') || n.includes('rod') || n.includes('রিং') || item.category === 'রড' || item.unit === 'কেজি' || item.unit === 'টন';
      if (isRod) {
        if (item.unit === 'টন') return sum + (Number(item.quantity) || 0) * 1000;
        return sum + (Number(item.quantity) || 0);
      }
      return sum;
    }, 0);
  }, [cart]);

  const cementTotalBags = useMemo(() => {
    return cart.reduce((sum, item) => {
      const n = (item.name || '').toLowerCase();
      const isCement = n.includes('সিমেন্ট') || n.includes('cement') || item.category === 'সিমেন্ট' || item.unit === 'বস্তা' || item.unit === 'ব্যাগ';
      if (isCement) return sum + (Number(item.quantity) || 0);
      return sum;
    }, 0);
  }, [cart]);

  const totalCartUnits = useMemo(() => {
    return cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }, [cart]);

  // Commission Computation
  const computedCommission = useMemo(() => {
    if (commissionType === 'flat') {
      return Number(commissionAmount) || 0;
    } else if (commissionType === 'percentage') {
      return Math.round(((cart.reduce((a, i) => a + (i.price * i.quantity), 0) * (Number(commissionRate) || 0)) / 100) * 100) / 100;
    } else if (commissionType === 'per_unit') {
      if (purchaseType === 'rod' && rodTotalKg > 0) {
        return Math.round(rodTotalKg * (Number(commissionRate) || 0) * 100) / 100;
      } else if (purchaseType === 'cement' && cementTotalBags > 0) {
        return Math.round(cementTotalBags * (Number(commissionRate) || 0) * 100) / 100;
      }
      return Math.round(totalCartUnits * (Number(commissionRate) || 0) * 100) / 100;
    }
    return Number(commissionAmount) || 0;
  }, [commissionType, commissionAmount, commissionRate, cart, purchaseType, rodTotalKg, cementTotalBags, totalCartUnits]);

  // Cart Calculations
  const cartSubtotal = cart.reduce((a, i) => a + (i.price * i.quantity), 0);
  const commissionDeduction = commissionAdjustment === 'deduct' ? computedCommission : 0;
  const cartTotalAmount = Math.max(0, cartSubtotal - commissionDeduction + (shippingCost || 0) + (laborCost || 0));
  const cartDueAmount = paymentOption === 'now' ? Math.max(0, cartTotalAmount - paidAmount) : cartTotalAmount;

  // Existing Supplier Due Calculation
  const selectedSupplierDue = selectedSupplier 
    ? (selectedSupplier.totalDue || 0)
    : 0;

  // Auto-load category-specific purchase defaults when purchaseType changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const key = `dokan_purchase_defaults_${purchaseType}`;
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem(key);
        if (saved) {
          const parsed = JSON.parse(saved);
          setLaborCost(Number(parsed.laborCost || 0));
          setShippingCost(Number(parsed.shippingCost || 0));
          if (parsed.laborPayer) setLaborPayer(parsed.laborPayer);
          if (parsed.shippingPayer) setShippingPayer(parsed.shippingPayer);
        } else {
          setLaborCost(0);
          setShippingCost(0);
          setLaborPayer('shop');
          setShippingPayer('shop');
        }
      } catch {
        setLaborCost(0);
        setShippingCost(0);
        setLaborPayer('shop');
        setShippingPayer('shop');
      }
    });
  }, [purchaseType]);

  const resetForm = () => {
    setSelectedSupplier(null);
    setIsNewSupplier(false);
    setNewSupplierData({ name: '', businessName: '', phone: '', address: '' });
    setCart([]);
    setSelectedProductId('');
    setItemQty(1);
    setItemPrice(0);
    setCommissionType('flat');
    setCommissionRate(0);
    setCommissionAmount(0);
    setCommissionAdjustment('pending');
    setCommissionNote('');

    if (typeof window !== 'undefined') {
      try {
        const key = `dokan_purchase_defaults_${purchaseType}`;
        const saved = localStorage.getItem(key);
        if (saved) {
          const parsed = JSON.parse(saved);
          setLaborCost(Number(parsed.laborCost || 0));
          setShippingCost(Number(parsed.shippingCost || 0));
          if (parsed.laborPayer) setLaborPayer(parsed.laborPayer);
          if (parsed.shippingPayer) setShippingPayer(parsed.shippingPayer);
        } else {
          setLaborCost(0);
          setShippingCost(0);
          setLaborPayer('shop');
          setShippingPayer('shop');
        }
      } catch {
        setLaborCost(0);
        setShippingCost(0);
        setLaborPayer('shop');
        setShippingPayer('shop');
      }
    }

    setIsLandedCostAuto(isWacEnabled);
    setPaymentOption('now');
    setPaidAmount(0);
    setPaymentMethod('Cash');
    setVehicleNo('');
    setDriverName('');
    setDriverPhone('');
    setDeliveryAddress('');
    setPreparedBy('');
    setAuthorizedBy('');
    setReceivedBy('');
    setWarehouse('Main');
    setPurchaseNote('');
    setEditingPurchaseId(null);
  };

  const handleAddCartItem = () => {
    if (!selectedProductId) {
      toast.error(t('purchases.toastSelectProduct'));
      return;
    }
    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    const parsed = parseProductDetails({ name: product.name || '' });
    const isRing = parsed.categoryName === 'রিং' || (product.name || '').includes('রিং');
    const unitToUse = isRing ? 'কেজি' : (product.unit || 'পিস');

    const existingIndex = cart.findIndex(i => i.id === product.id);
    const addQty = parseFloat(String(itemQty)) || 1;
    if (existingIndex > -1) {
      const updated = [...cart];
      updated[existingIndex].quantity = Math.round((updated[existingIndex].quantity + addQty) * 100) / 100;
      if (itemPrice > 0) updated[existingIndex].price = itemPrice;
      setCart(updated);
    } else {
      setCart(prev => [...prev, {
        id: product.id,
        name: product.name,
        unit: unitToUse,
        price: itemPrice > 0 ? itemPrice : (product.buyPrice || 0),
        quantity: addQty,
        discount: 0
      }]);
    }

    setSelectedProductId('');
    setItemQty(1);
    setItemPrice(0);
    toast.success(t('purchases.toastProductAdded'));
  };

  const handleRemoveCartItem = (id?: string | number, index?: number) => {
    if (index !== undefined) {
      setCart(prev => prev.filter((_, idx) => idx !== index));
      return;
    }
    if (id === undefined || id === null) return;
    setCart(prev => prev.filter(i => String(i.id) !== String(id)));
  };

  const handleUpdateCartQty = (id: string | number, newQty: number, index?: number) => {
    if (newQty <= 0) return;
    const cleanQty = Math.round(newQty * 100) / 100;
    setCart(prev => prev.map((i, idx) => {
      if (index !== undefined && idx === index) return { ...i, quantity: cleanQty };
      if (String(i.id) === String(id)) return { ...i, quantity: cleanQty };
      return i;
    }));
  };

  const handleUpdateCartPrice = (id: string | number, newPrice: number, index?: number) => {
    if (newPrice < 0) return;
    setCart(prev => prev.map((i, idx) => {
      if (index !== undefined && idx === index) return { ...i, price: newPrice };
      if (String(i.id) === String(id)) return { ...i, price: newPrice };
      return i;
    }));
  };

  const handleUpdateCartTotal = (id: string | number, newTotal: number, index?: number) => {
    if (newTotal < 0) return;
    setCart(prev => prev.map((i, idx) => {
      const isMatch = (index !== undefined && idx === index) || String(i.id) === String(id);
      if (!isMatch) return i;
      const qty = Number(i.quantity) || 1;
      const unitPrice = qty > 0 ? Math.round((newTotal / qty) * 100) / 100 : 0;
      return { ...i, price: unitPrice };
    }));
  };

  // Submit Purchase Invoice
  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error(t('purchases.toastSelectAtLeastOne'));
      return;
    }
    if (!selectedSupplier && (!isNewSupplier || (!newSupplierData.name.trim() && !newSupplierData.businessName.trim()))) {
      toast.error(t('purchases.toastSelectSupplier'));
      return;
    }

    try {
      let finalSuppId = selectedSupplier?.id;
      if (isNewSupplier && (newSupplierData.name.trim() || newSupplierData.businessName.trim())) {
        const suppName = newSupplierData.name.trim() || newSupplierData.businessName.trim();
        const createdParty = await api.parties.create({
          party_type: 'supplier',
          supply_type: purchaseType === 'rod' ? 'রড' : 'সিমেন্ট',
          name: suppName,
          business_name: suppName,
          phone: toEnglishDigits(newSupplierData.phone).trim(),
          address: newSupplierData.address.trim(),
          district: 'গোপালগঞ্জ'
        });
        finalSuppId = String(createdParty.id);
      }

      const pmLower = (paymentMethod || 'cash').toLowerCase();
      let effectivePaymentMethod = 'cash';
      if (pmLower.includes('split')) effectivePaymentMethod = 'split';
      else if (pmLower.includes('bank')) effectivePaymentMethod = 'bank';
      else if (pmLower.includes('cheque') || pmLower.includes('check')) effectivePaymentMethod = 'cheque';
      else if (pmLower.includes('mobile') || pmLower.includes('bkash') || pmLower.includes('nagad')) effectivePaymentMethod = 'mobile_banking';

      const goodsTotal = Math.max(0, cartSubtotal - (commissionAdjustment === 'deduct' ? computedCommission : 0));
      const finalShipCost = Number(shippingCost || 0);
      const finalLabCost = Number(laborCost || 0);

      // Charges added to supplier bill if supplier pays/bills them
      const supplierShipCharge = shippingPayer === 'supplier' ? finalShipCost : 0;
      const supplierLabCharge = laborPayer === 'supplier' ? finalLabCost : 0;
      const effectiveSupplierBill = goodsTotal + supplierShipCharge + supplierLabCharge;

      const supplierDueAmount = paymentOption === 'now' ? Math.max(0, effectiveSupplierBill - paidAmount) : effectiveSupplierBill;

      // Determine accurate shipping payment tracking on edit/create
      let finalShippingPaid = 0;
      let finalShippingStatus: 'pending' | 'paid' | 'partial' | 'overpaid' = 'pending';
      if (editingPurchaseId) {
        finalShippingPaid = previousShippingPaidAmount;
        if (finalShippingPaid >= finalShipCost) {
          if (finalShippingPaid > finalShipCost) {
            finalShippingStatus = 'overpaid';
          } else {
            finalShippingStatus = finalShipCost > 0 ? 'paid' : 'pending';
          }
        } else {
          finalShippingStatus = finalShippingPaid > 0 ? 'partial' : 'pending';
        }
      } else {
        finalShippingPaid = shippingPaymentStatus === 'paid' ? finalShipCost : 0;
        finalShippingStatus = shippingPaymentStatus;
      }

      // Determine accurate labor payment tracking on edit/create
      let finalLaborPaid = 0;
      let finalLaborStatus: 'pending' | 'paid' | 'partial' | 'overpaid' = 'pending';
      if (editingPurchaseId) {
        finalLaborPaid = previousLaborPaidAmount;
        if (finalLaborPaid >= finalLabCost) {
          if (finalLaborPaid > finalLabCost) {
            finalLaborStatus = 'overpaid';
          } else {
            finalLaborStatus = finalLabCost > 0 ? 'paid' : 'pending';
          }
        } else {
          finalLaborStatus = finalLaborPaid > 0 ? 'partial' : 'pending';
        }
      } else {
        finalLaborPaid = laborPaymentStatus === 'paid' ? finalLabCost : 0;
        finalLaborStatus = laborPaymentStatus;
      }

      // Validate Cash & Bank Balance for goods, shipping, and labor costs
      try {
        const stats = await api.dashboard.getStats();
        const availCash = stats.totalCash || 0;
        const isSelectedBankCheck = paymentMethod === 'BankToBank' || paymentMethod === 'Cheque';
        const extraCashCosts = (shippingPayer === 'shop' ? finalShippingPaid : 0) + (laborPayer === 'shop' ? finalLaborPaid : 0);

        if (paymentOption === 'now' && Number(paidAmount) > 0 && isSelectedBankCheck) {
          const targetAccName = bankName || selectedShopBank;
          const selectedBankObj = savedBanks.find(b => 
            `${b.name} (${b.accNo})` === targetAccName || 
            `${b.name} - ${b.accNo}` === targetAccName || 
            b.name === targetAccName || 
            b.id === targetAccName
          );
          const availBank = selectedBankObj ? selectedBankObj.balance : (stats.totalBank || 0);
          const bankTitle = selectedBankObj ? `'${selectedBankObj.name}'` : t('purchases.defaultBank');
          if (Number(paidAmount) > availBank) {
            toast.error(t('purchases.toastInsufficientBank', {
              bank: bankTitle,
              avail: formatDigits(availBank.toLocaleString('en-IN')),
              paid: formatDigits(Number(paidAmount).toLocaleString('en-IN')),
            }));
            return;
          }
          if (extraCashCosts > 0 && extraCashCosts > availCash) {
            toast.error(t('purchases.toastInsufficientCashExtra', {
              avail: formatDigits(availCash.toLocaleString('en-IN')),
              extra: formatDigits(extraCashCosts.toLocaleString('en-IN')),
              shipping: formatDigits(finalShippingPaid.toLocaleString('en-IN')),
              labor: formatDigits(finalLaborPaid.toLocaleString('en-IN')),
            }));
            return;
          }
        } else {
          const totalCashOut = (paymentOption === 'now' ? Number(paidAmount) : 0) + extraCashCosts;
          if (totalCashOut > 0 && totalCashOut > availCash) {
            const parts: string[] = [];
            if (paymentOption === 'now' && Number(paidAmount) > 0) parts.push(t('purchases.breakdownGoods', { amount: formatDigits(Number(paidAmount).toLocaleString('en-IN')) }));
            if (finalShippingPaid > 0) parts.push(t('purchases.breakdownShipping', { amount: formatDigits(finalShippingPaid.toLocaleString('en-IN')) }));
            if (finalLaborPaid > 0) parts.push(t('purchases.breakdownLabor', { amount: formatDigits(finalLaborPaid.toLocaleString('en-IN')) }));
            toast.error(t('purchases.toastInsufficientCashTotal', {
              avail: formatDigits(availCash.toLocaleString('en-IN')),
              total: formatDigits(totalCashOut.toLocaleString('en-IN')),
              breakdown: parts.join(' + '),
            }));
            return;
          }
        }
      } catch (e) {
        console.warn('Balance check failed:', e);
      }

        const purchaseMeta = {
        purchaseType: purchaseType || 'rod',
        wacApplied: editingPurchaseId ? undefined : Boolean(isWacEnabled),
        isLandedCostAuto: isWacEnabled
          ? Boolean(isLandedCostAuto)
          : (editingPurchaseId ? Boolean(isLandedCostAuto) : false),
        paymentMethodName: paymentMethod,
        bankName: bankName || supplierBankName || selectedShopBank || '',
        accountNo: accountNo || supplierAccountNo || '',
        transactionRef: transactionRef || supplierTxnRef || '',
        selectedShopBank: selectedShopBank || '',
        supplierBankName: supplierBankName || '',
        supplierAccountNo: supplierAccountNo || '',
        supplierTxnRef: supplierTxnRef || '',
        chequeNo: chequeNo || '',
        chequeDate: chequeDate || '',
        vehicleNo: vehicleNo || '',
        driverName: driverName || '',
        driverPhone: driverPhone || '',
        deliveryAddress: deliveryAddress || '',
        preparedBy: preparedBy || '',
        authorizedBy: authorizedBy || '',
        receivedBy: receivedBy || '',
        warehouse: warehouse || '',
        shippingCost: finalShipCost,
        laborCost: finalLabCost,
        shippingPayer: shippingPayer,
        laborPayer: laborPayer,
        shippingStatus: finalShippingStatus,
        laborStatus: finalLaborStatus,
        shippingPaidAmount: finalShippingPaid,
        laborPaidAmount: finalLaborPaid,
        supplierDue: Math.round((Number(supplierDueAmount) || 0) * 100) / 100,
        commission: computedCommission || 0,
        commissionAmount: computedCommission || 0,
        commissionRate: commissionRate || 0,
        commissionType: commissionType,
        commissionAdjustment: commissionAdjustment,
        commissionStatus: 'pending',
        commissionNote: commissionNote || '',
        previousSupplierDue: selectedSupplierDue || 0,
        userNote: purchaseNote || ''
      };

      const finalNotesPayload = JSON.stringify(purchaseMeta) + (purchaseNote ? `\n${purchaseNote}` : '');

      const round2 = (val: number) => Math.round((Number(val) || 0) * 100) / 100;

      const itemsPayload = cart.map(i => {
        const prodId = Number(i.id);
        return {
          product: !isNaN(prodId) && prodId > 0 ? prodId : undefined,
          product_name: i.name,
          quantity: i.quantity,
          price: Math.round((Number(i.price) || 0) * 100) / 100,
          sell_price: i.sellPrice && i.sellPrice > 0 ? Math.round(Number(i.sellPrice) * 100) / 100 : undefined,
          unit: i.unit,
          total: Math.round((Number(i.price) || 0) * Number(i.quantity || 0) * 100) / 100
        };
      });

      const compDisc = commissionAdjustment === 'deduct' ? round2(computedCommission || 0) : 0;

      if (editingPurchaseId) {
        await api.transactions.update(editingPurchaseId, {
          party: finalSuppId ? Number(finalSuppId) : null,
          transaction_type: 'purchase',
          subtotal: round2(cartSubtotal),
          discount: compDisc,
          total_amount: round2(cartTotalAmount),
          paid_amount: round2(paidAmount),
          due_amount: round2(supplierDueAmount),
          payment_method: effectivePaymentMethod,
          items: itemsPayload,
          notes: finalNotesPayload
        });
        toast.success(t('purchases.toastUpdated'));
      } else {
        await api.transactions.create({
          party: finalSuppId ? Number(finalSuppId) : null,
          transaction_type: 'purchase',
          status: 'pending',
          subtotal: round2(cartSubtotal),
          discount: compDisc,
          total_amount: round2(cartTotalAmount),
          paid_amount: round2(paidAmount),
          due_amount: round2(supplierDueAmount),
          payment_method: effectivePaymentMethod,
          items: itemsPayload,
          notes: finalNotesPayload
        });
        toast.success(t('purchases.toastCreatedPending'));
      }

      setIsCreateOpen(false);
      resetForm();
      loadPurchasesData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || t('purchases.toastSaveError'));
    }
  };

  const handleEditPurchase = (p: PurchaseInvoice) => {
    const pAny = p as any;
    setEditingPurchaseId(p.id);

    // Accurately determine purchaseType (cement vs rod)
    let pType: 'rod' | 'cement' = p.purchaseType || pAny.purchase_type || 'rod';
    if (!p.purchaseType && !pAny.purchase_type) {
      const isCement = (p.items || []).some((it: any) => {
        const n = (it.name || it.product_name || '').toLowerCase();
        return n.includes('সিমেন্ট') || n.includes('cement') || it.unit === 'বস্তা' || it.unit === 'ব্যাগ';
      });
      if (isCement) {
        pType = 'cement';
      } else {
        const supp = suppliers.find(s => s.id === p.supplierId);
        if (supp?.supplyType === 'সিমেন্ট') pType = 'cement';
      }
    }
    setPurchaseType(pType);

    setSelectedSupplier({ 
      id: p.supplierId || '', 
      name: p.supplierName || t('purchases.defaultSupplier'), 
      businessName: p.supplierName,
      supplyType: pType === 'cement' ? 'সিমেন্ট' : 'রড'
    });
    setCart((p.items || []).map((i: any, idx: number) => ({
      id: String(i.product || i.id || `item_${idx}_${Date.now()}`),
      name: i.name || i.product_name,
      price: Number(i.price || 0),
      quantity: Number(i.quantity || 0),
      unit: i.unit || 'পিস',
      discount: Number(i.discount || 0)
    })));
    let meta: any = {};
    if (pAny.notes && typeof pAny.notes === 'string' && pAny.notes.trim().startsWith('{')) {
      try {
        const firstLine = pAny.notes.split('\n')[0];
        meta = JSON.parse(firstLine);
      } catch {}
    }

    const shipPaid = meta.shippingPaidAmount !== undefined 
      ? Number(meta.shippingPaidAmount) 
      : (meta.shippingStatus === 'paid' ? Number(p.shippingCost || pAny.shipping_cost || 0) : 0);
    const labPaid = meta.laborPaidAmount !== undefined 
      ? Number(meta.laborPaidAmount) 
      : (meta.laborStatus === 'paid' ? Number(p.laborCost || pAny.labor_cost || 0) : 0);

    setPreviousShippingPaidAmount(shipPaid);
    setPreviousLaborPaidAmount(labPaid);
    setShippingPaymentStatus(meta.shippingStatus || (shipPaid > 0 ? 'paid' : 'pending'));
    setLaborPaymentStatus(meta.laborStatus || (labPaid > 0 ? 'paid' : 'pending'));

    setIsLandedCostAuto(meta.isLandedCostAuto !== undefined ? Boolean(meta.isLandedCostAuto) : true);

    setCommissionType(meta.commissionType || 'flat');
    setCommissionRate(meta.commissionRate !== undefined ? Number(meta.commissionRate) : 0);
    setCommissionAmount(meta.commission !== undefined ? Number(meta.commission) : (meta.commissionAmount !== undefined ? Number(meta.commissionAmount) : (p.commission || 0)));
    setCommissionAdjustment(meta.commissionAdjustment || 'pending');
    setCommissionNote(meta.commissionNote || '');
    setShippingCost(p.shippingCost || pAny.shipping_cost || 0);
    setLaborCost(p.laborCost || pAny.labor_cost || 0);
    setShippingPayer(meta.shippingPayer || p.shippingPayer || 'shop');
    setLaborPayer(meta.laborPayer || p.laborPayer || 'shop');
    setVehicleNo(p.vehicleNo || pAny.vehicle_no || '');
    setDriverName(p.driverName || pAny.driver_name || '');
    setDriverPhone(p.driverPhone || pAny.driver_phone || '');
    setDeliveryAddress(p.deliveryAddress || pAny.delivery_address || '');
    setPreparedBy(pAny.preparedBy || pAny.operatorName || '');
    setAuthorizedBy(pAny.authorizedBy || '');
    setReceivedBy(pAny.receivedBy || '');
    setWarehouse(pAny.warehouse || 'Main');
    setPaymentOption(p.paidAmount > 0 ? 'now' : 'later');
    setPaidAmount(p.paidAmount || 0);
    setPaymentMethod(pAny.paymentMethod || pAny.payment_method || 'Cash');

    setIsCreateOpen(true);
  };

  const handleDeletePurchase = async (p: PurchaseInvoice) => {
    if (!confirm(t('purchases.confirmDelete', { id: p.id.slice(0, 8) }))) return;
    try {
      await api.transactions.delete(p.id);
      toast.success(t('purchases.toastDeleted'));
      loadPurchasesData();
    } catch {
      toast.error(t('purchases.toastDeleteError'));
    }
  };

  const handleApprovePurchase = async (p: PurchaseInvoice) => {
    try {
      await api.transactions.approve(p.id);
      toast.success(t('purchases.toastApproved', { id: p.purchaseId || p.id }));
      loadPurchasesData();
      if (selectedPurchase && selectedPurchase.id === p.id) {
        setSelectedPurchase({ ...selectedPurchase, status: 'approved' });
      }
    } catch (err: any) {
      toast.error(err.message || t('purchases.toastApproveError'));
    }
  };

  const handleDirectPrintPurchase = (p: PurchaseInvoice) => {
    setPrintingPurchase(p);
    setTimeout(() => {
      printElement('printable-memo-wrapper');
    }, 100);
  };

  const filteredPurchases = purchases.filter(p => {
    const searchLower = search.toLowerCase();
    const matchesSearch = !search ||
      p.supplierName.toLowerCase().includes(searchLower) ||
      p.id.toLowerCase().includes(searchLower) ||
      (p.supplierPhone && p.supplierPhone.includes(search)) ||
      (p.purchaseId && p.purchaseId.toLowerCase().includes(searchLower));

    let matchesDate = true;
    if (startDate || endDate) {
      const pDateStr = p.createdAt ? new Date(p.createdAt.toDate ? p.createdAt.toDate() : p.createdAt).toISOString().split('T')[0] : '';
      if (startDate && pDateStr < startDate) matchesDate = false;
      if (endDate && pDateStr > endDate) matchesDate = false;
    }

    let matchesStatus = true;
    if (filterStatus === 'paid') {
      matchesStatus = p.paymentStatus === 'পরিশোধিত' || p.dueAmount === 0;
    } else if (filterStatus === 'due') {
      matchesStatus = p.dueAmount > 0;
    }

    let matchesApproval = true;
    if (filterApprovalStatus !== 'all') {
      const isPending = p.status === 'pending' || p.status === 'draft' || p.status === 'অপেক্ষমান';
      if (filterApprovalStatus === 'approved' && isPending) matchesApproval = false;
      if (filterApprovalStatus === 'pending' && !isPending) matchesApproval = false;
    }

    let matchesAmount = true;
    const bill = p.totalAmount || 0;
    if (minBill && bill < parseFloat(minBill)) matchesAmount = false;
    if (maxBill && bill > parseFloat(maxBill)) matchesAmount = false;

    return Boolean(matchesSearch) && matchesDate && matchesStatus && matchesApproval && matchesAmount;
  });

  const totalPages = Math.max(1, Math.ceil(filteredPurchases.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredPurchases.length);
  const paginatedPurchases = filteredPurchases.slice(startIndex, endIndex);

  const totalPurchaseAmount = purchases.reduce((a, p) => a + (p.totalAmount || 0), 0);
  const totalPaidAmount = purchases.reduce((a, p) => a + (p.paidAmount || 0), 0);
  const totalDueAmount = purchases.reduce((a, p) => a + (p.dueAmount || 0), 0);

  const formatDate = (dateVal: any) => {
    if (!dateVal) return '—';
    try {
      const d = dateVal.toDate ? dateVal.toDate() : new Date(dateVal);
      return formatDigits(format(d, 'dd MMMM yyyy, hh:mm a', { locale: isBn ? bn : enUS }));
    } catch { return '—'; }
  };

  return (
    <Shell>
      {selectedPurchase ? (
        <div className="space-y-4 animate-in fade-in duration-300">
          <PurchaseInvoiceDetailsView
            invoice={selectedPurchase}
            onBack={() => setSelectedPurchase(null)}
            onPrint={() => printElement('printable-memo-wrapper')}
            onEdit={(p) => handleEditPurchase(p)}
            onDelete={(p) => handleDeletePurchase(p)}
            onApprove={canApproveInvoice ? (p) => handleApprovePurchase(p) : undefined}
          />

          {/* Hidden Print Container for iframe printing */}
          {(printingPurchase || selectedPurchase) && (
            <div className="hidden print:block">
              <PurchaseInvoiceMemo
                invoice={(printingPurchase || selectedPurchase) as any}
                type="purchase"
                showPrintButton={false}
              />
            </div>
          )}
        </div>
      ) : !isCreateOpen ? (
        <div className="space-y-6 font-bengali pb-10">
          {/* Always render Hidden Print Container if triggered from list table */}
          {printingPurchase && !selectedPurchase && (
            <div className="hidden print:block">
              <PurchaseInvoiceMemo
                invoice={printingPurchase as any}
                type="purchase"
                showPrintButton={false}
              />
            </div>
          )}
          
          {/* HEADER TOOLBAR MATCHING SALES INVOICES PAGE */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Truck className="w-6 h-6 md:w-7 md:h-7 text-indigo-600 shrink-0" /> {t('purchases.pageTitle')}
              </h1>
              <p className="text-slate-500 text-xs mt-0.5 font-medium">{t('purchases.pageSubtitle')}</p>
            </div>

            <div className="flex items-center gap-3">
              {canCreateInvoice && (
                <Button 
                  onClick={() => {
                    resetForm();
                    setIsCreateOpen(true);
                  }}
                  className="w-full md:w-auto justify-center bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-5 rounded-xl md:rounded-md font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-1.5" /> {t('purchases.newPurchaseBtn')}
                </Button>
              )}
            </div>
          </div>

          {/* SUMMARY CARDS MATCHING SALES INVOICES PAGE */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-6">
            {[
              { label: t('purchases.statTotalPurchase'), value: `৳ ${formatDigits(totalPurchaseAmount.toLocaleString('en-IN'))}`, icon: Receipt, color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-100' },
              { label: t('purchases.statTotalPaid'), value: `৳ ${formatDigits(totalPaidAmount.toLocaleString('en-IN'))}`, icon: Banknote, color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-100' },
              { label: t('purchases.statTotalDue'), value: `৳ ${formatDigits(totalDueAmount.toLocaleString('en-IN'))}`, icon: AlertCircle, color: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-100' },
            ].map((s, i) => (
              <Card key={i} className={cn("border md:border-2 shadow-xs md:shadow-sm rounded-2xl md:rounded-md transition-all hover:shadow-md", i === 0 && "col-span-2 md:col-span-1", s.border, s.bg)}>
                <CardContent className="p-2.5 md:p-6 flex items-center gap-2.5 md:gap-4 min-w-0">
                  <div className={cn("w-8 h-8 md:w-12 md:h-12 rounded-xl md:rounded-md flex items-center justify-center bg-white shadow-xs md:shadow-sm shrink-0", s.color)}>
                    <s.icon className="w-4 h-4 md:w-6 md:h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] md:text-[11px] uppercase tracking-wider md:tracking-widest font-black text-slate-500 font-bengali opacity-80 truncate">{s.label}</p>
                    <p className={cn("text-[15px] md:text-2xl font-black font-bengali mt-0.5 truncate", s.color)}>{s.value}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* COMPACT & EFFICIENT FILTER CARD MATCHING SALES INVOICES PAGE */}
          <Card className="border border-slate-200/80 shadow-xs rounded-2xl md:rounded-md bg-white p-3 md:p-4 font-bengali space-y-2.5 md:space-y-3">
            {/* Top Row: Search + Date Range + Status Quick Pills + More Filter Toggle */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 md:gap-3">
              
              {/* Unified Search Box + Mobile Filter Trigger */}
              <div className="flex items-center gap-2 flex-1 min-w-0 lg:min-w-[240px]">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder={t('purchases.searchPlaceholder')}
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
                {/* Mobile Compact Filter & Reset */}
                <div className="flex md:hidden items-center gap-1.5 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsFilterExpanded(!isFilterExpanded)}
                    className={cn(
                      "h-10 px-3 rounded-xl border-slate-200 font-bold text-xs flex items-center gap-1.5",
                      (isFilterExpanded || startDate || endDate || filterApprovalStatus !== 'all' || minBill || maxBill)
                        ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <Filter className="w-3.5 h-3.5 text-indigo-600" />
                    {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </Button>
                  {(search || startDate || endDate || filterStatus !== 'all' || filterApprovalStatus !== 'all' || minBill || maxBill) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleResetFilters}
                      className="h-10 px-2.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs"
                      title={t('purchases.resetFiltersTitle')}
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
                  placeholder={t('purchases.dateFilterPlaceholder')}
                  compact={false}
                />
              </div>

              {/* Approval Status Filter Dropdown (Desktop Inline) */}
              <div className="hidden md:block w-full sm:w-[155px] shrink-0">
                <Select value={filterApprovalStatus} onValueChange={(val) => setFilterApprovalStatus(val || 'all')}>
                  <SelectTrigger className="rounded-md h-10 bg-slate-50/80 border-slate-200 text-xs font-bold text-slate-700">
                    <SelectValue placeholder={t('purchases.approvalAll')}>
                      {filterApprovalStatus === 'approved'
                        ? t('purchases.approvalApproved')
                        : filterApprovalStatus === 'pending'
                        ? t('purchases.approvalPending')
                        : t('purchases.approvalAll')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="font-bengali text-xs font-bold">
                    <SelectItem value="all">{t('purchases.approvalAll')}</SelectItem>
                    <SelectItem value="approved">{t('purchases.approvalApproved')}</SelectItem>
                    <SelectItem value="pending">{t('purchases.approvalPending')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Quick Status Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {[
                  { id: 'all' as const, label: t('purchases.filterAll') },
                  { id: 'paid' as const, label: t('purchases.filterPaid') },
                  { id: 'due' as const, label: t('purchases.filterDue') },
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => setFilterStatus(p.id)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-full md:rounded-md text-xs font-bold transition-all border whitespace-nowrap",
                      filterStatus === p.id
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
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
                  className="h-10 px-3.5 rounded-md border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <Filter className="w-3.5 h-3.5 text-indigo-600" />
                  <span>{t('purchases.moreFilters')}</span>
                  {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </Button>

                {(search || startDate || endDate || filterStatus !== 'all' || filterApprovalStatus !== 'all' || minBill || maxBill) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-10 px-2.5 rounded-md text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center gap-1"
                    title={t('purchases.resetFiltersTitle')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {/* Secondary Collapsible Drawer */}
            {isFilterExpanded && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-200">
                {/* Mobile-only Date Range & Approval Status */}
                <div className="md:hidden space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('purchases.dateFilterPlaceholder')}</Label>
                  <BengaliDateRangePicker
                    startDate={startDate}
                    endDate={endDate}
                    onChange={(start, end) => {
                      setStartDate(start);
                      setEndDate(end);
                    }}
                    placeholder={t('purchases.dateFilterPlaceholder')}
                    compact={false}
                  />
                </div>
                <div className="md:hidden space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('purchases.approvalAll')}</Label>
                  <Select value={filterApprovalStatus} onValueChange={(val) => setFilterApprovalStatus(val || 'all')}>
                    <SelectTrigger className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold text-slate-700">
                      <SelectValue placeholder={t('purchases.approvalAll')}>
                        {filterApprovalStatus === 'approved'
                          ? t('purchases.approvalApproved')
                          : filterApprovalStatus === 'pending'
                          ? t('purchases.approvalPending')
                          : t('purchases.approvalAll')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="font-bengali text-xs font-bold">
                      <SelectItem value="all">{t('purchases.approvalAll')}</SelectItem>
                      <SelectItem value="approved">{t('purchases.approvalApproved')}</SelectItem>
                      <SelectItem value="pending">{t('purchases.approvalPending')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {/* Bill Amount Range */}
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">{t('purchases.billRangeLabel')}</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      placeholder={t('purchases.minBillPlaceholder')}
                      value={minBill}
                      onChange={e => setMinBill(e.target.value)}
                      className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                    />
                    <span className="text-slate-300 text-xs">-</span>
                    <Input
                      placeholder={t('purchases.maxBillPlaceholder')}
                      value={maxBill}
                      onChange={e => setMaxBill(e.target.value)}
                      className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                    />
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* PURCHASES DATA TABLE CARD MATCHING SALES INVOICES TABLE */}
          <Card className="border-0 md:border md:border-slate-200/80 shadow-none md:shadow-md rounded-none md:rounded-md bg-transparent md:bg-white overflow-visible md:overflow-hidden">
            {/* Mobile Card List (md:hidden) */}
            <div className="md:hidden space-y-2.5 font-bengali">
              {loading ? (
                <div className="text-center py-16 text-slate-400 font-bengali font-bold text-sm bg-white rounded-2xl border border-slate-200/80">{t('purchases.loading')}</div>
              ) : filteredPurchases.length === 0 ? (
                <div className="text-center py-16 text-slate-400 bg-white rounded-2xl border border-slate-200/80">
                  <Receipt className="w-10 h-10 mx-auto mb-2 opacity-20" />
                  <p className="font-bengali font-bold text-sm">{t('purchases.noPurchasesFound')}</p>
                </div>
              ) : (
                paginatedPurchases.map((p) => {
                  const invNo = p.purchaseId || p.id ? (p.id.startsWith('PUR') ? p.id : `PUR-${p.id.slice(-6).toUpperCase()}`) : 'PUR-000101';
                  const payStatusLabel = p.paymentStatus === 'পরিশোধিত'
                    ? t('purchases.statusPaid')
                    : p.paymentStatus === 'আংশিক'
                    ? t('purchases.statusPartial')
                    : t('purchases.statusDue');
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPurchase(p)}
                      className={cn(
                        "rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden active:scale-[0.99] transition-all cursor-pointer border-l-4",
                        p.paymentStatus === 'পরিশোধিত' ? 'border-l-emerald-500' :
                        p.paymentStatus === 'আংশিক' ? 'border-l-amber-500' : 'border-l-rose-500'
                      )}
                    >
                      <div className="p-3.5 pb-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md text-[11px]">
                              {formatDigits(invNo)}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium truncate">{formatDate(p.createdAt)}</span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
                            <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-black border",
                              p.paymentStatus === 'পরিশোধিত' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                              p.paymentStatus === 'আংশিক' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                              'bg-rose-50 text-rose-700 border-rose-200'
                            )}>
                              {payStatusLabel}
                            </span>
                            <TableRowActionMenu
                              onView={() => setSelectedPurchase(p)}
                              onPrint={() => handleDirectPrintPurchase(p)}
                              onEdit={() => handleEditPurchase(p)}
                              onDelete={() => handleDeletePurchase(p)}
                              onApprove={canApproveInvoice ? () => handleApprovePurchase(p) : undefined}
                              isPending={p.status === 'pending' || p.status === 'draft' || p.status === 'অপেক্ষমান'}
                              canEdit={canEditInvoice}
                              canDelete={canDeleteInvoice}
                            />
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="font-black text-slate-900 text-[15px] truncate">{p.supplierName}</p>
                          {p.supplierPhone && (
                            <p className="text-[11px] text-slate-500 font-mono mt-0.5">{formatDigits(p.supplierPhone)}</p>
                          )}
                        </div>
                      </div>

                      <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2.5 grid grid-cols-3 gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block font-bold">{t('purchases.mobileTotalBill')}</span>
                          <span className="font-mono font-black text-slate-900 truncate block">
                            ৳ {formatDigits((p.totalAmount || 0).toLocaleString('en-IN'))}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block font-bold">{t('purchases.mobilePaid')}</span>
                          <span className="font-mono font-bold text-emerald-700 truncate block">
                            ৳ {formatDigits((p.paidAmount || 0).toLocaleString('en-IN'))}
                          </span>
                        </div>
                        <div className="text-right min-w-0">
                          <span className="text-[10px] text-slate-400 block font-bold">{t('purchases.mobileDue')}</span>
                          <span className={cn("font-mono font-black truncate block", (p.dueAmount || 0) > 0 ? "text-rose-600" : "text-slate-400")}>
                            ৳ {formatDigits((p.dueAmount || 0).toLocaleString('en-IN'))}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <CardContent className="hidden md:block p-0 overflow-x-auto custom-scrollbar">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-100">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10 text-center py-4 px-3">
                      <input type="checkbox" className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4">
                      <div className="flex items-center gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colInvoiceNo')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4">
                      <div className="flex items-center gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colDateTime')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4">{t('purchases.colSupplier')}</TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colTotalBill')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colPaid')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colSupplierDue')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colPaymentStatus')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-1 cursor-pointer select-none">
                        <span>{t('purchases.colStatus')}</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </div>
                    </TableHead>
                    <TableHead className="font-bengali text-slate-600 text-xs font-bold py-4 px-6 text-center">{t('purchases.colAction')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={10} className="text-center py-20 text-slate-400 font-bengali font-bold text-lg">{t('purchases.loading')}</TableCell></TableRow>
                  ) : filteredPurchases.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-20">
                        <div className="flex flex-col items-center justify-center text-slate-400">
                          <Receipt className="w-12 h-12 mb-3 opacity-20" />
                          <p className="font-bengali font-bold text-lg">{t('purchases.noPurchasesFound')}</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : paginatedPurchases.map((p) => {
                    const invNo = p.purchaseId || p.id ? (p.id.startsWith('PUR') ? p.id : `PUR-${p.id.slice(-6).toUpperCase()}`) : 'PUR-000101';
                    const payStatusLabel = p.paymentStatus === 'পরিশোধিত'
                      ? t('purchases.statusPaid')
                      : p.paymentStatus === 'আংশিক'
                      ? t('purchases.statusPartial')
                      : t('purchases.statusDue');
                    return (
                      <TableRow 
                        key={p.id} 
                        onClick={() => setSelectedPurchase(p)}
                        className="border-b border-slate-100 hover:bg-slate-50/80 cursor-pointer transition-colors text-xs font-medium"
                      >
                        <TableCell className="text-center py-3.5 px-3">
                          <input type="checkbox" onClick={e => e.stopPropagation()} className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                        </TableCell>
                        <TableCell className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-900 text-xs">{formatDigits(invNo)}</div>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-slate-600 font-medium">
                          {formatDate(p.createdAt)}
                        </TableCell>
                        <TableCell className="py-3.5 px-4">
                          <div>
                            <p className="font-black text-slate-900 text-xs">{p.supplierName}</p>
                            {p.supplierPhone && <p className="text-[10px] text-slate-400 font-mono">{formatDigits(p.supplierPhone)}</p>}
                            {p.commission !== undefined && p.commission > 0 && (
                              <span className="inline-flex items-center gap-1 mt-0.5 text-[9px] font-black bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded border border-emerald-200">
                                {t('purchases.commissionBadge', {
                                  amount: formatDigits(p.commission.toLocaleString('en-IN')),
                                  mode: p.commissionAdjustment === 'deduct' ? t('purchases.commModeDeduct') : t('purchases.commModePending'),
                                })}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-right font-mono font-black text-slate-900">
                          ৳ {formatDigits((p.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600">
                          ৳ {formatDigits((p.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-right font-mono font-black text-rose-600">
                          ৳ {formatDigits((p.dueAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-center">
                          <span className={cn("px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider inline-block border",
                            p.paymentStatus === 'পরিশোধিত' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            p.paymentStatus === 'আংশিক' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-rose-50 text-rose-700 border-rose-200'
                          )}>
                            {payStatusLabel}
                          </span>
                        </TableCell>
                        <TableCell className="py-3.5 px-4 text-center">
                          {p.status === 'pending' || p.status === 'draft' || p.status === 'অপেক্ষমান' ? (
                            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                              {t('purchases.approvalPending')}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                              {t('purchases.approvalApproved')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="py-3.5 px-6 text-right" onClick={e => e.stopPropagation()}>
                          <TableRowActionMenu
                            onView={() => setSelectedPurchase(p)}
                            onPrint={() => handleDirectPrintPurchase(p)}
                            onEdit={() => handleEditPurchase(p)}
                            onDelete={() => handleDeletePurchase(p)}
                            onApprove={canApproveInvoice ? () => handleApprovePurchase(p) : undefined}
                            isPending={p.status === 'pending' || p.status === 'draft' || p.status === 'অপেক্ষমান'}
                            canEdit={canEditInvoice}
                            canDelete={canDeleteInvoice}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>

            {/* PAGINATION FOOTER NAVBAR */}
            {filteredPurchases.length > 0 && (
              <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4 font-bengali text-xs font-semibold">
                <div className="text-slate-600 flex items-center gap-2">
                  {isBn ? (
                    <span>
                      {t('purchases.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(filteredPurchases.length)}</strong> {t('purchases.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('purchases.paginationShowingEnd')}
                    </span>
                  ) : (
                    <span>
                      {t('purchases.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('purchases.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(filteredPurchases.length)}</strong> {t('purchases.paginationShowingEnd')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <span>{t('purchases.perPageLabel')}</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="h-8 rounded-md bg-white border border-slate-200 px-2 font-bold text-xs text-slate-800 outline-none cursor-pointer"
                    >
                      <option value={10}>{t('purchases.perPageOption', { count: formatDigits(10) })}</option>
                      <option value={20}>{t('purchases.perPageOption', { count: formatDigits(20) })}</option>
                      <option value={50}>{t('purchases.perPageOption', { count: formatDigits(50) })}</option>
                      <option value={100}>{t('purchases.perPageOption', { count: formatDigits(100) })}</option>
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
                      <ChevronLeft className="w-4 h-4 mr-0.5" /> {t('purchases.prevPage')}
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
                      {t('purchases.nextPage')} <ChevronRight className="w-4 h-4 ml-0.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* CREATE / EDIT PURCHASE INVOICE IN-PAGE VIEW (Direct Page View, Framed Container) */
        <div className="space-y-4 animate-in fade-in duration-300 font-bengali">
          <div className="w-full bg-slate-100 border-2 border-slate-300 shadow-xl rounded-md overflow-hidden flex flex-col min-h-[calc(100vh-100px)]">
            
            {/* FRAME TOP HEADER BAR */}
            <div className="bg-white border-b border-slate-300 px-6 py-3.5 flex items-center justify-between shadow-xs flex-shrink-0">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost"
                  size="icon"
                  onClick={() => { setIsCreateOpen(false); resetForm(); }}
                  className="w-9 h-9 rounded-md bg-blue-100 hover:bg-blue-200 text-blue-700 font-bold shadow-xs flex-shrink-0 transition-colors"
                  title={t('purchases.backToListTitle')}
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={cn(
                      "text-[10px] font-black tracking-widest uppercase px-2.5 py-0.5 rounded-md border flex items-center gap-1",
                      purchaseType === 'rod' ? "bg-orange-50 text-orange-700 border-orange-200" : "bg-blue-50 text-blue-700 border-blue-200"
                    )}>
                      {purchaseType === 'rod' ? t('purchases.badgeRodInvoice') : t('purchases.badgeCementInvoice')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const newType = purchaseType === 'rod' ? 'cement' : 'rod';
                        setPurchaseType(newType);
                        setSelectedSupplier(null);
                        toast.info(t('purchases.toastTypeChanged', { type: newType === 'rod' ? t('purchases.catRod') : t('purchases.catCement') }));
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      {t('purchases.changeTypeBtn')}
                    </button>
                  </div>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                    {editingPurchaseId
                      ? t('purchases.editPurchaseTitle')
                      : t('purchases.newPurchaseEntryTitle', { type: purchaseType === 'rod' ? t('purchases.catRod') : t('purchases.catCement') })}
                  </h1>
                </div>
              </div>

              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => { setIsCreateOpen(false); resetForm(); }}
                className="h-9 w-9 rounded-md hover:bg-rose-50 hover:text-rose-600 text-slate-500 transition-colors"
                title={t('purchases.closeTitle')}
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

          {/* MAIN FORM GRID */}
          <form onSubmit={handlePurchaseSubmit} className="p-4 md:p-6 w-full space-y-6 flex-1">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* LEFT 9 COLUMNS: 7 STEPS */}
              <div className="lg:col-span-9 space-y-5">
                
                {/* STEP 1: Company / Supplier & Basics */}
                <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs uppercase tracking-wider font-black text-slate-700 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[11px] font-black flex items-center justify-center">{formatDigits(1)}</span>
                        {t('purchases.step1Title')}
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSupplier(!isNewSupplier);
                          setSelectedSupplier(null);
                        }}
                        className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1"
                      >
                        {isNewSupplier ? t('purchases.selectFromListBtn') : t('purchases.newSupplierEntryBtn')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Select Company / Supplier */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-slate-600">
                          {t('purchases.supplierFieldLabel', { type: purchaseType === 'rod' ? t('purchases.rodSupplierType') : t('purchases.cementSupplierType') })} <span className="text-rose-500">*</span>
                        </Label>
                        {!isNewSupplier ? (
                          <SupplierSearchSelect
                            suppliers={filteredSuppliersByPurchaseType}
                            selectedSupplier={selectedSupplier}
                            onSelectSupplier={(supp) => setSelectedSupplier(supp)}
                            onAddNewClick={() => setIsNewSupplier(true)}
                            placeholder={purchaseType === 'rod' ? t('purchases.searchRodSupplierPlaceholder') : t('purchases.searchCementSupplierPlaceholder')}
                          />
                        ) : (
                          <div className="space-y-2">
                            <Input
                              required
                              placeholder={t('purchases.newSupplierNamePlaceholder')}
                              value={newSupplierData.name || newSupplierData.businessName}
                              onChange={e => setNewSupplierData({ ...newSupplierData, name: e.target.value, businessName: e.target.value })}
                              className="rounded-xl h-10 bg-slate-50 border-slate-200 text-xs font-bold"
                            />
                            <Input
                              placeholder={t('purchases.newSupplierPhonePlaceholder')}
                              value={newSupplierData.phone}
                              maxLength={11}
                              onChange={e => {
                                const digits = toEnglishDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 11);
                                setNewSupplierData({ ...newSupplierData, phone: formatDigits(digits) });
                              }}
                              className="rounded-xl h-10 bg-slate-50 border-slate-200 text-xs font-bold font-bengali tracking-wide"
                            />
                          </div>
                        )}
                      </div>

                      {/* Invoice Number */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-slate-600">{t('purchases.purchaseInvoiceNoLabel')}</Label>
                        <Input
                          disabled
                          value={t('purchases.autoGenerateVal')}
                          className="rounded-xl h-11 bg-slate-100 border-slate-200 text-xs font-bold text-slate-500 cursor-not-allowed"
                        />
                      </div>

                      {/* Purchase Date */}
                      <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-slate-700">{t('purchases.purchaseDateLabel')} <span className="text-rose-500">*</span></Label>
                        <BengaliDatePicker
                          value={purchaseDate || format(new Date(), 'yyyy-MM-dd')}
                          onChange={val => setPurchaseDate(val)}
                          placeholder={t('purchases.purchaseDatePlaceholder')}
                          className="w-full"
                        />
                      </div>
                    </div>

                    {/* Supplier Existing Due Alert Box */}
                    {selectedSupplier && (
                      <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-xl flex items-center justify-between text-xs font-bengali mt-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                            <AlertCircle className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-black text-slate-900">{selectedSupplier.businessName || selectedSupplier.name}</span>
                            {selectedSupplier.phone && <span className="ml-2 text-slate-600 font-semibold">({formatDigits(selectedSupplier.phone)})</span>}
                            {selectedSupplier.address && <p className="text-slate-500 text-[11px] font-semibold">{selectedSupplier.address}</p>}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-rose-600 font-bold block">{t('purchases.prevSupplierDueLabel')}</span>
                          <span className="font-black text-rose-700 text-base">৳ {formatDigits(selectedSupplierDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* STEP 2: Item Lines */}
                <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs uppercase tracking-wider font-black text-slate-700 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[11px] font-black flex items-center justify-center">{formatDigits(2)}</span>
                        {t('purchases.step2Title')}
                      </Label>
                    </div>

                    {/* Unified Single-Field Product Selector (Search + Dropdown combined) */}
                    <div className="bg-slate-50/90 border border-slate-200/90 rounded-lg p-3 sm:p-4 space-y-3 font-bengali shadow-xs">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        {/* 1. Single Input Field (Dropdown + Search) */}
                        <div className="md:col-span-4 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>{t('purchases.selectProductLabel')} <span className="text-rose-500">*</span></span>
                            {selectedPurchaseProduct && (
                              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                                {t('purchases.currentStockBadge', {
                                  stock: formatDigits(selectedPurchaseProduct.stock ?? 0),
                                  unit: td(selectedPurchaseProduct.unit || 'পিস'),
                                })}
                              </span>
                            )}
                          </Label>
                          <ProductSearchSelect
                            products={products as any}
                            selectedProduct={selectedPurchaseProduct}
                            onSelectProduct={(prod) => {
                              setSelectedPurchaseProduct(prod);
                              if (prod) {
                                setSelectedProductId(prod.id);
                                setItemPrice(prod.buyPrice || 0);
                                setItemSellPrice(prod.sellPrice || 0);
                                setItemUnit(prod.unit || 'পিস');
                              } else {
                                setSelectedProductId('');
                                setItemPrice(0);
                                setItemSellPrice(0);
                                setItemUnit('পিস');
                              }
                            }}
                            placeholder={t('purchases.searchProductPlaceholder')}
                            onlyInStock={false}
                          />
                        </div>

                        {/* 2. Quantity Input */}
                        <div className="md:col-span-2 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>{t('purchases.qtyLabel')} <span className="text-rose-500">*</span></span>
                            <span className="text-[10px] text-slate-500 font-bold">({td(selectedPurchaseProduct?.unit || itemUnit || 'পিস')})</span>
                          </Label>
                          <Input
                            type="number"
                            min="0.01"
                            step="any"
                            value={itemQty || ''}
                            onChange={(e) => setItemQty(parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddLineItem();
                              }
                            }}
                            placeholder={t('purchases.qtyPlaceholder')}
                            className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                          />
                        </div>

                        {/* 3. Purchase Rate Input */}
                        <div className="md:col-span-2 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700">{t('purchases.buyPriceLabel')} <span className="text-rose-500">*</span></Label>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={itemPrice || ''}
                            onChange={(e) => setItemPrice(parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddLineItem();
                              }
                            }}
                            placeholder={t('purchases.pricePlaceholder')}
                            className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                          />
                        </div>

                        {/* 4. Sell Rate Input (optional) */}
                        <div className="md:col-span-2 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700">{t('purchases.newSellPriceLabel')}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={itemSellPrice || ''}
                            onChange={(e) => setItemSellPrice(parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddLineItem();
                              }
                            }}
                            placeholder={t('purchases.pricePlaceholder')}
                            className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                          />
                        </div>

                        {/* 5. Add to Cart Button */}
                        <div className="md:col-span-2">
                          <Button
                            type="button"
                            onClick={handleAddLineItem}
                            disabled={!selectedPurchaseProduct && !selectedProductId}
                            className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                          >
                            <Plus className="w-4 h-4" /> {t('purchases.addToCartBtn')}
                          </Button>
                        </div>
                      </div>
                    </div>


                    {/* Mobile Purchase Cart Cards (md:hidden) */}
                    <div className="md:hidden space-y-2.5">
                      {cart.length === 0 ? (
                        <div className="border border-dashed border-slate-200 rounded-2xl py-8 px-4 text-center text-xs text-slate-400 font-semibold bg-slate-50/50">
                          {t('purchases.emptyCartMsg')}
                        </div>
                      ) : (
                        cart.map((item, idx) => {
                          const parsed = parseProductDetails(item);
                          const lineTotal = Math.round(item.price * item.quantity * 100) / 100;
                          return (
                            <div
                              key={item.id ? `${item.id}-${idx}` : `${item.name}-${idx}`}
                              className="p-3 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-900 leading-snug">
                                    {formatDigits(idx + 1)}. {item.name || td(parsed.categoryName)}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                    {(item.brand || parsed.brandName) && (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                        {item.brand || parsed.brandName}
                                      </span>
                                    )}
                                    {(item.category || parsed.sizeName) && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold border border-indigo-200/70">
                                        {td(item.category || parsed.sizeName)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCartItem(item.id, idx)}
                                  className="p-1.5 text-rose-500 bg-rose-50 hover:bg-rose-100 rounded-xl cursor-pointer transition-colors shrink-0"
                                  title={t('purchases.removeItemTitle')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <CartItemQtyInput
                                  value={item.quantity}
                                  unit={item.unit}
                                  onChange={(val) => handleUpdateCartQty(item.id || idx, val, idx)}
                                />
                                <div className="flex items-center gap-1">
                                  <span className="text-slate-400 font-bold text-xs">৳</span>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={lineTotal}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value);
                                      handleUpdateCartTotal(item.id || idx, isNaN(val) ? 0 : val, idx);
                                    }}
                                    className="w-24 h-8 text-right font-black text-indigo-700 bg-indigo-50/70 border-indigo-200 text-xs rounded-lg px-2 focus:bg-white"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
                      <Table>
                        <TableHeader className="bg-slate-50">
                          <TableRow className="text-[11px]">
                            <TableHead className="w-10 text-center font-black">#</TableHead>
                            <TableHead className="font-black">{t('purchases.cartColProduct')}</TableHead>
                            <TableHead className="text-center font-black">{t('purchases.cartColBrand')}</TableHead>
                            <TableHead className="text-center font-black">{t('purchases.cartColCategorySize')}</TableHead>
                            <TableHead className="text-center font-black">{t('purchases.cartColQty')}</TableHead>
                            <TableHead className="text-right font-black">{t('purchases.cartColTotalBuy')}</TableHead>
                            <TableHead className="w-10 text-center font-black">🗑️</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {cart.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center py-8 text-xs text-slate-400 font-semibold">
                                {t('purchases.emptyCartMsg')}
                              </TableCell>
                            </TableRow>
                          ) : cart.map((item, idx) => {
                            const parsed = parseProductDetails(item);
                            const lineTotal = Math.round(item.price * item.quantity * 100) / 100;
                            const matchedProd = products.find((p) => String(p.id) === String(item.id));
                            const prevStock = Number(matchedProd?.stock || 0);
                            const prevCost = Number(matchedProd?.buyPrice || 0);
                            const unitFamily = (u?: string) => {
                              const s = (u || '').trim().toLowerCase();
                              if (['কেজি', 'kg', 'kilogram', 'টন', 'ton', 'tonne'].includes(s)) return 'weight';
                              if (['বস্তা', 'ব্যাগ', 'bag', 'sack'].includes(s)) return 'bag';
                              if (['পিস', 'টি', 'pcs', 'pc', 'piece'].includes(s)) return 'piece';
                              return s || 'piece';
                            };
                            const unitWeightMult = (u?: string) => (['টন', 'ton', 'tonne'].includes((u || '').trim().toLowerCase()) ? 1000 : 1);
                            const cartFamilies = new Set(cart.map((c) => unitFamily(c.unit)));
                            const totExtra = Number(shippingCost || 0) + Number(laborCost || 0);
                            const itemPriceNum = Number(item.price || 0);
                            const commDiscPerUnit = (commissionAdjustment === 'deduct' && computedCommission > 0)
                              ? (cartSubtotal > 0 && itemPriceNum > 0
                                  ? computedCommission * (itemPriceNum / cartSubtotal)
                                  : (totalCartUnits > 0 ? computedCommission / totalCartUnits : 0))
                              : 0;
                            let extraPerUnit = 0;
                            if (isLandedCostAuto && totExtra > 0) {
                              if (cartFamilies.size <= 1) {
                                const normTotQty = cart.reduce((sum, c) => sum + Number(c.quantity || 0) * unitWeightMult(c.unit), 0);
                                if (normTotQty > 0) extraPerUnit = (totExtra / normTotQty) * unitWeightMult(item.unit);
                              } else if (cartSubtotal > 0 && itemPriceNum > 0) {
                                extraPerUnit = totExtra * (itemPriceNum / cartSubtotal);
                              }
                            }
                            const landedUnitPrice = Math.max(0, itemPriceNum - commDiscPerUnit) + extraPerUnit;
                            const qtyNum = Number(item.quantity || 0);
                            const projectedAvgCost = (prevStock > 0 && prevCost > 0 && (prevStock + qtyNum) > 0 && landedUnitPrice > 0)
                              ? ((prevStock * prevCost) + (qtyNum * landedUnitPrice)) / (prevStock + qtyNum)
                              : landedUnitPrice;
                            return (
                              <TableRow key={item.id ? `${item.id}-${idx}` : `${item.name}-${idx}`} className="text-xs border-b border-slate-100">
                                <TableCell className="text-center font-bold text-slate-400">{formatDigits(idx + 1)}</TableCell>
                                <TableCell className="font-bold text-slate-900">
                                  <div>{item.name || td(parsed.categoryName)}</div>
                                  {isWacEnabled && projectedAvgCost > 0 && (
                                    <div className="text-[10px] font-semibold text-indigo-600 mt-0.5 flex flex-wrap items-center gap-1">
                                      <span>{t('purchases.avgCostLabel')}</span>
                                      {prevStock > 0 && prevCost > 0 && (
                                        <>
                                          <span className="text-slate-400 line-through">৳{formatDigits((Math.round(prevCost * 100) / 100).toLocaleString('en-IN'))}</span>
                                          <span className="text-slate-400">➔</span>
                                        </>
                                      )}
                                      <span className="bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded font-bold">
                                        ৳{formatDigits((Math.round(projectedAvgCost * 100) / 100).toLocaleString('en-IN'))}
                                      </span>
                                      {commDiscPerUnit > 0 && (
                                        <span className="text-[9px] text-amber-700 font-medium">
                                          {t('purchases.commDiscPerUnitLabel', { amount: formatDigits((Math.round(commDiscPerUnit * 100) / 100).toLocaleString('en-IN')) })}
                                        </span>
                                      )}
                                      {extraPerUnit > 0 && (
                                        <span className="text-[9px] text-emerald-700 font-medium">
                                          {t('purchases.extraCostPerUnitLabel', { amount: formatDigits((Math.round(extraPerUnit * 100) / 100).toLocaleString('en-IN')) })}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell className="text-center font-bold text-slate-700">{item.brand || parsed.brandName || '—'}</TableCell>
                                <TableCell className="text-center font-bold text-slate-700">
                                  {parsed.sizeName === 'OPC' ? (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200 shadow-2xs">
                                      OPC
                                    </span>
                                  ) : parsed.sizeName === 'PCC' ? (
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs">
                                      PCC
                                    </span>
                                  ) : (
                                    td(item.category || parsed.sizeName) || '—'
                                  )}
                                </TableCell>
                                <TableCell className="text-center">
                                  <CartItemQtyInput
                                    value={item.quantity}
                                    unit={item.unit}
                                    onChange={(val) => handleUpdateCartQty(item.id || idx, val, idx)}
                                  />
                                </TableCell>
                                <TableCell className="text-right font-black text-slate-900">
                                  <div className="flex flex-col items-end gap-1">
                                    <div className="flex items-center justify-end gap-1">
                                      <span className="text-slate-400 font-bold">৳</span>
                                      <Input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={lineTotal}
                                        onChange={(e) => {
                                          const val = parseFloat(e.target.value);
                                          handleUpdateCartTotal(item.id || idx, isNaN(val) ? 0 : val, idx);
                                        }}
                                        className="w-28 h-8 text-right font-black text-indigo-700 bg-indigo-50/70 border-indigo-200 text-xs rounded-lg px-2 focus:bg-white"
                                        title={t('purchases.lineTotalTooltip')}
                                      />
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center">
                                  <button type="button" onClick={() => handleRemoveCartItem(item.id, idx)} className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer transition-colors" title={t('purchases.removeItemTitle')}>
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>


                  </CardContent>
                </Card>

                {/* STEP 3 & STEP 4 ROW */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  
                  {/* STEP 3: Totals, Commission & Labor */}
                  <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <Label className="text-xs uppercase tracking-wider font-black text-slate-700 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[11px] font-black flex items-center justify-center">{formatDigits(3)}</span>
                        {t('purchases.step3Title')}
                      </Label>

                      {/* COMMISSION & PENDING COMMISSION INPUT SECTION */}
                      <div className="p-3.5 bg-gradient-to-r from-emerald-50/70 to-teal-50/50 border border-emerald-200 rounded-xl space-y-3 font-bengali text-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-emerald-950 font-bold">
                            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center">%</span>
                            <span className="text-xs font-black text-emerald-900">{t('purchases.commissionSectionTitle')}</span>
                          </div>
                          {computedCommission > 0 && (
                            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                              {t('purchases.totalCommissionBadge', { amount: formatDigits(computedCommission.toLocaleString('en-IN')) })}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold text-slate-600">{t('purchases.commissionTypeLabel')}</Label>
                            <Select value={commissionType} onValueChange={(v: any) => setCommissionType(v)}>
                              <SelectTrigger className="rounded-lg h-9 bg-white border-emerald-200 text-xs font-bold text-slate-800">
                                <SelectValue>
                                  {commissionType === 'flat'
                                    ? t('purchases.commTypeFlat')
                                    : commissionType === 'percentage'
                                    ? t('purchases.commTypePercentage')
                                    : purchaseType === 'rod'
                                    ? t('purchases.commTypePerKgTon')
                                    : purchaseType === 'cement'
                                    ? t('purchases.commTypePerBag')
                                    : t('purchases.commTypePerUnit')}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent className="font-bengali text-xs font-bold">
                                <SelectItem value="flat">{t('purchases.commTypeFlat')}</SelectItem>
                                <SelectItem value="per_unit">
                                  {purchaseType === 'rod' ? t('purchases.commTypePerKgTon') : purchaseType === 'cement' ? t('purchases.commTypePerBag') : t('purchases.commTypePerUnit')}
                                </SelectItem>
                                <SelectItem value="percentage">{t('purchases.commTypePercentage')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold text-slate-600">
                              {commissionType === 'flat' ? t('purchases.commAmountLabel') : commissionType === 'percentage' ? t('purchases.commPercentLabel') : (purchaseType === 'rod' ? t('purchases.commRateKgLabel') : t('purchases.commRateBagLabel'))}
                            </Label>
                            <Input 
                              type="number"
                              step="0.01"
                              value={commissionType === 'flat' ? (commissionAmount || '') : (commissionRate || '')}
                              onChange={e => {
                                const val = parseFloat(e.target.value) || 0;
                                if (commissionType === 'flat') {
                                  setCommissionAmount(val);
                                } else {
                                  setCommissionRate(val);
                                }
                              }}
                              placeholder={t('purchases.pricePlaceholder')}
                              className="rounded-lg h-9 bg-white border-emerald-200 text-xs font-black text-emerald-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold text-slate-600">{t('purchases.commAdjustmentLabel')}</Label>
                            <Select value={commissionAdjustment} onValueChange={(v: any) => setCommissionAdjustment(v)}>
                              <SelectTrigger className="rounded-lg h-9 bg-white border-emerald-200 text-xs font-bold text-slate-800">
                                <SelectValue>
                                  {commissionAdjustment === 'deduct' ? t('purchases.commAdjDeductOpt') : t('purchases.commAdjPendingOpt')}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent className="font-bengali text-xs font-bold">
                                <SelectItem value="pending">{t('purchases.commAdjPendingOpt')}</SelectItem>
                                <SelectItem value="deduct">{t('purchases.commAdjDeductOpt')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Helper info badge */}
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-600 bg-white/80 p-1.5 rounded-lg border border-emerald-100">
                          <span>
                            {purchaseType === 'rod' && rodTotalKg > 0 && t('purchases.helperRodQty', { qty: formatDigits(rodTotalKg) })}
                            {purchaseType === 'cement' && cementTotalBags > 0 && t('purchases.helperCementQty', { qty: formatDigits(cementTotalBags) })}
                            {!((purchaseType === 'rod' && rodTotalKg > 0) || (purchaseType === 'cement' && cementTotalBags > 0)) && t('purchases.helperTotalQty', { qty: formatDigits(totalCartUnits) })}
                            {commissionType === 'per_unit' && commissionRate > 0 && t('purchases.helperPerUnitRate', { rate: formatDigits(commissionRate) })}
                          </span>
                          <span className="font-black text-emerald-800">
                            {commissionAdjustment === 'pending' ? t('purchases.helperPendingBadge') : t('purchases.helperDeductBadge')}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {/* Unloading Labor Charge Box */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 font-bengali">
                          <div className="flex justify-between items-center">
                            <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                              {t('purchases.laborCostLabel')}
                            </Label>
                          </div>
                          <Input 
                            type="number"
                            value={laborCost || ''}
                            onChange={e => setLaborCost(parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="rounded-xl h-9 bg-white border-slate-200 text-xs font-bold text-amber-600 shadow-2xs"
                          />
                          <div className="pt-1.5 border-t border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">{t('purchases.payerOptionLabel')}</span>
                            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                              <label className={cn(
                                "flex items-center gap-1.5 p-1.5 px-2 rounded-lg border cursor-pointer transition-colors shadow-2xs",
                                laborPayer === 'shop' 
                                  ? "bg-indigo-50 border-indigo-300 text-indigo-900" 
                                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                              )}>
                                <input 
                                  type="radio" 
                                  name="laborPayer" 
                                  value="shop" 
                                  checked={laborPayer === 'shop'}
                                  onChange={() => setLaborPayer('shop')}
                                  className="accent-indigo-600 w-3.5 h-3.5 cursor-pointer"
                                />
                                <div className="leading-tight">
                                  <span className="block text-[11px]">{t('purchases.shopWillPay')}</span>
                                  <span className="text-[9px] font-normal text-indigo-700">{t('purchases.shopWillPayHint')}</span>
                                </div>
                              </label>

                              <label className={cn(
                                "flex items-center gap-1.5 p-1.5 px-2 rounded-lg border cursor-pointer transition-colors shadow-2xs",
                                laborPayer === 'supplier' 
                                  ? "bg-orange-50 border-orange-300 text-orange-900" 
                                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                              )}>
                                <input 
                                  type="radio" 
                                  name="laborPayer" 
                                  value="supplier" 
                                  checked={laborPayer === 'supplier'}
                                  onChange={() => setLaborPayer('supplier')}
                                  className="accent-orange-600 w-3.5 h-3.5 cursor-pointer"
                                />
                                <div className="leading-tight">
                                  <span className="block text-[11px]">{t('purchases.supplierWillPay')}</span>
                                  <span className="text-[9px] font-normal text-orange-700">{t('purchases.supplierWillPayHint')}</span>
                                </div>
                              </label>
                            </div>
                          </div>
                        </div>

                        {/* Shipping / Freight Charge Box */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 font-bengali">
                          <div className="flex justify-between items-center">
                            <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                              {t('purchases.shippingCostLabel')}
                            </Label>
                          </div>
                          <Input 
                            type="number"
                            value={shippingCost || ''}
                            onChange={e => setShippingCost(parseFloat(e.target.value) || 0)}
                            placeholder="0"
                            className="rounded-xl h-9 bg-white border-slate-200 text-xs font-bold text-blue-600 shadow-2xs"
                          />
                          <div className="pt-1.5 border-t border-slate-200/70">
                            <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">{t('purchases.payerOptionLabel')}</span>
                            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                              <label className={cn(
                                "flex items-center gap-1.5 p-1.5 px-2 rounded-lg border cursor-pointer transition-colors shadow-2xs",
                                shippingPayer === 'shop' 
                                  ? "bg-indigo-50 border-indigo-300 text-indigo-900" 
                                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                              )}>
                                <input 
                                  type="radio" 
                                  name="shippingPayer" 
                                  value="shop" 
                                  checked={shippingPayer === 'shop'}
                                  onChange={() => setShippingPayer('shop')}
                                  className="accent-indigo-600 w-3.5 h-3.5 cursor-pointer"
                                />
                                <div className="leading-tight">
                                  <span className="block text-[11px]">{t('purchases.shopWillPay')}</span>
                                  <span className="text-[9px] font-normal text-indigo-700">{t('purchases.shopWillPayHint')}</span>
                                </div>
                              </label>

                              <label className={cn(
                                "flex items-center gap-1.5 p-1.5 px-2 rounded-lg border cursor-pointer transition-colors shadow-2xs",
                                shippingPayer === 'supplier' 
                                  ? "bg-orange-50 border-orange-300 text-orange-900" 
                                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100"
                              )}>
                                <input 
                                  type="radio" 
                                  name="shippingPayer" 
                                  value="supplier" 
                                  checked={shippingPayer === 'supplier'}
                                  onChange={() => setShippingPayer('supplier')}
                                  className="accent-orange-600 w-3.5 h-3.5 cursor-pointer"
                                />
                                <div className="leading-tight">
                                  <span className="block text-[11px]">{t('purchases.supplierWillPay')}</span>
                                  <span className="text-[9px] font-normal text-orange-700">{t('purchases.supplierWillPayHint')}</span>
                                </div>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Compact 1-line: Default Save Button & Auto Landed Cost Switch */}
                      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 font-bengali">
                        <button
                          type="button"
                          onClick={handleSaveDefaultCharges}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 shrink-0"
                          title={t('purchases.saveDefaultTooltip')}
                        >
                          {t('purchases.saveDefaultBtn', { cat: purchaseType === 'rod' ? t('purchases.catRodRing') : t('purchases.catCement') })}
                        </button>

                        {isWacEnabled && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isLandedCostAuto}
                            onClick={() => setIsLandedCostAuto((prev) => !prev)}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer select-none shadow-2xs active:scale-95",
                              isLandedCostAuto
                                ? "bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100/80"
                                : "bg-white border-slate-300 text-slate-600 hover:bg-slate-100"
                            )}
                            title={t('purchases.autoLandedCostTooltip')}
                          >
                            <span>{t('purchases.autoLandedCostLabel')}</span>
                            <span
                              className={cn(
                                "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
                                isLandedCostAuto ? "bg-emerald-600" : "bg-slate-300"
                              )}
                            >
                              <span
                                className={cn(
                                  "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform",
                                  isLandedCostAuto ? "translate-x-4.5" : "translate-x-1"
                                )}
                              />
                            </span>
                            <span
                              className={cn(
                                "text-[10px] font-black px-1.5 py-0.5 rounded",
                                isLandedCostAuto
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-200 text-slate-600"
                              )}
                            >
                              {isLandedCostAuto ? 'ON' : 'OFF'}
                            </span>
                          </button>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* STEP 4: Register Payment */}
                  <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs">
                    <CardContent className="p-5 space-y-4">
                      <Label className="text-xs uppercase tracking-wider font-black text-slate-700 flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[11px] font-black flex items-center justify-center">{formatDigits(4)}</span>
                        {t('purchases.step4Title')}
                      </Label>

                      <div className="flex items-center gap-4 text-xs font-bold pt-1">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input 
                            type="radio" 
                            name="paymentOption" 
                            checked={paymentOption === 'now'}
                            onChange={() => setPaymentOption('now')}
                            className="accent-orange-600"
                          />
                          <span>{t('purchases.recordPaymentNow')}</span>
                        </label>

                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input 
                            type="radio" 
                            name="paymentOption" 
                            checked={paymentOption === 'later'}
                            onChange={() => setPaymentOption('later')}
                            className="accent-orange-600"
                          />
                          <span>{t('purchases.recordPaymentLater')}</span>
                        </label>
                      </div>

                      {paymentOption === 'now' && (
                        <div className="space-y-3 pt-1 font-bengali">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-[11px] font-bold text-slate-600">{t('purchases.paymentMethodLabel')}</Label>
                              <Select value={paymentMethod} onValueChange={(val: string | null) => setPaymentMethod(val || 'Cash')}>
                                <SelectTrigger className="rounded-xl h-10 bg-slate-50 border-slate-200 text-xs font-bold">
                                  <SelectValue>
                                    {paymentMethod === 'Bank'
                                      ? t('purchases.methodBank')
                                      : paymentMethod === 'BankToBank'
                                      ? t('purchases.methodBankToBank')
                                      : paymentMethod === 'Cheque'
                                      ? t('purchases.methodCheque')
                                      : t('purchases.methodCash')}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent className="font-bengali text-xs font-bold">
                                  <SelectItem value="Cash">{t('purchases.methodCash')}</SelectItem>
                                  <SelectItem value="Bank">{t('purchases.methodBank')}</SelectItem>
                                  <SelectItem value="BankToBank">{t('purchases.methodBankToBank')}</SelectItem>
                                  <SelectItem value="Cheque">{t('purchases.methodCheque')}</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-bold text-slate-600">{t('purchases.paidAmountLabel')}</Label>
                              <Input 
                                type="number"
                                value={paidAmount || ''}
                                onChange={e => setPaidAmount(parseFloat(e.target.value) || 0)}
                                placeholder="0.00"
                                className="rounded-xl h-10 bg-emerald-50/60 border-emerald-200 text-xs font-black text-emerald-600"
                              />
                            </div>
                          </div>

                          {/* BANK TRANSFER (SUPPLIER BANK DETAILS INPUTS) */}
                          {paymentMethod === 'Bank' && (
                            <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-xl space-y-2.5 font-bengali text-xs animate-in fade-in-0">
                              <p className="font-bold text-blue-900 flex items-center gap-1">
                                {t('purchases.supplierBankHeading')}
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <Label className="text-[10px] font-bold text-slate-600">{t('purchases.receiverBankNameLabel')}</Label>
                                  <Input 
                                    placeholder={t('purchases.bankNamePlaceholder')} 
                                    value={supplierBankName} 
                                    onChange={e => setSupplierBankName(e.target.value)}
                                    className="h-8 rounded-lg bg-white text-xs font-bold text-slate-800"
                                  />
                                </div>
                                <div>
                                  <Label className="text-[10px] font-bold text-slate-600">{t('purchases.receiverAccLabel')}</Label>
                                  <Input 
                                    placeholder={t('purchases.accNoPlaceholder')} 
                                    value={supplierAccountNo} 
                                    onChange={e => setSupplierAccountNo(e.target.value)}
                                    className="h-8 rounded-lg bg-white text-xs font-mono font-bold text-slate-800"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <Label className="text-[10px] font-bold text-slate-600">{t('purchases.txnRefOptionalLabel')}</Label>
                                  <Input 
                                    placeholder={t('purchases.txnRefPlaceholder')} 
                                    value={supplierTxnRef} 
                                    onChange={e => setSupplierTxnRef(e.target.value)}
                                    className="h-8 rounded-lg bg-white text-xs font-mono font-bold text-slate-800"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* BANK TO BANK TRANSFER (SENDER SHOP SELECTOR + RECEIVER SUPPLIER INPUTS) */}
                          {paymentMethod === 'BankToBank' && (
                            <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-3 font-bengali text-xs animate-in fade-in-0">
                              <p className="font-bold text-indigo-900 flex items-center gap-1">
                                {t('purchases.b2bHeading')}
                              </p>
                              
                              {/* SENDER SHOP BANK */}
                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold text-indigo-950 block">
                                  {t('purchases.b2bSenderLabel')}
                                </Label>
                                <Select value={selectedShopBank} onValueChange={(val: string | null) => setSelectedShopBank(val || '')}>
                                  <SelectTrigger className="h-8 rounded-lg bg-white text-xs font-bold border-indigo-200">
                                    <SelectValue placeholder={t('purchases.selectShopBankPlaceholder')}>
                                      {(() => {
                                        const found = savedBanks.find(b => `${b.name} (${b.accNo})` === selectedShopBank);
                                        return found
                                          ? t('purchases.bankBalanceFormat', { name: found.name, accNo: found.accNo, balance: formatDigits(found.balance.toLocaleString('en-IN')) })
                                          : (selectedShopBank || t('purchases.selectShopBankPlaceholder'));
                                      })()}
                                    </SelectValue>
                                  </SelectTrigger>
                                  <SelectContent className="font-bengali text-xs font-bold">
                                    {savedBanks.length > 0 ? (
                                      savedBanks.map(b => (
                                        <SelectItem key={b.id} value={`${b.name} (${b.accNo})`}>
                                          {t('purchases.bankBalanceFormat', { name: b.name, accNo: b.accNo, balance: formatDigits(b.balance.toLocaleString('en-IN')) })}
                                        </SelectItem>
                                      ))
                                    ) : (
                                      <SelectItem value="none" disabled>
                                        {t('purchases.noBanksAdded')}
                                      </SelectItem>
                                    )}
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* RECEIVER SUPPLIER BANK INPUTS */}
                              <div className="space-y-2 pt-2 border-t border-indigo-100">
                                <Label className="text-[10px] font-bold text-slate-700 block">
                                  {t('purchases.b2bReceiverLabel')}
                                </Label>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <Label className="text-[10px] font-bold text-slate-600">{t('purchases.receiverBankNameLabel')}</Label>
                                    <Input 
                                      placeholder={t('purchases.bankNamePlaceholder')} 
                                      value={supplierBankName} 
                                      onChange={e => setSupplierBankName(e.target.value)}
                                      className="h-8 rounded-lg bg-white text-xs"
                                    />
                                  </div>
                                  <div>
                                    <Label className="text-[10px] font-bold text-slate-600">{t('purchases.receiverAccLabel')}</Label>
                                    <Input 
                                      placeholder={t('purchases.accNoPlaceholder')} 
                                      value={supplierAccountNo} 
                                      onChange={e => setSupplierAccountNo(e.target.value)}
                                      className="h-8 rounded-lg bg-white text-xs font-mono"
                                    />
                                  </div>
                                  <div className="col-span-2">
                                    <Label className="text-[10px] font-bold text-slate-600">{t('purchases.txnRefLabel')}</Label>
                                    <Input 
                                      placeholder={t('purchases.txnRefPlaceholder')} 
                                      value={supplierTxnRef} 
                                      onChange={e => setSupplierTxnRef(e.target.value)}
                                      className="h-8 rounded-lg bg-white text-xs font-mono"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* CHEQUE DETAILS */}
                          {paymentMethod === 'Cheque' && (
                            <div className="p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl space-y-2.5 font-bengali text-xs animate-in fade-in-0">
                              <p className="font-bold text-purple-900 flex items-center gap-1.5">
                                {t('purchases.chequeHeading')}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div>
                                  <Label className="text-[10px] font-bold text-slate-700">{t('purchases.shopBankAccountLabel')}</Label>
                                  <Select 
                                    value={bankName || selectedShopBank} 
                                    onValueChange={(val: string | null) => {
                                      setBankName(val || '');
                                      setSelectedShopBank(val || '');
                                    }}
                                  >
                                    <SelectTrigger className="h-8 rounded-lg bg-white text-xs font-bold border-purple-200">
                                      <SelectValue placeholder={t('purchases.selectShopBankPlaceholder')}>
                                        {(() => {
                                          const cur = bankName || selectedShopBank;
                                          const found = savedBanks.find(b => `${b.name} (${b.accNo})` === cur);
                                          return found
                                            ? t('purchases.bankBalanceFormat', { name: found.name, accNo: found.accNo, balance: formatDigits(found.balance.toLocaleString('en-IN')) })
                                            : (cur || t('purchases.selectShopBankPlaceholder'));
                                        })()}
                                      </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent className="font-bengali text-xs font-bold">
                                      {savedBanks.length > 0 ? (
                                        savedBanks.map(b => (
                                          <SelectItem key={b.id} value={`${b.name} (${b.accNo})`}>
                                            {t('purchases.bankBalanceFormat', { name: b.name, accNo: b.accNo, balance: formatDigits(b.balance.toLocaleString('en-IN')) })}
                                          </SelectItem>
                                        ))
                                      ) : (
                                        <SelectItem value="none" disabled>
                                          {t('purchases.noBanksAdded')}
                                        </SelectItem>
                                      )}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <Label className="text-[10px] font-bold text-slate-700">{t('purchases.chequeNoLabel')}</Label>
                                  <Input 
                                    placeholder="CQ-10023" 
                                    value={chequeNo} 
                                    onChange={e => setChequeNo(e.target.value)}
                                    className="h-8 rounded-lg bg-white text-xs font-mono"
                                  />
                                </div>
                                <div>
                                  <Label className="text-[10px] font-bold text-slate-700">{t('purchases.chequeDateLabel')}</Label>
                                  <BengaliDatePicker
                                    value={chequeDate}
                                    onChange={val => setChequeDate(val)}
                                    placeholder={t('purchases.selectDatePlaceholder')}
                                    className="w-full"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                </div>

                {/* STEP 5: Notes (Optional) */}
                <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs">
                  <CardContent className="p-5 space-y-3">
                    <Label className="text-xs uppercase tracking-wider font-black text-slate-700 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 text-[11px] font-black flex items-center justify-center">{formatDigits(5)}</span>
                      {t('purchases.step5Title')}
                    </Label>

                    <textarea
                      rows={3}
                      value={purchaseNote}
                      onChange={e => setPurchaseNote(e.target.value)}
                      placeholder={t('purchases.notePlaceholder')}
                      className="w-full rounded-xl p-3 bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-orange-500"
                    />
                  </CardContent>
                </Card>

              </div>

              {/* RIGHT 3 COLUMNS: SUMMARY SIDEBAR CARDS (Light Theme) */}
              <div className="lg:col-span-3 space-y-4">
                
                {/* CARD 1: PURCHASE INVOICE SUMMARY */}
                <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-orange-600" />
                        <h3 className="text-sm font-black text-slate-900 tracking-tight">{t('purchases.summaryTitle')}</h3>
                      </div>
                      <span className="bg-orange-50 text-orange-600 text-[10px] font-black px-2 py-0.5 rounded border border-orange-200 uppercase tracking-widest">
                        {t('purchases.draftBadge')}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs font-semibold">
                      <div className="flex justify-between text-slate-500">
                        <span>{t('purchases.summarySupplier')}</span>
                        <span className="font-bold text-slate-900">{selectedSupplier?.businessName || selectedSupplier?.name || t('purchases.unselectedVal')}</span>
                      </div>

                      <div className="flex justify-between text-slate-500">
                        <span>{t('purchases.summaryPhone')}</span>
                        <span className="font-bold text-slate-800">{selectedSupplier?.phone ? formatDigits(selectedSupplier.phone) : '+880 1XXX XXXXXX'}</span>
                      </div>

                      <div className="flex justify-between text-slate-500">
                        <span>{t('purchases.summaryAddress')}</span>
                        <span className="font-bold text-slate-800 text-right max-w-[120px] truncate">{selectedSupplier?.address || t('purchases.noAddressVal')}</span>
                      </div>

                      <div className="flex justify-between text-slate-500 pt-2 border-t border-slate-100">
                        <span>{t('purchases.summaryPurchaseNo')}</span>
                        <span className="font-bold text-slate-800">{t('purchases.autoGenerateVal')}</span>
                      </div>

                      <div className="flex justify-between text-slate-500">
                        <span>{t('purchases.summaryPurchaseDate')}</span>
                        <span className="font-bold text-slate-800">{formatDigits(format(new Date(), 'dd MMM yyyy', { locale: isBn ? bn : enUS }))}</span>
                      </div>

                      <div className="flex justify-between text-slate-500">
                        <span>{t('purchases.summaryInvoiceType')}</span>
                        <span className="font-bold text-slate-800">{t('purchases.invoiceTypePurchase')}</span>
                      </div>

                      <div className="space-y-1.5 pt-3 border-t border-slate-100">
                        <div className="flex justify-between text-slate-600">
                          <span>{t('purchases.summaryItemsSubtotal')}</span>
                          <span className="font-bold text-slate-900">৳ {formatDigits(cartSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                        </div>

                        {shippingCost > 0 && (
                          <div className="flex justify-between items-center text-blue-600 font-bengali">
                            <span className="flex items-center gap-1.5">
                              <span>{t('purchases.summaryShipping')}</span>
                              <span className={cn(
                                "text-[9px] px-1.5 py-0.5 rounded-sm font-bold",
                                shippingPayer === 'supplier' ? "bg-orange-100 text-orange-800" : "bg-blue-100 text-blue-800"
                              )}>
                                {shippingPayer === 'supplier' ? t('purchases.payerSupplierLedger') : t('purchases.payerShopDrawer')}
                              </span>
                            </span>
                            <span className="font-bold">+ ৳ {formatDigits(shippingCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                          </div>
                        )}

                        {laborCost > 0 && (
                          <div className="flex justify-between items-center text-amber-600 font-bengali">
                            <span className="flex items-center gap-1.5">
                              <span>{t('purchases.summaryLabor')}</span>
                              <span className={cn(
                                "text-[9px] px-1.5 py-0.5 rounded-sm font-bold",
                                laborPayer === 'supplier' ? "bg-orange-100 text-orange-800" : "bg-amber-100 text-amber-800"
                              )}>
                                {laborPayer === 'supplier' ? t('purchases.payerSupplierLedger') : t('purchases.payerShopDrawer')}
                              </span>
                            </span>
                            <span className="font-bold">+ ৳ {formatDigits(laborCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                          </div>
                        )}

                        {computedCommission > 0 && (
                          <div className="flex justify-between items-center text-emerald-700 bg-emerald-50/80 p-2 rounded-lg border border-emerald-200">
                            <div>
                              <span className="font-bold block text-xs">{t('purchases.summaryCommission')}</span>
                              <span className="text-[10px] text-emerald-600 font-semibold">
                                {commissionAdjustment === 'pending' ? t('purchases.summaryCommPendingHint') : t('purchases.summaryCommDeductHint')}
                              </span>
                            </div>
                            <span className="font-black font-mono text-sm">৳ {formatDigits(computedCommission.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                          </div>
                        )}

                        {(() => {
                          return (
                            <>
                              <div className="flex justify-between text-slate-700 font-bold pt-1">
                                <span>{t('purchases.summaryPurchaseTotal')}</span>
                                <span className="font-black text-slate-900">৳ {formatDigits(cartTotalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                              </div>

                              <div className="flex justify-between text-rose-600 font-bold">
                                <span>{t('purchases.summaryPrevDue')}</span>
                                <span className="font-black">৳ {formatDigits(selectedSupplierDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>

                      {(() => {
                        const goodsTotal = Math.max(0, cartSubtotal - (commissionAdjustment === 'deduct' ? computedCommission : 0));
                        const supplierShipCharge = shippingPayer === 'supplier' ? (shippingCost || 0) : 0;
                        const supplierLabCharge = laborPayer === 'supplier' ? (laborCost || 0) : 0;
                        const effectiveSupplierBill = goodsTotal + supplierShipCharge + supplierLabCharge;
                        const currentInvoiceSupplierDue = paymentOption === 'now' ? Math.max(0, effectiveSupplierBill - paidAmount) : effectiveSupplierBill;
                        return (
                          <div className="pt-3 border-t border-slate-100 flex justify-between items-baseline">
                            <div>
                              <span className="text-xs font-bold text-slate-700 block">{t('purchases.summaryGrandTotal')}</span>
                              <span className="text-[10px] text-slate-400 font-bold">
                                {supplierShipCharge > 0 || supplierLabCharge > 0 
                                  ? t('purchases.grandTotalWithChargesFormula') 
                                  : t('purchases.grandTotalBaseFormula')}
                              </span>
                            </div>
                            <span className="text-2xl font-black text-orange-600">৳ {formatDigits((currentInvoiceSupplierDue + selectedSupplierDue).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                          </div>
                        );
                      })()}
                    </div>
                  </CardContent>
                </Card>

                {/* CARD 2: PAYMENT SUMMARY */}
                <Card className="bg-white border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <Banknote className="w-4 h-4 text-emerald-600" />
                        <h3 className="text-sm font-black text-slate-900 tracking-tight">{t('purchases.paymentSummaryTitle')}</h3>
                      </div>
                    </div>

                    <div className="text-center py-2 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[11px] font-bold text-slate-500 tracking-wider uppercase block">
                        {paidAmount > 0 ? t('purchases.paidSummaryBadge', { amount: formatDigits(paidAmount.toLocaleString('en-IN')) }) : t('purchases.noPaymentRecorded')}
                      </span>
                    </div>

                    {(() => {
                      const goodsTotal = Math.max(0, cartSubtotal - (commissionAdjustment === 'deduct' ? computedCommission : 0));
                      const supplierShipCharge = shippingPayer === 'supplier' ? (shippingCost || 0) : 0;
                      const supplierLabCharge = laborPayer === 'supplier' ? (laborCost || 0) : 0;
                      const effectiveSupplierBill = goodsTotal + supplierShipCharge + supplierLabCharge;
                      const currentInvoiceSupplierDue = paymentOption === 'now' ? Math.max(0, effectiveSupplierBill - paidAmount) : effectiveSupplierBill;
                      return (
                        <div className="flex justify-between items-center text-xs border-t border-slate-100 pt-3">
                          <span className="font-bold text-slate-600">{t('purchases.remainingSupplierDue')}</span>
                          <span className="text-lg font-black text-rose-600">৳ {formatDigits(currentInvoiceSupplierDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                        </div>
                      );
                    })()}
                  </CardContent>
                </Card>

              </div>

            </div>
              {/* STICKY BOTTOM ACTION BAR INSIDE FRAME */}
              <div className="sticky bottom-0 md:static z-30 bg-white/95 md:bg-white backdrop-blur-sm md:backdrop-blur-none border-t border-slate-200 md:border-slate-300 px-3.5 py-3 sm:px-6 sm:py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.12)] md:shadow-sm font-bengali flex-shrink-0 mt-4 sm:mt-6 rounded-b-md">
                <div className="hidden sm:flex items-center gap-2 text-slate-500 text-xs font-semibold">
                  <Lightbulb className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span>{t('purchases.footerVerifyTip')}</span>
                </div>
                <div className="sm:hidden flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                  <span className="font-bold text-slate-500">{t('purchases.mobileTotalBill')}</span>
                  <span className="font-mono font-black text-sm text-blue-700">৳ {formatDigits(cartSubtotal.toLocaleString('en-IN'))}</span>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                  <Button 
                    type="button"
                    variant="outline" 
                    onClick={() => { setIsCreateOpen(false); resetForm(); }}
                    className="flex-1 sm:flex-initial rounded-xl sm:rounded-md h-11 px-4 sm:px-5 font-bold text-slate-600 border-slate-300 hover:bg-slate-50"
                  >
                    {t('purchases.cancelBtn')}
                  </Button>
                  <Button 
                    type="submit" 
                    className="flex-[2] sm:flex-initial bg-blue-600 hover:bg-blue-700 text-white rounded-xl sm:rounded-md h-11 px-5 sm:px-6 font-black shadow-md shadow-blue-600/20 active:scale-95 transition-all text-sm"
                  >
                    {t('purchases.completePurchaseBtn')}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PURCHASE INVOICE PRINT MEMO MODAL (MATCHING THE EXACT IMAGE DESIGN) */}
      <Dialog open={isPrintMemoOpen} onOpenChange={setIsPrintMemoOpen}>
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl p-0 border-none shadow-2xl custom-scrollbar font-bengali">
          <div className="bg-slate-900 p-4 sm:p-5 text-white flex flex-wrap justify-between items-center gap-2 print:hidden rounded-t-2xl">
            <DialogHeader>
              <DialogTitle className="text-base sm:text-xl font-black flex items-center gap-2">
                <Receipt className="w-5 h-5 text-blue-400" /> {t('purchases.printModalTitle')}
              </DialogTitle>
              <p className="text-slate-400 font-mono text-xs mt-0.5">{t('purchases.printMemoNo', { id: selectedPurchase?.id?.toUpperCase() || '' })}</p>
            </DialogHeader>
            <div className="flex gap-2">
              <Button 
                onClick={() => printElement('printable-memo-wrapper')}
                className="bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl px-4 sm:px-5 h-10 shadow-md flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> {t('purchases.printMemoBtn')}
              </Button>
            </div>
          </div>

          {selectedPurchase && (
            <div className="p-3 sm:p-6 bg-slate-100 max-h-[80vh] overflow-y-auto custom-scrollbar print:max-h-none print:overflow-visible print:p-0 print:bg-white">
              <PurchaseInvoiceMemo invoice={selectedPurchase as any} type="purchase" showPrintButton={false} />
            </div>
          )}
          <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex justify-between items-center gap-2 print:hidden rounded-b-2xl">
            <div className="text-xs text-slate-500 font-bold truncate">
              {t('purchases.printFooterNote')}
            </div>
            <Button variant="outline" onClick={() => setIsPrintMemoOpen(false)} className="rounded-xl font-bold text-slate-600 border-slate-200 shrink-0">
              {t('purchases.closeBtn')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* PURCHASE TYPE SELECTOR MODAL (ROD vs CEMENT) */}
      <Dialog open={isTypeModalOpen} onOpenChange={setIsTypeModalOpen}>
        <DialogContent className="max-w-md bg-white rounded-2xl p-4 sm:p-6 font-bengali shadow-2xl">
          <DialogHeader className="text-center pb-2 border-b border-slate-100">
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center justify-center gap-2">
              <Truck className="w-5 h-5 text-blue-600" /> {t('purchases.typeModalTitle')}
            </DialogTitle>
            <p className="text-slate-500 text-xs mt-1">
              {t('purchases.typeModalSubtitle')}
            </p>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3.5 py-4">
            {/* ROD OPTION */}
            <button
              type="button"
              onClick={() => {
                setPurchaseType('rod');
                resetForm();
                setIsTypeModalOpen(false);
                setIsCreateOpen(true);
              }}
              className="p-4 rounded-2xl border-2 border-orange-200 bg-orange-50/50 hover:bg-orange-100/70 hover:border-orange-500 transition-all text-left group flex items-center gap-4 shadow-2xs active:scale-[0.98]"
            >
              <div className="w-12 h-12 rounded-xl bg-orange-600 text-white flex items-center justify-center text-2xl font-black shrink-0 shadow-md group-hover:scale-105 transition-transform">
                🏗️
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-900 text-sm group-hover:text-orange-700">{t('purchases.rodOptionTitle')}</h3>
                  <span className="text-[10px] font-black text-orange-700 bg-orange-100 border border-orange-300 px-2 py-0.5 rounded-md">{t('purchases.rodOptionBadge')}</span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500 mt-1 leading-snug">
                  {t('purchases.rodOptionDescBefore')} <strong className="text-slate-700">{t('purchases.rodOptionDescStrong1')}</strong> {t('purchases.rodOptionDescMid')} <strong className="text-slate-700">{t('purchases.rodOptionDescStrong2')}</strong> {t('purchases.rodOptionDescAfter')}
                </p>
              </div>
            </button>

            {/* CEMENT OPTION */}
            <button
              type="button"
              onClick={() => {
                setPurchaseType('cement');
                resetForm();
                setIsTypeModalOpen(false);
                setIsCreateOpen(true);
              }}
              className="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/50 hover:bg-blue-100/70 hover:border-blue-500 transition-all text-left group flex items-center gap-4 shadow-2xs active:scale-[0.98]"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center text-2xl font-black shrink-0 shadow-md group-hover:scale-105 transition-transform">
                🧱
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-900 text-sm group-hover:text-blue-700">{t('purchases.cementOptionTitle')}</h3>
                  <span className="text-[10px] font-black text-blue-700 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded-md">{t('purchases.cementOptionBadge')}</span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500 mt-1 leading-snug">
                  {t('purchases.cementOptionDescBefore')} <strong className="text-slate-700">{t('purchases.cementOptionDescStrong1')}</strong> {t('purchases.cementOptionDescMid')} <strong className="text-slate-700">{t('purchases.cementOptionDescStrong2')}</strong> {t('purchases.cementOptionDescAfter')}
                </p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
