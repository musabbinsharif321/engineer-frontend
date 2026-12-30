'use client';

import React, { useState } from 'react';
import { format } from 'date-fns';
import { Printer, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDigits, numberToWords } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useLanguage } from '@/lib/languageContext';
import { translate, translateDomainValue, type TranslationKey, type TranslationParams } from '@/lib/i18n';
import { MobileMemoPreviewScaler } from '@/components/MobileMemoPreviewScaler';

export interface ReturnItem {
  id?: string;
  name: string;
  quantity: number;
  price: number;
  unit: string;
  condition?: string;
  invoiceNo?: string;
}

export interface ReturnInvoiceMemoProps {
  returnEntry: {
    id: string;
    customerName: string;
    customerPhone?: string;
    customerAddress?: string;
    totalReturnValue: number;
    totalNewTakenValue?: number;
    netRefundValue?: number;
    dueAdjusted?: number;
    cashRefundPaid?: number;
    returnedItems: ReturnItem[];
    newTakenItems?: ReturnItem[];
    reason?: string;
    createdAt: any;
    operatorName?: string;
  };
  shopInfo?: {
    name?: string;
    tagline?: string;
    address?: string;
    phone?: string;
    email?: string;
    terms?: string;
    proprietor?: string;
  };
  showPrintButton?: boolean;
}

