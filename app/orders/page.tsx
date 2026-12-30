'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Shell } from '@/components/Shell';
import { api, CustomerSiteData } from '@/lib/api';
import { 
  Search, Eye, Printer, X, FileText, Receipt, Banknote, AlertCircle, Trash2, CheckCircle2, Plus, 
  ShoppingCart, User, Tag, ArrowRight, ShieldAlert, Clock, Truck, HardHat, Calendar, MapPin, PhoneCall, Building,
  Paperclip, HelpCircle, Bell, Info, Save, Package, MoreVertical, Pencil, Filter, ChevronUp, ChevronDown, RotateCcw, ArrowLeft, Lightbulb, ChevronLeft, ChevronRight
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { cn, fixMiliName } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { InvoiceMemo } from '@/components/InvoiceMemo';
import { printElement } from '@/lib/printUtils';
import { toEnglishDigits, formatProductName } from '@/lib/bengaliUtils';
import { CustomerSearchSelect } from '@/components/CustomerSearchSelect';
import { ProductSearchSelect, ProductOption } from '@/components/ProductSearchSelect';
import { CascadingProductSelector, SelectedProductDetails } from '@/components/CascadingProductSelector';
import { CartItemQtyInput } from '@/components/CartItemQtyInput';
import { BengaliDateRangePicker } from '@/components/ui/BengaliDateRangePicker';
import { BengaliDatePicker } from '@/components/ui/BengaliDatePicker';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';

interface Product { 
  id: string; 
  name: string; 
  sellPrice: number; 
  buyPrice?: number;
  stock: number; 
  unit: string; 
  category: string; 
  brand?: string;
  code?: string;
}

interface Customer { 
  id: string; 
  name: string; 
  phone?: string; 
  address?: string; 
  businessName?: string; 
  sites?: CustomerSiteData[];
}

interface OrderItem { 
  id: string; 
  name: string; 
  unit: string; 
  price: number; 
  quantity: number; 
  discount: number; 
  bundle?: number | string;
  series?: string;
  variant?: string;
}

interface Order { 
  id: string; 
  orderId?: string; 
  customerName: string; 
  customerPhone: string; 
  customerAddress?: string; 
  businessName?: string; 
  customerId?: string; 
  customerSiteId?: string;
  siteName?: string;
  siteAddress?: string;
  siteContact?: string;
  totalAmount: number; 
  paidAmount: number; 
  dueAmount: number; 
  items: OrderItem[]; 
  stage: 'draft' | 'pending' | 'approved' | 'rejected';
  paymentStatus: string; 
  createdAt: any; 
  note?: string;
  transportCost?: number;
  laborCost?: number;
  vehicleNo?: string;
  driverInfo?: string;
  expectedPaymentDate?: string;
  invoiced?: boolean;
}

export default function OrdersPage() {
  const router = useRouter();
  const { canEditInvoice, canDeleteInvoice, canCreateInvoice, isViewer } = useAuth();
  const { t, td, isBn, formatDigits } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [minBill, setMinBill] = useState('');
  const [maxBill, setMaxBill] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const handleResetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setFilterStatus('all');
    setMinBill('');
    setMaxBill('');
  };

  // Invoice & Print Modal States
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPrintMemoOpen, setIsPrintMemoOpen] = useState(false);
  const [orderToInvoice, setOrderToInvoice] = useState<Order | null>(null);
  const [invoicePaid, setInvoicePaid] = useState<number>(0);
  const [invoiceMethod, setInvoiceMethod] = useState<string>('Cash');
  const [bankName, setBankName] = useState<string>('');
  const [chequeNo, setChequeNo] = useState<string>('');
  const [chequeDate, setChequeDate] = useState<string>('');

  // Form States
  const [isCreateOrderOpen, setIsCreateOrderOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [orderStatus, setOrderStatus] = useState<string>('পেন্ডিং');
  const [autoOrderId, setAutoOrderId] = useState<string>('');

  // Customer Selection States
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustomerData, setNewCustomerData] = useState({ name: '', phone: '', address: '', businessName: '' });
  const [siteAddress, setSiteAddress] = useState('');
  const [siteContact, setSiteContact] = useState('');
  const [customerSites, setCustomerSites] = useState<CustomerSiteData[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('none');
  const [siteName, setSiteName] = useState<string>('');
  const [saveSiteForFuture, setSaveSiteForFuture] = useState<boolean>(true);
  const [isLoadingSites, setIsLoadingSites] = useState<boolean>(false);

  const loadSitesForCustomer = useCallback(async (custId?: string | number) => {
    if (!custId) {
      setCustomerSites([]);
      return;
    }
    setIsLoadingSites(true);
    try {
      const sites = await api.customerSites.list({ customer: custId });
      setCustomerSites(sites);
    } catch (err) {
      console.error('Error fetching customer sites:', err);
      setCustomerSites([]);
    } finally {
      setIsLoadingSites(false);
    }
  }, []);

  const handleSiteSelectionChange = (val: string | null) => {
    const activeVal = val || 'none';
    setSelectedSiteId(activeVal);
    if (activeVal === 'none') {
      setSiteName('');
      setSiteAddress('');
      setSiteContact('');
    } else if (activeVal === 'new') {
      setSiteName('');
      setSiteAddress('');
      setSiteContact('');
    } else {
      const site = customerSites.find(s => String(s.id) === String(activeVal));
      if (site) {
        setSiteName(site.name);
        setSiteAddress(site.address || '');
        const contactInfo = site.contact_person ? `${site.contact_person}${site.contact_phone ? ` (${site.contact_phone})` : ''}` : (site.contact_phone || '');
        setSiteContact(contactInfo);
      }
    }
  };

  // Bank & Payment Details
  const [savedBanks, setSavedBanks] = useState<{ id: string; name: string; accNo: string; balance?: number }[]>([]);
  const [selectedShopBank, setSelectedShopBank] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [senderBankName, setSenderBankName] = useState('');
  const [senderAccountNo, setSenderAccountNo] = useState('');
  const [senderTxnRef, setSenderTxnRef] = useState('');

  // Cart & Item Selector States
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedOrderProduct, setSelectedOrderProduct] = useState<ProductOption | null>(null);
  const [selectedCascadingProduct, setSelectedCascadingProduct] = useState<SelectedProductDetails | null>(null);
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemPrice, setItemPrice] = useState<number>(0);
  const [itemDiscount, setItemDiscount] = useState<number>(0);
  const [bundleCount, setBundleCount] = useState<string>('');

  // Transport & Advance Logistics States
  const [transportCost, setTransportCost] = useState<number>(300);
  const [laborCost, setLaborCost] = useState<number>(0);
  const [vehicleNo, setVehicleNo] = useState('');
  const [driverInfo, setDriverInfo] = useState('');
  const [advancePaid, setAdvancePaid] = useState<number>(5000);
  const [advanceMethod, setAdvanceMethod] = useState('Cash');
  const [expectedPaymentDate, setExpectedPaymentDate] = useState('');
  const [orderNote, setOrderNote] = useState<string>('');

  // Reference ERP Form Screen-Matched States
  const [orderDate, setOrderDate] = useState(() => format(new Date(), 'dd/MM/yyyy'));
  const [deliveryDate, setDeliveryDate] = useState(() => format(new Date(), 'dd/MM/yyyy'));
  const [requiredDelivery, setRequiredDelivery] = useState('না');
  const [itemUnit, setItemUnit] = useState('বস্তা');
  const [salesRepresentative, setSalesRepresentative] = useState('');
  const [referenceReceiver, setReferenceReceiver] = useState('');
  const [deliveryAddressText, setDeliveryAddressText] = useState('');
  const [deliveryInstruction, setDeliveryInstruction] = useState('');
  const [customerNoteText, setCustomerNoteText] = useState('');
  const [internalNoteText, setInternalNoteText] = useState('');
  const [deliveryNoteText, setDeliveryNoteText] = useState('');
  const [vatRate, setVatRate] = useState(0);

  // Pagination States
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [paymentMethodSelect, setPaymentMethodSelect] = useState('Cash');
  const [paymentReferenceNo, setPaymentReferenceNo] = useState('—');
  const [cashBankAccount, setCashBankAccount] = useState('');

  const generateOrderCode = () => 'ORD-' + Math.floor(100000 + Math.random() * 900000);

  const loadOrdersData = async () => {
    try {
      setLoading(true);
      const sales = await api.transactions.list({ transaction_type: 'sale' });
      setOrders(sales.map(s => {
        let meta: any = {};
        if (s.notes && typeof s.notes === 'string' && s.notes.trim().startsWith('{')) {
          try {
            meta = JSON.parse(s.notes.split('\n')[0]);
          } catch {}
        }
        const isInvoiced = meta.invoiced === true || s.status === 'completed' || s.status === 'invoiced' || s.status === 'approved';
        return {
          id: String(s.id),
          orderId: s.invoice_no,
          customerName: s.party_name || t('orders.defaultCustomer'),
          customerPhone: s.party_phone || '',
          customerId: String(s.party || ''),
          customerSiteId: s.customer_site ? String(s.customer_site) : (meta.customerSiteId ? String(meta.customerSiteId) : ''),
          siteName: s.site_name || meta.siteName || meta.site_name || '',
          siteAddress: s.site_address || meta.siteAddress || meta.site_address || '',
          siteContact: s.site_contact || meta.siteContact || meta.site_contact || '',
          totalAmount: s.total_amount,
          paidAmount: s.paid_amount,
          dueAmount: s.due_amount,
          stage: isInvoiced ? 'approved' : 'pending',
          invoiced: isInvoiced,
          paymentStatus: s.due_amount <= 0 ? 'paid' : 'unpaid',
          items: (s.items || []).map(i => ({
            id: String(i.product || i.id || ''),
            name: formatProductName(fixMiliName(i.product_name)),
            price: i.price,
            quantity: i.quantity,
            unit: i.unit || 'পিস',
            discount: 0
          })),
          createdAt: s.created_at
        };
      }));

      const prodList = await api.inventory.list();
      setProducts(prodList.map(p => ({
        id: String(p.id),
        name: p.name,
        sellPrice: Number(p.sell_price || 0),
        buyPrice: Number(p.purchase_price || 0),
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        category: p.category_name || 'সাধারণ',
        brand: p.brand || '',
        code: p.sku || ''
      })));

      const partyList = await api.parties.list({ party_type: 'customer' });
      setCustomers(partyList.map(p => ({
        id: String(p.id),
        name: p.name,
        phone: p.phone,
        address: p.address || '',
        businessName: p.business_name || ''
      })));

      const bankList = await api.banks.list();
      setSavedBanks(bankList.map(b => ({
        id: String(b.id),
        name: b.name,
        accNo: b.account_number || ''
      })));
    } catch (err) {
      console.error('Error loading orders data:', err);
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    let ignore = false;
    (async () => {
      await loadOrdersData();
    })();
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'create') {
        queueMicrotask(() => {
          setIsCreateOrderOpen(true);
        });
      }
      const targetId = params.get('id') || params.get('view');
      if (targetId && orders.length > 0) {
        const match = orders.find(o => String(o.id) === String(targetId) || o.orderId === targetId);
        if (match) {
          queueMicrotask(() => {
            setSelectedOrder(match);
          });
        }
      }
    }
  }, [orders]);

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, orderId: string) => {
    e.stopPropagation();
    if (openMenuId === orderId) {
      setOpenMenuId(null);
      setMenuPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuHeight = 130;
    const menuWidth = 180;

    const openAbove = rect.top > menuHeight + 10;
    const top = openAbove ? rect.top - menuHeight - 6 : rect.bottom + 6;
    const left = Math.min(window.innerWidth - menuWidth - 10, Math.max(10, rect.right - menuWidth));

    setMenuPos({ top, left });
    setOpenMenuId(orderId);
  };

  const handleOpenCreateModal = () => {
    setEditingOrderId(null);
    resetCreateForm();
    setAutoOrderId(generateOrderCode());
    setIsCreateOrderOpen(true);
  };

  const handleEditOrder = (order: Order) => {
    setEditingOrderId(order.id);
    setAutoOrderId((order as any).orderId || order.id);
    setOrderStatus((order as any).status || 'পেন্ডিং');
    setOrderDate((order as any).orderDate || new Date().toISOString().split('T')[0]);
    
    const foundCust = customers.find(c => c.id === order.customerId);
    if (foundCust) {
      setSelectedCustomer(foundCust);
      setIsNewCustomer(false);
      loadSitesForCustomer(foundCust.id);
    } else {
      setSelectedCustomer(null);
      setIsNewCustomer(true);
      setNewCustomerData({
        name: order.customerName || '',
        phone: order.customerPhone || '',
        address: order.customerAddress || '',
        businessName: ''
      });
      setCustomerSites([]);
    }

    if (order.customerSiteId) {
      setSelectedSiteId(order.customerSiteId);
    } else if (order.siteName) {
      setSelectedSiteId('new');
    } else {
      setSelectedSiteId('none');
    }
    setSiteName(order.siteName || '');
    setSiteAddress(order.siteAddress || '');
    setSiteContact(order.siteContact || '');
    setSaveSiteForFuture(true);

    setCart(order.items?.map(i => ({
      id: i.id || String(Date.now()),
      name: i.name || '',
      unit: i.unit || 'বস্তা',
      price: i.price || 0,
      quantity: i.quantity || 1,
      discount: i.discount || 0
    })) || []);

    setOrderNote(order.note || '');
    setIsCreateOrderOpen(true);
  };

  const formatDate = (at: any) => {
    if (!at) return '';
    try {
      const date = at?.toDate ? at.toDate() : new Date(at);
      if (isNaN(date.getTime())) return '';
      return formatDigits(format(date, 'dd MMMM yyyy, hh:mm a', { locale: isBn ? bn : enUS }));
    } catch {
      return '';
    }
  };

  // Cart Add Item with Bundle/Piece option
  const handleAddCartItem = () => {
    const itemName = selectedOrderProduct?.name || selectedCascadingProduct?.name || products.find(p => p.id === selectedProductId)?.name;
    if (!itemName) {
      toast.error(t('orders.toastSelectProduct'));
      return;
    }

    const targetProdId = selectedOrderProduct?.id || selectedCascadingProduct?.productId || selectedProductId;
    const foundProd = selectedOrderProduct || products.find(p => p.id === targetProdId || p.name === itemName);
    const availableStock = Number(selectedOrderProduct?.stock ?? foundProd?.stock ?? selectedCascadingProduct?.stock ?? 0);

    if (availableStock <= 0) {
      toast.warning(t('orders.toastZeroStockWarn', { name: itemName }));
    }

    const isRing = (selectedOrderProduct?.category === 'রিং') || (selectedCascadingProduct?.category === 'রিং') || (itemName || '').includes('রিং');
    const itemUnitToUse = selectedOrderProduct?.unit || (isRing ? 'কেজি' : (selectedCascadingProduct?.unit || (foundProd as any)?.unit || itemUnit || 'পিস'));
    const itemId = selectedOrderProduct?.id || selectedCascadingProduct?.productId || selectedProductId || String(Date.now());
    const finalPrice = itemPrice || selectedOrderProduct?.sellPrice || selectedCascadingProduct?.price || (foundProd as any)?.sellPrice || 0;

    setCart(prev => {
      const existing = prev.find(i => i.name === itemName || String(i.id) === String(itemId));
      if (existing) {
        return prev.map(i => (i.name === itemName || String(i.id) === String(itemId)) ? { 
          ...i, 
          quantity: Math.round((i.quantity + itemQty) * 100) / 100, 
          price: finalPrice || i.price,
          discount: itemDiscount,
          bundle: bundleCount || i.bundle
        } : i);
      }
      return [...prev, {
        id: itemId,
        name: itemName,
        category: selectedOrderProduct?.category || selectedCascadingProduct?.category || (foundProd as any)?.category,
        brand: (selectedOrderProduct as any)?.brand || selectedCascadingProduct?.brand || (foundProd as any)?.brand,
        unit: itemUnitToUse,
        price: finalPrice,
        quantity: itemQty,
        discount: itemDiscount || 0,
        bundle: bundleCount || ''
      }];
    });

    setSelectedOrderProduct(null);
    setSelectedCascadingProduct(null);
    setSelectedProductId('');
    setItemQty(1);
    setItemPrice(0);
    setItemDiscount(0);
    setBundleCount('');
    toast.success(t('orders.toastAddedToOrder', { name: itemName }));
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

  // Rod & Cement Complete Cart Calculations
  const cartSubtotal = cart.reduce((a, i) => a + (i.price * i.quantity), 0);
  const cartTotalDiscount = cart.reduce((a, i) => a + ((i.discount || 0) * i.quantity), 0);
  const productTotal = Math.max(0, cartSubtotal - cartTotalDiscount);
  const cartGrandTotal = productTotal + (transportCost || 0) + (laborCost || 0);
  const cartDueAmount = Math.max(0, cartGrandTotal - (advancePaid || 0));

  const resetCreateForm = () => {
    setSelectedCustomer(null);
    setIsNewCustomer(false);
    setNewCustomerData({ name: '', phone: '', address: '', businessName: '' });
    setCustomerSites([]);
    setSelectedSiteId('none');
    setSiteName('');
    setSiteAddress('');
    setSiteContact('');
    setSaveSiteForFuture(true);
    setCart([]);
    setSelectedProductId('');
    setSelectedOrderProduct(null);
    setSelectedCascadingProduct(null);
    setItemQty(1);
    setItemPrice(0);
    setItemUnit('পিস');
    setItemDiscount(0);
    setBundleCount('');
    setTransportCost(0);
    setLaborCost(0);
    setVehicleNo('');
    setDriverInfo('');
    setAdvancePaid(0);
    setAdvanceMethod('Cash');
    setExpectedPaymentDate('');
    setOrderNote('');
    setOrderStatus('পেন্ডিং');
    setAutoOrderId('');
  };

  // Create Order
  const handleCreateOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error(t('orders.toastSelectAtLeastOne'));
      return;
    }
    if (!selectedCustomer && (!isNewCustomer || !newCustomerData.name.trim())) {
      toast.error(t('orders.toastSelectOrFillCustomer'));
      return;
    }

    try {
      let finalCustId = selectedCustomer?.id;
      if (isNewCustomer && newCustomerData.name.trim()) {
        const createdParty = await api.parties.create({
          party_type: 'customer',
          name: newCustomerData.name.trim(),
          phone: toEnglishDigits(newCustomerData.phone).trim(),
          address: newCustomerData.address.trim(),
          business_name: newCustomerData.businessName.trim(),
          district: 'গোপালগঞ্জ'
        });
        finalCustId = String(createdParty.id);
      }

      let savedSiteRecord: CustomerSiteData | null = null;
      if (finalCustId && siteName.trim() && (selectedSiteId === 'new' || saveSiteForFuture)) {
        const exists = customerSites.some(s => s.name.trim().toLowerCase() === siteName.trim().toLowerCase());
        if (!exists && saveSiteForFuture) {
          try {
            savedSiteRecord = await api.customerSites.create({
              customer: finalCustId,
              name: siteName.trim(),
              address: siteAddress.trim(),
              contact_person: siteContact.trim()
            });
          } catch (err) {
            console.error('Failed to auto-save customer site from order:', err);
          }
        }
      }

      const activeSiteId = savedSiteRecord?.id 
        ? String(savedSiteRecord.id) 
        : (selectedSiteId !== 'none' && selectedSiteId !== 'new' ? selectedSiteId : undefined);

      const orderMetadata = {
        isOrder: true,
        invoiced: false,
        orderStatus: orderStatus || 'পেন্ডিং',
        deliveryDate,
        requiredDelivery,
        customerSiteId: activeSiteId,
        siteName: siteName.trim(),
        siteAddress: siteAddress.trim(),
        siteContact: siteContact.trim(),
        userNote: orderNote || '',
        subtotal: cartSubtotal,
        discount: cartTotalDiscount,
        cartTotalDiscount,
        transportCost,
        laborCost
      };
      const finalNotesPayload = JSON.stringify(orderMetadata) + (orderNote ? `\n${orderNote}` : '');

      const sitePayload = {
        customer_site: activeSiteId ? Number(activeSiteId) : null,
        site_name: siteName.trim() || null,
        site_address: siteAddress.trim() || null,
        site_contact: siteContact.trim() || null,
      };

      if (editingOrderId) {
        await api.transactions.update(editingOrderId, {
          party: finalCustId ? Number(finalCustId) : null,
          subtotal: cartSubtotal,
          discount: cartTotalDiscount,
          total_amount: cartGrandTotal,
          paid_amount: advancePaid,
          due_amount: cartDueAmount,
          payment_method: (advanceMethod.toLowerCase().includes('bank') ? 'bank' : advanceMethod.toLowerCase().includes('cheque') ? 'cheque' : advanceMethod.toLowerCase()),
          ...sitePayload,
          items: cart.map(i => {
            const prodId = Number(i.id);
            return {
              product: !isNaN(prodId) && prodId > 0 ? prodId : undefined,
              product_name: i.name,
              quantity: i.quantity,
              price: i.price,
              unit: i.unit,
              total: i.price * i.quantity
            };
          }),
          notes: finalNotesPayload
        });
        toast.success(t('orders.toastOrderUpdated'));
      } else {
        await api.transactions.create({
          party: finalCustId ? Number(finalCustId) : null,
          transaction_type: 'sale',
          status: 'pending',
          subtotal: cartSubtotal,
          discount: cartTotalDiscount,
          total_amount: cartGrandTotal,
          paid_amount: advancePaid,
          due_amount: cartDueAmount,
          payment_method: (advanceMethod.toLowerCase().includes('bank') ? 'bank' : advanceMethod.toLowerCase().includes('cheque') ? 'cheque' : advanceMethod.toLowerCase()),
          ...sitePayload,
          items: cart.map(i => {
            const prodId = Number(i.id);
            return {
              product: !isNaN(prodId) && prodId > 0 ? prodId : undefined,
              product_name: i.name,
              quantity: i.quantity,
              price: i.price,
              unit: i.unit,
              total: i.price * i.quantity
            };
          }),
          notes: finalNotesPayload
        });
        toast.success(t('orders.toastOrderCreated'));
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('orderUpdated'));
      }

      resetCreateForm();
      setIsCreateOrderOpen(false);
      setEditingOrderId(null);
      loadOrdersData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || t('orders.toastOrderSaveError'));
    }
  };

  // Process Invoice ONLY for the selected single order
  const handleConfirmSingleOrderInvoice = async () => {
    if (!orderToInvoice) return;

    try {
      let meta: any = {};
      const raw = await api.transactions.get(orderToInvoice.id).catch(() => null);
      let userNote = raw?.notes || '';
      if (userNote && typeof userNote === 'string' && userNote.trim().startsWith('{')) {
        try {
          const firstLine = userNote.split('\n')[0];
          meta = JSON.parse(firstLine);
          userNote = userNote.substring(firstLine.length).trim();
        } catch {}
      }
      meta.invoiced = true;
      meta.isOrder = false;

      await api.transactions.update(orderToInvoice.id, {
        status: 'pending',
        paid_amount: invoicePaid,
        due_amount: Math.max(0, orderToInvoice.totalAmount - invoicePaid),
        payment_method: (invoiceMethod.toLowerCase().includes('bank') ? 'bank' : invoiceMethod.toLowerCase().includes('cheque') ? 'cheque' : invoiceMethod.toLowerCase()),
        notes: JSON.stringify(meta) + (userNote ? `\n${userNote}` : '')
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('orderUpdated'));
      }

      toast.success(t('orders.toastInvoiceCreatedPending'));
      setIsInvoiceModalOpen(false);
      setOrderToInvoice(null);
      loadOrdersData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || t('orders.toastInvoiceCreateError'));
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!confirm(t('orders.confirmDeleteOrder'))) return;
    try {
      await api.transactions.delete(id);
      toast.success(t('orders.toastOrderDeleted'));
      loadOrdersData();
    } catch {
      toast.error(t('orders.toastGenericError'));
    }
  };

  // Filter list
  const filtered = orders.filter(o => {
    const searchLower = search.toLowerCase();
    const matchesSearch = Boolean(
      !search || 
      (o.customerName && o.customerName.toLowerCase().includes(searchLower)) || 
      (o.customerPhone && o.customerPhone.includes(search)) || 
      (o.id && o.id.toLowerCase().includes(searchLower)) ||
      (o.orderId && o.orderId.toLowerCase().includes(searchLower))
    );

    let matchesStatus = true;
    if (filterStatus === 'pending') matchesStatus = !o.invoiced;
    if (filterStatus === 'completed') matchesStatus = Boolean(o.invoiced);

    let matchesDate = true;
    if (startDate || endDate) {
      const orderDateStr = format(new Date(o.createdAt), 'yyyy-MM-dd');
      if (startDate && orderDateStr < startDate) matchesDate = false;
      if (endDate && orderDateStr > endDate) matchesDate = false;
    }

    let matchesBill = true;
    if (minBill && o.totalAmount < parseFloat(minBill)) matchesBill = false;
    if (maxBill && o.totalAmount > parseFloat(maxBill)) matchesBill = false;

    return Boolean(matchesSearch) && matchesStatus && matchesDate && matchesBill;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filtered.length);
  const paginatedOrders = filtered.slice(startIndex, endIndex);

  const pendingOrdersCount = orders.filter(o => !o.invoiced).length;
  const invoicedOrdersCount = orders.filter(o => o.invoiced).length;

  return (
    <Shell>
      {!isCreateOrderOpen ? (
        <div className="space-y-4 md:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
          <div>
            <h2 className="text-xl md:text-3xl font-black text-slate-900 font-bengali flex items-center gap-2">
              <ShoppingCart className="w-6 h-6 md:w-8 md:h-8 text-orange-500 shrink-0" /> {t('orders.pageTitle')}
            </h2>
            <p className="text-xs md:text-base text-slate-500 font-bengali mt-0.5 md:mt-1">{t('orders.pageSubtitle')}</p>
          </div>
          
          {canCreateInvoice && (
            <Button 
              onClick={handleOpenCreateModal}
              className="w-full md:w-auto justify-center bg-orange-600 hover:bg-orange-700 text-white font-bengali h-11 md:h-12 px-5 md:px-6 rounded-xl md:rounded-md font-bold shadow-md shadow-orange-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5 mr-2" />{t('orders.createOrderBtn')}
            </Button>
          )}
        </div>

        {/* Summary Widgets */}
        <div className="grid grid-cols-3 md:grid-cols-3 gap-2 md:gap-6">
          <Card className="border md:border-2 border-orange-100 bg-orange-50/50 shadow-xs md:shadow-sm rounded-2xl md:rounded-md">
            <CardContent className="p-2.5 md:p-6 flex flex-col md:flex-row items-start md:items-center gap-1.5 md:gap-4 min-w-0">
              <div className="w-7 h-7 md:w-12 md:h-12 rounded-lg md:rounded-md flex items-center justify-center bg-orange-600 text-white shadow-xs shrink-0">
                <Clock className="w-3.5 h-3.5 md:w-6 md:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] md:text-[11px] uppercase tracking-tight md:tracking-widest font-black text-slate-500 font-bengali line-clamp-1">{t('orders.statPending')}</p>
                <p className="text-[15px] md:text-2xl font-black font-bengali text-orange-700 mt-0.5">{t('orders.countTi', { count: formatDigits(pendingOrdersCount) })}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border md:border-2 border-emerald-100 bg-emerald-50/50 shadow-xs md:shadow-sm rounded-2xl md:rounded-md">
            <CardContent className="p-2.5 md:p-6 flex flex-col md:flex-row items-start md:items-center gap-1.5 md:gap-4 min-w-0">
              <div className="w-7 h-7 md:w-12 md:h-12 rounded-lg md:rounded-md flex items-center justify-center bg-emerald-600 text-white shadow-xs shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 md:w-6 md:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] md:text-[11px] uppercase tracking-tight md:tracking-widest font-black text-slate-500 font-bengali line-clamp-1">{t('orders.statInvoiced')}</p>
                <p className="text-[15px] md:text-2xl font-black font-bengali text-emerald-700 mt-0.5">{t('orders.countTi', { count: formatDigits(invoicedOrdersCount) })}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border md:border-2 border-slate-100 bg-white shadow-xs md:shadow-sm rounded-2xl md:rounded-md">
            <CardContent className="p-2.5 md:p-6 flex flex-col md:flex-row items-start md:items-center gap-1.5 md:gap-4 min-w-0">
              <div className="w-7 h-7 md:w-12 md:h-12 rounded-lg md:rounded-md flex items-center justify-center bg-slate-900 text-white shadow-xs shrink-0">
                <Receipt className="w-3.5 h-3.5 md:w-6 md:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] md:text-[11px] uppercase tracking-tight md:tracking-widest font-black text-slate-500 font-bengali line-clamp-1">{t('orders.statTotalOrders')}</p>
                <p className="text-[15px] md:text-2xl font-black font-bengali text-slate-900 mt-0.5">{t('orders.countTi', { count: formatDigits(orders.length) })}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* COMPACT & EFFICIENT FILTER CARD */}
        <Card className="border border-slate-200/80 shadow-xs rounded-2xl md:rounded-md bg-white p-3 md:p-4 font-bengali space-y-2.5 md:space-y-3">
          {/* Top Row: Search + Date Range + Status Quick Pills + More Filter Toggle */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 md:gap-3">
            
            {/* Unified Search Box (Order No, Customer Name, Phone) + Mobile Filter Trigger */}
            <div className="flex items-center gap-2 flex-1 min-w-0 lg:min-w-[240px]">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder={t('orders.searchPlaceholder')}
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
                    "h-10 px-3 rounded-xl border-slate-200 font-bold text-xs flex items-center gap-1.5",
                    (isFilterExpanded || startDate || endDate || minBill || maxBill)
                      ? "bg-orange-50 border-orange-200 text-orange-700"
                      : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <Filter className="w-3.5 h-3.5 text-orange-600" />
                  {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </Button>
                {(search || startDate || endDate || filterStatus !== 'all' || minBill || maxBill) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-10 px-2.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs"
                    title={t('orders.resetFiltersTitle')}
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
                placeholder={t('orders.dateFilterPlaceholder')}
                compact={false}
              />
            </div>

            {/* Quick Status Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {[
                { id: 'all', label: t('orders.filterAll') },
                { id: 'pending', label: t('orders.filterPending') },
                { id: 'completed', label: t('orders.filterCompleted') },
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setFilterStatus(p.id)}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full md:rounded-md text-xs font-bold transition-all border whitespace-nowrap",
                    filterStatus === p.id
                      ? "bg-orange-600 text-white border-orange-600 shadow-xs"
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
                <Filter className="w-3.5 h-3.5 text-orange-600" />
                <span>{t('orders.moreFilters')}</span>
                {isFilterExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </Button>

              {(search || startDate || endDate || filterStatus !== 'all' || minBill || maxBill) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-10 px-2.5 rounded-md text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center gap-1"
                  title={t('orders.resetFiltersTitle')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>

          {/* Secondary Collapsible Drawer: Bill Range + Mobile Date Range */}
          {isFilterExpanded && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 animate-in fade-in duration-200">
              <div className="md:hidden space-y-1">
                <Label className="text-[11px] font-bold text-slate-600">{t('orders.dateFilterPlaceholder')}</Label>
                <BengaliDateRangePicker
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  placeholder={t('orders.dateFilterPlaceholder')}
                  compact={false}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-slate-600">{t('orders.totalBillRangeLabel')}</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    placeholder={t('orders.minPlaceholder')}
                    value={minBill}
                    onChange={e => setMinBill(e.target.value)}
                    className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                  />
                  <span className="text-slate-300 text-xs">-</span>
                  <Input
                    placeholder={t('orders.maxPlaceholder')}
                    value={maxBill}
                    onChange={e => setMaxBill(e.target.value)}
                    className="rounded-md h-9 bg-slate-50/50 border-slate-200 text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Order History Table */}
        <Card className="border-0 md:border md:border-slate-100 shadow-none md:shadow-md rounded-none md:rounded-md bg-transparent md:bg-white overflow-visible md:overflow-hidden">
          <CardContent className="p-0">
            {/* Mobile App Card View */}
            <div className="md:hidden space-y-2.5 font-bengali">
              {loading ? (
                <div className="py-16 text-center text-slate-400 font-bold text-base bg-white rounded-2xl border border-slate-200/80">{t('orders.loading')}</div>
              ) : filtered.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-slate-400 bg-white rounded-2xl border border-slate-200/80">
                  <FileText className="w-10 h-10 mb-2 opacity-20" />
                  <p className="font-bold text-base">{t('orders.noOrdersFound')}</p>
                </div>
              ) : paginatedOrders.map(o => (
                <div
                  key={o.id}
                  onClick={() => setSelectedOrder(o)}
                  className={cn(
                    "rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden active:scale-[0.99] transition-all cursor-pointer border-l-4",
                    o.invoiced ? "border-l-emerald-500" : "border-l-amber-500"
                  )}
                >
                  <div className="p-3.5 pb-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md text-[11px]">
                          #{formatDigits(o.id.slice(0, 8).toUpperCase())}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400 truncate">{formatDate(o.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
                        <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-black",
                          o.invoiced
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        )}>
                          {o.invoiced ? t('orders.statusInvoicedCheck') : t('orders.statusPendingBadge')}
                        </span>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={(e) => toggleMenu(e, o.id)}
                          className="h-8 w-8 text-slate-500 hover:text-slate-900 rounded-lg"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-slate-900 text-[15px] truncate">{o.customerName}</p>
                      {o.siteName && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                            📍 {o.siteName}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500">{t('orders.itemsCount', { count: formatDigits(o.items?.length || 0) })}</span>
                    <p className="font-mono font-black text-slate-900 text-sm">
                      ৳{formatDigits((o.totalAmount || 0).toLocaleString('en-IN'))}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block">
            <Table>
              <TableHeader className="bg-slate-50 border-b border-slate-100">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black py-4 px-6 uppercase">{t('orders.colOrderNo')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black uppercase">{t('orders.colDate')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black uppercase">{t('orders.colCustomerName')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black text-center uppercase">{t('orders.colItems')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black text-right uppercase">{t('orders.colTotalBill')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black text-center uppercase">{t('orders.colInvoiceStatus')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] tracking-widest font-black text-right py-4 px-6 uppercase">{t('orders.colAction')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-20 text-slate-400 font-bengali font-bold text-lg">{t('orders.loading')}</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-20">
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <FileText className="w-12 h-12 mb-3 opacity-20" />
                        <p className="font-bengali font-bold text-lg">{t('orders.noOrdersFound')}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : paginatedOrders.map(o => (
                  <TableRow 
                    key={o.id} 
                    onClick={() => setSelectedOrder(o)} 
                    className="border-b border-slate-50 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <TableCell className="py-4 px-6">
                      <span className="font-mono font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md text-xs">#{formatDigits(o.id.slice(0, 8).toUpperCase())}</span>
                    </TableCell>
                    <TableCell className="font-bengali text-xs font-semibold text-slate-500">{formatDate(o.createdAt)}</TableCell>
                    <TableCell className="font-bengali font-black text-slate-800 text-sm">
                      <p>{o.customerName}</p>
                      {o.siteName && (
                        <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200" title={o.siteAddress || undefined}>
                          📍 {o.siteName}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-center font-bengali text-xs font-bold text-slate-600">{t('orders.itemsCount', { count: formatDigits(o.items?.length || 0) })}</TableCell>
                    <TableCell className="text-right font-bengali font-black text-slate-900 text-base">৳{formatDigits((o.totalAmount || 0).toLocaleString('en-IN'))}</TableCell>
                    <TableCell className="text-center">
                      <span className={cn("px-3 py-1 rounded-md text-[11px] font-black font-bengali uppercase tracking-wider inline-block",
                        o.invoiced 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      )}>
                        {o.invoiced ? t('orders.statusInvoicedCheck') : t('orders.statusPendingInvoice')}
                      </span>
                    </TableCell>
                    <TableCell className="text-right py-4 px-6" onClick={e => e.stopPropagation()}>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={(e) => toggleMenu(e, o.id)}
                        className="h-9 w-9 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </CardContent>

          {/* PAGINATION FOOTER NAVBAR */}
          {filtered.length > 0 && (
            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4 font-bengali text-xs font-semibold">
              <div className="text-slate-600 flex items-center gap-2">
                {isBn ? (
                  <span>
                    {t('orders.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(filtered.length)}</strong> {t('orders.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('orders.paginationShowingEnd')}
                  </span>
                ) : (
                  <span>
                    {t('orders.paginationShowingPrefix')} <strong className="text-slate-900 font-bold">{formatDigits(startIndex + 1)}</strong> - <strong className="text-slate-900 font-bold">{formatDigits(endIndex)}</strong> {t('orders.paginationShowingMid')} <strong className="text-slate-900 font-bold">{formatDigits(filtered.length)}</strong> {t('orders.paginationShowingEnd')}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <span>{t('orders.perPageLabel')}</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="h-8 rounded-md bg-white border border-slate-200 px-2 font-bold text-xs text-slate-800 outline-none cursor-pointer"
                  >
                    <option value={10}>{t('orders.perPageOption', { count: formatDigits(10) })}</option>
                    <option value={20}>{t('orders.perPageOption', { count: formatDigits(20) })}</option>
                    <option value={50}>{t('orders.perPageOption', { count: formatDigits(50) })}</option>
                    <option value={100}>{t('orders.perPageOption', { count: formatDigits(100) })}</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4 mr-0.5" /> {t('orders.prevPage')}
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
                                  ? "bg-orange-600 text-white border-orange-600 shadow-xs"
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
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="h-8 px-2.5 rounded-md text-xs font-bold bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-40"
                  >
                    {t('orders.nextPage')} <ChevronRight className="w-4 h-4 ml-0.5" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
      ) : (
        /* CREATE / EDIT SALES ORDER IN-PAGE VIEW (Direct Page View, Framed Container) */
        <div className="space-y-4 animate-in fade-in duration-300 font-bengali">
          <div className="w-full bg-slate-100 border-2 border-slate-300 shadow-xl rounded-md overflow-hidden flex flex-col min-h-[calc(100vh-100px)]">
            
            {/* FRAME TOP HEADER BAR */}
            <div className="bg-white border-b border-slate-300 px-6 py-3.5 flex items-center justify-between shadow-xs flex-shrink-0">
              <div className="flex items-center gap-3">
                <Button 
                  variant="ghost"
                  size="icon"
                  onClick={() => { setIsCreateOrderOpen(false); resetCreateForm(); }}
                  className="w-9 h-9 rounded-md bg-orange-100 hover:bg-orange-200 text-orange-700 font-bold shadow-xs flex-shrink-0 transition-colors"
                  title={t('orders.backToListTitle')}
                >
                  <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                  <span className="text-[10px] font-black tracking-widest text-orange-600 uppercase block">
                    {t('orders.formEyebrow')}
                  </span>
                  <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none">
                    {editingOrderId ? t('orders.editOrderTitle') : t('orders.newOrderTitle')}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="bg-orange-50 border border-orange-200 rounded-md px-3 py-1.5 flex items-center gap-2">
                  <span className="text-[11px] text-orange-800 font-bold">{t('orders.orderNoLabel')}</span>
                  <span className="text-xs font-mono font-black text-rose-600">#{formatDigits(autoOrderId || 'SO-2026-000156')}</span>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => { setIsCreateOrderOpen(false); resetCreateForm(); }}
                  className="h-9 w-9 rounded-md hover:bg-rose-50 hover:text-rose-600 text-slate-500 transition-colors"
                  title={t('orders.closeTitle')}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {/* MAIN FORM GRID INSIDE FRAME */}
            <form onSubmit={handleCreateOrderSubmit} className="p-4 md:p-6 w-full space-y-6 flex-1 overflow-y-auto">
              
              {/* MAIN TWO-COLUMN GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                {/* --- LEFT COLUMN (WIDE ~70%) --- */}
                <div className="lg:col-span-8 space-y-5">

                  {/* 1. TOP BAR FILTERS ROW */}
                  <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.orderDateLabel')}</Label>
                      <Input 
                        type="text"
                        value={orderDate} 
                        onChange={e => setOrderDate(e.target.value)} 
                        className="rounded-md h-10 border-slate-200 bg-white text-xs font-bold text-slate-800" 
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.deliveryDateLabel')}</Label>
                      <Input 
                        type="text"
                        value={deliveryDate} 
                        onChange={e => setDeliveryDate(e.target.value)} 
                        className="rounded-md h-10 border-slate-200 bg-white text-xs font-bold text-slate-800" 
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.orderStatusLabel')}</Label>
                      <Select value={orderStatus} onValueChange={(v: string | null) => setOrderStatus(v || 'পেন্ডিং')}>
                        <SelectTrigger className="rounded-md h-10 border-slate-200 bg-white text-xs font-bold">
                          <SelectValue>
                            {orderStatus === 'প্রসেসিং' ? t('orders.statusProcessingOpt') : orderStatus === 'সম্পন্ন' ? t('orders.statusCompletedOpt') : t('orders.statusPendingOpt')}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="font-bengali">
                          <SelectItem value="পেন্ডিং">
                            <span className="bg-orange-100 text-orange-700 text-xs font-bold px-2 py-0.5 rounded-md">{t('orders.statusPendingOpt')}</span>
                          </SelectItem>
                          <SelectItem value="প্রসেসিং">
                            <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-md">{t('orders.statusProcessingOpt')}</span>
                          </SelectItem>
                          <SelectItem value="সম্পন্ন">
                            <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-md">{t('orders.statusCompletedOpt')}</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.requiredDeliveryLabel')}</Label>
                      <Select value={requiredDelivery} onValueChange={(v: string | null) => setRequiredDelivery(v || 'না')}>
                        <SelectTrigger className="rounded-md h-10 border-slate-200 bg-white text-xs font-bold">
                          <SelectValue>
                            {requiredDelivery === 'হ্যাঁ' ? t('orders.optYes') : t('orders.optNo')}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="font-bengali">
                          <SelectItem value="না">{t('orders.optNo')}</SelectItem>
                          <SelectItem value="হ্যাঁ">{t('orders.optYes')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* 2. CUSTOMER SELECTION CARD */}
                  <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-600" /> {t('orders.selectCustomerTitle')}
                      </h2>
                      <Button 
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIsNewCustomer(!isNewCustomer);
                          if (isNewCustomer) setSelectedCustomer(null);
                        }}
                        className="rounded-md h-9 text-xs font-bold text-emerald-600 border-emerald-300 hover:bg-emerald-50"
                      >
                        {t('orders.newCustomerBtn')}
                      </Button>
                    </div>

                    {!isNewCustomer ? (
                      <CustomerSearchSelect
                        customers={customers}
                        selectedCustomer={selectedCustomer}
                        onSelectCustomer={(cust) => {
                          setSelectedCustomer(cust);
                          if (cust?.id) {
                            loadSitesForCustomer(cust.id);
                          } else {
                            setCustomerSites([]);
                          }
                          setSelectedSiteId('none');
                          setSiteName('');
                          setSiteAddress('');
                          setSiteContact('');
                        }}
                        onAddNewClick={() => {
                          setIsNewCustomer(true);
                          setSelectedCustomer(null);
                          setCustomerSites([]);
                          setSelectedSiteId('none');
                          setSiteName('');
                          setSiteAddress('');
                          setSiteContact('');
                        }}
                        placeholder={t('orders.searchCustomerPlaceholder')}
                      />
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input 
                          value={newCustomerData.name} 
                          onChange={e => setNewCustomerData(prev => ({ ...prev, name: e.target.value }))} 
                          placeholder={t('orders.customerNamePlaceholder')} 
                          className="rounded-md h-11 border-slate-200 text-xs bg-white" 
                        />
                        <Input 
                          value={newCustomerData.phone} 
                          onChange={e => {
                            const val = formatDigits(toEnglishDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 11));
                            setNewCustomerData(prev => ({ ...prev, phone: val }));
                          }}
                          placeholder={t('orders.phonePlaceholder')} 
                          className="rounded-md h-11 border-slate-200 text-xs bg-white font-bengali tracking-wide" 
                        />
                      </div>
                    )}

                    {/* Selected Customer Stats Row */}
                    <div className="p-3.5 bg-slate-50/70 border border-slate-200/70 rounded-md grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bengali">
                      <div>
                        <p className="text-slate-500 font-semibold text-[11px] flex items-center gap-1">
                          <PhoneCall className="w-3 h-3 text-slate-400" /> {t('orders.labelPhone')}
                        </p>
                        <p className="font-bold text-slate-900 mt-0.5">{selectedCustomer?.phone ? formatDigits(selectedCustomer.phone) : '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 font-semibold text-[11px] flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400" /> {t('orders.labelAddress')}
                        </p>
                        <p className="font-bold text-slate-900 mt-0.5">{selectedCustomer?.address || '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500 font-semibold text-[11px]">{t('orders.labelType')}</p>
                        {selectedCustomer ? (
                          <span className="inline-block bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-md mt-0.5">
                            {t('orders.regularCustomerBadge')}
                          </span>
                        ) : (
                          <p className="font-bold text-slate-400 mt-0.5">—</p>
                        )}
                      </div>
                      <div>
                        <p className="text-slate-500 font-semibold text-[11px]">{t('orders.labelDue')}</p>
                        <p className="font-black text-rose-600 mt-0.5">
                          {selectedCustomer ? `৳ ${formatDigits(((selectedCustomer as any)?.totalDue || 0).toLocaleString('en-IN'))}` : '—'}
                        </p>
                      </div>
                    </div>

                    {/* CUSTOMER SITE / DELIVERY PROJECT SELECTION */}
                    <div className="p-3.5 bg-sky-50/50 border border-sky-200/80 rounded-lg space-y-3 font-bengali">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <Label className="text-xs font-black text-sky-950 flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-sky-600" />
                          {t('orders.siteSectionTitle')}
                        </Label>
                        {isLoadingSites && (
                          <span className="text-[11px] text-sky-600 font-semibold animate-pulse">
                            {t('orders.loadingSites')}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold text-slate-600">{t('orders.siteSelectLabel')}</Label>
                          <Select 
                            value={selectedSiteId} 
                            onValueChange={handleSiteSelectionChange}
                          >
                            <SelectTrigger className="rounded-md h-10 bg-white border-sky-300 text-xs font-bold text-slate-800">
                              <SelectValue placeholder={t('orders.siteSelectPlaceholder')}>
                                {selectedSiteId === 'none'
                                  ? t('orders.siteGeneralOption')
                                  : selectedSiteId === 'new'
                                  ? t('orders.siteNewOption')
                                  : (() => {
                                      const s = customerSites.find(x => String(x.id) === selectedSiteId);
                                      return s ? `📍 ${s.name}${s.address ? ` (${s.address})` : ''}` : t('orders.siteSelectPlaceholder');
                                    })()}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="font-bengali text-xs font-bold">
                              <SelectItem value="none">
                                {t('orders.siteGeneralOption')}
                              </SelectItem>
                              {customerSites.map(site => (
                                <SelectItem key={String(site.id)} value={String(site.id)}>
                                  📍 {site.name} {site.address ? `(${site.address})` : ''}
                                </SelectItem>
                              ))}
                              <SelectItem value="new" className="text-emerald-700 font-black">
                                {t('orders.siteNewOption')}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {selectedSiteId !== 'none' && selectedSiteId !== 'new' && (
                          <div className="p-2.5 bg-white border border-sky-200 rounded-md text-xs space-y-1 self-end">
                            <div className="flex items-center gap-1 font-black text-sky-900">
                              <span>{t('orders.selectedSitePrefix', { name: siteName })}</span>
                            </div>
                            {siteAddress && (
                              <p className="text-slate-600 text-[11px]">{t('orders.siteAddressPrefix', { address: siteAddress })}</p>
                            )}
                            {siteContact && (
                              <p className="text-slate-600 text-[11px]">{t('orders.siteContactPrefix', { contact: siteContact })}</p>
                            )}
                          </div>
                        )}
                      </div>

                      {selectedSiteId === 'new' && (
                        <div className="p-3 bg-white border border-emerald-300 rounded-md space-y-3 mt-2">
                          <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 border-b border-emerald-100 pb-1.5">
                            <span>{t('orders.newSiteHeading')}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <Label className="text-[11px] font-bold text-slate-700">{t('orders.siteNameLabel')} <span className="text-rose-500">*</span></Label>
                              <Input 
                                placeholder={t('orders.siteNamePlaceholder')}
                                value={siteName}
                                onChange={e => setSiteName(e.target.value)}
                                className="rounded-md h-9 bg-slate-50 border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] font-bold text-slate-700">{t('orders.siteAddressLabel')}</Label>
                              <Input 
                                placeholder={t('orders.siteAddressPlaceholder')}
                                value={siteAddress}
                                onChange={e => setSiteAddress(e.target.value)}
                                className="rounded-md h-9 bg-slate-50 border-slate-300 text-xs font-bold"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] font-bold text-slate-700">{t('orders.siteContactLabel')}</Label>
                              <Input 
                                placeholder={t('orders.siteContactPlaceholder')}
                                value={siteContact}
                                onChange={e => setSiteContact(e.target.value)}
                                className="rounded-md h-9 bg-slate-50 border-slate-300 text-xs font-bold"
                              />
                            </div>
                          </div>

                          {selectedCustomer && (
                            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-emerald-800 pt-1">
                              <input 
                                type="checkbox"
                                checked={saveSiteForFuture}
                                onChange={e => setSaveSiteForFuture(e.target.checked)}
                                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>{t('orders.saveSiteForFutureLabel')}</span>
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. PRODUCT ADDING CARD */}
                  <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs space-y-4">
                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      <ShoppingCart className="w-4 h-4 text-emerald-600" /> {t('orders.addProductTitle')}
                    </h2>

                    {/* Unified Single-Field Product Selector (Search + Dropdown combined) */}
                    <div className="bg-slate-50/90 border border-slate-200/90 rounded-lg p-3 sm:p-4 space-y-3 font-bengali shadow-xs">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        {/* 1. Single Input Field (Dropdown + Search) */}
                        <div className="md:col-span-5 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>{t('orders.selectProductLabel')} <span className="text-rose-500">*</span></span>
                            {selectedOrderProduct && (
                              <div className="flex items-center gap-1.5">
                                {selectedOrderProduct.buyPrice !== undefined && selectedOrderProduct.buyPrice > 0 && (
                                  <span className="text-[11px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-300">
                                    {t('orders.buyPriceBadge', { price: formatDigits(selectedOrderProduct.buyPrice.toLocaleString('en-IN')) })}
                                  </span>
                                )}
                                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  {t('orders.stockBadge', { stock: formatDigits(selectedOrderProduct.stock ?? 0), unit: td(selectedOrderProduct.unit || 'পিস') })}
                                </span>
                              </div>
                            )}
                          </Label>
                          <ProductSearchSelect
                            products={products as any}
                            selectedProduct={selectedOrderProduct}
                            onSelectProduct={(prod) => {
                              setSelectedOrderProduct(prod);
                              if (prod) {
                                setSelectedProductId(prod.id);
                                setItemPrice(prod.sellPrice || 0);
                                setItemUnit(prod.unit || 'পিস');
                              } else {
                                setSelectedProductId('');
                                setItemPrice(0);
                                setItemUnit('পিস');
                              }
                            }}
                            placeholder={t('orders.searchProductPlaceholder')}
                            onlyInStock={true}
                          />
                        </div>

                        {/* 2. Quantity Input */}
                        <div className="md:col-span-2 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>{t('orders.qtyLabel')} <span className="text-rose-500">*</span></span>
                            <span className="text-[10px] text-slate-500 font-bold">({td(selectedOrderProduct?.unit || itemUnit || 'পিস')})</span>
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
                                handleAddCartItem();
                              }
                            }}
                            placeholder={t('orders.qtyPlaceholder')}
                            className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                          />
                        </div>

                        {/* 3. Sell Rate Input */}
                        <div className="md:col-span-2 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                            <span>{t('orders.rateLabel')}</span>
                            {selectedOrderProduct?.buyPrice !== undefined && selectedOrderProduct.buyPrice > 0 && (
                              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 font-mono" title={t('orders.buyPriceTooltip')}>
                                {t('orders.buyPriceShort', { price: formatDigits(selectedOrderProduct.buyPrice.toLocaleString('en-IN')) })}
                              </span>
                            )}
                          </Label>
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            value={itemPrice || ''}
                            onChange={(e) => setItemPrice(parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCartItem();
                              }
                            }}
                            placeholder={t('orders.ratePlaceholder')}
                            className="h-10 bg-white border-slate-300 font-bold text-center text-sm"
                          />
                        </div>

                        {/* 4. Subtotal Preview */}
                        <div className="md:col-span-1 space-y-1.5">
                          <Label className="text-xs font-bold text-slate-500">{t('orders.totalLabel')}</Label>
                          <div className="h-10 bg-slate-100 border border-slate-200 rounded-md flex flex-col items-center justify-center font-black text-slate-800 text-xs px-1 overflow-hidden leading-tight">
                            <span>৳{formatDigits(Math.round((itemQty * itemPrice) * 100) / 100 || 0)}</span>
                            {selectedOrderProduct?.buyPrice !== undefined && selectedOrderProduct.buyPrice > 0 && itemPrice > 0 && (
                              <span className={cn(
                                "text-[10px] font-mono font-bold",
                                (itemPrice - selectedOrderProduct.buyPrice) >= 0 ? "text-emerald-600" : "text-rose-600"
                              )}>
                                {(itemPrice - selectedOrderProduct.buyPrice) >= 0 ? '+' : ''}৳{formatDigits(Math.round(((itemPrice - selectedOrderProduct.buyPrice) * itemQty) * 100) / 100)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 5. Add to Cart Button */}
                        <div className="md:col-span-2">
                          <Button
                            type="button"
                            onClick={handleAddCartItem}
                            disabled={!selectedOrderProduct && !selectedProductId}
                            className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-md shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                          >
                            <Plus className="w-4 h-4" /> {t('orders.addToCartBtn')}
                          </Button>
                        </div>
                      </div>

                      {/* Over-stock Warning Indicator */}
                      {selectedOrderProduct && itemQty > (selectedOrderProduct.stock ?? 0) && (
                        <div className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-md flex items-center gap-1.5">
                          <span>{t('orders.overstockWarning', { stock: formatDigits(selectedOrderProduct.stock ?? 0), unit: td(selectedOrderProduct.unit || 'পিস'), qty: formatDigits(itemQty) })}</span>
                        </div>
                      )}
                    </div>

                    {/* 4. CART ITEMS TABLE */}
                    <div className="space-y-3 pt-2">
                      <h3 className="text-xs font-bold text-slate-800">{t('orders.orderItemsHeading')}</h3>
                      
                      {/* Mobile Order Cart Cards (md:hidden) */}
                      <div className="md:hidden space-y-2.5">
                        {cart.length > 0 ? (
                          cart.map((item, idx) => (
                            <div
                              key={item.id || idx}
                              className="p-3 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-900">
                                    {formatDigits(idx + 1)}. {item.name}
                                  </p>
                                  <span className="inline-block mt-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                    {t('orders.stockShortLabel', { stock: formatDigits((item as any).stock || 0), unit: td(item.unit || 'বস্তা') })}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCartItem(item.id)}
                                  className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-500 flex items-center justify-center shrink-0 transition-colors"
                                  title={t('orders.removeTitle')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                                <span className="text-[11px] font-bold text-slate-500">{t('orders.qtyWithUnit', { unit: td(item.unit || 'বস্তা') })}</span>
                                <CartItemQtyInput
                                  value={item.quantity}
                                  onChange={(val) => handleUpdateCartQty(item.id || idx, val, idx)}
                                />
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="border border-dashed border-slate-200 rounded-2xl py-8 px-4 text-center text-xs text-slate-400 font-semibold bg-white">
                            {t('orders.emptyCartMsg')}
                          </div>
                        )}
                      </div>

                      <div className="hidden md:block border border-slate-200/80 rounded-md overflow-x-auto bg-white">
                        <Table>
                          <TableHeader className="bg-slate-50 border-b border-slate-200">
                            <TableRow>
                              <TableHead className="w-10 text-center font-bold text-slate-700 text-[11px]">#</TableHead>
                              <TableHead className="font-bold text-slate-700 text-[11px]">{t('orders.cartColProduct')}</TableHead>
                              <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColUnit')}</TableHead>
                              <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColQty')}</TableHead>
                              <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColStock')}</TableHead>
                              <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColNote')}</TableHead>
                              <TableHead className="w-16 text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColAction')}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody className="text-xs font-bengali">
                            {cart.length > 0 ? (
                              cart.map((item, idx) => (
                                <TableRow key={item.id || idx} className="border-b border-slate-100">
                                  <TableCell className="text-center font-semibold text-slate-500">{formatDigits(idx + 1)}</TableCell>
                                  <TableCell className="font-bold text-slate-900">
                                    <span className="flex items-center gap-2">
                                      <span className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center text-slate-600 text-[10px]">
                                        📦
                                      </span>
                                      {item.name}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-center text-slate-600">{td(item.unit || 'বস্তা')}</TableCell>
                                  <TableCell className="text-center">
                                    <CartItemQtyInput
                                      value={item.quantity}
                                      onChange={(val) => handleUpdateCartQty(item.id || idx, val, idx)}
                                    />
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-md">
                                      {formatDigits((item as any).stock || 0)} {td(item.unit || 'বস্তা')}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-center text-slate-400">—</TableCell>
                                  <TableCell className="text-center">
                                    <button 
                                      type="button"
                                      onClick={() => handleRemoveCartItem(item.id)}
                                      className="w-7 h-7 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-500 flex items-center justify-center mx-auto transition-colors"
                                      title={t('orders.removeTitle')}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </TableCell>
                                </TableRow>
                              ))
                            ) : (
                              <TableRow>
                                <TableCell colSpan={7} className="text-center py-8 text-slate-400 font-semibold">
                                  {t('orders.emptyCartMsg')}
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>

                      {/* Notice Info Box */}
                      <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-md text-blue-800 text-xs flex items-center gap-2">
                        <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                        <span className="font-medium">{t('orders.cartRemoveInfo')}</span>
                      </div>
                    </div>
                  </div>

                  {/* 5. NOTES & ATTACHMENT CARD */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs space-y-2">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        {t('orders.orderNoteOptional')}
                      </Label>
                      <textarea 
                        value={orderNote}
                        onChange={e => setOrderNote(e.target.value)}
                        placeholder={t('orders.orderNotePlaceholder')} 
                        className="w-full h-24 p-3 rounded-md border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 font-bengali resize-none"
                      />
                    </div>

                    <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs space-y-2">
                      <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        {t('orders.attachmentOptional')}
                      </Label>
                      <div className="border-2 border-dashed border-slate-200 rounded-md h-24 flex flex-col items-center justify-center p-3 text-center bg-slate-50/50 hover:bg-slate-50 cursor-pointer transition-colors">
                        <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center mb-1">
                          <Paperclip className="w-4 h-4" />
                        </div>
                        <p className="text-xs font-bold text-slate-700">{t('orders.attachFileLabel')}</p>
                        <p className="text-[10px] text-slate-400">{t('orders.orDropHere')}</p>
                      </div>
                    </div>
                  </div>

                </div>

                {/* --- RIGHT SIDEBAR (~30% ORDER SUMMARY) --- */}
                <div className="lg:col-span-4 space-y-5">
                  <div className="bg-white p-5 rounded-md border border-slate-200/80 shadow-xs space-y-4 font-bengali">
                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                      {t('orders.orderSummaryTitle')}
                    </h2>

                    <div className="space-y-3 text-xs">
                      {/* Stat 1 */}
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-md flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center">
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 font-semibold">{t('orders.totalItemsLabel')}</p>
                          <p className="text-base font-black text-slate-900">{formatDigits(cart.length)}</p>
                        </div>
                      </div>

                      {/* Stat 2 */}
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-md flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center">
                          <ShoppingCart className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 font-semibold">{t('orders.totalQtyLabel')}</p>
                          <p className="text-base font-black text-slate-900">
                            {formatDigits(cart.reduce((a, i) => a + i.quantity, 0))}
                          </p>
                          {cart.length > 0 && (
                            <p className="text-[10px] text-slate-400 font-semibold">
                              ( {cart.map(i => `${formatDigits(i.quantity)} ${td(i.unit || '')}`).join(', ')} )
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Stat 3 */}
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-md flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center">
                          <Paperclip className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 font-semibold">{t('orders.totalWeightRodLabel')}</p>
                          <p className="text-base font-black text-slate-900">
                            {formatDigits(cart.filter(i => i.unit?.includes('কেজি') || i.name?.includes('রড')).reduce((a, i) => a + i.quantity, 0))} {td('কেজি')}
                          </p>
                        </div>
                      </div>

                      {/* Stat 4 */}
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-md flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 font-semibold">{t('orders.deliveryDateShort')}</p>
                          <p className="text-sm font-bold text-slate-900">{formatDigits(deliveryDate) || '—'}</p>
                        </div>
                      </div>

                      {/* Stat 5 */}
                      <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-md flex items-center gap-3">
                        <div className="w-9 h-9 rounded-md bg-emerald-100 text-emerald-600 flex items-center justify-center">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500 font-semibold">{t('orders.orderStatusShort')}</p>
                          <span className="inline-block bg-orange-100 text-orange-700 text-xs font-bold px-2.5 py-0.5 rounded-md mt-0.5">
                            {orderStatus === 'প্রসেসিং' ? t('orders.statusProcessingOpt') : orderStatus === 'সম্পন্ন' ? t('orders.statusCompletedOpt') : t('orders.statusPendingOpt')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Tip Card */}
                    <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-md text-amber-900 text-xs space-y-1">
                      <p className="font-bold flex items-center gap-1 text-amber-800">
                        {t('orders.pendingTipTitle')}
                      </p>
                      <p className="text-[11px] text-amber-700 font-medium leading-relaxed">
                        {t('orders.pendingTipDesc')}
                      </p>
                    </div>
                  </div>
                </div>

              </div>

              {/* STICKY BOTTOM ACTION BAR INSIDE FRAME */}
              <div className="sticky bottom-0 md:static z-30 bg-white/95 md:bg-white backdrop-blur-sm md:backdrop-blur-none border-t border-slate-200 md:border-slate-300 px-3.5 py-3 sm:px-6 sm:py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.12)] md:shadow-sm font-bengali flex-shrink-0 mt-4 sm:mt-6">
                <div className="hidden sm:flex items-center gap-2 text-slate-500 text-xs font-semibold">
                  <Lightbulb className="w-4 h-4 text-orange-600 flex-shrink-0" />
                  <span>{t('orders.footerCheckTip')}</span>
                </div>
                <div className="sm:hidden flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                  <span className="font-bold text-slate-500">{t('orders.totalItemsLabel')}</span>
                  <span className="font-black text-sm text-orange-700">{t('orders.countTi', { count: formatDigits(cart.length) })}</span>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
                  <Button 
                    type="button"
                    variant="outline" 
                    onClick={() => { setIsCreateOrderOpen(false); resetCreateForm(); }}
                    className="flex-1 sm:flex-initial rounded-xl sm:rounded-md h-11 px-4 sm:px-5 font-bold text-slate-600 border-slate-300 hover:bg-slate-50"
                  >
                    {t('orders.cancelBtn')}
                  </Button>
                  <Button 
                    type="submit" 
                    className="flex-[2] sm:flex-initial rounded-xl sm:rounded-md h-11 px-5 sm:px-6 font-black text-white bg-orange-600 hover:bg-orange-700 shadow-md shadow-orange-600/20 active:scale-95 transition-all"
                  >
                    {t('orders.completeOrderBtn')}
                  </Button>
                </div>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* DEDICATED SINGLE-ORDER INVOICING MODAL */}
      <Dialog open={isInvoiceModalOpen} onOpenChange={setIsInvoiceModalOpen}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[90vh] overflow-y-auto rounded-[2rem] p-0 border-none shadow-2xl">
          <div className="bg-gradient-to-br from-emerald-900 to-slate-900 p-6 text-white">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <div>
                  <DialogTitle className="font-bengali text-xl font-black flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-emerald-400" /> {t('orders.invoiceModalTitle')}
                  </DialogTitle>
                  <p className="text-slate-300 font-mono text-xs mt-1">{t('orders.orderPrefixId', { id: orderToInvoice?.id.toUpperCase() || '' })}</p>
                </div>
                <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center border border-emerald-500/30">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                </div>
              </div>
            </DialogHeader>
          </div>

          {orderToInvoice && (
            <div className="p-6 space-y-5 bg-white font-bengali max-h-[75vh] overflow-y-auto">
              <div className="p-4 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('orders.customerNameColon')}</span>
                  <span className="font-bold text-slate-900">{orderToInvoice.customerName}</span>
                </div>
                {orderToInvoice.customerPhone && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">{t('orders.phoneNumberColon')}</span>
                    <span className="font-semibold text-slate-700">{formatDigits(orderToInvoice.customerPhone)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-emerald-200/60 pt-2 text-base">
                  <span className="font-bold text-slate-800">{t('orders.grandTotalInvoiceColon')}</span>
                  <span className="font-black text-emerald-700 text-lg">৳ {formatDigits((orderToInvoice.totalAmount || 0).toLocaleString('en-IN'))}</span>
                </div>
              </div>

              {/* ITEMS IN THIS ORDER ONLY */}
              <div className="md:hidden space-y-2 text-xs font-bengali">
                {orderToInvoice.items?.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                    <p className="font-black text-slate-900 text-sm">{item.name}</p>
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                      <span className="text-slate-600 font-semibold">
                        {formatDigits(item.quantity)} {td(item.unit)} × ৳{formatDigits((item.price || 0).toLocaleString('en-IN'))}
                      </span>
                      <span className="font-mono font-black text-slate-900">
                        ৳{formatDigits(((item.price - (item.discount || 0)) * item.quantity).toLocaleString('en-IN'))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block border border-slate-200 rounded-2xl overflow-hidden text-xs">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 border-b border-slate-200">
                      <th className="p-2.5 text-left font-bold text-slate-700">{t('orders.invColProduct')}</th>
                      <th className="p-2.5 text-center font-bold text-slate-700">{t('orders.invColQty')}</th>
                      <th className="p-2.5 text-right font-bold text-slate-700">{t('orders.invColUnitPrice')}</th>
                      <th className="p-2.5 text-right font-bold text-slate-700">{t('orders.invColTotal')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderToInvoice.items?.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold text-slate-800">{item.name}</td>
                        <td className="p-2.5 text-center text-slate-600 font-medium">{formatDigits(item.quantity)} {td(item.unit)}</td>
                        <td className="p-2.5 text-right text-slate-600">৳{formatDigits((item.price || 0).toLocaleString('en-IN'))}</td>
                        <td className="p-2.5 text-right font-bold text-slate-900">৳{formatDigits(((item.price - (item.discount || 0)) * item.quantity).toLocaleString('en-IN'))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* PAYMENT INPUTS */}
              <div className="space-y-4 pt-1 font-bengali">
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-widest font-black text-slate-600">{t('orders.paymentMethodLabel')}</Label>
                  <Select value={invoiceMethod} onValueChange={(val: string | null) => setInvoiceMethod(val || 'Cash')}>
                    <SelectTrigger className="rounded-xl h-11 bg-white font-bold">
                      <SelectValue>
                        {invoiceMethod === 'Cash' ? t('orders.methodCash') : invoiceMethod === 'Bank' ? t('orders.methodBank') : invoiceMethod === 'BankToBank' ? t('orders.methodBankToBank') : t('orders.methodCheque')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="font-bengali font-bold">
                      <SelectItem value="Cash">{t('orders.methodCash')}</SelectItem>
                      <SelectItem value="Bank">{t('orders.methodBank')}</SelectItem>
                      <SelectItem value="BankToBank">{t('orders.methodBankToBank')}</SelectItem>
                      <SelectItem value="Cheque">{t('orders.methodCheque')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-widest font-black text-slate-600">{t('orders.receivedAmountLabel')}</Label>
                  <Input 
                    type="number"
                    min="0"
                    value={invoicePaid}
                    onChange={e => setInvoicePaid(parseFloat(e.target.value) || 0)}
                    className="h-12 rounded-xl text-center text-xl font-black text-emerald-600 bg-emerald-50/50"
                  />
                </div>

                {/* BANK TRANSFER (SAVED ACCOUNT SELECTOR) */}
                {invoiceMethod === 'Bank' && (
                  <div className="p-3.5 bg-blue-50/60 border border-blue-100 rounded-xl space-y-3 font-bengali animate-in fade-in-0">
                    <p className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                      {t('orders.savedShopBankHeading')}
                    </p>
                    <div className="space-y-1 text-xs">
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.receiverShopBankLabel')}</Label>
                      <Select value={selectedShopBank} onValueChange={(val: string | null) => setSelectedShopBank(val || '')}>
                        <SelectTrigger className="h-9 rounded-lg bg-white text-xs font-bold border-slate-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="font-bengali text-xs font-bold">
                          {savedBanks.length > 0 ? (
                            savedBanks.map(b => (
                              <SelectItem key={b.id} value={`${b.name} (${b.accNo})`}>
                                {b.name} - {b.accNo}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="none" disabled>
                              {t('orders.noBanksAdded')}
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-[11px] font-bold text-slate-600">{t('orders.txnRefOptionalLabel')}</Label>
                      <Input 
                        placeholder="Txn ID / Ref No" 
                        value={transactionRef} 
                        onChange={e => setTransactionRef(e.target.value)}
                        className="h-9 rounded-lg bg-white mt-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}

                {/* BANK TO BANK TRANSFER (RECEIVER SAVED SELECTOR + SENDER CUSTOMER INPUTS) */}
                {invoiceMethod === 'BankToBank' && (
                  <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl space-y-3 font-bengali animate-in fade-in-0">
                    <p className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      {t('orders.b2bDetailsHeading')}
                    </p>
                    
                    {/* RECEIVER (SHOP) ACCOUNT */}
                    <div className="space-y-1 text-xs">
                      <Label className="text-[11px] font-bold text-indigo-950 block">
                        {t('orders.b2bReceiverLabel')}
                      </Label>
                      <Select value={selectedShopBank} onValueChange={(val: string | null) => setSelectedShopBank(val || '')}>
                        <SelectTrigger className="h-9 rounded-lg bg-white text-xs font-bold border-indigo-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="font-bengali text-xs font-bold">
                          {savedBanks.length > 0 ? (
                            savedBanks.map(b => (
                              <SelectItem key={b.id} value={`${b.name} (${b.accNo})`}>
                                {b.name} - {b.accNo}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="none" disabled>
                              {t('orders.noBanksAdded')}
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* SENDER (CUSTOMER) BANK INPUTS */}
                    <div className="space-y-2 pt-2 border-t border-indigo-100">
                      <Label className="text-[11px] font-bold text-slate-700 block">
                        {t('orders.b2bSenderLabel')}
                      </Label>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <Label className="text-[10px] font-bold text-slate-600">{t('orders.senderBankNameLabel')}</Label>
                          <Input 
                            placeholder={t('orders.senderBankNamePlaceholder')} 
                            value={senderBankName} 
                            onChange={e => setSenderBankName(e.target.value)}
                            className="h-9 rounded-lg bg-white mt-0.5 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] font-bold text-slate-600">{t('orders.senderAccountLabel')}</Label>
                          <Input 
                            placeholder="A/C No or Name" 
                            value={senderAccountNo} 
                            onChange={e => setSenderAccountNo(e.target.value)}
                            className="h-9 rounded-lg bg-white mt-0.5 text-xs font-mono"
                          />
                        </div>
                        <div className="col-span-2">
                          <Label className="text-[10px] font-bold text-slate-600">{t('orders.txnRefLabel')}</Label>
                          <Input 
                            placeholder="Txn ID / Ref No" 
                            value={senderTxnRef} 
                            onChange={e => setSenderTxnRef(e.target.value)}
                            className="h-9 rounded-lg bg-white mt-0.5 text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* CHEQUE SPECIFIC FIELDS */}
                {invoiceMethod === 'Cheque' && (
                  <div className="p-3.5 bg-purple-50/60 border border-purple-100 rounded-xl space-y-3 font-bengali animate-in fade-in-0">
                    <p className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                      {t('orders.chequeDetailsHeading')}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <Label className="text-[11px] font-bold text-slate-600">{t('orders.bankNameLabel')}</Label>
                        <Input 
                          placeholder={t('orders.bankNameLabel')} 
                          value={bankName} 
                          onChange={e => setBankName(e.target.value)}
                          className="h-9 rounded-lg bg-white mt-1 text-xs"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] font-bold text-slate-600">{t('orders.chequeNoLabel')}</Label>
                        <Input 
                          placeholder={t('orders.chequeNoPlaceholder')} 
                          value={chequeNo} 
                          onChange={e => setChequeNo(e.target.value)}
                          className="h-9 rounded-lg bg-white mt-1 text-xs font-mono"
                        />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-[11px] font-bold text-slate-600">{t('orders.chequeDateLabel')}</Label>
                        <BengaliDatePicker
                          value={chequeDate}
                          onChange={val => setChequeDate(val)}
                          placeholder={t('orders.selectDatePlaceholder')}
                          className="w-full mt-1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {orderToInvoice.totalAmount - invoicePaid > 0 ? (
                  <p className="text-xs text-rose-600 font-bold text-center">{t('orders.willAddToDueMsg', { amount: formatDigits((orderToInvoice.totalAmount - invoicePaid).toLocaleString('en-IN')) })}</p>
                ) : (
                  <p className="text-xs text-emerald-600 font-bold text-center">{t('orders.paidNoDueMsg')}</p>
                )}
              </div>

              <DialogFooter className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsInvoiceModalOpen(false)} 
                  className="rounded-xl h-12 font-bold text-slate-600 border-slate-200"
                >
                  {t('orders.cancelShort')}
                </Button>
                <Button 
                  type="button" 
                  onClick={handleConfirmSingleOrderInvoice} 
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-12 font-black shadow-lg shadow-emerald-600/20 active:scale-95 transition-all text-base"
                >
                  {t('orders.completeInvoiceBtn')}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 1:1 REPLICA ERP ORDER DETAIL VIEW OVERLAY */}
      {selectedOrder && (
        <div className="fixed inset-0 sm:left-[72px] z-[60] bg-[#f8fafc] overflow-y-auto font-bengali p-4 sm:p-8 erp-overlay-enter">
          <div className="max-w-7xl mx-auto space-y-6 pb-16">
            
            {/* TOP HEADER BAR */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedOrder(null)} 
                  className="rounded-xl h-9 px-3.5 text-xs font-bold text-slate-700 bg-white border-slate-300 hover:bg-slate-100 shadow-2xs mb-3 flex items-center gap-1.5"
                >
                  {t('orders.backBtnFull')}
                </Button>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">{t('orders.detailTitle')}</h1>
                  <span className="bg-orange-50 text-orange-600 font-mono text-sm font-black px-3 py-1 rounded-lg border border-orange-200">
                    {(selectedOrder as any).orderId || selectedOrder.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full">
                    {selectedOrder.invoiced ? t('orders.statInvoiced') : t('orders.pendingApprovalBadge')}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-semibold mt-1">
                  {t('orders.orderCreatedAt', { date: formatDate(selectedOrder.createdAt) })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => setSelectedOrder(null)} 
                  className="rounded-xl h-10 text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-100"
                >
                  {t('orders.backBtnShort')}
                </Button>

                <Button 
                  variant="outline" 
                  onClick={() => {
                    const orderToEdit = selectedOrder;
                    setSelectedOrder(null);
                    handleEditOrder(orderToEdit);
                  }}
                  className="rounded-xl h-10 text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  <Pencil className="w-3.5 h-3.5 mr-1" /> {t('orders.editBtn')}
                </Button>

                <Button 
                  onClick={() => {
                    router.push(`/invoices?fromOrder=${selectedOrder.id}`);
                  }}
                  className="rounded-xl h-10 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                >
                  <FileText className="w-3.5 h-3.5 mr-1" /> {t('orders.createInvoiceBtn')}
                </Button>

                <Button 
                  onClick={() => handleDeleteOrder(selectedOrder.id)}
                  className="rounded-xl h-10 text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                >
                  <X className="w-3.5 h-3.5 mr-1" /> {t('orders.cancelOrderBtn')}
                </Button>
              </div>
            </div>

            {/* PROGRESS STEPPER BAR */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs overflow-x-auto custom-scrollbar">
              <div className="grid grid-cols-5 gap-2 relative text-center min-w-[500px]">
                <div className="flex flex-col items-center space-y-2 z-10">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 border-2 border-emerald-500 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">{t('orders.stepOrderCreated')}</p>
                    <p className="text-[10px] text-slate-400 font-semibold">{formatDate(selectedOrder.createdAt)}</p>
                  </div>
                </div>

                <div className="flex flex-col items-center space-y-2 z-10">
                  <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 border-2 border-amber-400 flex items-center justify-center font-bold">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">{t('orders.stepApprovalPending')}</p>
                    <p className="text-[10px] text-amber-600 font-bold">{td((selectedOrder as any).status || 'পেন্ডিং')}</p>
                  </div>
                </div>

                <div className="flex flex-col items-center space-y-2 z-10">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center font-bold border-2", selectedOrder.invoiced ? "bg-emerald-100 text-emerald-600 border-emerald-500" : "bg-slate-100 text-slate-400 border-slate-200")}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">{t('orders.stepInvoiceCreated')}</p>
                    <p className="text-[10px] text-slate-400 font-semibold">{selectedOrder.invoiced ? t('orders.stepCompletedCheck') : t('orders.statusPendingBadge')}</p>
                  </div>
                </div>

                <div className="flex flex-col items-center space-y-2 z-10">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 border-2 border-slate-200 flex items-center justify-center font-bold">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400">{t('orders.stepDelivery')}</p>
                    <p className="text-[10px] text-slate-400 font-semibold">—</p>
                  </div>
                </div>

                <div className="flex flex-col items-center space-y-2 z-10">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 border-2 border-slate-200 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-5 h-5 text-slate-300" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400">{t('orders.stepDone')}</p>
                    <p className="text-[10px] text-slate-400 font-semibold">—</p>
                  </div>
                </div>

                <div className="absolute top-5 left-12 right-12 h-0.5 border-t-2 border-dashed border-slate-200 z-0" />
              </div>
            </div>

            {/* MAIN CONTENT GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

              {/* LEFT COLUMN */}
              <div className="lg:col-span-8 space-y-6">

                {/* Customer & Order Info Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  
                  {/* Customer Info */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 font-bengali">
                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                      <User className="w-4 h-4 text-blue-600" /> {t('orders.customerInfoTitle')}
                    </h2>

                    <div className="space-y-3 text-xs">
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase">{t('orders.customerNameLabel')}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-base font-black text-slate-900">{selectedOrder.customerName || t('orders.generalBuyer')}</p>
                          <span className="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5 rounded-full">{t('orders.regularCustomerBadge')}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                            <PhoneCall className="w-3 h-3 text-slate-400" /> {t('orders.labelPhone')}
                          </p>
                          <p className="font-bold text-slate-800 mt-0.5">{selectedOrder.customerPhone ? formatDigits(selectedOrder.customerPhone) : '—'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400" /> {t('orders.labelAddress')}
                          </p>
                          <p className="font-bold text-slate-800 mt-0.5">{selectedOrder.customerAddress || '—'}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                        <div>
                          <p className="text-[10px] text-slate-400 font-semibold">{t('orders.dueBalanceLabel')}</p>
                          <p className="text-sm font-black text-rose-600 mt-0.5">
                            ৳ {formatDigits((((customers.find(c => c.id === selectedOrder.customerId) as any)?.totalDue || 0)).toLocaleString('en-IN'))}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400 font-semibold">{t('orders.totalBillLabel')}</p>
                          <p className="text-sm font-black text-emerald-600 mt-0.5">
                            ৳ {formatDigits((selectedOrder.totalAmount || 0).toLocaleString('en-IN'))}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div>
                          <p className="text-slate-400">{t('orders.createdTimeLabel')}</p>
                          <p className="font-bold text-slate-700 mt-0.5">{formatDate(selectedOrder.createdAt)}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">{t('orders.colInvoiceStatus')}</p>
                          <p className="font-bold text-emerald-600 mt-0.5">{selectedOrder.invoiced ? t('orders.statusInvoicedCheck') : t('orders.statusPendingBadge')}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Order Info */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 font-bengali">
                    <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                      <FileText className="w-4 h-4 text-blue-600" /> {t('orders.orderInfoTitle')}
                    </h2>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.orderIdLabel')}</p>
                        <p className="font-mono font-black text-slate-900 mt-0.5">
                          {formatDigits(((selectedOrder as any).orderId || selectedOrder.id.slice(0, 8)).toUpperCase())}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.orderDateShort')}</p>
                        <p className="font-bold text-slate-900 mt-0.5">{(selectedOrder as any).orderDate || formatDate(selectedOrder.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.deliveryDateShort')}</p>
                        <p className="font-bold text-slate-900 mt-0.5">{(selectedOrder as any).deliveryDate ? formatDigits((selectedOrder as any).deliveryDate) : '—'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.orderStatusShort')}</p>
                        <span className="inline-block bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5">
                          {(selectedOrder as any).status ? td((selectedOrder as any).status) : (selectedOrder.invoiced ? t('orders.statInvoiced') : t('orders.statusPendingOpt'))}
                        </span>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.totalItemsLabel')}</p>
                        <p className="font-bold text-slate-900 mt-0.5">{t('orders.countTi', { count: formatDigits(selectedOrder.items?.length || 0) })}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold">{t('orders.grandTotalBillLabel')}</p>
                        <p className="font-black text-emerald-600 mt-0.5">৳ {formatDigits((selectedOrder.totalAmount || 0).toLocaleString('en-IN'))}</p>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Ordered Items Table */}
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 sm:space-y-4 font-bengali">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    {t('orders.orderedItemsTitle')}
                  </h2>

                  {/* Mobile Ordered Items Cards */}
                  <div className="md:hidden space-y-2">
                    {selectedOrder.items?.map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                        <div className="p-3 flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-xs shrink-0">
                            {item.unit === 'কেজি' ? '🥢' : '🛢️'}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="font-black text-slate-900 text-sm truncate">{item.name}</p>
                            <p className="text-[11px] font-semibold text-slate-500">
                              {formatDigits(item.quantity)} {td(item.unit || 'বস্তা')} × ৳ {formatDigits((item.price || 0).toLocaleString('en-IN'))}
                            </p>
                          </div>
                          <span className="font-mono font-black text-slate-900 text-sm shrink-0">
                            ৳ {formatDigits(((item.price || 0) * item.quantity).toLocaleString('en-IN'))}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="hidden md:block border border-slate-200/80 rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader className="bg-slate-50 border-b border-slate-200">
                        <TableRow>
                          <TableHead className="w-10 text-center font-bold text-slate-700 text-[11px]">#</TableHead>
                          <TableHead className="font-bold text-slate-700 text-[11px]">{t('orders.cartColProduct')}</TableHead>
                          <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColUnit')}</TableHead>
                          <TableHead className="text-center font-bold text-slate-700 text-[11px]">{t('orders.cartColQty')}</TableHead>
                          <TableHead className="text-right font-bold text-slate-700 text-[11px]">{t('orders.detailColUnitPrice')}</TableHead>
                          <TableHead className="text-right font-bold text-slate-700 text-[11px]">{t('orders.detailColTotalPrice')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="text-xs">
                        {selectedOrder.items?.map((item, idx) => (
                          <TableRow key={idx} className="border-b border-slate-100">
                            <TableCell className="text-center font-semibold text-slate-500">{formatDigits(idx + 1)}</TableCell>
                            <TableCell className="font-bold text-slate-900">
                              <span className="flex items-center gap-2">
                                <span className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center text-slate-600 text-[10px]">
                                  {item.unit === 'কেজি' ? '🥢' : '🛢️'}
                                </span>
                                {item.name}
                              </span>
                            </TableCell>
                            <TableCell className="text-center text-slate-600">{td(item.unit || 'বস্তা')}</TableCell>
                            <TableCell className="text-center font-bold text-slate-900">{formatDigits(item.quantity)}</TableCell>
                            <TableCell className="text-right font-semibold text-slate-700">৳ {formatDigits((item.price || 0).toLocaleString('en-IN'))}</TableCell>
                            <TableCell className="text-right font-black text-slate-900">৳ {formatDigits(((item.price || 0) * item.quantity).toLocaleString('en-IN'))}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-xs font-bengali">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Package className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 font-semibold">{t('orders.totalItemsLabel')}</p>
                        <p className="text-base font-black text-slate-900">{formatDigits(selectedOrder.items?.length || 0)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 font-semibold">{t('orders.totalCementLabel')}</p>
                        <p className="text-base font-black text-slate-900">
                          {formatDigits(selectedOrder.items?.filter(i => i.unit?.includes('বস্তা') || i.name?.includes('সিমেন্ট')).reduce((a, b) => a + b.quantity, 0))} {td('বস্তা')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Paperclip className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 font-semibold">{t('orders.totalRodLabel')}</p>
                        <p className="text-base font-black text-slate-900">
                          {formatDigits(selectedOrder.items?.filter(i => i.unit?.includes('কেজি') || i.name?.includes('রড')).reduce((a, b) => a + b.quantity, 0))} {td('কেজি')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Note & Attachment */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 font-bengali">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    {t('orders.orderNoteHeading')}
                  </h3>
                  <p className="text-xs font-semibold text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                    {selectedOrder.note || t('orders.noNoteProvided')}
                  </p>
                </div>

              </div>

              {/* RIGHT SIDEBAR COLUMN */}
              <div className="lg:col-span-4 space-y-6">

                {/* Quick Actions */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 font-bengali">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    {t('orders.quickActionsTitle')}
                  </h2>

                  <div className="space-y-2">
                    {!selectedOrder.invoiced && (
                      <Button 
                        onClick={() => router.push(`/invoices?fromOrder=${selectedOrder.id}`)}
                        className="w-full justify-start bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs h-10 rounded-xl border border-emerald-200/80"
                      >
                        {t('orders.approveCreateInvoiceBtn')}
                      </Button>
                    )}
                    <Button 
                      onClick={() => setIsPrintMemoOpen(true)}
                      className="w-full justify-start bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold text-xs h-10 rounded-xl border border-purple-200/80"
                    >
                      {t('orders.printCashMemoBtn')}
                    </Button>
                    <Button 
                      onClick={() => {
                        const orderToEdit = selectedOrder;
                        setSelectedOrder(null);
                        handleEditOrder(orderToEdit);
                      }}
                      className="w-full justify-start bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-bold text-xs h-10 rounded-xl border border-cyan-200/80"
                    >
                      {t('orders.editOrderBtn')}
                    </Button>
                    <Button 
                      onClick={() => handleDeleteOrder(selectedOrder.id)}
                      className="w-full justify-start bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-xs h-10 rounded-xl border border-rose-200/80"
                    >
                      {t('orders.cancelOrderActionBtn')}
                    </Button>
                  </div>
                </div>

                {/* Summary Stats */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 font-bengali">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                    {t('orders.orderSummaryOverviewTitle')}
                  </h2>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">{t('orders.totalItemsLabel')}</span>
                      <span className="font-bold text-slate-900">{formatDigits(selectedOrder.items?.length || 0)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">{t('orders.totalQtyItemsLabel')}</span>
                      <span className="font-bold text-slate-900">{formatDigits(selectedOrder.items?.reduce((a, b) => a + b.quantity, 0) || 0)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">{t('orders.totalCementBagsLabel')}</span>
                      <span className="font-bold text-slate-900">
                        {formatDigits(selectedOrder.items?.filter(i => i.unit?.includes('বস্তা') || i.name?.includes('সিমেন্ট')).reduce((a, b) => a + b.quantity, 0))} {td('বস্তা')}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">{t('orders.totalRodKgLabel')}</span>
                      <span className="font-bold text-slate-900">
                        {formatDigits(selectedOrder.items?.filter(i => i.unit?.includes('কেজি') || i.name?.includes('রড')).reduce((a, b) => a + b.quantity, 0))} {td('কেজি')}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">{t('orders.colInvoiceStatus')}</span>
                      <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", selectedOrder.invoiced ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>
                        {selectedOrder.invoiced ? t('orders.statInvoiced') : t('orders.statusPendingBadge')}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">{t('orders.grandTotalBillLabel')}</span>
                      <span className="font-black text-emerald-600">৳ {formatDigits((selectedOrder.totalAmount || 0).toLocaleString('en-IN'))}</span>
                    </div>
                  </div>
                </div>

                {/* Timeline Card */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3 font-bengali">
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                    {t('orders.timelineTitle')}
                  </h2>

                  <div className="space-y-4 text-xs pl-2 relative border-l-2 border-slate-100 ml-2">
                    <div className="relative pl-4">
                      <div className="absolute -left-[21px] top-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white" />
                      <p className="font-bold text-slate-900">{t('orders.timelineCreated')}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{formatDate(selectedOrder.createdAt)}</p>
                    </div>

                    <div className="relative pl-4">
                      <div className="absolute -left-[21px] top-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white" />
                      <p className="font-bold text-slate-900">{t('orders.timelineItemsAdded', { count: formatDigits(selectedOrder.items?.length || 0) })}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{formatDate(selectedOrder.createdAt)}</p>
                    </div>

                    <div className="relative pl-4">
                      <div className={cn("absolute -left-[21px] top-0.5 w-3.5 h-3.5 rounded-full border-2 border-white", selectedOrder.invoiced ? "bg-emerald-500" : "bg-amber-500")} />
                      <p className="font-bold text-slate-900">{selectedOrder.invoiced ? t('orders.timelineInvoiced') : t('orders.timelinePendingApproval')}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{selectedOrder.invoiced ? t('orders.stepCompletedCheck') : t('orders.statusPendingBadge')}</p>
                    </div>
                  </div>
                </div>

              </div>

            </div>

          </div>
        </div>
      )}

      {/* PRINT MEMO MODAL */}
      <Dialog open={isPrintMemoOpen} onOpenChange={setIsPrintMemoOpen}>
        <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[92vh] overflow-y-auto rounded-[2rem] p-0 border-none shadow-2xl custom-scrollbar font-bengali">
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-4 sm:p-6 text-white flex flex-wrap justify-between items-center gap-2 print:hidden">
            <DialogHeader>
              <DialogTitle className="text-base sm:text-xl font-black flex items-center gap-2">
                <Receipt className="w-5 h-5 text-orange-500" /> {t('orders.printModalTitle')}
              </DialogTitle>
              <p className="text-slate-400 font-mono text-xs mt-0.5">{t('orders.orderPrefixId', { id: selectedOrder?.id?.toUpperCase() || '' })}</p>
            </DialogHeader>
            <div className="flex gap-2">
              <Button 
                onClick={() => printElement('printable-memo-wrapper')}
                className="bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl px-4 h-10 shadow-md"
              >
                <Printer className="w-4 h-4 mr-2" /> {t('orders.printMemoBtn')}
              </Button>
            </div>
          </div>

          {selectedOrder && (
            <div className="p-3 sm:p-6 bg-slate-100 max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div id="printable-memo-wrapper" className="bg-white p-2 rounded-xl shadow-sm">
                <InvoiceMemo invoice={selectedOrder as any} />
              </div>
            </div>
          )}
          <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex justify-between items-center gap-2 print:hidden">
            <div className="text-xs text-slate-500 font-bold truncate">
              {t('orders.printModalFooterNote')}
            </div>
            <Button variant="outline" onClick={() => setIsPrintMemoOpen(false)} className="rounded-xl font-bold text-slate-600 border-slate-200 shrink-0">
              {t('orders.closeBtn')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* 3-DOT FLOATING PORTAL MENU */}
      {openMenuId && menuPos && typeof document !== 'undefined' && createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => { setOpenMenuId(null); setMenuPos(null); }} />
          <div
            style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
            className="fixed z-[9999] w-44 bg-white rounded-2xl shadow-xl border border-slate-100 p-1.5 font-bengali animate-in fade-in-0 zoom-in-95"
            onClick={e => e.stopPropagation()}
          >
            {(() => {
              const targetOrder = orders.find(o => o.id === openMenuId);
              if (!targetOrder) return null;
              return (
                <div className="space-y-0.5">
                  {canEditInvoice && (
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        setMenuPos(null);
                        handleEditOrder(targetOrder);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-600 rounded-xl transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> {t('orders.editBtn')}
                    </button>
                  )}

                  {!targetOrder.invoiced && canCreateInvoice && (
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        setMenuPos(null);
                        router.push(`/invoices?fromOrder=${targetOrder.id}`);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" /> {t('orders.createInvoiceBtn')}
                    </button>
                  )}

                  {canDeleteInvoice && (
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        setMenuPos(null);
                        handleDeleteOrder(targetOrder.id);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {t('orders.deleteBtn')}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </>,
        document.body
      )}
    </Shell>
  );
}

