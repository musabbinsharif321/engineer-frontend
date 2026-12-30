'use client';

import React, { useState, useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { api, ProductCostLogData, ProductCostLogEntry } from '@/lib/api';
import { Search, Package, AlertCircle, AlertTriangle, CheckCircle2, Edit3, Trash2, PlusCircle, History, ArrowUpRight, ArrowDownRight, RefreshCw, Calculator, Clock, Layers, Filter, Printer, X } from 'lucide-react';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatDualStock } from '@/lib/utils';
import { formatDigits as formatLocaleDigits, formatProductName } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import { toast } from 'sonner';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type AppLanguage, type TranslationKey } from '@/lib/i18n';

interface Product {
  id: string;
  name: string;
  category: string;
  brand: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  unit: string;
  alertThreshold: number;
  needsPriceReview?: boolean;
}

const STANDARD_UNITS = [
  'পিস',
  'কেজি',
  'গ্রাম',
  'লিটার',
  'মিলি',
  'প্যাকেট',
  'বক্স',
  'ডজন',
  'কার্টন',
  'বস্তা',
  'মিটার',
  'ফুট',
  'গজ',
];

const getCustomProductSortRank = (p: Product) => {
  const cat = (p.category || '').trim();
  const name = (p.name || '').trim().toLowerCase();
  const brand = (p.brand || '').trim().toLowerCase();

  // 1. Primary Category Rank: রড (1), রিং (2), সিমেন্ট (3), অন্যান্য (4)
  let catRank = 4;
  if (cat === 'রড' || name.includes('রড') || brand.includes('bsrm') || brand.includes('scrm') || brand.includes('hkg') || brand.includes('ksml') || brand.includes('dsrm')) {
    catRank = 1;
  } else if (cat === 'রিং' || name.includes('রিং') || name.includes('ring') || brand.includes('ring') || brand.includes('মেইড')) {
    catRank = 2;
  } else if (cat === 'সিমেন্ট' || name.includes('সিমেন্ট') || name.includes('cement') || brand.includes('holcim') || brand.includes('king') || brand.includes('aman')) {
    catRank = 3;
  }

  // 2. Sub-category / Brand Rank
  let subRank = 999;
  let sizeNum = 999;

  if (catRank === 1) {
    // রড Brands Order:
    // 1. BSRM
    // 2. SCRM
    // 3. SCRM TMX
    // 4. KSML
    // 5. HKG
    // 6. DSRM
    if (brand.includes('bsrm') || name.includes('bsrm')) {
      subRank = 10;
    } else if (brand.includes('scrm tmx') || name.includes('scrm tmx') || name.includes('tmx')) {
      subRank = 30;
    } else if (brand.includes('scrm') || name.includes('scrm')) {
      subRank = 20;
    } else if (brand.includes('ksml') || name.includes('ksml')) {
      subRank = 40;
    } else if (brand.includes('hkg') || name.includes('hkg')) {
      subRank = 50;
    } else if (brand.includes('dsrm') || name.includes('dsrm')) {
      subRank = 60;
    } else {
      subRank = 70;
    }

    // Size in mm for rods (8, 10, 12, 16, 20, 25, etc.)
    const mmMatch = name.match(/([০-৯0-9.]+)\s*(?:মিলি|মি\.লি|মিমি|mm)/i);
    if (mmMatch) {
      const bnToEn = mmMatch[1].replace(/[০-৯]/g, d => '0123456789'['০১২৩৪৫৬৭৮৯'.indexOf(d)]);
      sizeNum = parseFloat(bnToEn) || 999;
    }
  } else if (catRank === 2) {
    // RING Order:
    // 1. 3-3
    // 2. 3-4
    // 3. 3-7
    // 4. 7-7
    // 5. 7-9
    // 6. Pistol ring
    if (name.includes('3-3') || name.includes('3*3') || name.includes('3x3') || name.includes('৩-৩') || name.includes('৩*৩')) {
      subRank = 10;
    } else if (name.includes('3-4') || name.includes('3*4') || name.includes('3x4') || name.includes('৩-৪') || name.includes('৩*৪')) {
      subRank = 20;
    } else if (name.includes('3-7') || name.includes('3*7') || name.includes('3x7') || name.includes('৩-৭') || name.includes('৩*৭')) {
      subRank = 30;
    } else if (name.includes('7-7') || name.includes('7*7') || name.includes('7x7') || name.includes('৭-৭') || name.includes('৭*৭')) {
      subRank = 40;
    } else if (name.includes('7-9') || name.includes('7*9') || name.includes('7x9') || name.includes('৭-৯') || name.includes('৭*৯')) {
      subRank = 50;
    } else if (name.includes('pistol') || name.includes('পিস্তল')) {
      subRank = 60;
    } else {
      subRank = 70;
    }
  } else if (catRank === 3) {
    // সিমেন্ট Order:
    // 1. Holcim Strong structure
    // 2. Holcim Supercrete
    // 3. Holcim Supercrete Plus
    // 4. Holcim Coastal Guard
    // 5. Holcim Waterprotect
    // 6. King Brand
    // 7. Aman
    if (name.includes('strong structure') || name.includes('স্ট্রং স্ট্রাকচার')) {
      subRank = 10;
    } else if (name.includes('supercrete plus') || name.includes('সুপারক্রিট প্লাস')) {
      subRank = 30;
    } else if (name.includes('supercrete') || name.includes('সুপারক্রিট')) {
      subRank = 20;
    } else if (name.includes('coastal guard') || name.includes('কোস্টাল গার্ড') || name.includes('coastal')) {
      subRank = 40;
    } else if (name.includes('waterprotect') || name.includes('ওয়াটারপ্রটেক্ট') || name.includes('water protect')) {
      subRank = 50;
    } else if (brand.includes('king') || name.includes('king brand') || name.includes('কিং ব্র্যান্ড') || name.includes('কিং')) {
      subRank = 60;
    } else if (brand.includes('aman') || name.includes('aman') || name.includes('আমান')) {
      subRank = 70;
    } else {
      subRank = 80;
    }
  }

  return { catRank, subRank, sizeNum, name };
};

const sortProductsCustom = (list: Product[]): Product[] => {
  return [...list].sort((a, b) => {
    const rankA = getCustomProductSortRank(a);
    const rankB = getCustomProductSortRank(b);

    if (rankA.catRank !== rankB.catRank) return rankA.catRank - rankB.catRank;
    const catComp = (a.category || '').localeCompare(b.category || '', 'bn');
    if (rankA.catRank === 4 && catComp !== 0) return catComp;
    if (rankA.subRank !== rankB.subRank) return rankA.subRank - rankB.subRank;
    if (rankA.sizeNum !== rankB.sizeNum) return rankA.sizeNum - rankB.sizeNum;
    return rankA.name.localeCompare(rankB.name, 'bn');
  });
};

const formatMoney = (amount: number | string, lang: AppLanguage): string => {
  const num = Number(amount) || 0;
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN';
  const formatted = Math.abs(num).toLocaleString(locale);
  return num < 0 ? `-৳ ${formatted}` : `৳ ${formatted}`;
};

const formatLocalizedDate = (dateVal: Date | string | undefined | null, lang: AppLanguage, pattern: string = 'dd MMMM - yyyy') => {
  if (!dateVal) return '—';
  try {
    const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (isNaN(d.getTime())) return String(dateVal);
    const raw = format(d, pattern, { locale: lang === 'bn' ? bn : enUS });
    return formatLocaleDigits(raw, lang);
  } catch {
    return '—';
  }
};

const formatSheetQty = (stock: number, category: string, lang: AppLanguage): string => {
  if (stock === 0) return formatLocaleDigits('0', lang);
  const isDecimal = !Number.isInteger(stock) || category === 'রড';
  const val = isDecimal ? stock.toFixed(1) : String(Math.round(stock));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const localizedInt = formatLocaleDigits(intPart, lang);
  if (parts.length > 1 && isDecimal) {
    return `${localizedInt}.${formatLocaleDigits(parts[1], lang)}`;
  }
  return localizedInt;
};

const formatSheetRate = (rate: number, category: string, lang: AppLanguage): string => {
  if (!rate || rate === 0) return '';
  const isDecimal = !Number.isInteger(rate) || (category === 'রড' && rate % 1 !== 0);
  const val = isDecimal ? rate.toFixed(1) : String(Math.round(rate));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const localizedInt = formatLocaleDigits(intPart, lang);
  if (parts.length > 1 && isDecimal) {
    return `${localizedInt}.${formatLocaleDigits(parts[1], lang)}`;
  }
  return localizedInt;
};

