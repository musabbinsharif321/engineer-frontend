'use client';

import React, { useState } from 'react';
import { format } from 'date-fns';
import { Printer, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDigits, numberToWords, parseProductDetails, cleanLegacyBengaliText } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type TranslationKey, type TranslationParams } from '@/lib/i18n';
import { MobileMemoPreviewScaler } from '@/components/MobileMemoPreviewScaler';

export interface OrderItem {
  id?: string;
  name: string;
  price: number;
  quantity: number;
  unit?: string;
  discount?: number;
  brand?: string;
  variant?: string;
  bundle?: number | string;
  pieces?: number | string;
  weightKg?: number;
}

export interface InvoiceMemoProps {
  invoice: {
    id: string;
    customerName: string;
    customerPhone?: string;
    customerAddress?: string;
    siteName?: string;
    siteAddress?: string;
    siteContact?: string;
    contactPerson?: string;
    tin?: string;
    bin?: string;
    creditLimit?: number;
    totalAmount: number;
    paidAmount?: number;
    dueAmount?: number;
    previousBalance?: number;
    previousDue?: number;
    transportCost?: number;
    shippingCost?: number;
    laborCost?: number;
    discount?: number;
    subtotal?: number;
    vehicleNo?: string;
    driverInfo?: string;
    driverName?: string;
    driverPhone?: string;
    deliveryAddress?: string;
    deliveryFrom?: string;
    deliveryTo?: string;
    items: OrderItem[];
    createdAt: any;
    note?: string;
    notes?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    paymentMethodName?: string;
    bankName?: string;
    accountNo?: string;
    transactionRef?: string;
    selectedShopBank?: string;
    receiverShopBank?: string;
    senderBankName?: string;
    senderAccountNo?: string;
    senderTxnRef?: string;
    chequeNo?: string;
    chequeDate?: string;
    cashPaidAmount?: number;
    chequePaidAmount?: number;
    operatorName?: string;
    preparedBy?: string;
    authorizedBy?: string;
    receivedBy?: string;
    engineerId?: string;
    engineerName?: string;
    engineerPhone?: string;
  };
  shopInfo?: {
    name?: string;
    proprietor?: string;
    address?: string;
    description?: string;
    tagline?: string;
    dealership?: string;
    phone?: string;
    terms?: string;
    logoUrl?: string;
    email?: string;
    website?: string;
    software?: string;
    softwareCompany?: string;
    softwarePhone?: string;
    softwareWebsite?: string;
  };
  showPrintButton?: boolean;
  onClose?: () => void;
}

