'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo } from 'react';
import { Shell } from '@/components/Shell';
import { api } from '@/lib/api';
import { 
  Package, Printer, Search, RefreshCw, ArrowLeft, Calendar, 
  Layers, Filter, ArrowUpRight, TrendingUp, AlertCircle
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn, formatDualStock } from '@/lib/utils';
import { formatDigits, formatCurrency } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { format } from 'date-fns';
import { bn, enUS } from 'date-fns/locale';
import Link from 'next/link';
import { toast } from 'sonner';
import { DEVELOPER_LOGO_BASE64 } from '@/lib/developerLogo';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type AppLanguage } from '@/lib/i18n';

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
}

const formatSheetDate = (dateVal: Date | string | undefined | null, pattern: string = 'dd MMMM - yyyy', localeLang: AppLanguage = 'bn') => {
  if (!dateVal) return '—';
  try {
    const d = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (isNaN(d.getTime())) return String(dateVal);
    const raw = format(d, pattern, { locale: localeLang === 'en' ? enUS : bn });
    return formatDigits(raw, localeLang);
  } catch {
    return '—';
  }
};

const formatSheetQty = (stock: number, category: string, localeLang: AppLanguage = 'bn'): string => {
  if (stock === 0) return formatDigits('0', localeLang);
  const isDecimal = !Number.isInteger(stock) || category === 'রড';
  const val = isDecimal ? stock.toFixed(1) : String(Math.round(stock));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const locInt = formatDigits(intPart, localeLang);
  if (parts.length > 1 && isDecimal) {
    return `${locInt}.${formatDigits(parts[1], localeLang)}`;
  }
  return locInt;
};

const formatSheetRate = (rate: number, category: string, localeLang: AppLanguage = 'bn'): string => {
  if (!rate || rate === 0) return '';
  const isDecimal = !Number.isInteger(rate) || (category === 'রড' && rate % 1 !== 0);
  const val = isDecimal ? rate.toFixed(1) : String(Math.round(rate));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const locInt = formatDigits(intPart, localeLang);
  if (parts.length > 1 && isDecimal) {
    return `${locInt}.${formatDigits(parts[1], localeLang)}`;
  }
  return locInt;
};

const formatSheetValue = (value: number, category: string, localeLang: AppLanguage = 'bn'): string => {
  if (!value || value === 0) return '-';
  const isDecimal = !Number.isInteger(value) || (category === 'রড' && value % 1 !== 0);
  const val = isDecimal ? value.toFixed(1) : String(Math.round(value));
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  const locInt = formatDigits(intPart, localeLang);
  if (parts.length > 1 && isDecimal) {
    return `${locInt}.${formatDigits(parts[1], localeLang)}`;
  }
  return locInt;
};

const formatGrandTotal = (value: number, localeLang: AppLanguage = 'bn'): string => {
  if (!value || value === 0) return formatDigits('0.00', localeLang);
  const val = value.toFixed(2);
  const parts = val.split('.');
  const intPart = Number(parts[0]).toLocaleString('en-IN');
  return `${formatDigits(intPart, localeLang)}.${formatDigits(parts[1], localeLang)}`;
};