const formatSheetValue = (value: number, category: string, lang: AppLanguage): string => {
  if (!value || value === 0) return '-';
  const isDecimal = !Number.isInteger(value) || (category === 'রড' && value % 1 !== 0);
  const val = isDecimal ? value.toFixed(1) : String(Math.round(value));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const localizedInt = formatLocaleDigits(intPart, lang);
  if (parts.length > 1 && isDecimal) {
    return `${localizedInt}.${formatLocaleDigits(parts[1], lang)}`;
  }
  return localizedInt;
};

const formatGrandTotal = (value: number, lang: AppLanguage): string => {
  if (!value || value === 0) return formatLocaleDigits('0.00', lang);
  const val = value.toFixed(2);
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  return `${formatLocaleDigits(intPart, lang)}.${formatLocaleDigits(parts[1], lang)}`;
};

export default function InventoryPage() {
  const { lang, effectivePrintLang, t, td, formatDigits } = useLanguage();
  const pt = (key: TranslationKey, params?: Record<string, string | number>) => translate(effectivePrintLang, key, params);
  const ptd = (val: string | null | undefined) => translateDomainValue(val, effectivePrintLang);
  const { shopName, settings: shopSettings } = useShopSettings();
  const isWacEnabled = shopSettings?.weighted_average_cost_enabled !== false;
  const { canModifyData } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('all');
  const [categoriesList, setCategoriesList] = useState<string[]>([]);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  // Add Product State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSavingNewProduct, setIsSavingNewProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    category: '',
    customCategory: '',
    brand: '',
    unit: 'পিস',
    customUnit: '',
    openingStock: '',
    buyPrice: '',
    sellPrice: '',
    alertThreshold: '5'
  });

  // Edit Product State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editProductForm, setEditProductForm] = useState({
    name: '',
    category: '',
    customCategory: '',
    brand: '',
    unit: 'পিস',
    customUnit: '',
    buyPrice: '',
    sellPrice: '',
    alertThreshold: '5'
  });

  // Simple Delete State
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Price Review / Fix State
  const [fixingPriceProduct, setFixingPriceProduct] = useState<Product | null>(null);
  const [editBuyPrice, setEditBuyPrice] = useState<number | string>('');
  const [editSellPrice, setEditSellPrice] = useState<number | string>('');
  const [isSavingPrice, setIsSavingPrice] = useState(false);

  // Cost Log & History State
  const [isCostLogOpen, setIsCostLogOpen] = useState(false);
  const [costLogLoading, setCostLogLoading] = useState(false);
  const [costLogs, setCostLogs] = useState<ProductCostLogData[]>([]);
  const [selectedLogProductId, setSelectedLogProductId] = useState<string>('all');
  const [filterLogType, setFilterLogType] = useState<string>('all');

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const [data, catRes] = await Promise.all([
        api.inventory.list(),
        api.categories.list().catch(() => [])
      ]);
      const safeData = Array.isArray(data) ? data : [];
      const mapped = safeData.map(p => ({
        id: String(p.id),
        name: formatProductName(p.name, p.category_name),
        category: p.category_name || 'অন্যান্য',
        brand: p.brand || '',
        buyPrice: Number(p.purchase_price || 0),
        sellPrice: Number(p.sell_price || 0),
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        alertThreshold: Number(p.min_stock || 10),
        needsPriceReview: Boolean(p.needs_price_review)
      }));
      setProducts(sortProductsCustom(mapped));

      const backendCats = (catRes || []).map((c: any) => String(c.name || '').trim()).filter(Boolean);
      const productCats = safeData.map(p => String(p.category_name || '').trim()).filter(Boolean);
      const allUniqueCats = Array.from(new Set([...backendCats, ...productCats])).filter(Boolean);
      setCategoriesList(allUniqueCats);
    } catch (err) {
      console.error('Error loading inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!newProduct.name.trim()) {
      toast.error(t('inventory.toastNameRequired'));
      return;
    }
    const finalCategory = newProduct.category === '__new__' 
      ? newProduct.customCategory.trim() 
      : (newProduct.category.trim() || 'সাধারণ');
    const finalUnit = newProduct.unit === '__custom__' 
      ? newProduct.customUnit.trim() 
      : (newProduct.unit.trim() || 'পিস');

    try {
      setIsSavingNewProduct(true);
      await api.inventory.create({
        name: newProduct.name.trim(),
        category_name: finalCategory,
        brand: newProduct.brand.trim() || undefined,
        unit: finalUnit,
        opening_stock: Number(newProduct.openingStock) || 0,
        stock: Number(newProduct.openingStock) || 0,
        purchase_price: Number(newProduct.buyPrice) || 0,
        sell_price: Number(newProduct.sellPrice) || 0,
        min_stock: Number(newProduct.alertThreshold) || 5,
      });

      toast.success(t('inventory.toastCreated'));
      setIsAddModalOpen(false);
      setNewProduct({
        name: '',
        category: '',
        customCategory: '',
        brand: '',
        unit: 'পিস',
        customUnit: '',
        openingStock: '',
        buyPrice: '',
        sellPrice: '',
        alertThreshold: '5'
      });
      await fetchProducts();
    } catch (err: any) {
      console.error('Error creating product:', err);
      toast.error(t('inventory.toastCreateError'));
    } finally {
      setIsSavingNewProduct(false);
    }
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    const isStandardUnit = STANDARD_UNITS.includes(p.unit);
    setEditProductForm({
      name: p.name,
      category: p.category,
      customCategory: '',
      brand: p.brand || '',
      unit: isStandardUnit ? p.unit : '__custom__',
      customUnit: isStandardUnit ? '' : p.unit,
      buyPrice: String(p.buyPrice || ''),
      sellPrice: String(p.sellPrice || ''),
      alertThreshold: String(p.alertThreshold || '5')
    });
  };

  const handleUpdateProduct = async () => {
    if (!editingProduct) return;
    if (!editProductForm.name.trim()) {
      toast.error(t('inventory.toastNameRequired'));
      return;
    }
    const finalCategory = editProductForm.category === '__new__' 
      ? editProductForm.customCategory.trim() 
      : (editProductForm.category.trim() || 'সাধারণ');
    const finalUnit = editProductForm.unit === '__custom__' 
      ? editProductForm.customUnit.trim() 
      : (editProductForm.unit.trim() || 'পিস');

    try {
      setIsSavingEdit(true);
      await api.inventory.update(editingProduct.id, {
        name: editProductForm.name.trim(),
        category_name: finalCategory,
        brand: editProductForm.brand.trim() || undefined,
        unit: finalUnit,
        ...(isWacEnabled ? {} : { purchase_price: Number(editProductForm.buyPrice) || 0 }),
        sell_price: Number(editProductForm.sellPrice) || 0,
        min_stock: Number(editProductForm.alertThreshold) || 5,
      });

      toast.success(t('inventory.toastUpdated'));
      setEditingProduct(null);
      await fetchProducts();
    } catch (err: any) {
      console.error('Error updating product:', err);
      toast.error(t('inventory.toastUpdateError'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    (async () => {
      await fetchProducts();
    })();
    return () => { ignore = true; };
  }, []);

  const openPriceFixModal = (p: Product) => {
    setFixingPriceProduct(p);
    setEditBuyPrice(p.buyPrice || 0);
    setEditSellPrice(p.sellPrice || 0);
  };

  const handleSaveFixedPrice = async () => {
    if (!fixingPriceProduct) return;
    try {
      setIsSavingPrice(true);
      const newBuy = Number(editBuyPrice) || 0;
      const newSell = Number(editSellPrice) || 0;
      const updated = await api.inventory.update(fixingPriceProduct.id, {
        purchase_price: newBuy,
        sell_price: newSell,
        needs_price_review: false
      });
      const savedBuy = updated?.purchase_price !== undefined ? Number(updated.purchase_price) : newBuy;
      const savedSell = updated?.sell_price !== undefined ? Number(updated.sell_price) : newSell;
      toast.success(t('inventory.toastPriceUpdated'));
      setProducts(prev => prev.map(p => 
        p.id === fixingPriceProduct.id ? {
          ...p,
          buyPrice: savedBuy,
          sellPrice: savedSell,
          needsPriceReview: false
        } : p
      ));
      if (viewingProduct?.id === fixingPriceProduct.id) {
        setViewingProduct(prev => prev ? {
          ...prev,
          buyPrice: savedBuy,
          sellPrice: savedSell,
          needsPriceReview: false
        } : null);
      }
      setFixingPriceProduct(null);
    } catch (err: any) {
      console.error('Error updating price:', err);
      toast.error(t('inventory.toastPriceUpdateError'));
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleDismissPriceAlert = async () => {
    if (!fixingPriceProduct) return;
    try {
      setIsSavingPrice(true);
      await api.inventory.update(fixingPriceProduct.id, {
        needs_price_review: false
      });
      toast.success(t('inventory.toastAlertDismissed'));
      setProducts(prev => prev.map(p => 
        p.id === fixingPriceProduct.id ? { ...p, needsPriceReview: false } : p
      ));
      if (viewingProduct?.id === fixingPriceProduct.id) {
        setViewingProduct(prev => prev ? { ...prev, needsPriceReview: false } : null);
      }
      setFixingPriceProduct(null);
    } catch (err: any) {
      console.error('Error dismissing alert:', err);
      toast.error(t('inventory.toastAlertDismissError'));
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    try {
      setIsDeleting(true);
      await api.inventory.delete(deletingProduct.id);
      toast.success(t('inventory.toastDeleted'));
      setProducts(prev => prev.filter(p => p.id !== deletingProduct.id));
      if (viewingProduct?.id === deletingProduct.id) {
        setViewingProduct(null);
      }
      setDeletingProduct(null);
    } catch (err: any) {
      console.error('Error deleting product:', err);
      toast.error(t('inventory.toastDeleteError'));
    } finally {
      setIsDeleting(false);
    }
  };

  const openCostLogModal = async (productId?: string) => {
    setIsCostLogOpen(true);
    setCostLogLoading(true);
    if (productId) {
      setSelectedLogProductId(String(productId));
    } else {
      setSelectedLogProductId('all');
    }
    try {
      const res = await api.inventory.getCostLogs();
      const safeData = Array.isArray(res) ? res : [res];
      setCostLogs(safeData);
    } catch (e) {
      console.error('Error fetching cost logs:', e);
      toast.error(t('inventory.toastLogLoadError'));
    } finally {
      setCostLogLoading(false);
    }
  };

  const handleRefreshCostLogs = async () => {
    setCostLogLoading(true);
    try {
      const res = await api.inventory.getCostLogs();
      const safeData = Array.isArray(res) ? res : [res];
      setCostLogs(safeData);
      toast.success(t('inventory.toastLogRefreshed'));
    } catch (e) {
      console.error('Error refreshing cost logs:', e);
      toast.error(t('inventory.toastLogRefreshError'));
    } finally {
      setCostLogLoading(false);
    }
  };

  const displayCategories = Array.from(new Set([
    ...categoriesList,
    ...products.map(p => p.category || 'সাধারণ')
  ])).filter(Boolean);

  const filtered = sortProductsCustom(products.filter(p => 
    (filterCat === 'all' || p.category === filterCat) &&
    (p.name.toLowerCase().includes(search.toLowerCase()) || (p.brand && p.brand.toLowerCase().includes(search.toLowerCase())))
  ));

  const alertItems = products.filter(p => p.stock <= p.alertThreshold);
  const priceReviewItems = products.filter(p => p.needsPriceReview);
  const totalStockValue = products.reduce((acc, p) => acc + (p.buyPrice * p.stock), 0);

  // Filter cost logs based on selected product and type
  const activeProductLogs = selectedLogProductId === 'all' 
    ? costLogs.flatMap(p => p.logs.map(l => ({ ...l, product_name: p.product_name, product_id: p.product_id, unit: p.unit })))
    : (costLogs.find(p => String(p.product_id) === selectedLogProductId)?.logs.map(l => ({ 
        ...l, 
        product_name: costLogs.find(p => String(p.product_id) === selectedLogProductId)?.product_name || '',
        product_id: Number(selectedLogProductId),
        unit: costLogs.find(p => String(p.product_id) === selectedLogProductId)?.unit || 'পিস'
      })) || []);

  const displayedCostLogs = activeProductLogs.filter(l => {
    if (filterLogType === 'all') return true;
    if (filterLogType === 'purchase') return l.transaction_type === 'purchase';
    if (filterLogType === 'sale') return l.transaction_type === 'sale';
    if (filterLogType === 'return') return l.transaction_type === 'sale_return' || l.transaction_type === 'purchase_return';
    if (filterLogType === 'recalculated') return isWacEnabled ? Boolean(l.is_edited) : true;
    return true;
  });

  const selectedProductInfo = selectedLogProductId !== 'all' 
    ? costLogs.find(p => String(p.product_id) === selectedLogProductId)
    : null;

  return (
    <Shell>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-slate-900 font-bengali">{t('inventory.pageTitle')}</h2>
            <p className="text-slate-500 font-bengali text-xs md:text-sm">{t('inventory.pageSubtitle')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
            <Button
              onClick={() => setIsAddModalOpen(true)}
              className="w-full sm:w-auto justify-center bg-orange-600 hover:bg-orange-700 text-white font-bengali font-bold text-xs gap-2 rounded-xl shadow-xs cursor-pointer active:scale-95 transition-all h-10 sm:h-auto py-2.5 px-4"
            >
              <PlusCircle className="w-4 h-4" />
              {t('inventory.addProductBtn')}
            </Button>
            <Button
              onClick={() => printElement('stock-sheet-printable-wrapper')}
              className="flex-1 sm:flex-initial justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bengali font-bold text-xs gap-2 rounded-xl shadow-xs cursor-pointer active:scale-95 transition-all h-10 sm:h-auto py-2.5 px-3 sm:px-4"
            >
              <Printer className="w-4 h-4" />
              {t('inventory.printStockSheetBtn')}
            </Button>
            <Button
              onClick={() => openCostLogModal()}
              className="flex-1 sm:flex-initial justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-bengali font-bold text-xs gap-2 rounded-xl shadow-xs cursor-pointer active:scale-95 transition-all h-10 sm:h-auto py-2.5 px-3 sm:px-4"
            >
              <History className="w-4 h-4" />
              {isWacEnabled ? t('inventory.costStockLogBtn') : t('inventory.stockLogBtn')}
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4">
          {[
            { label: t('inventory.totalProductsLabel'), value: t('inventory.totalProductsValue', { count: formatDigits(products.length) }), color: 'text-slate-800', bg: 'bg-white' },
            { 
              label: t('inventory.priceReviewAlertLabel'), 
              value: priceReviewItems.length > 0 ? t('inventory.itemsCount', { count: formatDigits(priceReviewItems.length) }) : t('inventory.allGoodStatus'), 
              color: priceReviewItems.length > 0 ? 'text-amber-600' : 'text-slate-600',
              bg: priceReviewItems.length > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-white'
            },
            { label: t('inventory.stockAlertLabel'), value: t('inventory.itemsCount', { count: formatDigits(alertItems.length) }), color: 'text-rose-600', bg: 'bg-white' },
            { label: t('inventory.stockValueLabel'), value: formatMoney(totalStockValue, lang), color: 'text-orange-600', bg: 'bg-white' },
          ].map((s, i) => (
            <Card key={i} className={cn("border-slate-200 shadow-xs md:shadow-sm rounded-2xl md:rounded-lg", s.bg)}>
              <CardContent className="p-3 md:p-4 min-w-0">
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold font-bengali truncate">{s.label}</p>
                <p className={cn("text-base md:text-xl font-black font-bengali mt-0.5 md:mt-1 truncate", s.color)}>{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 md:gap-6">
          {/* Main Table */}
          <Card className="lg:col-span-3 border-0 md:border md:border-slate-200 shadow-none md:shadow-sm rounded-none md:rounded-lg bg-transparent md:bg-white overflow-visible md:overflow-hidden">
            <div className="p-3 md:p-4 mb-2.5 md:mb-0 rounded-2xl md:rounded-none border md:border-0 md:border-b border-slate-200/80 md:border-slate-100 flex flex-col sm:flex-row items-center gap-2.5 md:gap-3 bg-white md:bg-slate-50/50 shadow-xs md:shadow-none">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input placeholder={t('inventory.searchPlaceholder')} value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-10 md:h-9 bg-slate-50/80 md:bg-white border-slate-200 font-bengali rounded-xl md:rounded-lg" />
              </div>
              <div className="flex gap-1.5 md:gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5 sm:pb-0">
                {['all', ...displayCategories].map(cat => (
                  <button key={cat} onClick={() => setFilterCat(cat)} className={cn("px-3.5 md:px-3 py-1.5 rounded-full md:rounded-lg text-xs font-bold font-bengali transition-colors cursor-pointer whitespace-nowrap", filterCat === cat ? 'bg-orange-600 text-white shadow-xs' : 'bg-slate-50 md:bg-white text-slate-600 md:text-slate-500 border border-slate-200 hover:bg-slate-100 md:hover:bg-slate-50')}>
                    {cat === 'all' ? t('inventory.allFilter') : td(cat)}
                  </button>
                ))}
              </div>
            </div>
            <CardContent className="p-0 overflow-visible md:overflow-x-auto custom-scrollbar">
              {/* Mobile App Card View */}
              <div className="md:hidden space-y-2.5 font-bengali">
                {loading ? (
                  <div className="py-14 text-center text-slate-400 font-bold bg-white rounded-2xl border border-slate-200/80">{t('inventory.loading')}</div>
                ) : filtered.length === 0 ? (
                  <div className="py-14 text-center text-slate-400 font-bold bg-white rounded-2xl border border-slate-200/80">{t('inventory.noProducts')}</div>
                ) : filtered.map((product) => {
                  const stockInfo = formatDualStock(product.stock, product.unit, product.category, lang);
                  const isLow = product.stock <= product.alertThreshold;
                  return (
                    <div
                      key={product.id}
                      onClick={() => setViewingProduct(product)}
                      className={cn(
                        "rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden active:scale-[0.99] transition-all cursor-pointer border-l-4",
                        isLow ? "border-l-rose-500" : product.needsPriceReview ? "border-l-amber-500 bg-amber-50/30" : "border-l-orange-400"
                      )}
                    >
                      <div className="p-3.5 pb-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-black text-slate-900 text-[15px]">{product.name}</span>
                            <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                              product.category === 'রড' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                              product.category === 'রিং' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                              product.category === 'সিমেন্ট' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              'bg-slate-100 text-slate-600'
                            )}>
                              {td(product.category)}
                            </span>
                          </div>
                          {product.brand && <p className="text-[11px] text-slate-500 font-bold mt-0.5">{product.brand}</p>}
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="sm" onClick={() => openEditProductModal(product)} className="h-9 w-9 p-0 text-blue-600 hover:bg-blue-50 rounded-xl">
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openCostLogModal(product.id)} className="h-9 w-9 p-0 text-indigo-600 hover:bg-indigo-50 rounded-xl">
                            <History className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeletingProduct(product)} className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 rounded-xl">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2.5 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <span className="text-slate-400 font-bold block text-[10px]">{t('inventory.mobileStock')}</span>
                          <span className={cn("font-black truncate block", isLow ? 'text-rose-600' : 'text-slate-900')}>
                            {stockInfo.main} {isLow && '⚠'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-slate-400 font-bold block text-[10px]">{t('inventory.mobileBuySell')}</span>
                          <span className="font-bold text-slate-700 truncate block">{formatMoney(product.buyPrice, lang)} / {formatMoney(product.sellPrice, lang)}</span>
                        </div>
                        <div className="text-right min-w-0">
                          <span className="text-slate-400 font-bold block text-[10px]">{t('inventory.mobileTotalValue')}</span>
                          <span className="font-mono font-black text-slate-900 truncate block">{formatMoney(product.buyPrice * product.stock, lang)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold py-3">{t('inventory.colProduct')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold">{t('inventory.colCategory')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold text-right">{isWacEnabled ? t('inventory.colAvgBuyPrice') : t('inventory.colBuyPrice')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold text-right">{t('inventory.colSellPrice')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold text-center">{t('inventory.colCurrentStock')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold text-right">{t('inventory.colTotalValue')}</TableHead>
                    <TableHead className="font-bengali text-slate-500 text-[10px] tracking-widest font-bold text-center w-24">{t('inventory.colAction')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-16 text-slate-400 font-bengali">{t('inventory.loading')}</TableCell></TableRow>
                  ) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-16 text-slate-400 font-bengali">{t('inventory.noProducts')}</TableCell></TableRow>
                  ) : filtered.map((product) => (
                    <TableRow key={product.id} onClick={() => setViewingProduct(product)} className={cn("border-b border-slate-50 hover:bg-slate-100/80 cursor-pointer transition-colors", product.needsPriceReview && "bg-amber-50/30")}>
                      <TableCell className="p-3 font-bengali">
                        <div className="flex items-center gap-2">
                          <div className="font-bold text-slate-800 text-sm">{product.name}</div>
                          {product.needsPriceReview && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300 gap-1 animate-pulse" title={t('inventory.priceReviewTooltip')}>
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              {t('inventory.priceReviewBadge')}
                            </span>
                          )}
                        </div>
                        {product.brand && <div className="text-[10px] text-slate-400 font-bold">{product.brand}</div>}
                      </TableCell>
                      <TableCell>
                        <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold font-bengali uppercase", 
                          product.category === 'রড' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 
                          product.category === 'রিং' ? 'bg-purple-50 text-purple-700 border border-purple-100' : 
                          product.category === 'সিমেন্ট' ? 'bg-amber-50 text-amber-700 border border-amber-100' : 
                          'bg-slate-100 text-slate-600'
                        )}>
                          {td(product.category)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-bengali text-sm">
                        {product.needsPriceReview ? (
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-bold text-amber-700">{formatMoney(product.buyPrice, lang)}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openPriceFixModal(product);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 hover:bg-amber-600 text-white shadow-xs transition-all active:scale-95"
                              title={t('inventory.fixPriceTooltip')}
                            >
                              <AlertTriangle className="w-3 h-3" /> {t('inventory.fixPriceBtn')}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500">{formatMoney(product.buyPrice, lang)}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bengali font-bold text-slate-800 text-sm">{formatMoney(product.sellPrice, lang)}</TableCell>
                      <TableCell className="text-center font-bengali">
                        {(() => {
                          const stockInfo = formatDualStock(product.stock, product.unit, product.category, lang);
                          return (
                            <div className="flex flex-col items-center">
                              <span className={cn("font-black text-sm", product.stock <= product.alertThreshold ? 'text-rose-600' : 'text-slate-800')}>
                                {stockInfo.main}
                                {product.stock <= product.alertThreshold && <span className="ml-1 text-rose-500">⚠</span>}
                              </span>
                              {stockInfo.sub && (
                                <span className="text-[11px] font-bold text-slate-500">
                                  {stockInfo.sub}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-right font-bengali font-bold text-slate-900 text-sm">
                        {formatMoney(product.buyPrice * product.stock, lang)}
                      </TableCell>
                      <TableCell className="text-center font-bengali p-2" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditProductModal(product)}
                            className="h-8 w-8 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title={t('inventory.editProductTooltip')}
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingProduct(product)}
                            className="h-8 w-8 p-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title={t('inventory.deleteProductTooltip')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openCostLogModal(product.id)}
                            className="h-8 w-8 p-0 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title={t('inventory.costHistoryTooltip')}
                          >
                            <History className="w-4 h-4" />
                          </Button>
                          {product.needsPriceReview && canModifyData && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openPriceFixModal(product)}
                              className="h-8 w-8 p-0 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                              title={t('inventory.fixPriceTooltip')}
                            >
                              <Edit3 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          {/* Alert Sidebar */}
          <div className="space-y-4 font-bengali">
            {/* Price Review Alert Section */}
            {priceReviewItems.length > 0 && (
              <Card className="border-amber-200 shadow-sm rounded-lg bg-amber-50/40">
                <div className="p-4 border-b border-amber-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <h3 className="font-bold text-amber-900 text-sm">{t('inventory.priceReviewTitle', { count: formatDigits(priceReviewItems.length) })}</h3>
                  </div>
                </div>
                <CardContent className="p-3 space-y-2">
                  <p className="text-[11px] text-amber-800 leading-snug">{t('inventory.priceReviewDesc')}</p>
                  {priceReviewItems.map(p => (
                    <div 
                      key={p.id} 
                      onClick={() => openPriceFixModal(p)} 
                      className="p-2.5 bg-white border border-amber-200 rounded-lg flex justify-between items-center cursor-pointer hover:bg-amber-50 transition-colors"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-800">{p.name}</p>
                        <p className="text-[10px] text-amber-700 font-bold">{t('inventory.currentBuyColon', { price: formatMoney(p.buyPrice, lang) })}</p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-md shadow-xs">
                        {t('inventory.fixPriceBtn')}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Low Stock Alert Section */}
            <Card className="border-slate-200 shadow-sm rounded-lg bg-white">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm">{t('inventory.lowStockAlertTitle')}</h3>
                <AlertCircle className="w-4 h-4 text-rose-500" />
              </div>
              <CardContent className="p-3 space-y-2">
                {alertItems.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">{t('inventory.allStockSufficient')}</p>
                ) : alertItems.map(p => {
                  const sInfo = formatDualStock(p.stock, p.unit, p.category, lang);
                  return (
                    <div key={p.id} onClick={() => setViewingProduct(p)} className="p-2.5 bg-rose-50 border border-rose-100 rounded-lg flex justify-between items-center cursor-pointer hover:bg-rose-100/70 transition-colors">
                      <div>
                        <p className="text-xs font-bold text-rose-900">{p.name}</p>
                        {p.brand && <p className="text-[10px] text-rose-600 font-bold">{p.brand}</p>}
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-rose-700">{sInfo.main}</span>
                        {sInfo.sub && <p className="text-[10px] text-rose-500 font-bold">{sInfo.sub}</p>}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* View Product Details Modal */}
      <Dialog open={!!viewingProduct} onOpenChange={(open) => { if (!open) setViewingProduct(null); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-orange-600" />
              {t('inventory.viewModalTitle')}
            </DialogTitle>
          </DialogHeader>

          {viewingProduct && (
            <div className="space-y-4 py-2">
              {/* Header summary box */}
              <div className="p-4 bg-orange-50 border border-orange-100 rounded-xl space-y-1">
                <div className="flex justify-between items-center">
                  <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded text-xs font-bold uppercase">
                    {td(viewingProduct.category)}
                  </span>
                  <div className="flex gap-1.5 items-center">
                    {viewingProduct.needsPriceReview && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-200 rounded text-xs font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-amber-600" /> {t('inventory.priceReviewNeeded')}
                      </span>
                    )}
                    {viewingProduct.stock <= viewingProduct.alertThreshold && (
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-700 rounded text-xs font-bold flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {t('inventory.lowStockBadge')}
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="text-lg font-black text-slate-800 mt-2">{viewingProduct.name}</h3>
                {viewingProduct.brand && (
                  <p className="text-xs text-slate-500 font-semibold">{t('inventory.brandColon', { brand: viewingProduct.brand })}</p>
                )}
              </div>

              {/* Price Review Notice in View Modal */}
              {viewingProduct.needsPriceReview && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2">
                  <div className="text-xs text-amber-800">
                    <p className="font-bold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> {t('inventory.purchaseEditAlertTitle')}</p>
                    <p className="text-[11px] mt-0.5 text-amber-700">{t('inventory.purchaseEditAlertDesc')}</p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      const p = viewingProduct;
                      setViewingProduct(null);
                      openPriceFixModal(p);
                    }}
                    className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shrink-0 shadow-xs"
                  >
                    {t('inventory.fixPriceAction')}
                  </Button>
                </div>
              )}

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.buyPriceLabel')}</span>
                  <span className="text-sm font-black text-slate-700">{formatMoney(viewingProduct.buyPrice, lang)}</span>
                  <span className="text-[10px] text-slate-400 block font-semibold">{t('inventory.perUnit', { unit: td(viewingProduct.unit) })}</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.sellPriceLabel')}</span>
                  <span className="text-sm font-black text-emerald-600">{formatMoney(viewingProduct.sellPrice, lang)}</span>
                  <span className="text-[10px] text-slate-400 block font-semibold">{t('inventory.perUnit', { unit: td(viewingProduct.unit) })}</span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.colCurrentStock')}</span>
                  {(() => {
                    const stockInfo = formatDualStock(viewingProduct.stock, viewingProduct.unit, viewingProduct.category, lang);
                    return (
                      <div>
                        <span className={cn("text-sm font-black block", viewingProduct.stock <= viewingProduct.alertThreshold ? "text-rose-600" : "text-slate-800")}>
                          {stockInfo.main}
                          {viewingProduct.stock <= viewingProduct.alertThreshold && <span className="ml-1 text-rose-500">⚠</span>}
                        </span>
                        {stockInfo.sub && <span className="text-[10px] text-slate-500 font-semibold block">{stockInfo.sub}</span>}
                      </div>
                    );
                  })()}
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.estimatedProfitLabel', { unit: td(viewingProduct.unit) })}</span>
                  <span className="text-sm font-black text-orange-600">
                    {formatMoney(viewingProduct.sellPrice - viewingProduct.buyPrice, lang)}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.totalStockValueLabel')}</span>
                  <span className="text-sm font-black text-slate-800">
                    {formatMoney(viewingProduct.buyPrice * viewingProduct.stock, lang)}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                  <span className="text-[11px] text-slate-400 font-bold block mb-0.5">{t('inventory.alertThresholdLabel')}</span>
                  <span className="text-sm font-black text-slate-700">
                    {formatDigits(viewingProduct.alertThreshold)} {td(viewingProduct.unit)}
                  </span>
                </div>
              </div>

              <DialogFooter className="flex flex-row justify-end items-center gap-2 pt-2">
                <Button variant="default" onClick={() => setViewingProduct(null)} className="font-bengali rounded-lg text-xs">
                  {t('inventory.closeBtn')}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Price Fix & Review Modal */}
      <Dialog open={!!fixingPriceProduct} onOpenChange={(open) => { if (!open) setFixingPriceProduct(null); }}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              {t('inventory.priceFixModalTitle')}
            </DialogTitle>
          </DialogHeader>

          {fixingPriceProduct && (
            <div className="space-y-4 py-2">
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 text-xs text-amber-900">
                <p className="font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-600 inline-block"></span>
                  {t('inventory.invoiceEditInfoTitle')}
                </p>
                <p className="text-amber-800 leading-relaxed">
                  {t('inventory.invoiceEditInfoDesc', { name: fixingPriceProduct.name })}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    {isWacEnabled
                      ? t('inventory.avgBuyPricePerUnit', { unit: td(fixingPriceProduct.unit) })
                      : t('inventory.buyPricePerUnit', { unit: td(fixingPriceProduct.unit) })} <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="number"
                    step="any"
                    value={editBuyPrice}
                    onChange={(e) => setEditBuyPrice(e.target.value)}
                    className="font-bengali text-sm font-bold bg-white border-slate-300 focus:border-amber-500"
                    placeholder={t('inventory.buyPricePlaceholder')}
                  />
                  {isWacEnabled && (
                    <span className="text-[10px] text-slate-500 font-medium block mt-1">
                      {t('inventory.wacAutoNote')}
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">
                    {t('inventory.sellPricePerUnit', { unit: td(fixingPriceProduct.unit) })}
                  </label>
                  <Input
                    type="number"
                    step="any"
                    value={editSellPrice}
                    onChange={(e) => setEditSellPrice(e.target.value)}
                    className="font-bengali text-sm font-bold bg-white border-slate-300 focus:border-amber-500"
                    placeholder={t('inventory.sellPricePlaceholder')}
                  />
                </div>
              </div>

              <DialogFooter className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDismissPriceAlert}
                  disabled={isSavingPrice}
                  className="w-full sm:w-auto font-bengali text-slate-600 border-slate-200 hover:bg-slate-50 text-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  {t('inventory.currentPriceOkBtn')}
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveFixedPrice}
                  disabled={isSavingPrice}
                  className="w-full sm:w-auto font-bengali bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm"
                >
                  {isSavingPrice ? t('inventory.saving') : t('inventory.fixAndUpdateBtn')}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add New Product Dialog */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-orange-600" />
              {t('inventory.addModalTitle')}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {t('inventory.productNameLabel')} <span className="text-rose-500">*</span>
              </label>
              <Input
                placeholder={t('inventory.productNamePlaceholder')}
                value={newProduct.name}
                onChange={e => setNewProduct(prev => ({ ...prev, name: e.target.value }))}
                className="font-bengali text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.categoryLabel')}</label>
                <select
                  value={newProduct.category}
                  onChange={e => setNewProduct(prev => ({ ...prev, category: e.target.value }))}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
                >
                  <option value="">{t('inventory.selectCategoryOption')}</option>
                  {displayCategories.map(c => (
                    <option key={c} value={c}>{td(c)}</option>
                  ))}
                  <option value="__new__">{t('inventory.createNewCategoryOption')}</option>
                </select>
                {newProduct.category === '__new__' && (
                  <Input
                    placeholder={t('inventory.customCategoryPlaceholder')}
                    value={newProduct.customCategory}
                    onChange={e => setNewProduct(prev => ({ ...prev, customCategory: e.target.value }))}
                    className="mt-2 font-bengali text-xs"
                  />
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.brandLabel')}</label>
                <Input
                  placeholder={t('inventory.brandPlaceholder')}
                  value={newProduct.brand}
                  onChange={e => setNewProduct(prev => ({ ...prev, brand: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.unitLabel')}</label>
                <select
                  value={newProduct.unit}
                  onChange={e => setNewProduct(prev => ({ ...prev, unit: e.target.value }))}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
                >
                  {STANDARD_UNITS.map(u => (
                    <option key={u} value={u}>{td(u)}</option>
                  ))}
                  <option value="__custom__">{t('inventory.customUnitOption')}</option>
                </select>
                {newProduct.unit === '__custom__' && (
                  <Input
                    placeholder={t('inventory.customUnitPlaceholder')}
                    value={newProduct.customUnit}
                    onChange={e => setNewProduct(prev => ({ ...prev, customUnit: e.target.value }))}
                    className="mt-2 font-bengali text-xs"
                  />
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.openingStockLabel')}</label>
                <Input
                  type="number"
                  placeholder={formatDigits('0')}
                  value={newProduct.openingStock}
                  onChange={e => setNewProduct(prev => ({ ...prev, openingStock: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{isWacEnabled ? t('inventory.openingBuyPriceLabel') : t('inventory.buyPriceCurrencyLabel')}</label>
                <Input
                  type="number"
                  placeholder={formatDigits('0.00')}
                  value={newProduct.buyPrice}
                  onChange={e => setNewProduct(prev => ({ ...prev, buyPrice: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.sellPriceCurrencyLabel')}</label>
                <Input
                  type="number"
                  placeholder={formatDigits('0.00')}
                  value={newProduct.sellPrice}
                  onChange={e => setNewProduct(prev => ({ ...prev, sellPrice: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.lowStockThresholdLabel')}</label>
                <Input
                  type="number"
                  placeholder={formatDigits('5')}
                  value={newProduct.alertThreshold}
                  onChange={e => setNewProduct(prev => ({ ...prev, alertThreshold: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-row justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSavingNewProduct}
              className="font-bengali text-xs"
            >
              {t('inventory.cancel')}
            </Button>
            <Button
              onClick={handleCreateProduct}
              disabled={isSavingNewProduct}
              className="bg-orange-600 hover:bg-orange-700 text-white font-bold font-bengali text-xs shadow-sm"
            >
              {isSavingNewProduct ? t('inventory.saving') : t('inventory.saveProductBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Product Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => { if (!open) setEditingProduct(null); }}>
        <DialogContent className="w-[95vw] max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-blue-600" />
              {t('inventory.editModalTitle')}
            </DialogTitle>
          </DialogHeader>

          {editingProduct && (
            <div className="space-y-4 py-2">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {t('inventory.productNameLabel')} <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={editProductForm.name}
                  onChange={e => setEditProductForm(prev => ({ ...prev, name: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.categoryLabel')}</label>
                  <select
                    value={editProductForm.category}
                    onChange={e => setEditProductForm(prev => ({ ...prev, category: e.target.value }))}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">{t('inventory.selectCategoryOption')}</option>
                    {displayCategories.map(c => (
                      <option key={c} value={c}>{td(c)}</option>
                    ))}
                    <option value="__new__">{t('inventory.createNewCategoryOption')}</option>
                  </select>
                  {editProductForm.category === '__new__' && (
                    <Input
                      placeholder={t('inventory.customCategoryPlaceholder')}
                      value={editProductForm.customCategory}
                      onChange={e => setEditProductForm(prev => ({ ...prev, customCategory: e.target.value }))}
                      className="mt-2 font-bengali text-xs"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.brandLabel')}</label>
                  <Input
                    placeholder={t('inventory.brandPlaceholder')}
                    value={editProductForm.brand}
                    onChange={e => setEditProductForm(prev => ({ ...prev, brand: e.target.value }))}
                    className="font-bengali text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.unitLabel')}</label>
                  <select
                    value={editProductForm.unit}
                    onChange={e => setEditProductForm(prev => ({ ...prev, unit: e.target.value }))}
                    className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    {STANDARD_UNITS.map(u => (
                      <option key={u} value={u}>{td(u)}</option>
                    ))}
                    <option value="__custom__">{t('inventory.customUnitOption')}</option>
                  </select>
                  {editProductForm.unit === '__custom__' && (
                    <Input
                      placeholder={t('inventory.customUnitPlaceholder')}
                      value={editProductForm.customUnit}
                      onChange={e => setEditProductForm(prev => ({ ...prev, customUnit: e.target.value }))}
                      className="mt-2 font-bengali text-xs"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{isWacEnabled ? t('inventory.avgBuyPriceCurrencyLabel') : t('inventory.buyPriceCurrencyLabel')}</label>
                  <Input
                    type="number"
                    value={editProductForm.buyPrice}
                    onChange={e => {
                      if (!isWacEnabled) {
                        setEditProductForm(prev => ({ ...prev, buyPrice: e.target.value }));
                      }
                    }}
                    readOnly={isWacEnabled}
                    disabled={isWacEnabled}
                    className={cn(
                      "font-bengali text-sm",
                      isWacEnabled && "bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                    )}
                    title={isWacEnabled ? t('inventory.buyPriceAutoTitle') : t('inventory.buyPriceManualTitle')}
                  />
                  <span className="text-[10px] text-slate-400 font-medium block mt-1">
                    {isWacEnabled
                      ? t('inventory.wacLockedNote')
                      : t('inventory.manualCostModeNote')}
                  </span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.sellPriceCurrencyLabel')}</label>
                  <Input
                    type="number"
                    value={editProductForm.sellPrice}
                    onChange={e => setEditProductForm(prev => ({ ...prev, sellPrice: e.target.value }))}
                    className="font-bengali text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">{t('inventory.lowStockThresholdLabel')}</label>
                <Input
                  type="number"
                  value={editProductForm.alertThreshold}
                  onChange={e => setEditProductForm(prev => ({ ...prev, alertThreshold: e.target.value }))}
                  className="font-bengali text-sm"
                />
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-row justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              variant="outline"
              onClick={() => setEditingProduct(null)}
              disabled={isSavingEdit}
              className="font-bengali text-xs"
            >
              {t('inventory.cancel')}
            </Button>
            <Button
              onClick={handleUpdateProduct}
              disabled={isSavingEdit}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold font-bengali text-xs shadow-sm"
            >
              {isSavingEdit ? t('inventory.saving') : t('inventory.saveChangesBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingProduct} onOpenChange={(open) => { if (!open) setDeletingProduct(null); }}>
        <DialogContent className="w-[95vw] max-w-sm rounded-2xl p-4 sm:p-6 font-bengali">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {t('inventory.deleteModalTitle')}
            </DialogTitle>
          </DialogHeader>

          {deletingProduct && (
            <p className="text-sm text-slate-600 py-2">
              {t('inventory.deleteConfirmDesc', { name: deletingProduct.name })}
            </p>
          )}

          <DialogFooter className="flex flex-row justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingProduct(null)}
              disabled={isDeleting}
              className="font-bengali rounded-lg text-xs"
            >
              {t('inventory.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProduct}
              disabled={isDeleting}
              className="font-bengali rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
            >
              {isDeleting ? t('inventory.deleting') : t('inventory.deleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock & Purchase Cost History Log Dialog */}
      <Dialog open={isCostLogOpen} onOpenChange={setIsCostLogOpen}>
        <DialogContent className="w-[95vw] max-w-5xl max-h-[90vh] flex flex-col p-0 rounded-2xl overflow-hidden font-bengali bg-slate-50">
          <DialogHeader className="p-3.5 sm:p-5 bg-white border-b border-slate-200 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="p-2 sm:p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
                  <History className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                    {isWacEnabled ? t('inventory.costLogTitleWac') : t('inventory.costLogTitleManual')}
                  </DialogTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isWacEnabled
                      ? t('inventory.costLogSubtitleWac')
                      : t('inventory.costLogSubtitleManual')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefreshCostLogs}
                  disabled={costLogLoading}
                  className="rounded-xl border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 gap-1.5"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5", costLogLoading && "animate-spin text-indigo-600")} />
                  {t('inventory.refreshBtn')}
                </Button>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mt-3 sm:mt-4 pt-3 border-t border-slate-100">
              {/* Product Selector */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label className="text-xs font-bold text-slate-600 whitespace-nowrap">{t('inventory.selectProductLabel')}</label>
                <select
                  value={selectedLogProductId}
                  onChange={(e) => setSelectedLogProductId(e.target.value)}
                  className="flex-1 sm:flex-initial min-w-0 text-xs font-bold font-bengali bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                >
                  <option value="all">{t('inventory.allProductsOption', { count: formatDigits(costLogs.length) })}</option>
                  {costLogs.map((p) => (
                    <option key={p.product_id} value={String(p.product_id)}>
                      {t('inventory.productOptionSummary', {
                        name: p.product_name,
                        stock: formatDigits(p.current_stock),
                        unit: td(p.unit),
                        price: formatDigits(p.current_purchase_price),
                      })}
                    </option>
                  ))}
                </select>
              </div>

              {/* Type Filter */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto">
                {[
                  { id: 'all', label: t('inventory.filterAllTx') },
                  { id: 'purchase', label: t('inventory.filterPurchase') },
                  { id: 'sale', label: t('inventory.filterSale') },
                  { id: 'return', label: t('inventory.filterReturn') },
                  ...(isWacEnabled ? [{ id: 'recalculated', label: t('inventory.filterRecalculated') }] : []),
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setFilterLogType(tab.id)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                      filterLogType === tab.id
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </DialogHeader>

          {/* Product Summary Header Card if specific product selected */}
          {selectedProductInfo && (
            <div className="px-5 py-3 bg-indigo-50/60 border-b border-indigo-100 space-y-2 shrink-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold block">{t('inventory.selectedProductLabel')}</span>
                  <span className="text-sm font-black text-slate-800 truncate block">{selectedProductInfo.product_name}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold block">{t('inventory.colCurrentStock')}</span>
                  <span className="text-sm font-black text-indigo-700">{formatDigits(selectedProductInfo.current_stock)} {td(selectedProductInfo.unit)}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold block">{isWacEnabled ? t('inventory.currentAvgBuyLabel') : t('inventory.currentManualBuyLabel')}</span>
                  <span className="text-sm font-black text-emerald-600">{formatMoney(selectedProductInfo.current_purchase_price, lang)}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-indigo-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-bold block">{t('inventory.totalChangesLabel')}</span>
                  <span className="text-sm font-black text-slate-700">{t('inventory.timesCount', { count: formatDigits(selectedProductInfo.logs.length) })}</span>
                </div>
              </div>

              {isWacEnabled && selectedProductInfo.has_recalculations && (
                <div className="bg-amber-100/80 border border-amber-300 rounded-xl px-3 py-2 flex items-center justify-between text-xs text-amber-900 font-bold">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{t('inventory.timelineRecalculatedNotice')}</span>
                  </div>
                  {selectedProductInfo.latest_recalculation_date && (
                    <span className="text-[11px] bg-white/80 px-2 py-0.5 rounded border border-amber-300">
                      {t('inventory.latestRecalculationColon', { date: selectedProductInfo.latest_recalculation_date })}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Body List */}
          <div className="flex-1 overflow-y-auto p-5 custom-scrollbar space-y-3">
            {costLogLoading ? (
              <div className="py-16 text-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
                {t('inventory.loadingLogs')}
              </div>
            ) : displayedCostLogs.length === 0 ? (
              <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
                <Clock className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="font-bold text-slate-600">{t('inventory.noLogsFound')}</p>
                <p className="text-xs text-slate-400 mt-1">{t('inventory.noLogsHint')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedCostLogs.map((log, idx) => {
                  const isOpening = log.transaction_type === 'opening_stock';
                  const isPurchase = log.transaction_type === 'purchase';
                  const isSale = log.transaction_type === 'sale';
                  const isReturn = log.transaction_type === 'sale_return' || log.transaction_type === 'purchase_return';
                  const isStockIn = isOpening || isPurchase || log.transaction_type === 'sale_return';
                  const costIncreased = (log.cost_change || 0) > 0;
                  const costDecreased = (log.cost_change || 0) < 0;

                  return (
                    <div
                      key={`${log.transaction_id}-${idx}`}
                      className={cn(
                        "bg-white rounded-xl border p-4 shadow-2xs hover:shadow-xs transition-all",
                        log.is_edited ? "border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/20" : "border-slate-200/80"
                      )}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-lg text-xs font-black",
                              isOpening && "bg-amber-50 text-amber-800 border border-amber-200",
                              isPurchase && "bg-blue-50 text-blue-700 border border-blue-200",
                              isSale && "bg-emerald-50 text-emerald-700 border border-emerald-200",
                              isReturn && "bg-purple-50 text-purple-700 border border-purple-200"
                            )}
                          >
                            {log.transaction_type ? td(log.transaction_type) : (log.transaction_type_label || t('inventory.txFallback'))}
                          </span>
                          <span className="font-mono font-bold text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                            {log.invoice_no || `TX#${log.transaction_id}`}
                          </span>
                          {selectedLogProductId === 'all' && (
                            <span className="text-xs font-bold bg-indigo-50/70 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100">
                              {log.product_name}
                            </span>
                          )}
                          {log.party_name && (
                            <span className="text-xs text-slate-600 font-medium">
                              ({log.party_name})
                            </span>
                          )}

                          {log.is_edited && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs" title={t('inventory.editedAtTooltip', { date: log.edited_at || '' })}>
                              <RefreshCw className="w-3 h-3 text-amber-700" />
                              {t('inventory.editedRecalculatedBadge')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{t('inventory.invoiceDateColon', { date: log.date })}</span>
                          {log.is_edited && log.edited_at && (
                            <span className="text-amber-700 font-bold bg-amber-100/70 px-1.5 py-0.2 rounded">
                              {t('inventory.editedColon', { date: log.edited_at })}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 text-xs">
                        <div>
                          <span className="text-slate-400 font-medium block">{t('inventory.qtyInOutLabel')}</span>
                          <span
                            className={cn(
                              "font-black text-sm",
                              isStockIn ? "text-emerald-600" : "text-rose-600"
                            )}
                          >
                            {isStockIn ? '+' : '-'}{formatDigits(log.quantity)} {td(log.unit)}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 font-medium block">{isWacEnabled ? t('inventory.invoiceRateLandedLabel') : t('inventory.invoiceRateLabel')}</span>
                          <span className="font-bold text-slate-800 text-sm">
                            {formatMoney(log.landed_cost ?? log.rate ?? 0, lang)}
                            {(log.extra_per_unit > 0 || (log.discount_per_unit && log.discount_per_unit > 0)) && (
                              <span className="text-[10px] text-slate-400 font-normal ml-1">
                                ({t('inventory.baseRateLabel', { rate: formatDigits(log.rate) })}
                                {log.discount_per_unit && log.discount_per_unit > 0 ? t('inventory.commissionLabel', { amount: formatDigits(log.discount_per_unit) }) : ''}
                                {log.extra_per_unit > 0 ? t('inventory.extraCostLabel', { amount: formatDigits(log.extra_per_unit) }) : ''})
                              </span>
                            )}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 font-medium block">{t('inventory.stockChangeLabel')}</span>
                          <div className="flex items-center gap-1 font-bold text-slate-700 text-xs">
                            <span>{formatDigits(log.stock_before)}</span>
                            <span className="text-slate-400">➔</span>
                            <span className="font-black text-slate-900">{formatDigits(log.stock_after)} {td(log.unit)}</span>
                          </div>
                        </div>

                        <div>
                          <span className="text-slate-400 font-medium block">
                            {isWacEnabled ? t('inventory.avgCostAdjustLabel') : t('inventory.manualBuyCostLabel')}
                          </span>
                          {isWacEnabled ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-slate-500">৳{formatDigits(log.cost_before)}</span>
                              <span className="text-slate-400">➔</span>
                              <span
                                className={cn(
                                  "font-black text-sm",
                                  costIncreased && "text-rose-600",
                                  costDecreased && "text-emerald-600",
                                  !costIncreased && !costDecreased && "text-slate-800"
                                )}
                              >
                                ৳{formatDigits(log.cost_after)}
                              </span>
                              {costIncreased && (
                                <span className="inline-flex items-center text-[10px] font-black text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                  <ArrowUpRight className="w-3 h-3" /> +৳{formatDigits(Math.abs(log.cost_change))}
                                </span>
                              )}
                              {costDecreased && (
                                <span className="inline-flex items-center text-[10px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  <ArrowDownRight className="w-3 h-3" /> -৳{formatDigits(Math.abs(log.cost_change))}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="font-black text-sm text-slate-800">৳{formatDigits(log.cost_after)}</span>
                          )}
                        </div>
                      </div>

                      {/* Recalculation Note if edited */}
                      {isWacEnabled && log.is_edited && (
                        <div className="mt-3 text-xs text-amber-950 bg-amber-100/90 border border-amber-300 rounded-xl p-3 space-y-1.5 font-bengali">
                          <div className="flex items-center gap-2 font-black text-amber-900">
                            <RefreshCw className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>{t('inventory.editRecalcDetailTitle', { date: log.edited_at || '' })}</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                            <div className="bg-white/80 p-2 rounded-lg border border-amber-200">
                              <span className="text-slate-500 font-bold block">{t('inventory.whyRecalculatedLabel')}</span>
                              <span className="font-bold text-slate-800">{log.recalculation_reason || t('inventory.recalcReasonFallback')}</span>
                            </div>
                            <div className="bg-white/80 p-2 rounded-lg border border-amber-200">
                              <span className="text-slate-500 font-bold block">{t('inventory.subsequentRecalcLabel')}</span>
                              <span className="font-black text-indigo-700">
                                {t('inventory.subsequentRecalcValue', {
                                  purchases: formatDigits(log.subsequent_purchases_recalculated || 0),
                                  txs: formatDigits(log.subsequent_transactions_recalculated || 0),
                                })}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Recalculated due to prior edit */}
                      {isWacEnabled && log.was_recomputed_due_to_prior_edit && (
                        <div className="mt-2 text-[11px] text-indigo-800 bg-indigo-50/80 border border-indigo-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 font-bold font-bengali">
                          <RefreshCw className="w-3 h-3 text-indigo-600 shrink-0" />
                          <span>{t('inventory.priorEditRecomputedNote')}</span>
                        </div>
                      )}

                      {/* Formula & Note Breakdown */}
                      {log.formula && (
                        <div className="mt-3 pt-2 border-t border-slate-50 flex items-center gap-2 bg-slate-50/80 p-2.5 rounded-lg text-xs font-mono text-slate-700">
                          <Calculator className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="text-[11px] font-bold text-slate-500">{t('inventory.formulaLabel')}</span>
                          <span className="text-[11px] font-bold text-indigo-900 select-all">{log.formula}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="p-4 bg-white border-t border-slate-200 flex justify-end">
            <Button
              variant="outline"
              onClick={() => setIsCostLogOpen(false)}
              className="rounded-xl border-slate-200 text-xs font-bold text-slate-700"
            >
              {t('inventory.closeBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* 🖨️ A4 PRINTABLE STOCK SHEET (EXACT 1-TO-1 MATCH WITH USER REFERENCE IMAGE) */}
      {/* ========================================================================= */}
      <div 
        id="stock-sheet-printable-wrapper" 
        className="hidden print:block font-bengali text-black text-[13px] leading-tight p-2"
        style={{ color: '#000000', backgroundColor: '#ffffff', width: '100%', maxWidth: '750px', margin: '0 auto' }}
      >
        <table 
          style={{ 
            width: '100%', 
            borderCollapse: 'collapse', 
            border: '2px solid #000000',
            fontFamily: "'Hind Siliguri', 'SolaimanLipi', 'Kalpurush', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          }}
        >
          <thead>
            {/* Header Row 1: Shop Name */}
            <tr>
              <th 
                colSpan={4} 
                style={{ 
                  border: '1.5px solid #000000', 
                  padding: '7px 4px', 
                  textAlign: 'center', 
                  fontSize: '18px', 
                  fontWeight: 900,
                  color: '#000000'
                }}
              >
                {shopName}
              </th>
            </tr>
            {/* Header Row 2: Stock Title */}
            <tr>
              <th 
                colSpan={4} 
                style={{ 
                  border: '1.5px solid #000000', 
                  padding: '5px 4px', 
                  textAlign: 'center', 
                  fontSize: '16px', 
                  fontWeight: 800,
                  color: '#000000'
                }}
              >
                {pt('inventory.sheetTitle')}
              </th>
            </tr>
            {/* Header Row 3: Date */}
            <tr>
              <th 
                colSpan={4} 
                style={{ 
                  border: '1.5px solid #000000', 
                  padding: '5px 4px', 
                  textAlign: 'center', 
                  fontSize: '15px', 
                  fontWeight: 700,
                  color: '#000000'
                }}
              >
                {formatLocalizedDate(new Date(), effectivePrintLang, 'dd MMMM - yyyy')}
              </th>
            </tr>
          </thead>

          <tbody>
            {(() => {
              const knownOrder = ['রড', 'রিং', 'সিমেন্ট', 'অন্যান্য'];
              const allCategories = Array.from(new Set(products.map(p => p.category || 'অন্যান্য')));
              const sortedCats = [
                ...knownOrder.filter(c => allCategories.includes(c)),
                ...allCategories.filter(c => !knownOrder.includes(c))
              ];

              const activeCats = sortedCats.filter(c => products.some(p => p.category === c));

              return activeCats.map((catName, catIdx) => {
                const catProducts = sortProductsCustom(products.filter(p => p.category === catName));
                if (catProducts.length === 0) return null;

                const catTotalQty = catProducts.reduce((sum, p) => sum + Number(p.stock || 0), 0);
                const catTotalVal = catProducts.reduce((sum, p) => sum + (Number(p.buyPrice || 0) * Number(p.stock || 0)), 0);
                const categoryTitle = pt('inventory.sheetCategoryStock', { category: ptd(catName) });

                return (
                  <React.Fragment key={catName}>
                    {/* Category Header Row (Red Text) */}
                    <tr style={{ pageBreakInside: 'avoid' }}>
                      <td 
                        colSpan={4} 
                        style={{ 
                          border: '1.5px solid #000000', 
                          padding: '6px 4px', 
                          textAlign: 'center', 
                          fontSize: '15px', 
                          fontWeight: 900,
                          color: '#ff0000'
                        }}
                      >
                        {categoryTitle}
                      </td>
                    </tr>

                    {/* Product Rows */}
                    {catProducts.map((prod) => {
                      const rowVal = prod.stock * prod.buyPrice;
                      return (
                        <tr key={prod.id} style={{ pageBreakInside: 'avoid' }}>
                          <td 
                            style={{ 
                              border: '1.5px solid #000000', 
                              padding: '5px 8px', 
                              textAlign: 'left', 
                              fontWeight: 700,
                              fontSize: '13px',
                              width: '35%'
                            }}
                          >
                            {prod.name}
                          </td>
                          <td 
                            style={{ 
                              border: '1.5px solid #000000', 
                              padding: '5px 8px', 
                              textAlign: 'right', 
                              fontWeight: 700,
                              fontSize: '13px',
                              width: '22%'
                            }}
                          >
                            {formatSheetQty(prod.stock, catName, effectivePrintLang)}
                          </td>
                          <td 
                            style={{ 
                              border: '1.5px solid #000000', 
                              padding: '5px 8px', 
                              textAlign: 'right', 
                              fontWeight: 700,
                              fontSize: '13px',
                              width: '18%'
                            }}
                          >
                            {formatSheetRate(prod.buyPrice, catName, effectivePrintLang)}
                          </td>
                          <td 
                            style={{ 
                              border: '1.5px solid #000000', 
                              padding: '5px 8px', 
                              textAlign: 'right', 
                              fontWeight: 700,
                              fontSize: '13px',
                              width: '25%'
                            }}
                          >
                            {formatSheetValue(rowVal, catName, effectivePrintLang)}
                          </td>
                        </tr>
                      );
                    })}

                    {/* Subtotal Row */}
                    <tr style={{ pageBreakInside: 'avoid', fontWeight: 900 }}>
                      <td 
                        style={{ 
                          border: '1.5px solid #000000', 
                          padding: '5px 8px', 
                          textAlign: 'left', 
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        {pt('inventory.sheetSubtotal')}
                      </td>
                      <td 
                        style={{ 
                          border: '1.5px solid #000000', 
                          padding: '5px 8px', 
                          textAlign: 'right', 
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        {formatSheetQty(catTotalQty, catName, effectivePrintLang)}
                      </td>
                      <td 
                        style={{ 
                          border: '1.5px solid #000000', 
                          padding: '5px 8px' 
                        }}
                      ></td>
                      <td 
                        style={{ 
                          border: '1.5px solid #000000', 
                          padding: '5px 8px', 
                          textAlign: 'right', 
                          fontWeight: 900,
                          fontSize: '14px'
                        }}
                      >
                        {formatSheetValue(catTotalVal, catName, effectivePrintLang)}
                      </td>
                    </tr>

                    {/* Spacing empty row between categories */}
                    {catIdx < activeCats.length - 1 && (
                      <tr style={{ height: '18px', pageBreakInside: 'avoid' }}>
                        <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                        <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                        <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                        <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              });
            })()}

            {/* Bottom Grand Total Row */}
            <tr style={{ pageBreakInside: 'avoid', fontWeight: 900 }}>
              <td 
                colSpan={3} 
                style={{ 
                  border: '1.5px solid #000000', 
                  padding: '7px 8px', 
                  textAlign: 'center', 
                  fontSize: '15px', 
                  fontWeight: 900 
                }}
              >
                {pt('inventory.sheetGrandTotal')}
              </td>
              <td 
                style={{ 
                  border: '1.5px solid #000000', 
                  padding: '7px 8px', 
                  textAlign: 'right', 
                  fontSize: '15px', 
                  fontWeight: 900 
                }}
              >
                {formatGrandTotal(totalStockValue, effectivePrintLang)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