export const InvoiceMemo: React.FC<InvoiceMemoProps> = ({ 
  invoice, 
  shopInfo: propShopInfo,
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
      terms: '',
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
            tagline: parsed.tagline || parsed.description || defaultShop.tagline,
            address: parsed.address || defaultShop.address,
            phone: parsed.phone || defaultShop.phone,
            email: parsed.email || defaultShop.email,
            website: parsed.website || defaultShop.website,
            terms: parsed.terms || defaultShop.terms,
            software: parsed.software || defaultShop.software,
            softwareCompany: customPromo.softwareCompany || parsed.softwareCompany || defaultShop.softwareCompany,
            softwarePhone: customPromo.softwarePhone || parsed.softwarePhone || defaultShop.softwarePhone,
            softwareWebsite: customPromo.softwareWebsite || parsed.softwareWebsite || defaultShop.softwareWebsite
          };
        }
      } catch (e) {
        console.error('Error reading shopInfo', e);
      }
    }
    return { ...defaultShop, ...customPromo };
  });

  // Format Date & Time
  const rawDate = invoice?.createdAt;
  const d = rawDate?.toDate ? rawDate.toDate() : (rawDate ? new Date(rawDate) : new Date());
  let dateStr = '';
  try {
    dateStr = format(d, 'dd-MM-yyyy');
  } catch {
    dateStr = format(new Date(), 'dd-MM-yyyy');
  }

  // Parse meta notes if stored as JSON
  let meta: any = {};
  let cleanUserNote = invoice.note || (invoice as any).notes || '';
  if (cleanUserNote && typeof cleanUserNote === 'string' && cleanUserNote.trim().startsWith('{')) {
    try {
      const firstLine = cleanUserNote.split('\n')[0];
      meta = JSON.parse(firstLine);
      cleanUserNote = cleanUserNote.substring(firstLine.length).trim();
    } catch {
      // not json
    }
  }

  const effectiveVehicleNo = invoice.vehicleNo || meta.vehicleNo || '';
  const effectiveDriverName = invoice.driverName || invoice.driverInfo || meta.driverName || '';
  const effectiveDriverPhone = invoice.driverPhone || meta.driverPhone || '';
  const effectiveSiteName = invoice.siteName || (invoice as any).site_name || meta.siteName || meta.site_name || '';
  const effectiveSiteContact = invoice.siteContact || (invoice as any).site_contact || (invoice as any).contactPerson || meta.siteContact || meta.contactPerson || '';
  const effectiveDeliveryAddress = invoice.siteAddress || invoice.deliveryAddress || meta.deliveryAddress || meta.siteAddress || '';
  const displayAddress = propShopInfo?.address || globalSettings.address || shop.address || '';
  const displayPhone = propShopInfo?.phone || globalSettings.phone || shop.phone || '';
  const displayEmail = propShopInfo?.email || globalSettings.email || shop.email || '';
  const displayWebsite = propShopInfo?.website || shop.website || '';

  const effectiveDeliveryFrom = invoice.deliveryFrom || meta.deliveryFrom || propShopInfo?.name || shopName || '';
  const effectiveDeliveryTo = invoice.deliveryTo || meta.deliveryTo || invoice.customerName || '';
  const effectivePreparedBy = invoice.preparedBy || invoice.operatorName || meta.preparedBy || meta.operatorName || '';
  const effectiveAuthorizedBy = invoice.authorizedBy || meta.authorizedBy || '';
  const effectiveReceivedBy = invoice.receivedBy || meta.receivedBy || invoice.customerName || '';
  const effectivePreviousBalance = Number(invoice.previousBalance !== undefined ? invoice.previousBalance : (invoice.previousDue !== undefined ? invoice.previousDue : (meta.previousBalance || meta.previousDue || 0)));
  const effectivePaymentMethodName = invoice.paymentMethodName || meta.paymentMethodName || invoice.paymentMethod || 'Cash';
  const effectiveDiscount = Number(invoice.discount !== undefined ? invoice.discount : (meta.discount || 0));
  const rawShippingCost = Number(invoice.transportCost || invoice.shippingCost || meta.shippingCost || meta.transportCost || 0);
  const shippingCostToCustomer = (invoice as any).shippingCostToCustomerLedger !== undefined 
    ? Boolean((invoice as any).shippingCostToCustomerLedger) 
    : (meta.shippingCostToCustomerLedger !== undefined ? Boolean(meta.shippingCostToCustomerLedger) : (meta.shippingToCustomerLedger !== undefined ? Boolean(meta.shippingToCustomerLedger) : true));
  const effectiveShippingCost = shippingCostToCustomer ? rawShippingCost : 0;
  const effectiveLaborCost = Number(invoice.laborCost || meta.laborCost || 0);

  const items = invoice.items || [];
  const subtotal = invoice.subtotal || items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
  const totalAmount = invoice.totalAmount || (subtotal - effectiveDiscount + effectiveShippingCost + effectiveLaborCost);

  // Category-Specific Freight & Labor Charges Per Unit (Per KG for Rod/Ring, Per Bag for Cement)
  const rodLaborRate = Number((invoice as any).rodLaborRate !== undefined ? (invoice as any).rodLaborRate : (meta.rodLaborRate || 0));
  const rodShippingRate = Number((invoice as any).rodShippingRate !== undefined ? (invoice as any).rodShippingRate : (meta.rodShippingRate || 0));
  const cementLaborRate = Number((invoice as any).cementLaborRate !== undefined ? (invoice as any).cementLaborRate : (meta.cementLaborRate || 0));
  const cementShippingRate = Number((invoice as any).cementShippingRate !== undefined ? (invoice as any).cementShippingRate : (meta.cementShippingRate || 0));
  const cementUnloadingRate = Number((invoice as any).cementUnloadingRate !== undefined ? (invoice as any).cementUnloadingRate : (meta.cementUnloadingRate || 0));

  const rodRingWeight = items.reduce((sum: number, item: any) => {
    const parsed = parseProductDetails(item);
    const isRod = parsed.categoryName === 'রড' || (item.unit || '').includes('কেজি') || (item.unit || '').includes('টন') || (item.name || '').includes('রড') || (item.name || '').includes('মিলি');
    const isRing = parsed.categoryName === 'রিং' || (item.name || '').includes('রিং');
    if (isRod || isRing) {
      const isTon = (item.unit || '').toLowerCase().includes('ton') || (item.unit || '').includes('টন');
      return sum + (Number(item.quantity) || 0) * (isTon ? 1000 : 1);
    }
    return sum;
  }, 0);

  const cementBags = items.reduce((sum: number, item: any) => {
    const parsed = parseProductDetails(item);
    const isCement = parsed.categoryName === 'সিমেন্ট' || (item.unit || '').includes('বস্তা') || (item.unit || '').includes('ব্যাগ') || (item.name || '').includes('সিমেন্ট');
    if (isCement) {
      return sum + (Number(item.quantity) || 0);
    }
    return sum;
  }, 0);

  const rodLoadingToCustomer = (invoice as any).rodLoadingToCustomerLedger !== undefined 
    ? Boolean((invoice as any).rodLoadingToCustomerLedger) 
    : (meta.rodLoadingToCustomerLedger !== undefined ? Boolean(meta.rodLoadingToCustomerLedger) : true);

  const rodUnloadingRate = Number((invoice as any).rodUnloadingRate !== undefined ? (invoice as any).rodUnloadingRate : (meta.rodUnloadingRate || 0));
  const rodUnloadingCost = Number((invoice as any).rodUnloadingCost !== undefined ? (invoice as any).rodUnloadingCost : (meta.rodUnloadingCost || (rodUnloadingRate > 0 && rodRingWeight > 0 ? rodUnloadingRate * rodRingWeight : 0)));
  const rodUnloadingToCustomer = (invoice as any).rodUnloadingToCustomerLedger !== undefined 
    ? Boolean((invoice as any).rodUnloadingToCustomerLedger) 
    : (meta.rodUnloadingToCustomerLedger !== undefined ? Boolean(meta.rodUnloadingToCustomerLedger) : true);

  const cementLoadingToCustomer = (invoice as any).cementLoadingToCustomerLedger !== undefined 
    ? Boolean((invoice as any).cementLoadingToCustomerLedger) 
    : (meta.cementLoadingToCustomerLedger !== undefined ? Boolean(meta.cementLoadingToCustomerLedger) : false);

  const cementUnloadingCost = Number((invoice as any).cementUnloadingCost !== undefined ? (invoice as any).cementUnloadingCost : (meta.cementUnloadingCost || (cementUnloadingRate > 0 && cementBags > 0 ? cementUnloadingRate * cementBags : 0)));
  const cementUnloadingToCustomer = (invoice as any).cementUnloadingToCustomerLedger !== undefined 
    ? Boolean((invoice as any).cementUnloadingToCustomerLedger) 
    : (meta.cementUnloadingToCustomerLedger !== undefined ? Boolean(meta.cementUnloadingToCustomerLedger) : true);
  const rodLaborCost = Number((invoice as any).rodLaborCost !== undefined ? (invoice as any).rodLaborCost : (meta.rodLaborCost || (rodLaborRate > 0 && rodRingWeight > 0 ? rodLaborRate * rodRingWeight : 0)));

  const hasExplicitRates = (rodLaborRate > 0 || rodUnloadingRate > 0 || rodShippingRate > 0 || cementLaborRate > 0 || cementShippingRate > 0 || cementUnloadingRate > 0);
  
  const rodUnitExtra = hasExplicitRates
    ? ((rodLoadingToCustomer ? rodLaborRate : 0) + (rodUnloadingToCustomer ? rodUnloadingRate : 0) + rodShippingRate)
    : (rodRingWeight > 0 && cementBags === 0 ? (effectiveShippingCost + effectiveLaborCost) / rodRingWeight : 0);

  // Cement unloading & loading based on ledger toggles
  const cementUnitExtra = hasExplicitRates
    ? (cementShippingRate + (cementLoadingToCustomer ? cementLaborRate : 0) + (cementUnloadingToCustomer ? cementUnloadingRate : 0))
    : (cementBags > 0 && rodRingWeight === 0 ? (effectiveShippingCost + (cementUnloadingToCustomer ? cementUnloadingCost : 0)) / cementBags : 0);

  const paidAmount = invoice.paidAmount !== undefined ? invoice.paidAmount : 0;
  const advanceAdjusted = Number((invoice as any).advanceAdjusted || meta.advanceAdjusted || meta.advanceAdjustedAmount || 0);
  const dueAmount = invoice.dueAmount !== undefined ? invoice.dueAmount : Math.max(0, totalAmount - advanceAdjusted - paidAmount);

  const grandTotalPayable = Math.max(0, totalAmount + effectivePreviousBalance - advanceAdjusted);
  const finalGrandDue = Math.max(0, grandTotalPayable - paidAmount);

  // Memo number format
  const invoiceNo = invoice.id 
    ? (invoice.id.startsWith('INV') ? invoice.id : `INV-${invoice.id.slice(-6).toUpperCase()}`)
    : 'INV-000101';

  const isPaid = finalGrandDue <= 0;
  const isPartial = (paidAmount + advanceAdjusted) > 0 && finalGrandDue > 0;
  const paymentStatusText = isPaid ? 'PAID' : isPartial ? 'PARTIAL' : 'UNPAID';

  const displayTagline = shop.tagline || pt('printMemos.defaultTagline');

  return (
    <div className="w-full font-bengali overflow-x-auto print:overflow-visible">
      {/* Top action bar for web preview */}
      {showPrintButton && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1f1910] text-white p-3 px-3.5 sm:px-6 rounded-t-2xl print:hidden shadow-md">
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileText className="w-4 h-4 text-[#d4af37] shrink-0" />
            <span>{t('printMemos.salesPreviewHeader')}</span>
          </div>
          <button
            type="button"
            onClick={handleTriggerPrint}
            className="bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a37c22] hover:to-[#be9b2d] text-white text-xs font-black px-5 py-2 rounded-xl flex items-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer border border-[#c59b27]"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>{t('printMemos.printInvoiceBtn')}</span>
          </button>
        </div>
      )}

      {/* --- EDITORIAL MINIMALIST SALES INVOICE SHEET (EXACT REFERENCE MATCH) --- */}
      <MobileMemoPreviewScaler baseWidth={760}>
      <div
        id="printable-memo-wrapper"
        style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', var(--font-bengali), monospace" }}
        className={cn(
          "w-full min-w-[680px] max-w-[820px] min-h-[1060px] mx-auto bg-[#FCFBF9] text-[#231F1A] px-14 py-12 flex flex-col print:bg-white print:min-w-0 print:min-h-[272mm] print:shadow-none print:border-none print:px-8 print:py-6 print:m-0 print:w-full print:max-w-none print:rounded-none",
          !showPrintButton && "rounded-2xl"
        )}
      >
        {/* --- TOP & MIDDLE CONTENT --- */}
        <div>
          {/* --- 1. TOP HEADER --- */}
          <div>
            {/* Top row: Tagline pill + INVOICE label */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="inline-block border border-[#231F1A] rounded-full px-4 py-1 text-[10px] uppercase tracking-[0.18em] text-[#231F1A]">
                  {displayTagline || pt('printMemos.chalanTypeSale')}
                </span>
              </div>
              <span className="text-[13px] uppercase tracking-[0.22em] text-[#231F1A]">
                {pt('printMemos.salesTitle')}
              </span>
            </div>

            {/* Main title row: Pure Typographic Brand + Invoice Number */}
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
                #{pDig(invoiceNo)}
              </div>
            </div>

            {/* Sub-meta row */}
            <div className="flex items-center justify-between gap-4 text-[11px] text-[#8A8279] mt-2.5">
              <p className="truncate">
                &gt; {[displayAddress, displayPhone ? pDig(displayPhone) : ''].filter(Boolean).join(' • ') || (propShopInfo?.name || shopName)}
              </p>
              <p className="shrink-0">
                {pt('printMemos.chalanDate')} {pDig(dateStr)}
              </p>
            </div>

            {/* Signature Double Hairline Rule */}
            <div className="mt-6 border-t border-[#231F1A] pt-[3px]">
              <div className="border-t border-[#231F1A]" />
            </div>
          </div>

          {/* --- 2. 3-COLUMN METADATA BLOCK (BILL TO | FROM | META) --- */}
          {(() => {
            const contactPersonVal = invoice.contactPerson || meta.contactPerson || '';
            const engineerNameVal = invoice.engineerName || meta.engineerName || '';
            const engineerPhoneVal = invoice.engineerPhone || meta.engineerPhone || '';
            const tinVal = invoice.tin || meta.tin || '';
            const binVal = invoice.bin || meta.bin || '';

            const pmRaw = effectivePaymentMethodName || invoice.paymentMethod || 'Cash';
            const pmLower = pmRaw.toLowerCase();
            const pmLabel = (pmLower.includes('banktobank') || pmLower.includes('ব্যাংক-টু-ব্যাংক'))
              ? pt('printMemos.pmBankToBank')
              : (pmLower.includes('bank') || pmLower.includes('ব্যাংক'))
                ? pt('printMemos.pmBank')
                : (pmLower.includes('cheque') || pmLower.includes('check') || pmLower.includes('চেক'))
                  ? pt('printMemos.pmCheque')
                  : (pmLower.includes('split') || pmLower.includes('স্প্লিট'))
                    ? pt('printMemos.pmSplit')
                    : pmLower.includes('mobile')
                      ? pt('printMemos.pmMobileBanking')
                      : pt('printMemos.pmCash');

            return (
              <div className="grid grid-cols-12 gap-6 py-7 text-[11px] leading-[1.65]">
                {/* Column 1: Bill To */}
                <div className="col-span-4 space-y-0.5">
                  <p className="text-[#8A8279] mb-1.5">{pt('printMemos.customerInfoTitle')}:</p>
                  <p className="text-[13px] font-bold text-[#231F1A]">
                    {invoice.customerName || pt('printMemos.retailCustomerFallback')}
                  </p>
                  {contactPersonVal && contactPersonVal !== invoice.customerName && (
                    <p className="text-[#231F1A]">{contactPersonVal}</p>
                  )}
                  {invoice.customerAddress && (
                    <p className="text-[#231F1A]">{invoice.customerAddress}</p>
                  )}
                  {effectiveSiteName && (
                    <p className="text-[#231F1A]">{effectiveSiteName}</p>
                  )}
                  {invoice.customerPhone && (
                    <p className="text-[#8A8279]">{pDig(invoice.customerPhone)}</p>
                  )}
                  {engineerNameVal && (
                    <p className="text-[#8A8279]">
                      {pt('printMemos.engineerLabel')}: {engineerNameVal}{engineerPhoneVal ? ` (${pDig(engineerPhoneVal)})` : ''}
                    </p>
                  )}
                  {(tinVal || binVal) && (
                    <p className="text-[#8A8279]">
                      {[tinVal ? `TIN ${tinVal}` : '', binVal ? `BIN ${binVal}` : ''].filter(Boolean).join(' • ')}
                    </p>
                  )}
                </div>

                {/* Column 2: From */}
                <div className="col-span-4 space-y-0.5">
                  <p className="text-[#8A8279] mb-1.5">{pt('printMemos.deliveryFromLabel')}:</p>
                  <p className="text-[13px] font-bold text-[#231F1A]">
                    {propShopInfo?.name || shopName}
                  </p>
                  {displayAddress && <p className="text-[#231F1A]">{displayAddress}</p>}
                  {displayPhone && <p className="text-[#231F1A]">{pDig(displayPhone)}</p>}
                  {displayEmail && <p className="text-[#8A8279]">{displayEmail}</p>}
                  {displayWebsite && <p className="text-[#8A8279]">{displayWebsite}</p>}
                </div>

                {/* Column 3: Compact Meta Key-Value Table */}
                <div className="col-span-4 space-y-1">
                  <div className="grid grid-cols-12 gap-2">
                    <span className="col-span-5 text-[#8A8279]">{pt('printMemos.chalanDate')}</span>
                    <span className="col-span-7 text-[#231F1A]">{pDig(dateStr)}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <span className="col-span-5 text-[#8A8279]">{pt('printMemos.paymentMethodLabel')}</span>
                    <span className="col-span-7 text-[#231F1A]">{pmLabel}</span>
                  </div>
                  {invoice.id && invoice.id !== invoiceNo && (
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-5 text-[#8A8279]">{pt('printMemos.refOrderNo')}</span>
                      <span className="col-span-7 text-[#231F1A] truncate">{pDig(invoice.id)}</span>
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
                      <span>
                        {isPaid ? pt('printMemos.statusPaid') : isPartial ? pt('printMemos.statusPartial') : pt('printMemos.statusUnpaid')}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* --- 3. MINIMALIST ITEM TABLE (DASHED ROW DIVIDERS) --- */}
          <div className="mt-2">
            <table className="w-full text-[11.5px] border-collapse">
              <thead>
                <tr className="border-t border-b border-[#231F1A] text-[10px] uppercase tracking-[0.14em] text-[#8A8279]">
                  <th className="py-3 pr-2 text-left font-normal w-[10%]">{pt('printMemos.colSl')}</th>
                  <th className="py-3 px-2 text-left font-normal w-[46%]">{pt('printMemos.colProductDesc')}</th>
                  <th className="py-3 px-2 text-right font-normal w-[12%]">{pt('printMemos.colQty')}</th>
                  <th className="py-3 px-2 text-right font-normal w-[16%]">{pt('printMemos.colUnitPrice')}</th>
                  <th className="py-3 pl-2 text-right font-normal w-[16%]">{pt('printMemos.colTotalPrice')}</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr className="border-b border-dashed border-[#D6D1CA]">
                    <td colSpan={5} className="py-8 text-center text-[#8A8279]">
                      {pt('printMemos.noProductsFound')}
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const itemPrice = Number(item.price || 0);
                    const itemQty = Number(item.quantity || 0);
                    const itemTotal = Number((itemPrice - Number(item.discount || 0)) * itemQty);

                    const parsed = parseProductDetails(item);
                    const isRing = parsed.categoryName === 'রিং' || (item.name || '').includes('রিং');
                    const unitLabel = ptd(isRing ? 'কেজি' : (item.unit || 'পিস'));
                    const bundleInfo = item.bundle
                      ? pt('printMemos.bundleCountParen', { count: pDig(item.bundle) })
                      : item.pieces
                        ? pt('printMemos.piecesCountParen', { count: pDig(item.pieces) })
                        : '';
                    const metaParts = [
                      item.brand || '',
                      item.variant ? ptd(item.variant) : '',
                      bundleInfo,
                    ].filter(Boolean);

                    return (
                      <tr key={idx} className="border-b border-dashed border-[#D6D1CA] text-[#231F1A]">
                        <td className="py-4 pr-2 text-left text-[11px] text-[#8A8279] align-top">
                          {pDig(`000-${String(idx + 1).padStart(2, '0')}`)}
                        </td>
                        <td className="py-4 px-2 text-left align-top">
                          <div className="text-[#231F1A] leading-snug">
                            {cleanLegacyBengaliText(item.name)}
                          </div>
                          {metaParts.length > 0 && (
                            <div className="text-[10.5px] text-[#8A8279] mt-0.5">
                              {metaParts.join(' • ')}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-2 text-right whitespace-nowrap align-top">
                          <span>{pDig(itemQty.toLocaleString('en-IN'))}</span>{' '}
                          <span className="text-[10.5px] text-[#8A8279]">{unitLabel}</span>
                        </td>
                        <td className="py-4 px-2 text-right whitespace-nowrap align-top">
                          ৳ {pCur(itemPrice)}
                        </td>
                        <td className="py-4 pl-2 text-right whitespace-nowrap align-top">
                          ৳ {pCur(itemTotal)}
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
              <p className="text-[#8A8279]">{pt('printMemos.customerNoteLabel')}:</p>
              <div className="space-y-1.5 text-[#231F1A] leading-relaxed">
                <p>
                  &gt; {pt('printMemos.totalInWords')}: {numberToWords(grandTotalPayable, pLang)}
                </p>
                {(effectiveVehicleNo || effectiveDriverName || effectiveDriverPhone) && (
                  <p>
                    &gt; {[
                      effectiveVehicleNo ? `${pt('printMemos.vehicleNoLabel')}: ${pDig(effectiveVehicleNo)}` : '',
                      effectiveDriverName ? `${pt('printMemos.driverNameLabel')}: ${effectiveDriverName}${effectiveDriverPhone ? ` (${pDig(effectiveDriverPhone)})` : ''}` : '',
                    ].filter(Boolean).join(' • ')}
                  </p>
                )}
                {(effectiveDeliveryAddress || effectiveSiteContact) && (
                  <p>
                    &gt; {[
                      effectiveDeliveryAddress ? `${pt('printMemos.deliveryAddressLabel')}: ${effectiveDeliveryAddress}` : '',
                      effectiveSiteContact ? `${pt('printMemos.siteContactReceiverLabel')}: ${effectiveSiteContact}` : '',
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
                  <span className="text-[#8A8279]">{pt('printMemos.subtotalProducts')}</span>
                  <span className="text-[#231F1A]">৳ {pCur(subtotal)}</span>
                </div>

                {(rodLaborCost > 0 || (effectiveLaborCost > 0 && cementUnloadingCost === 0 && rodUnloadingCost === 0)) && rodLoadingToCustomer && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.rodLoadingLabor')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(rodLaborCost > 0 ? rodLaborCost : effectiveLaborCost)}</span>
                  </div>
                )}

                {rodUnloadingCost > 0 && rodUnloadingToCustomer && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.rodUnloadingLabor')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(rodUnloadingCost)}</span>
                  </div>
                )}

                {cementUnloadingCost > 0 && cementUnloadingToCustomer && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.cementUnloadingLabor')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(cementUnloadingCost)}</span>
                  </div>
                )}

                {cementLaborRate > 0 && cementBags > 0 && cementLoadingToCustomer && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.cementLoadingLabor')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(cementLaborRate * cementBags)}</span>
                  </div>
                )}

                {rawShippingCost > 0 && shippingCostToCustomer && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.transportFreightCost')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(rawShippingCost)}</span>
                  </div>
                )}

                {effectiveDiscount > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.specialDiscount')}</span>
                    <span className="text-[#231F1A]">৳ -{pCur(effectiveDiscount)}</span>
                  </div>
                )}

                {advanceAdjusted > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.advanceAdjusted')}</span>
                    <span className="text-[#231F1A]">৳ -{pCur(advanceAdjusted)}</span>
                  </div>
                )}

                {advanceAdjusted <= 0 && effectivePreviousBalance > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.previousBalanceDue')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(effectivePreviousBalance)}</span>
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
                    <span className="text-[#8A8279]">{pt('printMemos.todayPaidDeposit')}</span>
                    <span className="text-[#231F1A]">৳ {pCur(paidAmount)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[#8A8279]">{pt('printMemos.finalRemainingDue')}</span>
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
        {(() => {
          const pmRaw = effectivePaymentMethodName || invoice.paymentMethod || 'Cash';
          const pmLower = pmRaw.toLowerCase();
          const isBankToBank = pmLower.includes('banktobank') || pmLower.includes('ব্যাংক-টু-ব্যাংক');
          const isBank = pmLower.includes('bank') || pmLower.includes('ব্যাংক');
          const isCheque = pmLower.includes('cheque') || pmLower.includes('check') || pmLower.includes('চেক');
          const isSplit = pmLower.includes('split') || pmLower.includes('স্প্লিট');

          const shopBank = invoice.receiverShopBank || invoice.selectedShopBank || meta.selectedShopBank || meta.receiverShopBank || '';
          const custBank = invoice.senderBankName || meta.senderBankName || invoice.bankName || meta.bankName || '';
          const custAcc = invoice.senderAccountNo || meta.senderAccountNo || invoice.accountNo || meta.accountNo || '';
          const txnRef = invoice.senderTxnRef || meta.senderTxnRef || invoice.transactionRef || meta.transactionRef || '';
          const chqNo = invoice.chequeNo || meta.chequeNo || '';
          const chqDate = invoice.chequeDate || meta.chequeDate || '';
          const chqBank = invoice.bankName || meta.bankName || '';

          const pmLabel = isBankToBank ? pt('printMemos.pmBankToBank') :
            isBank ? pt('printMemos.pmBank') :
            isCheque ? pt('printMemos.pmCheque') :
            isSplit ? pt('printMemos.pmSplit') :
            pmLower.includes('mobile') ? pt('printMemos.pmMobileBanking') :
            pt('printMemos.pmCash');

          return (
            <div
              data-has-dev-footer="true"
              className="mt-auto pt-12 keep-together select-none"
            >
              <div className="border-t border-[#231F1A] pt-5 grid grid-cols-12 gap-6 items-start text-[10.5px] leading-[1.65]">
                {/* Left: Payment Info */}
                <div className="col-span-4 space-y-0.5 text-[#231F1A]">
                  <p className="text-[#8A8279]">{pt('printMemos.paymentDetailsTitle')}:</p>
                  <p>{pmLabel}</p>
                  {(isBank || isBankToBank) && (shopBank || custBank) && (
                    <p className="truncate">{shopBank || custBank}</p>
                  )}
                  {(isBank || isBankToBank) && custAcc && (
                    <p>Acc {pDig(custAcc)}</p>
                  )}
                  {(isBank || isBankToBank) && txnRef && (
                    <p>Ref {pDig(txnRef)}</p>
                  )}
                  {(isCheque || isSplit) && chqNo && (
                    <p>Chq {pDig(chqNo)}{chqBank ? ` • ${chqBank}` : ''}</p>
                  )}
                  {isCheque && chqDate && (
                    <p>Date {pDig(chqDate)}</p>
                  )}
                  {isSplit && (
                    <p>Cash ৳{pCur(Number(invoice.cashPaidAmount || 0))} / Chq ৳{pCur(Number(invoice.chequePaidAmount || 0))}</p>
                  )}
                </div>

                {/* Center: Software / Support Info */}
                <div className="col-span-4 space-y-0.5 text-[#231F1A]">
                  <p className="text-[#8A8279]">{pt('printMemos.poweredBy')}:</p>
                  <p>{shop.softwareCompany || shop.software || 'Hasanah Tech Solution'}</p>
                  {shop.softwarePhone && <p>Tel: {pDig(shop.softwarePhone)}</p>}
                  {shop.softwareWebsite && <p className="text-[#8A8279]">{shop.softwareWebsite}</p>}
                </div>

                {/* Right: Thank You */}
                <div className="col-span-4 text-right space-y-1">
                  <p className="text-[#8A8279]">{pt('printMemos.thankYouShort')}</p>
                  <p className="text-[15px] text-[#231F1A] leading-snug">
                    {pt('printMemos.thankYouStaying')}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
      </MobileMemoPreviewScaler>
    </div>
  );
};