export default function StockSheetReportPage() {
  const { shopName, settings: shopSettings } = useShopSettings();
  const { lang, effectivePrintLang, t, td } = useLanguage();
  const pLang = effectivePrintLang;
  const pt = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) => translate(pLang, key, params);
  const printFont = pLang === 'en'
    ? "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    : "'Hind Siliguri', 'SolaimanLipi', 'Kalpurush', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedDate] = useState<Date>(new Date());

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await api.inventory.list();
      const safeData = Array.isArray(data) ? data : [];
      setProducts(safeData.map(p => ({
        id: String(p.id),
        name: p.name,
        category: p.category_name || 'অন্যান্য',
        brand: p.brand || '',
        buyPrice: Number(p.purchase_price || 0),
        sellPrice: Number(p.sell_price || 0),
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        alertThreshold: Number(p.min_stock || 10),
      })));
    } catch (err) {
      console.error('Error loading inventory for stock sheet:', err);
      toast.error(t('stockSheet.loadError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      await fetchProducts();
    })();
  }, []);

  const totalStockValue = useMemo(() => {
    return products.reduce((acc, p) => acc + (p.buyPrice * p.stock), 0);
  }, [products]);

  const categories = useMemo(() => {
    const known = ['রড', 'সিমেন্ট', 'রিং', 'অন্যান্য'];
    const dynamic = Array.from(new Set(products.map(p => p.category || 'অন্যান্য')));
    return ['all', ...known.filter(k => dynamic.includes(k)), ...dynamic.filter(d => !known.includes(d))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || 
                          p.brand.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [products, activeCategory, search]);

  const printCategories = useMemo(() => {
    const knownOrder = ['রড', 'সিমেন্ট', 'রিং', 'অন্যান্য'];
    const allCategories = Array.from(new Set(products.map(p => p.category || 'অন্যান্য')));
    const sortedCats = [
      ...knownOrder.filter(c => allCategories.includes(c)),
      ...allCategories.filter(c => !knownOrder.includes(c))
    ];
    return sortedCats.filter(c => products.some(p => p.category === c));
  }, [products]);

  return (
    <Shell>
      <div className="space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/reports">
              <Button variant="ghost" size="sm" className="rounded-xl font-bengali text-slate-600 hover:text-slate-900 gap-1.5 border border-slate-200">
                <ArrowLeft className="w-4 h-4" />
                {t('stockSheet.backToHub')}
              </Button>
            </Link>
            <div>
              <h2 className="text-lg sm:text-2xl font-bold text-slate-900 font-bengali flex items-center gap-2">
                <Package className="w-5 h-5 sm:w-6 sm:h-6 text-orange-600 shrink-0" />
                {t('stockSheet.pageTitle')}
              </h2>
              <p className="text-slate-500 font-bengali text-xs">
                {t('stockSheet.pageSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => fetchProducts()}
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-slate-200 text-slate-700 font-bengali text-xs gap-1.5"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
              {t('stockSheet.refresh')}
            </Button>
            <Button
              onClick={() => printElement('stock-sheet-printable-wrapper')}
              className="flex-1 sm:flex-initial h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bengali font-bold text-xs gap-2 rounded-xl shadow-xs cursor-pointer active:scale-95 transition-all px-4"
            >
              <Printer className="w-4 h-4" />
              {t('stockSheet.printSheetBtn')}
            </Button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 font-bengali">
          <Card className="border-slate-200 shadow-sm rounded-2xl sm:rounded-xl bg-white">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold truncate">{t('stockSheet.statTotalProducts')}</p>
              <p className="text-base sm:text-xl font-black text-slate-800 mt-1 truncate">{t('stockSheet.itemsCount', { count: formatDigits(products.length, lang) })}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm rounded-2xl sm:rounded-xl bg-white">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold truncate">{t('stockSheet.statTotalCategories')}</p>
              <p className="text-base sm:text-xl font-black text-blue-600 mt-1 truncate">{t('stockSheet.categoriesCount', { count: formatDigits(printCategories.length, lang) })}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm rounded-2xl sm:rounded-xl bg-white">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold truncate">{t('stockSheet.statReportDate')}</p>
              <p className="text-sm sm:text-lg font-black text-emerald-600 mt-1 truncate">{formatSheetDate(selectedDate, 'dd MMMM - yyyy', lang)}</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 shadow-sm rounded-2xl sm:rounded-xl bg-white">
            <CardContent className="p-3 sm:p-4">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold truncate">{t('stockSheet.statTotalStockValue')}</p>
              <p className="text-base sm:text-xl font-black text-orange-600 mt-1 truncate">{formatCurrency(totalStockValue, lang, true)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Interactive Stock Preview Card */}
        <Card className="border-slate-200 shadow-sm rounded-2xl bg-white overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/60 font-bengali">
            <div className="relative flex-1 w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder={t('stockSheet.searchPlaceholder')} 
                value={search} 
                onChange={e => setSearch(e.target.value)} 
                className="pl-9 bg-white border-slate-200 text-xs rounded-xl" 
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5 sm:pb-0">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                    activeCategory === cat 
                      ? 'bg-orange-600 text-white shadow-xs' 
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  )}
                >
                  {cat === 'all' ? t('stockSheet.allCategories') : td(cat)}
                </button>
              ))}
            </div>
          </div>

          <CardContent className="p-0">
            {/* Mobile Stock Cards (md:hidden) */}
            <div className="md:hidden p-3 space-y-2.5 bg-slate-50/50 font-bengali">
              {loading ? (
                <div className="text-center py-12 text-slate-400 font-bold text-xs">{t('stockSheet.loading')}</div>
              ) : filteredProducts.length === 0 ? (
                <div className="text-center py-12 text-slate-400 font-bold text-xs bg-white rounded-2xl border border-dashed border-slate-200">
                  {t('stockSheet.noProductsFound')}
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const itemValue = p.buyPrice * p.stock;
                  const stockInfo = formatDualStock(p.stock, p.unit, p.category, lang);
                  const isLow = p.stock <= p.alertThreshold;
                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "rounded-2xl bg-white border border-slate-200/90 border-l-4 shadow-xs overflow-hidden",
                        isLow ? "border-l-rose-500" : "border-l-emerald-500"
                      )}
                    >
                      <div className="p-3.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-black text-slate-900 text-sm truncate">{p.name}</p>
                          {p.brand && <p className="text-[11px] text-slate-400 font-medium truncate">{p.brand}</p>}
                        </div>
                        <span className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0",
                          p.category === 'রড' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                          p.category === 'সিমেন্ট' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                          p.category === 'রিং' ? 'bg-purple-50 text-purple-700 border border-purple-100' :
                          'bg-slate-100 text-slate-600'
                        )}>
                          {td(p.category)}
                        </span>
                      </div>
                      <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2.5 grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">{t('stockSheet.colBuyRate')}</span>
                          <span className="font-bold text-slate-700">{p.buyPrice > 0 ? formatCurrency(p.buyPrice, lang, true) : '—'}</span>
                        </div>
                        <div className="text-center">
                          <span className="text-[10px] text-slate-400 font-semibold block">{t('stockSheet.colCurrentStock')}</span>
                          <span className={cn("font-black", isLow ? "text-rose-600" : "text-slate-800")}>{stockInfo.main}</span>
                          {stockInfo.sub && <span className="text-[9px] text-slate-500 block font-semibold">{stockInfo.sub}</span>}
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-semibold block">{t('stockSheet.colTotalValue')}</span>
                          <span className="font-black text-slate-900">{itemValue > 0 ? formatCurrency(itemValue, lang, true) : '—'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Stock Table (hidden md:block) */}
            <div className="hidden md:block overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-bengali text-slate-500 text-[11px] font-bold py-3">{t('stockSheet.colProductName')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] font-bold">{t('stockSheet.colCategory')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] font-bold text-right">{t('stockSheet.colBuyRate')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] font-bold text-center">{t('stockSheet.colCurrentStock')}</TableHead>
                  <TableHead className="font-bengali text-slate-500 text-[11px] font-bold text-right">{t('stockSheet.colTotalValue')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-16 text-slate-400 font-bengali">{t('stockSheet.loading')}</TableCell></TableRow>
                ) : filteredProducts.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-16 text-slate-400 font-bengali">{t('stockSheet.noProductsFound')}</TableCell></TableRow>
                ) : filteredProducts.map((p) => {
                  const itemValue = p.buyPrice * p.stock;
                  return (
                    <TableRow key={p.id} className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors font-bengali">
                      <TableCell className="p-3 font-bold text-slate-900 text-sm">
                        {p.name}
                        {p.brand && <span className="text-xs text-slate-400 block font-normal">{p.brand}</span>}
                      </TableCell>
                      <TableCell>
                        <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold uppercase", 
                          p.category === 'রড' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 
                          p.category === 'সিমেন্ট' ? 'bg-amber-50 text-amber-700 border border-amber-100' : 
                          p.category === 'রিং' ? 'bg-purple-50 text-purple-700 border border-purple-100' : 
                          'bg-slate-100 text-slate-600'
                        )}>
                          {td(p.category)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-bold text-slate-700 text-sm">
                        {p.buyPrice > 0 ? formatCurrency(p.buyPrice, lang, true) : '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        {(() => {
                          const stockInfo = formatDualStock(p.stock, p.unit, p.category, lang);
                          return (
                            <div className="flex flex-col items-center">
                              <span className={cn("font-black text-sm", p.stock <= p.alertThreshold ? 'text-rose-600' : 'text-slate-800')}>
                                {stockInfo.main}
                              </span>
                              {stockInfo.sub && <span className="text-[10px] text-slate-500 font-semibold">{stockInfo.sub}</span>}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-right font-black text-slate-900 text-sm">
                        {itemValue > 0 ? formatCurrency(itemValue, lang, true) : '—'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          </CardContent>
        </Card>

        {/* Live Sheet View Container (styled identical to print) */}
        <div className="mt-8 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-slate-800 font-bengali flex items-center gap-2">
              <Printer className="w-4 h-4 text-emerald-600" />
              {t('stockSheet.printPreviewTitle')}
            </h3>
            <Button
              onClick={() => printElement('stock-sheet-printable-wrapper')}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bengali text-xs font-bold rounded-lg shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              {t('stockSheet.printBtn')}
            </Button>
          </div>

          <div className="bg-slate-100 p-2.5 sm:p-8 rounded-2xl border border-slate-200 flex justify-center">
            {/* Printed Sheet Preview */}
            <div 
              className="bg-white text-black p-4 sm:p-6 shadow-md rounded border border-black/20 w-full max-w-[750px] overflow-x-auto font-bengali text-[13px] leading-tight"
            >
              <table 
                style={{ 
                  width: '100%', 
                  borderCollapse: 'collapse', 
                  border: '2px solid #000000',
                  fontFamily: printFont
                }}
              >
                <thead>
                  {/* Header Row 1: Shop Name */}
                  <tr>
                    <th 
                      colSpan={4} 
                      style={{ 
                        border: '1.5px solid #000000', 
                        padding: '8px 4px', 
                        textAlign: 'center', 
                        fontSize: '18px', 
                        fontWeight: 900,
                        color: '#000000'
                      }}
                    >
                      {shopName}{shopSettings.address ? ` — ${shopSettings.address}` : ''}
                    </th>
                  </tr>
                  {/* Header Row 2: Stock */}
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
                      {pt('stockSheet.sheetStockHeader')}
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
                      {formatSheetDate(selectedDate, 'dd MMMM - yyyy', pLang)}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {printCategories.map((catName, catIdx) => {
                    const catProducts = products.filter(p => p.category === catName);
                    if (catProducts.length === 0) return null;

                    const catTotalQty = catProducts.reduce((sum, p) => sum + Number(p.stock || 0), 0);
                    const catTotalVal = catProducts.reduce((sum, p) => sum + (Number(p.buyPrice || 0) * Number(p.stock || 0)), 0);
                    const categoryTitle = pt('stockSheet.categoryStockTitle', { category: translateDomainValue(catName, pLang) });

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
                                {formatSheetQty(prod.stock, catName, pLang)}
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
                                {formatSheetRate(prod.buyPrice, catName, pLang)}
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
                                {formatSheetValue(rowVal, catName, pLang)}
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
                            {pt('stockSheet.subtotalLabel')}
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
                            {formatSheetQty(catTotalQty, catName, pLang)}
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
                            {formatSheetValue(catTotalVal, catName, pLang)}
                          </td>
                        </tr>

                        {/* Spacing empty row between categories */}
                        {catIdx < printCategories.length - 1 && (
                          <tr style={{ height: '18px', pageBreakInside: 'avoid' }}>
                            <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                            <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                            <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                            <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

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
                      {pt('stockSheet.grandTotalLabel')}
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
                      {formatGrandTotal(totalStockValue, pLang)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

      {/* Hidden container for printElement targeting */}
      <div 
        id="stock-sheet-printable-wrapper" 
        className="hidden print:block font-bengali text-black text-[13px] leading-tight p-2"
        style={{ color: '#000000', backgroundColor: '#ffffff', width: '100%', maxWidth: '750px', margin: '0 auto', minHeight: '275mm', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
      >
        <table 
          style={{ 
            width: '100%', 
            borderCollapse: 'collapse', 
            border: '2px solid #000000',
            fontFamily: printFont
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
                {shopName}{shopSettings.address ? ` — ${shopSettings.address}` : ''}
              </th>
            </tr>
            {/* Header Row 2: Stock */}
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
                {pt('stockSheet.sheetStockHeader')}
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
                {formatSheetDate(selectedDate, 'dd MMMM - yyyy', pLang)}
              </th>
            </tr>
          </thead>

          <tbody>
            {printCategories.map((catName, catIdx) => {
              const catProducts = products.filter(p => p.category === catName);
              if (catProducts.length === 0) return null;

              const catTotalQty = catProducts.reduce((sum, p) => sum + Number(p.stock || 0), 0);
              const catTotalVal = catProducts.reduce((sum, p) => sum + (Number(p.buyPrice || 0) * Number(p.stock || 0)), 0);
              const categoryTitle = pt('stockSheet.categoryStockTitle', { category: translateDomainValue(catName, pLang) });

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
                          {formatSheetQty(prod.stock, catName, pLang)}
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
                          {formatSheetRate(prod.buyPrice, catName, pLang)}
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
                          {formatSheetValue(rowVal, catName, pLang)}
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
                      {pt('stockSheet.subtotalLabel')}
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
                      {formatSheetQty(catTotalQty, catName, pLang)}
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
                      {formatSheetValue(catTotalVal, catName, pLang)}
                    </td>
                  </tr>

                  {/* Spacing empty row between categories */}
                  {catIdx < printCategories.length - 1 && (
                    <tr style={{ height: '18px', pageBreakInside: 'avoid' }}>
                      <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                      <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                      <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                      <td style={{ border: '1.5px solid #000000', padding: '5px 8px' }}></td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}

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
                {pt('stockSheet.grandTotalLabel')}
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
                {formatGrandTotal(totalStockValue, pLang)}
              </td>
            </tr>
          </tbody>
        </table>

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
            <img src={DEVELOPER_LOGO_BASE64} alt="" style={{ height: '14px', width: '14px', objectFit: 'contain', opacity: 0.65, filter: 'grayscale(100%)', borderRadius: '2px' }} />
            <span style={{ border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#64748b', fontSize: '7px', fontWeight: 700, padding: '0.5px 3px', borderRadius: '2px', textTransform: 'uppercase' }}>SYS</span>
            <span>{pt('stockSheet.poweredBy')} <strong style={{ color: '#475569', fontWeight: 600 }}>Hasanah Tech Solution</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontFamily: 'monospace', fontSize: '8.5px' }}>
            <span>www.hasanahtech.vercel.app</span>
            <span style={{ color: '#cbd5e1' }}>•</span>
            <span>{pt('stockSheet.hotline')} <strong style={{ color: '#475569', fontWeight: 600 }}>{formatDigits('01349345353', pLang)}</strong></span>
          </div>
        </div>
      </div>
    </Shell>
  );
}
