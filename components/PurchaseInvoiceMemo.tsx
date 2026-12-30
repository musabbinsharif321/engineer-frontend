'use client';

import React, { useState } from 'react';
import { format } from 'date-fns';
import { Printer, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDigits, numberToWords, parseProductDetails } from '@/lib/bengaliUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { printElement } from '@/lib/printUtils';
import { MobileMemoPreviewScaler } from '@/components/MobileMemoPreviewScaler';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type TranslationKey, type TranslationParams } from '@/lib/i18n';

export interface PurchaseItem {
  id?: string;
  name: string;
  brand?: string;
  variant?: string;
  quantity: number;
  price: number;
  unit?: string;
  discount?: number;
  bundle?: number;
}

export interface PurchaseInvoiceMemoProps {
  invoice: {
    id: string;
    purchaseId?: string;
    supplierName?: string;
    contactPerson?: string;
    supplierPhone?: string;
    supplierAddress?: string;
    businessName?: string;
    supplierId?: string;
    items?: PurchaseItem[];
    subtotal?: number;
    discount?: number;
    shippingCost?: number;
    transportCost?: number;
    laborCost?: number;
    totalAmount?: number;
    paidAmount?: number;
    dueAmount?: number;
    previousSupplierDue?: number;
    paymentStatus?: string;
    paymentMethod?: string;
    createdAt?: any;
    vehicleNo?: string;
    driverName?: string;
    driverPhone?: string;
    deliveryAddress?: string;
    unloadingSite?: string;
    deliveryFrom?: string;
    deliveryTo?: string;
    preparedBy?: string;
    operatorName?: string;
    authorizedBy?: string;
    receivedBy?: string;
    warehouse?: string;
    targetWarehouse?: string;
    note?: string;
    notes?: string;
  };
  shopInfo?: {
    name?: string;
    tagline?: string;
    address?: string;
    phone?: string;
    email?: string;
    terms?: string;
    proprietor?: string;
    website?: string;
  };
  type?: 'purchase' | 'voucher';
  showPrintButton?: boolean;
}

