'use client';

import React, { useState } from 'react';
import { format } from 'date-fns';
import { Printer, FileText, User, Truck, ClipboardList, CreditCard, Edit3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDigits, numberToWords, parseProductDetails, cleanLegacyBengaliText } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type TranslationKey, type TranslationParams } from '@/lib/i18n';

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

      {/* --- SALES INVOICE SHEET --- */}
      <div 
        id="printable-memo-wrapper" 
        className={cn(
          "w-full min-w-[680px] max-w-[850px] mx-auto bg-white text-slate-900 p-6 space-y-3 font-sans print:min-w-0 print:shadow-none print:border-none print:p-0 print:m-0 print:w-full print:max-w-none print:rounded-none min-h-[275mm] flex flex-col justify-between",
          !showPrintButton && "rounded-2xl"
        )}
      >
        {/* --- 1. HEADER (LOGO, SHOP DETAILS & INVOICE META BOX) --- */}
        <div className="grid grid-cols-12 gap-2 items-center border-b pb-3 border-slate-300">
          
          {/* Shop Logo & Address */}
          <div className="col-span-5 flex items-start gap-3">
            {/* Building Icon Logo */}
            <div className="shrink-0 pt-0.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img 
                src="/logo.webp" 
                alt={propShopInfo?.name || shopName} 
                className="w-16 h-16 object-contain" 
              />
            </div>

            <div className="space-y-0.5 text-xs text-slate-700 font-medium">
              <h1 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                {propShopInfo?.name || shopName}
              </h1>
              {displayTagline && (
                <p className="text-[11px] font-bold text-[#8c6b1c]">
                  {displayTagline}
                </p>
              )}
              {displayAddress && (
                <p className="pt-0.5 text-[11px] leading-tight">
                  📍 {displayAddress}
                </p>
              )}
              {displayPhone && (
                <p className="text-[11px]">
                  📞 {pDig(displayPhone)}
                </p>
              )}
              {displayEmail && (
                <p className="text-[11px] text-slate-600 font-mono">
                  ✉️ {displayEmail}
                </p>
              )}
              {displayWebsite && (
                <p className="text-[11px] text-slate-600 font-mono">
                  🌐 {displayWebsite}
                </p>
              )}
            </div>
          </div>

          {/* Center Document Title */}
          <div className="col-span-3 text-center">
            <h2 className="text-3xl font-black text-slate-900 tracking-wide font-bengali">
              {pt('printMemos.salesTitle')}
            </h2>
            <p className="text-xs font-bold text-orange-600 tracking-wider font-bengali mt-0.5">
              {pt('printMemos.salesSubtitle')}
            </p>
          </div>

          {/* Right Header Box */}
          <div className="col-span-4 text-right">
            <div className="border border-slate-400 rounded-lg p-2.5 bg-white text-xs font-bold text-slate-800 space-y-1 inline-block text-left w-full max-w-[240px] font-bengali">
              <div className="flex justify-between items-center">
                <span className="text-slate-700">{pt('printMemos.salesChalanNo')}</span>
                <span>: <span className="font-mono font-black text-slate-900">{pDig(invoiceNo)}</span></span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-700">{pt('printMemos.chalanDate')}</span>
                <span>: <span className="font-mono">{pDig(dateStr)}</span></span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-700">{pt('printMemos.chalanType')}</span>
                <span>: <span className="font-bold text-slate-900">{pt('printMemos.chalanTypeSale')}</span></span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-700">{pt('printMemos.paymentStatus')}</span>
                <span>: <span className={`font-bold ${isPaid ? 'text-emerald-700' : isPartial ? 'text-amber-700' : 'text-rose-700'}`}>{isPaid ? pt('printMemos.statusPaid') : isPartial ? pt('printMemos.statusPartial') : pt('printMemos.statusUnpaid')}</span></span>
              </div>
              {invoice.id && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-700">{pt('printMemos.refOrderNo')}</span>
                  <span>: <span className="font-mono font-bold text-slate-900">{pDig(invoice.id)}</span></span>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* --- 2. CUSTOMER DETAILS & DELIVERY DETAILS (SIDE BY SIDE CARDS) --- */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          
          {/* Customer / Client Details Box */}
          <div className="border border-slate-300 rounded-lg p-2.5 bg-white space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 pb-1 border-b border-slate-200">
              <User className="w-3.5 h-3.5 text-orange-600" />
              <span>{pt('printMemos.customerInfoTitle')}</span>
            </div>
            
            <div className="space-y-1 font-medium text-slate-800">
              <div className="flex">
                <span className="w-28 shrink-0 font-bold text-slate-900">{pt('printMemos.customerNameLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-bold text-slate-900">{invoice.customerName || pt('printMemos.retailCustomerFallback')}</span>
              </div>
              {effectiveSiteName && (
                <div className="flex">
                  <span className="w-28 shrink-0 font-bold text-orange-600">{pt('printMemos.projectSiteLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-bold text-slate-900">{effectiveSiteName}</span>
                </div>
              )}
              <div className="flex">
                <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.contactPersonLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span>{invoice.siteContact || invoice.contactPerson || meta.contactPerson || '—'}</span>
              </div>
              <div className="flex">
                <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.mobileNoLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-mono">{invoice.customerPhone ? pDig(invoice.customerPhone) : '—'}</span>
              </div>
              <div className="flex">
                <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.addressLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="leading-tight">{invoice.customerAddress || '—'}</span>
              </div>
              {(invoice.engineerName || meta.engineerName) && (
                <div className="flex">
                  <span className="w-28 shrink-0 font-bold text-slate-700">{pt('printMemos.engineerLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-bold text-slate-900">
                    {invoice.engineerName || meta.engineerName}
                    {(invoice.engineerPhone || meta.engineerPhone) ? ` (${pDig(invoice.engineerPhone || meta.engineerPhone)})` : ''}
                  </span>
                </div>
              )}
              {(invoice.tin || meta.tin) && (
                <div className="flex">
                  <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.tinNoLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-mono">{invoice.tin || meta.tin}</span>
                </div>
              )}
              {(invoice.bin || meta.bin) && (
                <div className="flex">
                  <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.binNoLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-mono">{invoice.bin || meta.bin}</span>
                </div>
              )}
              {invoice.creditLimit !== undefined && (
                <div className="flex">
                  <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.creditLimitLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-mono font-semibold">৳ {pCur(Number(invoice.creditLimit))}</span>
                </div>
              )}
              <div className="flex">
                <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.previousDueLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-mono font-bold text-slate-900">৳ {pCur(effectivePreviousBalance)}</span>
              </div>
            </div>
          </div>

          {/* Delivery / Transport Details Box */}
          <div className="border border-slate-300 rounded-lg p-2.5 bg-white space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 pb-1 border-b border-slate-200">
              <Truck className="w-3.5 h-3.5 text-orange-600" />
              <span>{pt('printMemos.deliveryInfoTitle')}</span>
            </div>
            
            <div className="space-y-1 font-medium text-slate-800">
              <div className="flex">
                <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.vehicleNoLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-bold text-slate-900">{effectiveVehicleNo ? pDig(effectiveVehicleNo) : '—'}</span>
              </div>
              <div className="flex">
                <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.driverNameLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span>{effectiveDriverName || '—'}</span>
              </div>
              <div className="flex">
                <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.driverPhoneLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-mono">{effectiveDriverPhone ? pDig(effectiveDriverPhone) : '—'}</span>
              </div>
              {effectiveDeliveryFrom && (
                <div className="flex">
                  <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.deliveryFromLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span>{effectiveDeliveryFrom}</span>
                </div>
              )}
              {effectiveDeliveryTo && (
                <div className="flex">
                  <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.deliveryToLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span>{effectiveDeliveryTo}</span>
                </div>
              )}
              {effectiveSiteName && (
                <div className="flex">
                  <span className="w-32 shrink-0 font-bold text-orange-600">{pt('printMemos.deliverySiteLabel')}</span>
                  <span className="shrink-0 px-1">:</span>
                  <span className="font-bold text-slate-900">{effectiveSiteName}</span>
                </div>
              )}
              <div className="flex">
                <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.deliveryAddressLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span>{effectiveDeliveryAddress || '—'}</span>
              </div>
              <div className="flex">
                <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.deliveryDateLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span className="font-mono">{pDig(dateStr)}</span>
              </div>
              <div className="flex">
                <span className="w-32 shrink-0 text-slate-700">{pt('printMemos.siteContactReceiverLabel')}</span>
                <span className="shrink-0 px-1">:</span>
                <span>{effectiveSiteContact || effectiveReceivedBy || '—'}</span>
              </div>
            </div>
          </div>

        </div>

        {/* --- 3. ITEM DETAILS TABLE --- */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 py-1">
            <ClipboardList className="w-3.5 h-3.5 text-orange-600" />
            <span>{pt('printMemos.itemDetailsTitle')}</span>
          </div>

          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100 font-bold border border-slate-400 text-slate-900 text-center">
                <th className="border border-slate-400 py-1.5 px-1 w-[5%]">{pt('printMemos.colSl')}</th>
                <th className="border border-slate-400 py-1.5 px-2 text-left w-[32%] font-bengali">{pt('printMemos.colProductDesc')}</th>
                <th className="border border-slate-400 py-1.5 px-2 w-[14%]">{pt('printMemos.colBrand')}</th>
                <th className="border border-slate-400 py-1.5 px-2 w-[15%]">{pt('printMemos.colGradeSize')}</th>
                <th className="border border-slate-400 py-1.5 px-2 w-[12%] font-bengali">{pt('printMemos.colQty')}</th>
                <th className="border border-slate-400 py-1.5 px-2 w-[8%] font-bengali">{pt('printMemos.colUnit')}</th>
                <th className="border border-slate-400 py-1.5 px-2 text-right w-[10%] font-bengali">{pt('printMemos.colUnitPrice')}</th>
                <th className="border border-slate-400 py-1.5 px-2 text-right w-[12%] font-bengali">{pt('printMemos.colTotalPrice')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-4 text-center text-slate-400 font-bold">{pt('printMemos.noProductsFound')}</td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const itemPrice = Number(item.price || 0);
                  const itemQty = Number(item.quantity || 0);
                  const itemTotal = Number((itemPrice - Number(item.discount || 0)) * itemQty);

                  const parsed = parseProductDetails(item);
                  const isRod = parsed.categoryName === 'রড' || (item.unit || '').includes('কেজি') || (item.unit || '').includes('টন') || (item.name || '').includes('রড') || (item.name || '').includes('মিলি');
                  const isRing = parsed.categoryName === 'রিং' || (item.name || '').includes('রিং');
                  const isCement = parsed.categoryName === 'সিমেন্ট' || (item.unit || '').includes('বস্তা') || (item.unit || '').includes('ব্যাগ') || (item.name || '').includes('সিমেন্ট');

                  let itemExtraPerUnit = 0;
                  if (isRod || isRing) {
                    itemExtraPerUnit = rodUnitExtra;
                  } else if (isCement) {
                    itemExtraPerUnit = cementUnitExtra;
                  }

                  const bundleInfo = item.bundle ? pt('printMemos.bundleCountParen', { count: pDig(item.bundle) }) : item.pieces ? pt('printMemos.piecesCountParen', { count: pDig(item.pieces) }) : '';

                  return (
                    <tr key={idx} className="text-slate-900 font-medium">
                      <td className="border border-slate-300 py-1.5 px-1 text-center font-mono">{pDig(idx + 1)}</td>
                      <td className="border border-slate-300 py-1.5 px-2 text-left font-bold">
                        <span>{cleanLegacyBengaliText(item.name)}</span> <span className="text-slate-500 text-[11px] font-normal">{bundleInfo}</span>
                      </td>
                      <td className="border border-slate-300 py-1.5 px-2 text-center">{item.brand || '—'}</td>
                      <td className="border border-slate-300 py-1.5 px-2 text-center">{item.variant ? ptd(item.variant) : '—'}</td>
                      <td className="border border-slate-300 py-1.5 px-2 text-center font-mono font-bold">{pDig(itemQty.toLocaleString('en-IN'))}</td>
                      <td className="border border-slate-300 py-1.5 px-2 text-center">{ptd(isRing ? 'কেজি' : (item.unit || 'পিস'))}</td>
                      <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-bold">
                        ৳ {pCur(itemPrice)}
                      </td>
                      <td className="border border-slate-300 py-1.5 px-2 text-right font-mono font-black text-slate-900">
                        ৳ {pCur(itemTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* --- 4. WORDS, PAYMENT INFO, REMARKS & CALCULATIONS TABLE --- */}
        <div className="grid grid-cols-12 gap-3 items-start text-xs pt-1">
          
          {/* Left Column (Words + Payment Info + Remarks) */}
          <div className="col-span-7 space-y-2">
            
            {/* Amount in words */}
            <div className="font-bold text-xs text-slate-800 font-bengali">
              {pt('printMemos.totalInWords')} <span className="font-black">{numberToWords(grandTotalPayable, pLang)}</span>
            </div>

            {/* Payment Information Box */}
            <div className="border border-slate-300 rounded-lg p-2.5 bg-white space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 pb-1 border-b border-slate-200">
                <CreditCard className="w-3.5 h-3.5 text-orange-600" />
                <span>{pt('printMemos.paymentDetailsTitle')}</span>
              </div>
              <div className="space-y-1 font-medium text-slate-800 pt-0.5">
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

                  return (
                    <>
                      <div className="flex">
                        <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.paymentMethodLabel')}</span>
                        <span className="shrink-0 px-1">:</span>
                        <span className="font-bold text-slate-900">
                          {isBankToBank ? pt('printMemos.pmBankToBank') :
                           isBank ? pt('printMemos.pmBank') :
                           isCheque ? pt('printMemos.pmCheque') :
                           isSplit ? pt('printMemos.pmSplit') :
                           pmLower.includes('mobile') ? pt('printMemos.pmMobileBanking') :
                           pt('printMemos.pmCash')}
                        </span>
                      </div>

                      <div className="flex">
                        <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.paidDepositLabel')}</span>
                        <span className="shrink-0 px-1">:</span>
                        <span className="font-mono font-bold text-slate-900">৳ {pCur(paidAmount)}</span>
                      </div>

                      <div className="flex">
                        <span className="w-28 shrink-0 text-slate-700">{pt('printMemos.paymentDateLabel')}</span>
                        <span className="shrink-0 px-1">:</span>
                        <span className="font-mono">{pDig(dateStr)}</span>
                      </div>

                      {/* BANK-TO-BANK TRANSFER DETAILS */}
                      {isBankToBank && (
                        <div className="mt-1 p-2 bg-indigo-50/70 border border-indigo-200 rounded-md text-[11px] font-medium space-y-1 text-slate-800">
                          {shopBank && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-indigo-950">{pt('printMemos.receiverShopBankBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-bold text-slate-900 font-mono">{shopBank}</span>
                            </div>
                          )}
                          {(custBank || custAcc) && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.senderCustomerBankBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-bold text-slate-900 font-mono">{custBank} {custAcc ? pt('printMemos.accNoParen', { acc: pDig(custAcc) }) : ''}</span>
                            </div>
                          )}
                          {txnRef && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.txnRefNoBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-bold text-slate-900">{pDig(txnRef)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* SINGLE BANK TRANSFER DETAILS */}
                      {isBank && !isBankToBank && (
                        <div className="mt-1 p-2 bg-blue-50/70 border border-blue-200 rounded-md text-[11px] font-medium space-y-1 text-slate-800">
                          {(shopBank || custBank) && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-blue-950">{pt('printMemos.bankAccountBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-bold text-slate-900 font-mono">{shopBank || custBank}</span>
                            </div>
                          )}
                          {custAcc && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.accountNumberBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-bold text-slate-900">{pDig(custAcc)}</span>
                            </div>
                          )}
                          {txnRef && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.referenceIdBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-bold text-slate-900">{pDig(txnRef)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* CHEQUE DETAILS */}
                      {isCheque && (
                        <div className="mt-1 p-2 bg-slate-50 border border-slate-300 rounded-md text-[11px] font-medium space-y-1 text-slate-800">
                          {chqNo && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.chequeNoBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-black text-slate-900">{pDig(chqNo)}</span>
                            </div>
                          )}
                          {chqBank && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.issuingBankBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-bold text-slate-900">{chqBank}</span>
                            </div>
                          )}
                          {chqDate && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.chequeDateBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-bold text-slate-900">{pDig(chqDate)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* SPLIT PAYMENT DETAILS */}
                      {isSplit && (
                        <div className="mt-1 p-2 bg-slate-50 border border-slate-300 rounded-md text-[11px] font-medium space-y-1 text-slate-800">
                          <div className="flex">
                            <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.cashDepositBullet')}</span>
                            <span className="shrink-0 px-1">:</span>
                            <span className="font-mono font-bold text-emerald-700">৳ {pCur(Number(invoice.cashPaidAmount || 0))}</span>
                          </div>
                          <div className="flex">
                            <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.chequePaymentBullet')}</span>
                            <span className="shrink-0 px-1">:</span>
                            <span className="font-mono font-bold text-indigo-700">৳ {pCur(Number(invoice.chequePaidAmount || 0))}</span>
                          </div>
                          {chqNo && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.chequeNoBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-mono font-bold text-slate-900">{pDig(chqNo)}</span>
                            </div>
                          )}
                          {chqBank && (
                            <div className="flex">
                              <span className="w-32 shrink-0 font-bold text-slate-900">{pt('printMemos.bankBullet')}</span>
                              <span className="shrink-0 px-1">:</span>
                              <span className="font-bold text-slate-900">{chqBank}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {cleanUserNote && (
                        <div className="flex items-start pt-1 border-t border-slate-200 mt-1">
                          <span className="w-28 shrink-0 font-bold text-slate-900">{pt('printMemos.customerNoteLabel')}</span>
                          <span className="shrink-0 px-1">:</span>
                          <span className="font-bengali text-slate-800 leading-tight">
                            {cleanUserNote}
                          </span>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

          </div>

          {/* Right Column (Calculations Grid Table) */}
          <div className="col-span-5">
            <div className="border border-slate-400 font-bold text-xs divide-y divide-slate-300 bg-white font-bengali">
              
              <div className="flex justify-between items-center p-1.5 px-2">
                <span className="text-slate-800 font-medium">{pt('printMemos.subtotalProducts')}</span>
                <span className="font-mono">৳ {pCur(subtotal)}</span>
              </div>

              {(rodLaborCost > 0 || (effectiveLaborCost > 0 && cementUnloadingCost === 0 && rodUnloadingCost === 0)) && (
                rodLoadingToCustomer ? (
                  <div className="flex justify-between items-center p-1.5 px-2">
                    <div className="flex flex-col text-left">
                      <span className="text-slate-800 font-medium">{pt('printMemos.rodLoadingLabor')}</span>
                      {rodLaborRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.rodRatePerKg', { rate: pDig(rodLaborRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono">+ ৳ {pCur(rodLaborCost > 0 ? rodLaborCost : effectiveLaborCost)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center p-1.5 px-2 bg-sky-50/40 text-[11px]">
                    <div className="flex flex-col text-left">
                      <span className="text-sky-900 font-medium">{pt('printMemos.rodLoadingShopPays')}</span>
                      {rodLaborRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.rodWeightRateNotCharged', { weight: pDig(rodRingWeight), rate: pDig(rodLaborRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-sky-700 font-bold">{pt('printMemos.shopBearsCost')}</span>
                  </div>
                )
              )}

              {rodUnloadingCost > 0 && (
                rodUnloadingToCustomer ? (
                  <div className="flex justify-between items-center p-1.5 px-2">
                    <div className="flex flex-col text-left">
                      <span className="text-slate-800 font-medium">{pt('printMemos.rodUnloadingLabor')}</span>
                      {rodUnloadingRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.rodWeightRate', { weight: pDig(rodRingWeight), rate: pDig(rodUnloadingRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono">+ ৳ {pCur(rodUnloadingCost)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center p-1.5 px-2 bg-teal-50/40 text-[11px]">
                    <div className="flex flex-col text-left">
                      <span className="text-teal-900 font-medium">{pt('printMemos.rodUnloadingShopPays')}</span>
                      {rodUnloadingRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.rodWeightRateNotCharged', { weight: pDig(rodRingWeight), rate: pDig(rodUnloadingRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-teal-700 font-bold">{pt('printMemos.shopBearsCost')}</span>
                  </div>
                )
              )}

              {cementUnloadingCost > 0 && (
                cementUnloadingToCustomer ? (
                  <div className="flex justify-between items-center p-1.5 px-2">
                    <div className="flex flex-col text-left">
                      <span className="text-slate-800 font-medium">{pt('printMemos.cementUnloadingLabor')}</span>
                      {cementUnloadingRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.cementBagsRate', { bags: pDig(cementBags), rate: pDig(cementUnloadingRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono">+ ৳ {pCur(cementUnloadingCost)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center p-1.5 px-2 bg-emerald-50/40 text-[11px]">
                    <div className="flex flex-col text-left">
                      <span className="text-emerald-900 font-medium">{pt('printMemos.cementUnloadingShopPays')}</span>
                      {cementUnloadingRate > 0 && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {pt('printMemos.cementBagsRateNotCharged', { bags: pDig(cementBags), rate: pDig(cementUnloadingRate) })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-emerald-700 font-bold">{pt('printMemos.shopBearsCost')}</span>
                  </div>
                )
              )}

              {cementLaborRate > 0 && cementBags > 0 && (
                cementLoadingToCustomer ? (
                  <div className="flex justify-between items-center p-1.5 px-2">
                    <div className="flex flex-col text-left">
                      <span className="text-slate-800 font-medium">{pt('printMemos.cementLoadingLabor')}</span>
                      <span className="text-[9px] text-slate-500 font-normal">
                        {pt('printMemos.cementBagsRate', { bags: pDig(cementBags), rate: pDig(cementLaborRate) })}
                      </span>
                    </div>
                    <span className="font-mono">+ ৳ {pCur(cementLaborRate * cementBags)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center p-1.5 px-2 bg-amber-50/40 text-[11px]">
                    <div className="flex flex-col text-left">
                      <span className="text-amber-900 font-medium">{pt('printMemos.cementLoadingShopPays')}</span>
                      <span className="text-[9px] text-slate-500 font-normal">
                        {pt('printMemos.cementBagsRateNotCharged', { bags: pDig(cementBags), rate: pDig(cementLaborRate) })}
                      </span>
                    </div>
                    <span className="font-mono text-amber-700 font-bold">{pt('printMemos.shopBearsCost')}</span>
                  </div>
                )
              )}

              {rawShippingCost > 0 && (
                shippingCostToCustomer ? (
                  <div className="flex justify-between items-center p-1.5 px-2">
                    <div className="flex flex-col text-left">
                      <span className="text-slate-800 font-medium">{pt('printMemos.transportFreightCost')}</span>
                      {(rodShippingRate > 0 || cementShippingRate > 0) && (
                        <span className="text-[9px] text-slate-500 font-normal">
                          {rodShippingRate > 0 ? `${pt('printMemos.rodRatePerKg', { rate: pDig(rodShippingRate) })} ` : ''}
                          {cementShippingRate > 0 ? pt('printMemos.cementRatePerBag', { rate: pDig(cementShippingRate) }) : ''}
                        </span>
                      )}
                    </div>
                    <span className="font-mono">+ ৳ {pCur(rawShippingCost)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center p-1.5 px-2 bg-blue-50/40 text-[11px]">
                    <div className="flex flex-col text-left">
                      <span className="text-blue-900 font-medium">{pt('printMemos.transportShopPays')}</span>
                      <span className="text-[9px] text-slate-500 font-normal">
                        {pt('printMemos.totalNotInBill', { amount: pCur(rawShippingCost) })}
                      </span>
                    </div>
                    <span className="font-mono text-blue-700 font-bold">{pt('printMemos.shopBearsCost')}</span>
                  </div>
                )
              )}

              {effectiveDiscount > 0 && (
                <div className="flex justify-between items-center p-1.5 px-2">
                  <span className="text-slate-800 font-medium">{pt('printMemos.specialDiscount')}</span>
                  <span className="font-mono text-slate-900">- ৳ {pCur(effectiveDiscount)}</span>
                </div>
              )}

              <div className="flex justify-between items-center p-1.5 px-2 bg-slate-50 font-bold text-slate-900">
                <span>{pt('printMemos.grandInvoiceBill')}</span>
                <span className="font-mono">৳ {pCur(totalAmount)}</span>
              </div>

              {advanceAdjusted > 0 ? (
                <div className="flex justify-between items-center p-1.5 px-2 text-emerald-700">
                  <span className="font-medium">{pt('printMemos.advanceAdjusted')}</span>
                  <span className="font-mono font-bold">- ৳ {pCur(advanceAdjusted)}</span>
                </div>
              ) : (
                <div className="flex justify-between items-center p-1.5 px-2 text-rose-700">
                  <span className="font-medium">{pt('printMemos.previousBalanceDue')}</span>
                  <span className="font-mono font-bold">+ ৳ {pCur(effectivePreviousBalance)}</span>
                </div>
              )}

              <div className="flex justify-between items-center p-2 px-2 text-xs bg-orange-50 font-black text-orange-950 border-t border-orange-200">
                <span>{advanceAdjusted > 0 ? pt('printMemos.payableAfterAdvance') : pt('printMemos.grandTotalPayableWithDue')}</span>
                <span className="font-mono text-sm">৳ {pCur(grandTotalPayable)}</span>
              </div>

              <div className="flex justify-between items-center p-2 px-2 text-xs text-emerald-700 font-black">
                <span>{pt('printMemos.todayPaidDeposit')}</span>
                <span className="font-mono">৳ {pCur(paidAmount)}</span>
              </div>

              <div className="flex justify-between items-center p-2 px-2 text-sm text-rose-600 font-black">
                <span>{pt('printMemos.finalRemainingDue')}</span>
                <span className="font-mono">৳ {pCur(finalGrandDue)}</span>
              </div>

            </div>
          </div>

        </div>

        {/* --- 5. SIGNATURES (4 EQUAL COLUMNS) --- */}
        <div className="grid grid-cols-4 gap-2 text-center text-xs font-bold pt-3 pb-1 border-t border-slate-300 mt-2 keep-together">
          
          <div>
            <p className="font-bold text-slate-900 font-bengali">{pt('printMemos.preparedBySig')}</p>
            <p className="text-[10px] text-slate-500 font-bengali font-semibold">{pt('printMemos.recorderSub')}</p>
            <div className="w-28 mx-auto border-b border-dashed border-slate-400 my-2" />
            <p className="font-bold text-slate-800 font-bengali">{effectivePreparedBy || '—'}</p>
            <p className="text-[10px] text-slate-600 font-mono font-medium mt-0.5">{pt('printMemos.dateLabel')} {pDig(dateStr)}</p>
          </div>

          <div>
            <p className="font-bold text-slate-900 font-bengali">{pt('printMemos.accountantSig')}</p>
            <p className="text-[10px] text-slate-500 font-bengali font-semibold">{pt('printMemos.verifiedSub')}</p>
            <div className="w-28 mx-auto border-b border-dashed border-slate-400 my-2" />
            <p className="font-bold text-slate-800 font-bengali">{effectiveAuthorizedBy || '—'}</p>
            <p className="text-[10px] text-slate-600 font-mono font-medium mt-0.5">{pt('printMemos.dateLabel')} {pDig(dateStr)}</p>
          </div>

          <div>
            <p className="font-bold text-slate-900 font-bengali">{pt('printMemos.managerSig')}</p>
            <p className="text-[10px] text-slate-500 font-bengali font-semibold">{pt('printMemos.authorizedSub')}</p>
            <div className="w-28 mx-auto border-b border-dashed border-slate-400 my-2" />
            <p className="font-bold text-slate-800 font-bengali">{shop.proprietor || '—'}</p>
            <p className="text-[10px] text-slate-600 font-mono font-medium mt-0.5">{pt('printMemos.dateLabel')} {pDig(dateStr)}</p>
          </div>

          <div>
            <p className="font-bold text-slate-900 font-bengali">{pt('printMemos.customerSig')}</p>
            <p className="text-[10px] text-slate-500 font-bengali font-semibold">{pt('printMemos.receiverSignSub')}</p>
            <div className="w-28 mx-auto border-b border-slate-400 my-2" />
            <p className="text-[10px] text-slate-600 font-mono font-medium mt-2">{pt('printMemos.signatureDateBlank')}</p>
          </div>

        </div>

        {/* --- 6. FOOTER (QR CODE, SOFTWARE BRANDING & BARCODE) --- */}
        <div data-has-dev-footer="true" className="border-t border-slate-200/90 pt-2.5 flex items-center justify-between text-[10px] text-slate-500 keep-together mt-auto select-none">
          
          {/* Left QR Code & Thank You */}
          <div className="flex items-center gap-2">
            {/* SVG QR Code */}
            <svg className="w-9 h-9 shrink-0 border border-slate-200 p-0.5 rounded opacity-75" viewBox="0 0 32 32" fill="currentColor">
              <rect x="2" y="2" width="10" height="10" fill="#000" />
              <rect x="4" y="4" width="6" height="6" fill="#fff" />
              <rect x="5" y="5" width="4" height="4" fill="#000" />
              <rect x="20" y="2" width="10" height="10" fill="#000" />
              <rect x="22" y="4" width="6" height="6" fill="#fff" />
              <rect x="23" y="5" width="4" height="4" fill="#000" />
              <rect x="2" y="20" width="10" height="10" fill="#000" />
              <rect x="4" y="22" width="6" height="6" fill="#fff" />
              <rect x="5" y="23" width="4" height="4" fill="#000" />
              <rect x="14" y="2" width="4" height="4" fill="#000" />
              <rect x="14" y="8" width="4" height="4" fill="#000" />
              <rect x="14" y="14" width="4" height="4" fill="#000" />
              <rect x="2" y="14" width="4" height="4" fill="#000" />
              <rect x="20" y="14" width="4" height="4" fill="#000" />
              <rect x="26" y="14" width="4" height="4" fill="#000" />
              <rect x="14" y="20" width="4" height="4" fill="#000" />
              <rect x="20" y="20" width="10" height="4" fill="#000" />
              <rect x="14" y="26" width="6" height="4" fill="#000" />
              <rect x="22" y="26" width="8" height="4" fill="#000" />
            </svg>
            <div className="font-bengali text-[9.5px] text-slate-500 leading-tight">
              <p>{pt('printMemos.thankYouStaying')}</p>
              <p className="text-slate-400">{pt('printMemos.businessAgain')}</p>
            </div>
          </div>

          {/* Center Software Contact */}
          <div className="text-center text-[9px] text-slate-400 space-y-0.5">
            <p className="text-slate-500">{pt('printMemos.poweredBy')} <strong className="font-semibold text-slate-600">{shop.softwareCompany || shop.software || 'Hasanah Tech Solution'}</strong></p>
            <p className="text-slate-400 font-mono text-[8.5px]">
              {shop.softwarePhone && <span>{pt('printMemos.hotline')} <strong className="font-semibold text-slate-600">{pDig(shop.softwarePhone)}</strong></span>}
              {shop.softwareWebsite && <span> • {shop.softwareWebsite}</span>}
            </p>
          </div>

          {/* Right Barcode */}
          <div className="text-right shrink-0 space-y-0.5">
            <svg className="h-7 w-36 ml-auto" viewBox="0 0 140 30" fill="currentColor">
              <rect x="0" y="0" width="3" height="30" />
              <rect x="5" y="0" width="2" height="30" />
              <rect x="10" y="0" width="4" height="30" />
              <rect x="16" y="0" width="1" height="30" />
              <rect x="19" y="0" width="3" height="30" />
              <rect x="24" y="0" width="2" height="30" />
              <rect x="28" y="0" width="5" height="30" />
              <rect x="35" y="0" width="2" height="30" />
              <rect x="39" y="0" width="1" height="30" />
              <rect x="42" y="0" width="4" height="30" />
              <rect x="48" y="0" width="2" height="30" />
              <rect x="52" y="0" width="3" height="30" />
              <rect x="57" y="0" width="1" height="30" />
              <rect x="60" y="0" width="4" height="30" />
              <rect x="66" y="0" width="2" height="30" />
              <rect x="70" y="0" width="3" height="30" />
              <rect x="75" y="0" width="5" height="30" />
              <rect x="82" y="0" width="1" height="30" />
              <rect x="85" y="0" width="3" height="30" />
              <rect x="90" y="0" width="2" height="30" />
              <rect x="94" y="0" width="4" height="30" />
              <rect x="100" y="0" width="1" height="30" />
              <rect x="103" y="0" width="3" height="30" />
              <rect x="108" y="0" width="2" height="30" />
              <rect x="112" y="0" width="5" height="30" />
              <rect x="119" y="0" width="2" height="30" />
              <rect x="123" y="0" width="1" height="30" />
              <rect x="126" y="0" width="4" height="30" />
              <rect x="132" y="0" width="2" height="30" />
              <rect x="136" y="0" width="3" height="30" />
            </svg>
            <p className="font-mono text-[10px] font-bold tracking-widest text-slate-800 text-center">{invoiceNo}</p>
          </div>

        </div>

      </div>
    </div>
  );
};