export const ReturnInvoiceMemo: React.FC<ReturnInvoiceMemoProps> = ({
  returnEntry,
  shopInfo: propShopInfo,
  showPrintButton = true
}) => {
  const { shopName, settings: globalSettings } = useShopSettings();
  const { t, effectivePrintLang } = useLanguage();
  const pLang = effectivePrintLang;
  const pt = (key: TranslationKey, params?: TranslationParams) => translate(pLang, key, params);
  const ptd = (val: string) => translateDomainValue(val, pLang);
  const pDig = (val: string | number) => formatDigits(val, pLang);

  const handleTriggerPrint = () => {
    printElement('printable-memo-wrapper', pLang);
  };

  const [shop] = useState(() => {
    const defaultShop = {
      name: '',
      proprietor: '',
      tagline: '',
      shopType: '',
      address: '',
      phone: '',
      email: '',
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
            tagline: parsed.tagline || '',
            shopType: parsed.type || '',
            address: parsed.address || defaultShop.address,
            phone: parsed.phone || defaultShop.phone,
            email: parsed.email || defaultShop.email,
            software: parsed.software || customPromo.softwareCompany || defaultShop.software,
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
  const rawDate = returnEntry?.createdAt;
  const d = rawDate?.toDate ? rawDate.toDate() : (rawDate ? new Date(rawDate) : new Date());
  let dateStr = '';
  let timeStr = '';
  try {
    dateStr = pDig(format(d, 'dd/MM/yyyy'));
    timeStr = pDig(format(d, 'hh:mm a'));
  } catch {
    dateStr = pDig(format(new Date(), 'dd/MM/yyyy'));
    timeStr = pDig(format(new Date(), 'hh:mm a'));
  }

  const memoNo = returnEntry.id 
    ? (returnEntry.id.startsWith('RET') ? returnEntry.id : `RET-${returnEntry.id.slice(-6).toUpperCase()}`)
    : 'RET-2026-0001';

  const returnedItems = returnEntry.returnedItems || [];
  let newTakenItems = returnEntry.newTakenItems || [];
  let totalNewTakenValue = Number(returnEntry.totalNewTakenValue || 0);

  const rawNote = (returnEntry as any).notes || returnEntry.reason || '';
  if (rawNote && typeof rawNote === 'string' && rawNote.trim().startsWith('{')) {
    try {
      const idx = rawNote.indexOf('\n');
      const jsonStr = idx !== -1 ? rawNote.substring(0, idx) : rawNote;
      const meta = JSON.parse(jsonStr);
      if ((!newTakenItems || newTakenItems.length === 0) && meta.newTakenItems && Array.isArray(meta.newTakenItems)) {
        newTakenItems = meta.newTakenItems;
      }
      if (!totalNewTakenValue && meta.totalNewTakenValue !== undefined) {
        totalNewTakenValue = Number(meta.totalNewTakenValue);
      }
    } catch {}
  }

  const totalReturnedValue = returnEntry.totalReturnValue || returnedItems.reduce((s, i) => s + (i.price * i.quantity), 0);
  if (totalNewTakenValue === 0 && newTakenItems.length > 0) {
    totalNewTakenValue = newTakenItems.reduce((s, i) => s + (Number(i.price || 0) * Number(i.quantity || 0)), 0);
  }
  const netRefundValue = returnEntry.netRefundValue !== undefined ? returnEntry.netRefundValue : (totalReturnedValue - totalNewTakenValue);

  const dueAdjusted = returnEntry.dueAdjusted || 0;
  const cashRefundPaid = returnEntry.cashRefundPaid || 0;
  const paymentMethod = (returnEntry as any).paymentMethod || (returnEntry as any).payment_method || 'cash';
  const payMethodLabel = paymentMethod === 'bank'
    ? ptd('ব্যাংক')
    : paymentMethod === 'mobile_banking'
      ? ptd('মোবাইল ব্যাংকিং')
      : ptd('নগদ ক্যাশ');

  const resolvedTagline = shop.tagline || (shop.shopType
    ? pt('printMemos.wholesaleRetailSupplyCenter', { type: shop.shopType })
    : pt('printMemos.wholesaleRetailCenter'));
  const resolvedAddress = propShopInfo?.address || globalSettings.address || shop.address;
  const resolvedPhone = propShopInfo?.phone || globalSettings.phone || shop.phone;

  return (
    <div className="w-full font-bengali overflow-x-auto print:overflow-visible">
      {/* Top Action Bar for Web Preview */}
      {showPrintButton && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1f1910] text-white p-3 px-3.5 sm:px-6 rounded-t-2xl print:hidden shadow-md">
          <div className="flex items-center gap-2 text-xs font-bold">
            <FileText className="w-4 h-4 text-[#d4af37] shrink-0" />
            <span>{t('printMemos.returnPreviewHeader')}</span>
          </div>
          <button
            type="button"
            onClick={handleTriggerPrint}
            className="bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a37c22] hover:to-[#be9b2d] text-white text-xs font-black px-5 py-2 rounded-xl flex items-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer border border-[#c59b27]"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>{t('printMemos.printMemoBtn')}</span>
          </button>
        </div>
      )}

      {/* --- MINIMALIST CLEAN INVOICE SHEET --- */}
      <MobileMemoPreviewScaler baseWidth={760}>
      <div 
        id="printable-memo-wrapper" 
        className={cn(
          "w-full min-w-[680px] max-w-[820px] mx-auto bg-white text-black p-8 space-y-6 print:min-w-0 print:shadow-none print:border-none print:p-0 print:m-0 print:w-full print:max-w-none print:rounded-none min-h-[275mm] flex flex-col justify-between",
          !showPrintButton && "rounded-2xl"
        )}
      >
        {/* --- 1. HEADER --- */}
        <div className="flex justify-between items-start pb-4 border-b border-black">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src="/logo.webp" 
              alt={propShopInfo?.name || shopName} 
              className="w-16 h-16 object-contain shrink-0" 
            />
            <div className="space-y-0.5">
              <h1 className="text-2xl font-black text-black tracking-tight leading-tight">
                {propShopInfo?.name || shopName}
              </h1>
              <p className="text-xs font-bold text-slate-700">
                {resolvedTagline}
              </p>
              {(resolvedAddress || resolvedPhone) && (
                <p className="text-xs font-bold text-slate-800 pt-0.5">
                  {resolvedAddress ? `📍 ${resolvedAddress}` : ''}
                  {resolvedAddress && resolvedPhone ? ' • ' : ''}
                  {resolvedPhone ? `📞 ${pDig(resolvedPhone)}` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="text-right text-xs font-bold space-y-1 shrink-0">
            <h2 className="text-xl font-black text-rose-700 uppercase tracking-wider">{pt('printMemos.returnMemoTitle')}</h2>
            <p className="pt-1">{pt('printMemos.memoNoColon')} <span className="font-mono font-black text-sm text-black">{pDig(memoNo)}</span></p>
            <p>{pt('printMemos.dateColon')} <span>{dateStr}</span></p>
            <p>{pt('printMemos.timeColon')} <span className="font-mono">{timeStr}</span></p>
          </div>
        </div>

        {/* --- 2. CUSTOMER INFO --- */}
        <div className="grid grid-cols-12 gap-4 text-xs font-bold text-black border-b border-slate-300 pb-4">
          <div className="col-span-8 space-y-1.5">
            <div className="flex items-baseline gap-2">
              <span className="w-28 shrink-0 font-black text-slate-600">{pt('printMemos.customerNameColon')}</span>
              <span className="font-black text-sm">{returnEntry.customerName || pt('printMemos.generalCustomerFallback')}</span>
            </div>
            {returnEntry.customerPhone && (
              <div className="flex items-baseline gap-2">
                <span className="w-28 shrink-0 font-black text-slate-600">{pt('printMemos.mobileColon')}</span>
                <span className="font-mono">{pDig(returnEntry.customerPhone)}</span>
              </div>
            )}
            {returnEntry.customerAddress && (
              <div className="flex items-baseline gap-2">
                <span className="w-28 shrink-0 font-black text-slate-600">{pt('printMemos.addressColon')}</span>
                <span>{returnEntry.customerAddress}</span>
              </div>
            )}
          </div>
          <div className="col-span-4 text-right space-y-1">
            <span className="text-xs font-black bg-rose-50 text-rose-700 px-3 py-1 rounded border border-rose-200 inline-block">
              {pt('printMemos.returnAdjustmentBadge')}
            </span>
            {returnEntry.reason && (
              <p className="text-[11px] font-bold text-slate-600 pt-1">
                {pt('printMemos.returnReasonColon')} {returnEntry.reason}
              </p>
            )}
          </div>
        </div>

        {/* --- 3. RETURNED ITEMS TABLE --- */}
        <div className="space-y-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-rose-700">{pt('printMemos.returnedItemsHeading')}</h3>
          <table className="w-full text-xs sm:text-sm text-black border-collapse">
            <thead>
              <tr className="border-y-2 border-black font-black text-left bg-slate-50">
                <th className="py-2 px-1 text-center w-[8%]">#</th>
                <th className="py-2 px-2 text-left w-[48%]">{pt('printMemos.colProductDetails')}</th>
                <th className="py-2 px-2 text-center w-[14%]">{pt('printMemos.colQty')}</th>
                <th className="py-2 px-2 text-right w-[15%]">{pt('printMemos.colUnitRateTaka')}</th>
                <th className="py-2 px-2 text-right w-[15%]">{pt('printMemos.colTotalReturnTaka')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {returnedItems.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2 px-1 text-center font-bold text-slate-600">
                    {pDig(idx + 1)}
                  </td>
                  <td className="py-2 px-2 text-left font-black text-slate-900">
                    {item.name}
                  </td>
                  <td className="py-2 px-2 text-center font-black">
                    {pDig(item.quantity)} {ptd(item.unit || 'পিস')}
                  </td>
                  <td className="py-2 px-2 text-right font-bold">
                    ৳ {pDig(item.price.toLocaleString('en-IN'))}
                  </td>
                  <td className="py-2 px-2 text-right font-black text-rose-600">
                    ৳ {pDig((item.quantity * item.price).toLocaleString('en-IN'))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end pt-1 font-black text-xs text-rose-700">
            <span>{pt('printMemos.totalReturnedValueColon')} ৳ {pDig(totalReturnedValue.toLocaleString('en-IN'))}</span>
          </div>
        </div>

        {/* --- 4. NEW TAKEN ITEMS TABLE (IF EXCHANGE) --- */}
        {newTakenItems.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700">{pt('printMemos.exchangeTakenHeading')}</h3>
            <table className="w-full text-xs sm:text-sm text-black border-collapse">
              <thead>
                <tr className="border-y-2 border-black font-black text-left bg-slate-50">
                  <th className="py-2 px-1 text-center w-[8%]">#</th>
                  <th className="py-2 px-2 text-left w-[48%]">{pt('printMemos.colProductDetails')}</th>
                  <th className="py-2 px-2 text-center w-[14%]">{pt('printMemos.colQty')}</th>
                  <th className="py-2 px-2 text-right w-[15%]">{pt('printMemos.colUnitRateTaka')}</th>
                  <th className="py-2 px-2 text-right w-[15%]">{pt('printMemos.colTotalTaka')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {newTakenItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2 px-1 text-center font-bold text-slate-600">
                      {pDig(idx + 1)}
                    </td>
                    <td className="py-2 px-2 text-left font-black text-slate-900">
                      {item.name}
                    </td>
                    <td className="py-2 px-2 text-center font-black">
                      {pDig(item.quantity)} {ptd(item.unit || 'পিস')}
                    </td>
                    <td className="py-2 px-2 text-right font-bold">
                      ৳ {pDig(item.price.toLocaleString('en-IN'))}
                    </td>
                    <td className="py-2 px-2 text-right font-black text-emerald-600">
                      ৳ {pDig((item.quantity * item.price).toLocaleString('en-IN'))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end pt-1 font-black text-xs text-emerald-700">
              <span>{pt('printMemos.totalNewItemsValueColon')} ৳ {pDig(totalNewTakenValue.toLocaleString('en-IN'))}</span>
            </div>
          </div>
        )}

        {/* --- 5. FINANCIAL BREAKDOWN & WORDS --- */}
        <div className="grid grid-cols-12 gap-4 items-start pt-2 text-black font-bold text-xs border-t-2 border-black">
          <div className="col-span-7 space-y-2">
            <div>
              <p className="font-black text-[11px] text-slate-600">{pt('printMemos.returnValueInWords')}</p>
              <p className="font-black text-sm pt-0.5">
                {numberToWords(totalReturnedValue, pLang)}{pLang === 'bn' ? '।' : '.'}
              </p>
            </div>
          </div>

          {/* Right Summary Box */}
          <div className="col-span-5 space-y-1.5 text-xs font-bold border-t border-b border-black py-2">
            <div className="flex justify-between items-center">
              <span className="text-slate-700">{pt('printMemos.totalReturnPriceColon')}</span>
              <span className="font-black text-rose-600">৳ {pDig(totalReturnedValue.toLocaleString('en-IN'))}</span>
            </div>

            {totalNewTakenValue > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-slate-700">{pt('printMemos.newTakenPriceColon')}</span>
                <span className="font-black text-emerald-600">৳ {pDig(totalNewTakenValue.toLocaleString('en-IN'))}</span>
              </div>
            )}

            <div className="flex justify-between items-center font-black text-sm pt-1 border-t border-slate-300">
              <span>{pt('printMemos.netRefundBalanceColon')}</span>
              <span className="font-black">৳ {pDig(Math.abs(netRefundValue).toLocaleString('en-IN'))}</span>
            </div>

            {dueAdjusted > 0 && (
              <div className="flex justify-between items-center text-blue-700 font-bold">
                <span>{pt('printMemos.dueAdjustedColon')}</span>
                <span className="font-black">- ৳ {pDig(dueAdjusted.toLocaleString('en-IN'))}</span>
              </div>
            )}

            {cashRefundPaid > 0 && (
              <div className="flex justify-between items-center text-rose-700 font-black">
                <span>{pt('printMemos.cashRefundPaidColon', { method: payMethodLabel })}</span>
                <span className="font-black">৳ {pDig(cashRefundPaid.toLocaleString('en-IN'))}</span>
              </div>
            )}
          </div>
        </div>

        {/* --- 6. SIGNATURES & NOTICE --- */}
        <div className="pt-10 space-y-4 text-black">
          <div className="grid grid-cols-3 gap-4 text-center text-xs font-bold">
            <div>
              <div className="w-36 mx-auto border-t border-black pt-1 font-black">
                {pt('printMemos.sigCustomerReceiver')}
              </div>
            </div>
            <div>
              <div className="w-36 mx-auto border-t border-black pt-1 font-black">
                {pt('printMemos.sigPreparedOperator')}
              </div>
            </div>
            <div>
              <div className="w-40 mx-auto border-t border-black pt-1 font-black">
                {pt('printMemos.sigOnBehalfOf', { shop: propShopInfo?.name || shopName })}
              </div>
            </div>
          </div>

          {/* System Generated Invoice Notice */}
          <div className="pt-3 border-t border-slate-300 text-center text-[10px] font-bold text-slate-600">
            {pt('printMemos.returnAutoNotice')}
          </div>

          {/* Software Company Branding & Promotion Footer */}
          <div data-has-dev-footer="true" className="pt-2 border-t border-slate-200/90 flex items-center justify-between text-[9.5px] text-slate-400 mt-auto select-none">
            <div className="flex items-center gap-1.5">
              <span className="text-[7.5px] font-mono font-semibold uppercase tracking-wider px-1 py-0.2 rounded border border-slate-200 bg-slate-50 text-slate-500">SYS</span>
              <span className="text-slate-500">{pt('printMemos.poweredBy')} <strong className="font-semibold text-slate-600">{shop.softwareCompany || shop.software || 'Hasanah Tech Solution'}</strong></span>
            </div>
            <div className="flex items-center gap-2 text-slate-400 font-mono text-[8.5px]">
              {shop.softwareWebsite && (
                <>
                  <span className="text-slate-400 font-normal">{shop.softwareWebsite}</span>
                  <span className="text-slate-300">•</span>
                </>
              )}
              {shop.softwarePhone && (
                <span className="text-slate-500 font-normal">{pt('printMemos.helplineColon')} <strong className="font-semibold text-slate-600">{pDig(shop.softwarePhone)}</strong></span>
              )}
            </div>
          </div>
        </div>
      </div>
      </MobileMemoPreviewScaler>
    </div>
  );
};