export const PurchaseInvoiceMemo: React.FC<PurchaseInvoiceMemoProps> = ({
  invoice,
  shopInfo: propShopInfo,
  type = 'purchase',
  showPrintButton = true
}) => {
  const { shopName, settings: globalSettings } = useShopSettings();
  const { t, effectivePrintLang } = useLanguage();
  const pLang = effectivePrintLang;
  const pt = (key: TranslationKey, params?: TranslationParams) => translate(pLang, key, params);
  const ptd = (val: string | null | undefined) => translateDomainValue(val, pLang);
  const pDig = (val: string | number | undefined | null) => formatDigits(val, pLang);
  const pCur = (val: number) => pDig(Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }));

  const handleTriggerPrint = () => {
    printElement('printable-memo-wrapper', pLang);
  };

  const [shop] = useState(() => {
    const defaultShop = {
      name: '',
      proprietor: '',
      tagline: '',
      address: '',
      phone: '',
      email: '',
      website: '',
      software: 'Hasanah Tech Solution',
      softwareCompany: 'Hasanah Tech Solution',
      softwarePhone: '01349345353',
      softwareWebsite: 'www.hasanahtech.vercel.app'
    };

    let customPromo: any = {};
    if (typeof window !== 'undefined') {
      try {
        const promoSaved = localStorage.getItem('softwarePromoInfo');
        if (promoSaved) customPromo = JSON.parse(promoSaved);
      } catch (e) {}
    }

    if (propShopInfo) {
      return { ...defaultShop, ...propShopInfo, ...customPromo };
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('shopInfo');
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            name: parsed.name || defaultShop.name,
            proprietor: parsed.proprietor || defaultShop.proprietor,
            tagline: parsed.tagline || defaultShop.tagline,
            address: parsed.address || defaultShop.address,
            phone: parsed.phone || defaultShop.phone,
            email: parsed.email || defaultShop.email,
            website: parsed.website || defaultShop.website,
            software: parsed.software || defaultShop.software,
            softwareCompany: customPromo.softwareCompany || parsed.softwareCompany || defaultShop.softwareCompany,
            softwarePhone: customPromo.softwarePhone || parsed.softwarePhone || defaultShop.softwarePhone,
            softwareWebsite: customPromo.softwareWebsite || parsed.softwareWebsite || defaultShop.softwareWebsite
          };
        }
      } catch (e) {
        console.error(e);
      }
    }
    return { ...defaultShop, ...customPromo };
  });

  // Format Date & Time
  const rawDate = invoice?.createdAt;
  const d = rawDate?.toDate ? rawDate.toDate() : (rawDate ? new Date(rawDate) : new Date());
  let dateStr = '';
  try {
    dateStr = pDig(format(d, 'dd/MM/yyyy'));
  } catch {
    dateStr = pDig(format(new Date(), 'dd/MM/yyyy'));
  }

  // Parse meta notes if stored as JSON
  let meta: any = {};
  let cleanUserNote = invoice?.note || (invoice as any)?.notes || '';
  if (cleanUserNote && typeof cleanUserNote === 'string' && cleanUserNote.trim().startsWith('{')) {
    try {
      const firstLine = cleanUserNote.split('\n')[0];
      meta = JSON.parse(firstLine);
      cleanUserNote = meta.userNote !== undefined ? meta.userNote : cleanUserNote.substring(firstLine.length).trim();
    } catch {
      // not json
    }
  }

  const effectiveVehicleNo = invoice.vehicleNo || meta.vehicleNo || '';
  const effectiveDriverName = invoice.driverName || meta.driverName || '';
  const effectiveDriverPhone = invoice.driverPhone || meta.driverPhone || '';
  const effectiveDeliveryAddress = invoice.deliveryAddress || invoice.unloadingSite || meta.deliveryAddress || meta.unloadingSite || invoice.supplierAddress || '';
  const effectivePreparedBy = invoice.preparedBy || invoice.operatorName || meta.preparedBy || meta.operatorName || pt('printMemos.cashierFallback');
  const effectiveAuthorizedBy = invoice.authorizedBy || meta.authorizedBy || pt('printMemos.accountantFallback');
  const effectiveReceivedBy = invoice.receivedBy || meta.receivedBy || pt('printMemos.managerFallback');
  const effectiveWarehouse = invoice.warehouse || invoice.targetWarehouse || meta.warehouse || meta.targetWarehouse || pt('printMemos.mainWarehouseFallback');
  
  const effectivePreviousSupplierDue = Number(
    invoice.previousSupplierDue !== undefined ? invoice.previousSupplierDue :
    (invoice as any).previousBalance !== undefined ? (invoice as any).previousBalance :
    (invoice as any).previous_due !== undefined ? (invoice as any).previous_due :
    (invoice as any).supplier_due !== undefined ? (invoice as any).supplier_due :
    (invoice as any).supplier?.due !== undefined ? (invoice as any).supplier?.due :
    meta.previousSupplierDue !== undefined ? meta.previousSupplierDue :
    meta.previousDue !== undefined ? meta.previousDue :
    0
  );

  const effectivePaymentMethodName = meta.paymentMethodName || invoice.paymentMethod || 'Cash';
  const pmLower = effectivePaymentMethodName.toLowerCase();
  const isBankToBank = pmLower.includes('banktobank') || pmLower.includes('ব্যাংক-টু-ব্যাংক');
  const isBank = pmLower.includes('bank') || pmLower.includes('ব্যাংক');
  const isCheque = pmLower.includes('cheque') || pmLower.includes('check') || pmLower.includes('চেক');
  const isSplit = pmLower.includes('split') || pmLower.includes('স্প্লিট');

  const shopBank = (invoice as any).receiverShopBank || (invoice as any).selectedShopBank || meta.selectedShopBank || meta.receiverShopBank || '';
  const supplierBank = (invoice as any).supplierBankName || meta.supplierBankName || (invoice as any).bankName || meta.bankName || '';
  const supplierAcc = (invoice as any).supplierAccountNo || meta.supplierAccountNo || (invoice as any).accountNo || meta.accountNo || '';
  const txnRef = (invoice as any).supplierTxnRef || meta.supplierTxnRef || (invoice as any).transactionRef || meta.transactionRef || meta.txnRef || '';
  const chqNo = (invoice as any).chequeNo || meta.chequeNo || '';
  const chqDate = (invoice as any).chequeDate || meta.chequeDate || '';
  const cashPaid = Number((invoice as any).cashPaidAmount || meta.cashPaidAmount || 0);
  const chequePaid = Number((invoice as any).chequePaidAmount || meta.chequePaidAmount || 0);

  const items = (invoice.items && invoice.items.length > 0) ? invoice.items : [];
  const effectiveShippingCost = Number(invoice.transportCost || invoice.shippingCost || meta.shippingCost || meta.transportCost || 0);
  const effectiveLaborCost = Number(invoice.laborCost || meta.laborCost || 0);
  const shippingPayer = (invoice as any).shippingPayer || meta.shippingPayer || 'shop';
  const laborPayer = (invoice as any).laborPayer || meta.laborPayer || 'shop';

  const totalExtra = effectiveShippingCost + effectiveLaborCost;
  const totalQtySum = items.reduce((a, i) => a + Number(i.quantity || 0), 0);
  const extraPerUnit = totalQtySum > 0 ? (totalExtra / totalQtySum) : 0;

  const storedItemsSum = items.reduce((sum, i) => sum + (Number(i.price || 0) * Number(i.quantity || 0)), 0);
  const invoiceTotalInRecord = Number(invoice.totalAmount || 0);

  let isStoredAsLandedCost = false;
  if (totalExtra > 0 && storedItemsSum > 0 && invoiceTotalInRecord > 0) {
    if (Math.abs(storedItemsSum - invoiceTotalInRecord) <= 1.0 || (storedItemsSum + totalExtra - invoiceTotalInRecord) > 1.0) {
      isStoredAsLandedCost = true;
    }
  }
  const invoiceWacApplied = meta.wacApplied !== undefined
    ? (meta.wacApplied !== false && meta.wacApplied !== 'false' && meta.wacApplied !== 0)
    : true;
  const isLandedAuto = meta.isLandedCostAuto !== false && meta.isLandedCostAuto !== 'false' && meta.isLandedCostAuto !== 0;
  const showLandedBreakdown = extraPerUnit > 0 && ((invoiceWacApplied && isLandedAuto) || isStoredAsLandedCost);

  const subtotal = isStoredAsLandedCost 
    ? Math.max(0, storedItemsSum - totalExtra)
    : (invoice.subtotal ? Number(invoice.subtotal) : storedItemsSum);

  const commission = Number((invoice as any).commission !== undefined ? (invoice as any).commission : (meta.commission !== undefined ? meta.commission : (meta.commissionAmount || 0)));
  const commissionRate = Number((invoice as any).commissionRate !== undefined ? (invoice as any).commissionRate : (meta.commissionRate || 0));
  const commissionAdjustment = (invoice as any).commissionAdjustment || meta.commissionAdjustment || 'pending';
  const commissionDeduction = commissionAdjustment === 'deduct' ? commission : 0;

  const totalAmount = Math.max(0, subtotal - commissionDeduction + effectiveShippingCost + effectiveLaborCost);
  const paidAmount = Number(invoice.paidAmount !== undefined ? invoice.paidAmount : 0);
  const dueAmount = Number(invoice.dueAmount !== undefined ? invoice.dueAmount : Math.max(0, totalAmount - paidAmount));
  const grandTotalPayable = totalAmount + effectivePreviousSupplierDue;
  const finalGrandDue = Math.max(0, grandTotalPayable - paidAmount);

  // Memo number format
  const memoNo = invoice.id 
    ? (invoice.id.startsWith('INV') || invoice.id.startsWith('PUR') ? invoice.id : `PUR-${invoice.id.slice(-6).toUpperCase()}`)
    : 'PUR-000101';

  const isPaid = dueAmount <= 0;
  const isPartial = paidAmount > 0 && dueAmount > 0;
  const paymentStatusText = isPaid ? pt('printMemos.statusPaid') : isPartial ? pt('printMemos.statusPartial') : pt('printMemos.statusDue');
  const displayTagline = shop.tagline || pt('printMemos.defaultTagline');

  return (
    <div className="w-full font-bengali overflow-x-auto print:overflow-visible">
      {/* Top bar preview button */}
      {showPrintButton && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white p-3 px-3.5 sm:px-6 rounded-t-2xl print:hidden shadow-md">
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileText className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{t('printMemos.purchasePreviewHeader')}</span>
          </div>
          <button
            type="button"
            onClick={handleTriggerPrint}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-black px-5 py-2 rounded-xl flex items-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer border border-blue-500"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>{t('printMemos.printInvoiceBtn')}</span>
          </button>
        </div>
      )}

      {/* --- EDITORIAL MINIMALIST PURCHASE INVOICE SHEET (EXACT REFERENCE MATCH) --- */}
      <MobileMemoPreviewScaler baseWidth={760}>
      <div
        id="printable-memo-wrapper"
        style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', var(--font-bengali), monospace" }}
        className={cn(
          "w-full min-w-[680px] max-w-[820px] min-h-[1060px] mx-auto bg-[#FCFBF9] text-[#231F1A] px-14 py-12 flex flex-col print:bg-white print:min-w-0 print:min-h-[272mm] print:shadow-none print:border-none print:px-8 print:py-6 print:m-0 print:w-full print:max-w-none print:rounded-none",
          !showPrintButton && "rounded-2xl"
        )}
      >
        {(() => {
          const shopAddr = propShopInfo?.address || globalSettings.address || shop.address || '';
          const shopPhone = propShopInfo?.phone || globalSettings.phone || shop.phone || '';
          const shopEmail = propShopInfo?.email || globalSettings.email || shop.email || '';
          const shopWeb = propShopInfo?.website || shop.website || '';
          const pmLabel = isBankToBank ? pt('printMemos.pmBankToBank') :
            isBank ? pt('printMemos.pmBank') :
            isCheque ? pt('printMemos.pmCheque') :
            isSplit ? pt('printMemos.pmSplit') :
            pt('printMemos.pmCash');

          return (
            <>
              {/* --- TOP & MIDDLE CONTENT --- */}
              <div>
                {/* --- 1. TOP HEADER --- */}
                <div>
                  {/* Top row: Tagline pill + PURCHASE label */}
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span className="inline-block border border-[#231F1A] rounded-full px-4 py-1 text-[10px] uppercase tracking-[0.18em] text-[#231F1A]">
                        {displayTagline || pt('printMemos.chalanTypePurchase')}
                      </span>
                    </div>
                    <span className="text-[13px] uppercase tracking-[0.22em] text-[#231F1A]">
                      {pt('printMemos.purchaseTitle')}
                    </span>
                  </div>

                  {/* Main title row: Pure Typographic Brand + Memo Number */}
                  <div className="flex items-baseline justify-between gap-6 mt-4">
                    <h1
                      style={{ fontFamily: "Inter, var(--font-sans), var(--font-bengali), sans-serif" }}
                      className="text-[38px] font-medium tracking-[-0.02em] text-[#231F1A] leading-none truncate"
                    >
                      {propShopInfo?.name || shopName}
                    </h1>
                    <div
                      style={{ fontFamily: "Inter, var(--font-sans), ui-monospace, sans-serif" }}
                      className="text-[30px] font-normal tracking-[-0.01em] text-[#231F1A] leading-none shrink-0"
                    >
                      #{pDig(memoNo)}
                    </div>
                  </div>

                  {/* Sub-meta row */}
                  <div className="flex items-center justify-between gap-4 text-[11px] text-[#8A8279] mt-2.5">
                    <p className="truncate">
                      &gt; {[shopAddr, shopPhone ? pDig(shopPhone) : ''].filter(Boolean).join(' • ') || (propShopInfo?.name || shopName)}
                    </p>
                    <p className="shrink-0">
                      {pt('printMemos.chalanDate')} {dateStr}
                    </p>
                  </div>

                  {/* Signature Double Hairline Rule */}
                  <div className="mt-6 border-t border-[#231F1A] pt-[3px]">
                    <div className="border-t border-[#231F1A]" />
                  </div>
                </div>

                {/* --- 2. 3-COLUMN METADATA BLOCK (SUPPLIER | WAREHOUSE | META) --- */}
                <div className="grid grid-cols-12 gap-6 py-7 text-[11px] leading-[1.65]">
                  {/* Column 1: Supplier */}
                  <div className="col-span-4 space-y-0.5">
                    <p className="text-[#8A8279] mb-1.5">{pt('printMemos.supplierInfoTitle')}:</p>
                    <p className="text-[13px] font-bold text-[#231F1A]">
                      {invoice.supplierName || pt('printMemos.generalSupplierFallback')}
                    </p>
                    {invoice.businessName && <p className="text-[#231F1A]">{invoice.businessName}</p>}
                    {invoice.contactPerson && invoice.contactPerson !== invoice.supplierName && (
                      <p className="text-[#231F1A]">{invoice.contactPerson}</p>
                    )}
                    {invoice.supplierAddress && <p className="text-[#231F1A]">{invoice.supplierAddress}</p>}
                    {invoice.supplierPhone && <p className="text-[#8A8279]">{pDig(invoice.supplierPhone)}</p>}
                  </div>

                  {/* Column 2: Receiving Shop / Warehouse */}
                  <div className="col-span-4 space-y-0.5">
                    <p className="text-[#8A8279] mb-1.5">{pt('printMemos.destWarehouseLabel')}:</p>
                    <p className="text-[13px] font-bold text-[#231F1A]">
                      {propShopInfo?.name || shopName}
                    </p>
                    <p className="text-[#231F1A]">{effectiveWarehouse}</p>
                    {shopAddr && <p className="text-[#231F1A]">{shopAddr}</p>}
                    {shopPhone && <p className="text-[#8A8279]">{pDig(shopPhone)}</p>}
                    {shopEmail && <p className="text-[#8A8279]">{shopEmail}</p>}
                    {shopWeb && <p className="text-[#8A8279]">{shopWeb}</p>}
                  </div>

                  {/* Column 3: Compact Meta Key-Value Table */}
                  <div className="col-span-4 space-y-1">
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-5 text-[#8A8279]">{pt('printMemos.chalanDate')}</span>
                      <span className="col-span-7 text-[#231F1A]">{dateStr}</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-5 text-[#8A8279]">{pt('printMemos.paymentMethodLabel')}</span>
                      <span className="col-span-7 text-[#231F1A]">{pmLabel}</span>
                    </div>
                    {invoice.purchaseId && invoice.purchaseId !== memoNo && (
                      <div className="grid grid-cols-12 gap-2">
                        <span className="col-span-5 text-[#8A8279]">{pt('printMemos.purchaseRefNoLabel')}</span>
                        <span className="col-span-7 text-[#231F1A] truncate">{pDig(invoice.purchaseId)}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-5 text-[#8A8279]">CCY</span>
                      <span className="col-span-7 text-[#231F1A]">BDT</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <span className="col-span-5 text-[#8A8279]">{pt('printMemos.paymentStatus')}</span>
                      <span className="col-span-7 text-[#231F1A] flex items-center gap-1.5">
                        <span className="text-[12px] leading-none">
                          {isPaid ? '●' : isPartial ? '◐' : '○'}
                        </span>
                        <span>{paymentStatusText}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* --- 3. MINIMALIST ITEM TABLE (DASHED ROW DIVIDERS) --- */}
                <div className="mt-2">
                  <table className="w-full text-[11.5px] border-collapse">
                    <thead>
                      <tr className="border-t border-b border-[#231F1A] text-[10px] uppercase tracking-[0.14em] text-[#8A8279]">
                        <th className="py-3 pr-2 text-left font-normal w-[10%]">{pt('printMemos.colSl')}</th>
                        <th className="py-3 px-2 text-left font-normal w-[46%]">{pt('printMemos.colProductDesc')}</th>
                        <th className="py-3 px-2 text-right font-normal w-[12%]">{pt('printMemos.colQty')}</th>
                        <th className="py-3 px-2 text-right font-normal w-[16%]">{pt('printMemos.colUnitBuyRate')}</th>
                        <th className="py-3 pl-2 text-right font-normal w-[16%]">{pt('printMemos.colTotalBuyPrice')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.length === 0 ? (
                        <tr className="border-b border-dashed border-[#D6D1CA]">
                          <td colSpan={5} className="py-8 text-center text-[#8A8279]">
                            {pt('printMemos.noProductsRecorded')}
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => {
                          const storedPrice = Number(item.price || 0);
                          const itemQty = Number(item.quantity || 0);

                          const baseUnitPrice = isStoredAsLandedCost
                            ? Math.max(0, storedPrice - extraPerUnit)
                            : storedPrice;

                          const landedUnitPrice = isStoredAsLandedCost
                            ? storedPrice
                            : baseUnitPrice + extraPerUnit;

                          const baseItemTotal = baseUnitPrice * itemQty;
                          const landedItemTotal = landedUnitPrice * itemQty;

                          const variantVal = item.variant || parseProductDetails(item).sizeName || '';
                          const bundleInfo = item.bundle ? pt('printMemos.bundleCountParen', { count: pDig(item.bundle) }) : '';
                          const metaParts = [
                            item.brand || '',
                            variantVal ? (variantVal === 'OPC' || variantVal === 'PCC' ? variantVal : ptd(variantVal)) : '',
                            bundleInfo,
                          ].filter(Boolean);

                          return (
                            <tr key={idx} className="border-b border-dashed border-[#D6D1CA] text-[#231F1A]">
                              <td className="py-4 pr-2 text-left text-[11px] text-[#8A8279] align-top">
                                {pDig(`000-${String(idx + 1).padStart(2, '0')}`)}
                              </td>
                              <td className="py-4 px-2 text-left align-top">
                                <div className="text-[#231F1A] leading-snug">{item.name}</div>
                                {metaParts.length > 0 && (
                                  <div className="text-[10.5px] text-[#8A8279] mt-0.5">
                                    {metaParts.join(' • ')}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-2 text-right whitespace-nowrap align-top">
                                <span>{pDig(itemQty.toLocaleString('en-IN'))}</span>{' '}
                                <span className="text-[10.5px] text-[#8A8279]">{ptd(item.unit || 'পিস')}</span>
                              </td>
                              <td className="py-4 px-2 text-right whitespace-nowrap align-top">
                                <div>৳ {pCur(baseUnitPrice)}</div>
                                {showLandedBreakdown && (
                                  <div className="text-[9.5px] text-[#8A8279]" title={pt('printMemos.landedUnitTooltip')}>
                                    {pt('printMemos.withCostAmount', { amount: pCur(landedUnitPrice) })}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 pl-2 text-right whitespace-nowrap align-top">
                                <div>৳ {pCur(baseItemTotal)}</div>
                                {showLandedBreakdown && (
                                  <div className="text-[9.5px] text-[#8A8279]" title={pt('printMemos.landedTotalTooltip')}>
                                    {pt('printMemos.withCostAmount', { amount: pCur(landedItemTotal) })}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* --- 4. NOTES (LEFT) & TOTALS LEDGER (RIGHT) --- */}
                <div className="grid grid-cols-12 gap-10 pt-12 items-start keep-together">
                  {/* Left Column: Notes, In Words, Transport */}
                  <div className="col-span-6 space-y-2 text-[11px]">
                    <p className="text-[#8A8279]">{pt('printMemos.noteDescLabel')}:</p>
                    <div className="space-y-1.5 text-[#231F1A] leading-relaxed">
                      <p>
                        &gt; {pt('printMemos.totalInWords')}: {numberToWords(totalAmount, pLang)}
                      </p>
                      {(effectiveVehicleNo || effectiveDriverName || effectiveDriverPhone) && (
                        <p>
                          &gt; {[
                            effectiveVehicleNo ? `${pt('printMemos.vehicleNoLabel')}: ${pDig(effectiveVehicleNo)}` : '',
                            effectiveDriverName ? `${pt('printMemos.driverFullNameLabel')}: ${effectiveDriverName}${effectiveDriverPhone ? ` (${pDig(effectiveDriverPhone)})` : ''}` : '',
                          ].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      {cleanUserNote && (
                        <p>&gt; {cleanUserNote}</p>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Clean Editorial Totals */}
                  <div className="col-span-6 text-[11.5px]">
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center">
                        <span className="text-[#8A8279]">{pt('printMemos.totalProductBuyPrice')}</span>
                        <span className="text-[#231F1A]">৳ {pCur(subtotal)}</span>
                      </div>

                      {effectiveShippingCost > 0 && (
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">
                            {pt('printMemos.plusTransportFreight')} ({shippingPayer === 'supplier' ? pt('printMemos.supplierPaysLedger') : pt('printMemos.shopPaysShort')})
                          </span>
                          <span className="text-[#231F1A]">৳ {pCur(effectiveShippingCost)}</span>
                        </div>
                      )}

                      {effectiveLaborCost > 0 && (
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">
                            {pt('printMemos.plusUnloadingLabor')} ({laborPayer === 'supplier' ? pt('printMemos.supplierPaysLedger') : pt('printMemos.shopPaysShort')})
                          </span>
                          <span className="text-[#231F1A]">৳ {pCur(effectiveLaborCost)}</span>
                        </div>
                      )}

                      {commission > 0 && (
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">
                            {commissionAdjustment === 'pending' ? pt('printMemos.commissionPending') : pt('printMemos.commissionDeducted')}
                          </span>
                          <span className="text-[#231F1A]">
                            ৳ {commissionAdjustment === 'pending' ? '' : '-'}{pCur(commission)}
                          </span>
                        </div>
                      )}

                      {effectivePreviousSupplierDue > 0 && (
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">{pt('printMemos.plusPreviousPayableDue')}</span>
                          <span className="text-[#231F1A]">৳ {pCur(effectivePreviousSupplierDue)}</span>
                        </div>
                      )}
                    </div>

                    {/* Solid Hairline Rule + Hero Total */}
                    <div className="border-t border-[#231F1A] mt-5 pt-6">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-[12px] tracking-[0.2em] uppercase text-[#231F1A]">
                          {pt('printMemos.grandTotalPayableWithDue')}
                        </span>
                        <span
                          style={{ fontFamily: "Inter, var(--font-sans), ui-monospace, sans-serif" }}
                          className="text-[32px] font-normal tracking-tight text-[#231F1A] leading-none"
                        >
                          ৳ {pCur(grandTotalPayable)}
                        </span>
                      </div>

                      <div className="mt-4 space-y-1 text-[11px]">
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">{pt('printMemos.minusTodayPaid')}</span>
                          <span className="text-[#231F1A]">৳ {pCur(paidAmount)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[#8A8279]">{pt('printMemos.finalRemainingPayable')}</span>
                          <span className={finalGrandDue > 0 ? 'font-bold text-[#9F1239]' : 'text-[#231F1A]'}>
                            ৳ {pCur(finalGrandDue)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* --- 5. PINNED BOTTOM 3-COLUMN EDITORIAL FOOTER --- */}
              <div
                data-has-dev-footer="true"
                className="mt-auto pt-12 keep-together select-none"
              >
                <div className="border-t border-[#231F1A] pt-5 grid grid-cols-12 gap-6 items-start text-[10.5px] leading-[1.65]">
                  {/* Left: Payment Details */}
                  <div className="col-span-4 space-y-0.5 text-[#231F1A]">
                    <p className="text-[#8A8279]">{pt('printMemos.paymentDetailsTitle')}:</p>
                    <p>{pmLabel}</p>
                    {(isBank || isBankToBank) && (shopBank || supplierBank) && (
                      <p className="truncate">{shopBank || supplierBank}</p>
                    )}
                    {(isBank || isBankToBank) && supplierAcc && (
                      <p>Acc {pDig(supplierAcc)}</p>
                    )}
                    {(isBank || isBankToBank) && txnRef && (
                      <p>Ref {pDig(txnRef)}</p>
                    )}
                    {(isCheque || isSplit) && chqNo && (
                      <p>Chq {pDig(chqNo)}{chqDate ? ` • ${pDig(chqDate)}` : ''}</p>
                    )}
                    {isSplit && (
                      <p>Cash ৳{pCur(cashPaid)} / Chq ৳{pCur(chequePaid)}</p>
                    )}
                  </div>

                  {/* Center: Software Branding */}
                  <div className="col-span-4 space-y-0.5 text-[#231F1A]">
                    <p className="text-[#8A8279]">{pt('printMemos.poweredBy')}:</p>
                    <p>{shop.softwareCompany || 'Hasanah Tech Solution'}</p>
                    <p>Tel: {pDig(shop.softwarePhone || '01349345353')}</p>
                    {shop.softwareWebsite && <p className="text-[#8A8279]">{shop.softwareWebsite}</p>}
                  </div>

                  {/* Right: Thank You */}
                  <div className="col-span-4 text-right space-y-1">
                    <p className="text-[#8A8279]">{pt('printMemos.thankYouShort')}</p>
                    <p className="text-[15px] text-[#231F1A] leading-snug">
                      {pt('printMemos.constructionSupplierTag')}
                    </p>
                  </div>
                </div>
              </div>
            </>
          );
        })()}
      </div>
      </MobileMemoPreviewScaler>
    </div>
  );
};
