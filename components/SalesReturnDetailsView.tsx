'use client';

import React from 'react';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { 
  ArrowLeft, Printer, Download, Edit, 
  RotateCcw, User, CreditCard, 
  FileText, Trash2, ArrowRightLeft, Receipt, CheckCircle2,
  Package, DollarSign
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { printElement } from '@/lib/printUtils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';

export interface SalesReturnDetailsViewProps {
  returnEntry: any;
  onBack?: () => void;
  onEdit?: (entry: any) => void;
  onDelete?: (entry: any) => void;
  onPrint?: (entry: any) => void;
  onDownloadPdf?: (entry: any) => void;
  onSendEmail?: (entry: any) => void;
  onApprove?: (entry: any) => void;
}

export const SalesReturnDetailsView: React.FC<SalesReturnDetailsViewProps> = ({
  returnEntry,
  onBack,
  onEdit,
  onDelete,
  onPrint,
  onDownloadPdf,
  onApprove
}) => {
  const { canEditInvoice, canDeleteInvoice } = useAuth();
  const { isBn, effectivePrintLang, t, td, formatDigits } = useLanguage();
  if (!returnEntry) return null;

  // Format Date & Time
  const rawDate = returnEntry.createdAt;
  const d = rawDate?.toDate ? rawDate.toDate() : (rawDate ? new Date(rawDate) : new Date());
  
  let dateStr = '';
  let timeStr = '';
  try {
    dateStr = formatDigits(format(d, 'dd/MM/yyyy'));
    timeStr = isBn
      ? formatDigits(format(d, 'hh:mm a', { locale: bn }))
          .replace('AM', t('detailsViews.amLabel'))
          .replace('PM', t('detailsViews.pmLabel'))
      : format(d, 'hh:mm a');
  } catch {
    dateStr = formatDigits(format(new Date(), 'dd/MM/yyyy'));
    timeStr = '';
  }

  const returnedItems = returnEntry.returnedItems || [];
  let newTakenItems = returnEntry.newTakenItems || [];
  let totalNewTakenValue = Number(returnEntry.totalNewTakenValue || 0);

  // Fallback to metadata in notes/reason if newTakenItems is empty
  const rawNote = returnEntry.notes || returnEntry.reason || '';
  let cleanReason = returnEntry.reason || t('detailsViews.defaultReturnReason');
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
      if (meta.reason) {
        cleanReason = meta.reason;
      }
    } catch {}
  }

  const totalReturnedValue = Number(returnEntry.totalReturnValue || returnedItems.reduce((s: number, i: any) => s + (i.price * i.quantity), 0));
  if (totalNewTakenValue === 0 && newTakenItems.length > 0) {
    totalNewTakenValue = newTakenItems.reduce((s: number, i: any) => s + (Number(i.price || 0) * Number(i.quantity || 0)), 0);
  }
  const netRefundValue = returnEntry.netRefundValue !== undefined ? Number(returnEntry.netRefundValue) : (totalReturnedValue - totalNewTakenValue);

  const dueAdjusted = Number(returnEntry.dueAdjusted || 0);
  const cashRefundPaid = Number(returnEntry.cashRefundPaid || 0);
  const operatorName = returnEntry.operatorName || t('detailsViews.cashierFallback');
  const reason = cleanReason;

  const returnNo = returnEntry.id 
    ? (returnEntry.id.startsWith('RET') ? returnEntry.id : `RET-${returnEntry.id.slice(-6).toUpperCase()}`)
    : 'RET-000101';

  return (
    <div className="w-full bg-slate-100 min-h-screen p-4 sm:p-6 font-bengali space-y-5 text-slate-800">
      
      {/* --- TOP HEADER ACTION BAR --- */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Title with Back Button */}
        <div className="flex items-center gap-3">
          {onBack && (
            <Button
              onClick={onBack}
              variant="outline"
              size="sm"
              className="rounded-lg h-9 px-3 border-slate-300 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 mr-1 text-slate-600" />
              <span>{t('detailsViews.backToListBtn')}</span>
            </Button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600 shrink-0" /> {t('detailsViews.returnDetailsTitle')}
              </h1>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                {returnNo}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              {t('detailsViews.dateTimeLine', { date: dateStr })}{timeStr ? t('detailsViews.timePart', { time: timeStr }) : ''}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          
          <Button
            onClick={() => onPrint ? onPrint(returnEntry) : printElement('printable-memo-wrapper', effectivePrintLang)}
            className="col-span-2 sm:col-span-1 rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('detailsViews.printReturnMemoBtn')}</span>
          </Button>

          {onDownloadPdf && (
            <Button
              onClick={() => onDownloadPdf(returnEntry)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.downloadPdfShort')}</span>
            </Button>
          )}

          {onEdit && canEditInvoice && (
            <Button
              onClick={() => onEdit(returnEntry)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('detailsViews.editShort')}</span>
            </Button>
          )}

          {onDelete && canDeleteInvoice && (
            <Button
              onClick={() => onDelete(returnEntry)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-rose-700 border-rose-300 bg-rose-50 hover:bg-rose-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{t('detailsViews.deleteShort')}</span>
            </Button>
          )}

        </div>

      </div>

      {/* APPROVAL STATUS BANNER */}
      {(returnEntry.status === 'pending' || returnEntry.status === 'draft' || returnEntry.status === 'অপেক্ষমান') && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in-0">
          <div className="flex items-center gap-2.5 text-amber-950 font-bold">
            <span className="text-xl">⚠️</span>
            <div>
              <p className="text-sm font-black text-amber-900">{t('detailsViews.pendingReturnTitle')}</p>
              <p className="text-amber-700 font-medium text-[11px]">{t('detailsViews.pendingSalesDesc')}</p>
            </div>
          </div>
          {onApprove && (
            <Button 
              onClick={() => onApprove(returnEntry)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 px-4 rounded-lg shadow-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> {t('detailsViews.approveBtn')}
            </Button>
          )}
        </div>
      )}

      {/* --- TOP KPI SUMMARY STATS CARDS --- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{t('detailsViews.kpiTotalReturnValue')}</p>
              <p className="text-lg font-black text-rose-600">৳ {formatDigits(totalReturnedValue.toLocaleString('en-IN'))}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{t('detailsViews.kpiDueAdjusted')}</p>
              <p className="text-lg font-black text-blue-700">৳ {formatDigits(dueAdjusted.toLocaleString('en-IN'))}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{t('detailsViews.kpiCashRefund')}</p>
              <p className="text-lg font-black text-emerald-600">৳ {formatDigits(cashRefundPaid.toLocaleString('en-IN'))}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200/80 bg-white shadow-2xs rounded-xl">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{t('detailsViews.kpiReturnedItemsCount')}</p>
              <p className="text-lg font-black text-slate-900">{t('detailsViews.itemsCountTi', { count: formatDigits(returnedItems.length) })}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* --- SECTION 1: 3 METADATA CARDS --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Card 1: Return Chalan Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-rose-600" />
            <h3>{t('detailsViews.returnChalanInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.memoNumberLabel')}</span>
              <span className="font-mono font-bold text-slate-900">{returnNo}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.returnDateLabel')}</span>
              <span className="font-bold text-slate-900">{dateStr}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.chalanTypeLabel')}</span>
              <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                {t('detailsViews.salesReturnTypeBadge')}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.operatorLabel')}</span>
              <span className="font-bold text-slate-900">{operatorName}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Customer Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <User className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.customerClientTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.customerNameLabel')}</span>
              <span className="font-bold text-slate-900">{returnEntry.customerName || t('printMemos.generalCustomerFallback')}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.mobileNoLabel')}</span>
              <span className="font-mono font-bold text-slate-900">
                {returnEntry.customerPhone ? formatDigits(returnEntry.customerPhone) : '—'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.addressLabel')}</span>
              <span className="font-bold text-slate-800 truncate max-w-[180px]">
                {returnEntry.customerAddress || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Return Reason & Description */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <FileText className="w-4 h-4 text-purple-600" />
            <h3>{t('detailsViews.returnReasonTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div>
              <span className="text-slate-500 block mb-1">{t('detailsViews.reasonDescColon')}</span>
              <p className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-800 font-bold leading-relaxed">
                {reason}
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* --- SECTION 2: RETURNED ITEMS TABLE --- */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
        
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
            <RotateCcw className="w-4 h-4 text-rose-600" />
            <h3>{t('detailsViews.returnedItemsTableTitle')}</h3>
          </div>
          <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
            {t('detailsViews.totalReturnedItemsBadge', { count: formatDigits(returnedItems.length) })}
          </span>
        </div>

        {/* Mobile Returned Item Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {returnedItems.length === 0 ? (
            <div className="py-6 text-center text-slate-400 font-bold text-xs">{t('detailsViews.noReturnedItemsRecorded')}</div>
          ) : (
            returnedItems.map((item: any, idx: number) => {
              const itemPrice = Number(item.price || 0);
              const itemQty = Number(item.quantity || 0);
              const itemTotal = itemPrice * itemQty;
              const isDamaged = (item.name && item.name.includes('[ড্যামেজ]')) || item.condition === 'damaged';
              return (
                <div key={idx} className="rounded-2xl border border-rose-200/80 bg-rose-50/35 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 leading-snug">{formatDigits(idx + 1)}. {item.name}</p>
                      <span className={cn(
                        "mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold inline-block",
                        isDamaged ? "bg-rose-100 text-rose-700 border border-rose-200" : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                      )}>
                        {isDamaged ? t('detailsViews.conditionDamaged') : t('detailsViews.conditionGood')}
                      </span>
                    </div>
                    <p className="font-mono font-black text-rose-700 text-sm whitespace-nowrap shrink-0">
                      ৳ {formatDigits(itemTotal.toLocaleString('en-IN'))}
                    </p>
                  </div>
                  <div className="flex items-center justify-between bg-white rounded-xl px-2.5 py-1.5 border border-rose-100 text-[11px] font-mono">
                    <span className="font-bold text-rose-700">{formatDigits(itemQty.toLocaleString('en-IN'))} {td(item.unit || 'পিস')}</span>
                    <span className="font-bold text-slate-600">@ ৳ {formatDigits(itemPrice.toLocaleString('en-IN'))}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Returned Items Table (>= md, unchanged) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-rose-50/60 border-b border-rose-200 text-rose-950 font-black">
                <th className="py-2.5 px-3 text-center w-12">#</th>
                <th className="py-2.5 px-3">{t('detailsViews.colReturnedProductName')}</th>
                <th className="py-2.5 px-3 text-center">{t('detailsViews.colCondition')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colQty')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colUnit')}</th>
                <th className="py-2.5 px-3 text-right">{t('detailsViews.colUnitPriceShort')}</th>
                <th className="py-2.5 px-3 text-right">{t('detailsViews.colTotalReturnValue')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {returnedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400 font-bold">
                    {t('detailsViews.noReturnedItemsRecorded')}
                  </td>
                </tr>
              ) : (
                returnedItems.map((item: any, idx: number) => {
                  const itemPrice = Number(item.price || 0);
                  const itemQty = Number(item.quantity || 0);
                  const itemTotal = itemPrice * itemQty;
                  const isDamaged = (item.name && item.name.includes('[ড্যামেজ]')) || item.condition === 'damaged';

                  return (
                    <tr key={idx} className="hover:bg-rose-50/30 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">
                        {formatDigits(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold inline-block",
                          isDamaged
                            ? "bg-rose-100 text-rose-700 border border-rose-200"
                            : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                        )}>
                          {isDamaged ? t('detailsViews.conditionDamaged') : t('detailsViews.conditionGood')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-rose-700">
                        {formatDigits(itemQty.toLocaleString('en-IN'))}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">{td(item.unit || 'পিস')}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        ৳ {formatDigits(itemPrice.toLocaleString('en-IN'))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700">
                        ৳ {formatDigits(itemTotal.toLocaleString('en-IN'))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* --- SECTION 3: NEW EXCHANGED ITEMS TABLE (IF ANY) --- */}
      {newTakenItems.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
              <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
              <h3>{t('detailsViews.exchangedNewItemsTitle')}</h3>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              {t('detailsViews.totalNewItemsBadge', { count: formatDigits(newTakenItems.length) })}
            </span>
          </div>

          {/* Mobile Exchanged New Item Cards (< md) */}
          <div className="md:hidden space-y-2.5">
            {newTakenItems.map((item: any, idx: number) => {
              const itemPrice = Number(item.price || 0);
              const itemQty = Number(item.quantity || 0);
              const itemTotal = itemPrice * itemQty;
              return (
                <div key={idx} className="rounded-2xl border border-emerald-200/80 bg-emerald-50/35 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-black text-slate-900 leading-snug min-w-0">{formatDigits(idx + 1)}. {item.name}</p>
                    <p className="font-mono font-black text-emerald-700 text-sm whitespace-nowrap shrink-0">
                      ৳ {formatDigits(itemTotal.toLocaleString('en-IN'))}
                    </p>
                  </div>
                  <div className="flex items-center justify-between bg-white rounded-xl px-2.5 py-1.5 border border-emerald-100 text-[11px] font-mono">
                    <span className="font-bold text-emerald-700">{formatDigits(itemQty.toLocaleString('en-IN'))} {td(item.unit || 'পিস')}</span>
                    <span className="font-bold text-slate-600">@ ৳ {formatDigits(itemPrice.toLocaleString('en-IN'))}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Exchanged Items Table (>= md, unchanged) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-emerald-50/60 border-b border-emerald-200 text-emerald-950 font-black">
                  <th className="py-2.5 px-3 text-center w-12">#</th>
                  <th className="py-2.5 px-3">{t('detailsViews.colNewProductName')}</th>
                  <th className="py-2.5 px-3 text-center">{t('printMemos.colQty')}</th>
                  <th className="py-2.5 px-3 text-center">{t('printMemos.colUnit')}</th>
                  <th className="py-2.5 px-3 text-right">{t('detailsViews.colUnitPriceShort')}</th>
                  <th className="py-2.5 px-3 text-right">{t('printMemos.colTotalPrice')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                {newTakenItems.map((item: any, idx: number) => {
                  const itemPrice = Number(item.price || 0);
                  const itemQty = Number(item.quantity || 0);
                  const itemTotal = itemPrice * itemQty;
                  return (
                    <tr key={idx} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">
                        {formatDigits(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700">
                        {formatDigits(itemQty.toLocaleString('en-IN'))}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">{td(item.unit || 'পিস')}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        ৳ {formatDigits(itemPrice.toLocaleString('en-IN'))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700">
                        ৳ {formatDigits(itemTotal.toLocaleString('en-IN'))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* --- SECTION 4: FINANCIAL BREAKDOWN CARD --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Card 1: Return Financial Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-rose-600" />
            <h3>{t('detailsViews.returnFinancialSummaryTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center text-rose-700 font-bold">
              <span>{t('detailsViews.returnedGoodsValue')}</span>
              <span className="font-mono text-base">৳ {formatDigits(totalReturnedValue.toLocaleString('en-IN'))}</span>
            </div>

            {totalNewTakenValue > 0 && (
              <div className="flex justify-between items-center text-emerald-700 font-bold">
                <span>{t('detailsViews.newTakenGoodsValue')}</span>
                <span className="font-mono">- ৳ {formatDigits(totalNewTakenValue.toLocaleString('en-IN'))}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-black text-slate-900">
              <span>{t('detailsViews.netRefundBalanceLabel')}</span>
              <span className="font-mono text-base text-rose-700">৳ {formatDigits(netRefundValue.toLocaleString('en-IN'))}</span>
            </div>

            {dueAdjusted > 0 && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100 text-blue-800 font-bold">
                <span>{t('detailsViews.dueAdjustedFromCustomer')}</span>
                <span className="font-mono font-bold">- ৳ {formatDigits(dueAdjusted.toLocaleString('en-IN'))}</span>
              </div>
            )}

            {cashRefundPaid > 0 && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100 text-rose-700 font-bold">
                <span>{t('detailsViews.cashRefundPaidLabel')}</span>
                <span className="font-mono font-bold">৳ {formatDigits(cashRefundPaid.toLocaleString('en-IN'))}</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Settlement Status */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.settlementStatusTitle')}</h3>
          </div>

          <div className="space-y-3 text-xs font-medium text-slate-700">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-bold">{t('detailsViews.settlementTypeColon')}</span>
                <span className="font-bold text-slate-900 bg-white px-2.5 py-1 rounded border border-slate-200">
                  {cashRefundPaid > 0 ? t('detailsViews.settlementCashRefund') : dueAdjusted > 0 ? t('detailsViews.settlementDueAdjust') : t('detailsViews.settlementEvenExchange')}
                </span>
              </div>

              <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                <span className="text-slate-600 font-bold">{t('detailsViews.stockStatusColon')}</span>
                <span className="font-bold text-emerald-700">
                  {t('detailsViews.stockRestockedNote')}
                </span>
              </div>
            </div>

            <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-200 text-blue-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{t('detailsViews.autoLedgerSyncNote')}</span>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
