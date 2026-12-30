'use client';

import React from 'react';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { 
  ArrowLeft, Printer, Download, Mail, Edit, 
  Receipt, User, Truck, ClipboardList, CreditCard, Trash2, CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseProductDetails } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { useAuth } from '@/lib/authContext';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/languageContext';

export interface PurchaseInvoiceDetailsViewProps {
  invoice: any;
  onBack?: () => void;
  onEdit?: (invoice: any) => void;
  onDelete?: (invoice: any) => void;
  onPrint?: (invoice: any) => void;
  onDownloadPdf?: (invoice: any) => void;
  onSendEmail?: (invoice: any) => void;
  onApprove?: (invoice: any) => void;
}

export const PurchaseInvoiceDetailsView: React.FC<PurchaseInvoiceDetailsViewProps> = ({
  invoice,
  onBack,
  onEdit,
  onDelete,
  onPrint,
  onDownloadPdf,
  onSendEmail,
  onApprove
}) => {
  const { canEditInvoice, canDeleteInvoice } = useAuth();
  const { isBn, effectivePrintLang, t, td, formatDigits } = useLanguage();
  if (!invoice) return null;

  // Format Date & Time
  const rawDate = invoice.createdAt;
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

  // Parse meta note JSON if present
  let meta: any = {};
  let cleanUserNote = invoice.note || invoice.notes || '';
  if (cleanUserNote && typeof cleanUserNote === 'string' && cleanUserNote.trim().startsWith('{')) {
    try {
      const firstLine = cleanUserNote.split('\n')[0];
      meta = JSON.parse(firstLine);
      cleanUserNote = meta.userNote !== undefined ? meta.userNote : cleanUserNote.substring(firstLine.length).trim();
    } catch {
      // not json
    }
  }

  // Items & Quantities
  const items = invoice.items || [];

  // Freight & Labor Charges
  const shippingCost = Number(invoice.shippingCost || invoice.transportCost || meta.transportCost || meta.shippingCost || 0);
  const laborCost = Number(invoice.laborCost || meta.laborCost || 0);
  const shippingPayer = (invoice as any).shippingPayer || meta.shippingPayer || 'shop';
  const laborPayer = (invoice as any).laborPayer || meta.laborPayer || 'shop';

  const shippingStatus = meta.shippingStatus || ((invoice as any).shippingStatus) || 'pending';
  const shippingPaidAmount = Number(meta.shippingPaidAmount !== undefined ? meta.shippingPaidAmount : (shippingStatus === 'paid' ? shippingCost : 0));
  const isShippingPaid = shippingCost > 0 && (shippingStatus === 'paid' || shippingPaidAmount >= shippingCost);

  const laborStatus = meta.laborStatus || ((invoice as any).laborStatus) || 'pending';
  const laborPaidAmount = Number(meta.laborPaidAmount !== undefined ? meta.laborPaidAmount : (laborStatus === 'paid' ? laborCost : 0));
  const isLaborPaid = laborCost > 0 && (laborStatus === 'paid' || laborPaidAmount >= laborCost);

  // Freight & Labor Charges Per Unit
  const totalExtra = shippingCost + laborCost;
  const totalQtySum = items.reduce((a: number, i: any) => a + Number(i.quantity || 0), 0);
  const extraPerUnit = totalQtySum > 0 ? (totalExtra / totalQtySum) : 0;

  // Stored sum of item totals in record
  const storedItemsSum = items.reduce((sum: number, i: any) => sum + (Number(i.price || i.buyPrice || 0) * Number(i.quantity || 0)), 0);
  const invoiceTotalInRecord = Number(invoice.totalAmount || 0);

  // Detect if stored item price already contains landed cost (Base + Extra)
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

  // Base Subtotal (excluding extra shipping & labor charges)
  const subtotal = isStoredAsLandedCost 
    ? Math.max(0, storedItemsSum - totalExtra)
    : (invoice.subtotal ? Number(invoice.subtotal) : storedItemsSum);

  const commission = Number(invoice.commission !== undefined ? invoice.commission : (meta.commission !== undefined ? meta.commission : (meta.commissionAmount || 0)));
  const commissionRate = Number(invoice.commissionRate !== undefined ? invoice.commissionRate : (meta.commissionRate || 0));
  const commissionAdjustment = invoice.commissionAdjustment || meta.commissionAdjustment || 'pending';
  const commissionNote = meta.commissionNote || '';
  void commissionNote;
  const commissionDeduction = commissionAdjustment === 'deduct' ? commission : 0;

  const totalAmount = Math.max(0, subtotal - commissionDeduction + shippingCost + laborCost);

  const paidAmount = Number(invoice.paidAmount || 0);
  const goodsTotal = Math.max(0, subtotal - commissionDeduction);
  const supplierShipCharge = shippingPayer === 'supplier' ? shippingCost : 0;
  const supplierLabCharge = laborPayer === 'supplier' ? laborCost : 0;
  const supplierInvoiceBill = goodsTotal + supplierShipCharge + supplierLabCharge;
  const supplierGoodsDue = meta.supplierDue !== undefined ? Number(meta.supplierDue) : Math.max(0, supplierInvoiceBill - paidAmount);
  const dueAmount = supplierGoodsDue;

  const previousSupplierDue = Number(
    invoice.previousSupplierDue !== undefined ? invoice.previousSupplierDue :
    invoice.previousBalance !== undefined ? invoice.previousBalance :
    invoice.previous_due !== undefined ? invoice.previous_due :
    invoice.supplier_due !== undefined ? invoice.supplier_due :
    invoice.supplier?.due !== undefined ? invoice.supplier?.due :
    meta.previousSupplierDue !== undefined ? meta.previousSupplierDue :
    meta.previousDue !== undefined ? meta.previousDue :
    0
  );
  const grandTotalPayable = supplierGoodsDue + previousSupplierDue;
  const finalGrandDue = Math.max(0, grandTotalPayable);

  // Logistics & Transport Fields
  const vehicleNo = invoice.vehicleNo || meta.vehicleNo || '';
  const driverName = invoice.driverName || invoice.driverInfo || meta.driverName || '';
  const driverPhone = invoice.driverPhone || meta.driverPhone || '';
  const deliveryAddress = invoice.unloadingSite || invoice.deliveryAddress || meta.deliveryAddress || meta.unloadingSite || invoice.supplierAddress || '';
  const warehouse = invoice.warehouse || meta.warehouse || t('detailsViews.mainWarehouseShort');
  const supplierName = invoice.supplierName || invoice.customerName || t('printMemos.generalSupplierFallback');
  const supplierContact = invoice.contactPerson || meta.contactPerson || invoice.supplierName || '—';
  const supplierPhone = invoice.supplierPhone || invoice.customerPhone || '';
  const supplierAddress = invoice.supplierAddress || invoice.customerAddress || '—';

  // System Roles
  const preparedBy = invoice.preparedBy || invoice.operatorName || meta.preparedBy || meta.operatorName || t('detailsViews.cashierFallback');
  
  // Payment Breakdown Fields
  const paymentMethodName = invoice.paymentMethodName || meta.paymentMethodName || invoice.paymentMethod || 'Cash';
  const pmLower = paymentMethodName.toLowerCase();
  const isBankToBank = pmLower.includes('banktobank') || pmLower.includes('ব্যাংক-টু-ব্যাংক');
  const isBank = pmLower.includes('bank') || pmLower.includes('ব্যাংক');
  const isCheque = pmLower.includes('cheque') || pmLower.includes('check') || pmLower.includes('চেক');
  const isSplit = pmLower.includes('split') || pmLower.includes('স্প্লিট');

  const shopBank = invoice.receiverShopBank || invoice.selectedShopBank || meta.selectedShopBank || meta.receiverShopBank || '';
  const supplierBank = invoice.supplierBankName || meta.supplierBankName || invoice.bankName || meta.bankName || '';
  const supplierAcc = invoice.supplierAccountNo || meta.supplierAccountNo || invoice.accountNo || meta.accountNo || '';
  const txnRef = invoice.supplierTxnRef || meta.supplierTxnRef || invoice.transactionRef || meta.transactionRef || meta.txnRef || '';
  const chqNo = invoice.chequeNo || meta.chequeNo || '';
  const chqDate = invoice.chequeDate || meta.chequeDate || '';
  const cashPaid = Number(invoice.cashPaidAmount || meta.cashPaidAmount || 0);
  const chequePaid = Number(invoice.chequePaidAmount || meta.chequePaidAmount || 0);

  const isPaid = dueAmount <= 0;
  const isPartial = paidAmount > 0 && dueAmount > 0;

  // Aggregate quantity by unit
  const aggregatedUnits = items.reduce((acc: Record<string, number>, item: any) => {
    const u = item.unit || 'পিস';
    acc[u] = (acc[u] || 0) + item.quantity;
    return acc;
  }, {});

  const totalQuantitySummary = Object.entries(aggregatedUnits)
    .map(([unit, qty]) => `${formatDigits((qty as number).toLocaleString('en-IN'))} ${td(unit)}`)
    .join(', ');

  const invoiceNo = invoice.purchaseId || invoice.orderId || (invoice.id ? (invoice.id.startsWith('PUR') ? invoice.id : `PUR-${invoice.id.slice(-6).toUpperCase()}`) : 'PUR-000101');

  return (
    <div className="w-full bg-slate-100 min-h-screen p-4 sm:p-6 font-bengali space-y-4 text-slate-800">
      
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
              <span>{t('detailsViews.backBtn')}</span>
            </Button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight">
                {t('detailsViews.purchaseDetailsTitle')}
              </h1>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                {formatDigits(invoiceNo)}
              </span>
              <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                isPaid ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                isPartial ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                'bg-rose-100 text-rose-800 border border-rose-200'
              }`}>
                {isPaid ? t('detailsViews.statusPaid') : isPartial ? t('detailsViews.statusPartial') : t('detailsViews.statusDueShort')}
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
            onClick={() => onPrint ? onPrint(invoice) : printElement('printable-memo-wrapper', effectivePrintLang)}
            className="col-span-2 sm:col-span-1 rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('detailsViews.printPurchaseMemoBtn')}</span>
          </Button>

          {onDownloadPdf && (
            <Button
              onClick={() => onDownloadPdf(invoice)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.downloadPdfBtn')}</span>
            </Button>
          )}

          {onSendEmail && (
            <Button
              onClick={() => onSendEmail(invoice)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.sendEmailBtn')}</span>
            </Button>
          )}

          {onEdit && canEditInvoice && (
            <Button
              onClick={() => onEdit(invoice)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('detailsViews.editBtn')}</span>
            </Button>
          )}

          {onDelete && canDeleteInvoice && (
            <Button
              onClick={() => onDelete(invoice)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-rose-700 border-rose-300 bg-rose-50 hover:bg-rose-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{t('detailsViews.deleteBtn')}</span>
            </Button>
          )}

        </div>

      </div>

      {/* APPROVAL STATUS BANNER */}
      {(invoice.status === 'pending' || invoice.status === 'draft' || invoice.status === 'অপেক্ষমান') && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-xs animate-in fade-in-0">
          <div className="flex items-center gap-2.5 text-amber-950 font-bold">
            <span className="text-xl">⚠️</span>
            <div>
              <p className="text-sm font-black text-amber-900">{t('detailsViews.pendingPurchaseTitle')}</p>
              <p className="text-amber-700 font-medium text-[11px]">{t('detailsViews.pendingPurchaseDesc')}</p>
            </div>
          </div>
          {onApprove && (
            <Button 
              onClick={() => onApprove(invoice)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-9 px-4 rounded-lg shadow-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> {t('detailsViews.approveBtn')}
            </Button>
          )}
        </div>
      )}

      {/* --- SECTION 1: 3 CARDS (PURCHASE INFO, SUPPLIER INFO, LOGISTICS INFO) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Card 1: Purchase Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.purchaseInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.voucherMemoNoLabel')}</span>
              <span className="font-mono font-bold text-slate-900">{formatDigits(invoiceNo)}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.purchaseDateLabel')}</span>
              <span className="font-bold text-slate-800">{dateStr}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.purchaseTypeLabel')}</span>
              <span className="font-bold text-slate-800">{t('detailsViews.purchaseTypeGoods')}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.paymentStatusLabel')}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                isPaid ? 'bg-emerald-100 text-emerald-700 border border-emerald-300' :
                isPartial ? 'bg-amber-100 text-amber-700 border border-amber-300' :
                'bg-rose-100 text-rose-700 border border-rose-300'
              }`}>
                {isPaid ? t('detailsViews.statusPaid') : isPartial ? t('detailsViews.statusPartial') : t('detailsViews.statusUnpaid')}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.receivingWarehouseLabel')}</span>
              <span className="font-bold text-slate-800">{warehouse}</span>
            </div>

            {preparedBy && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{t('detailsViews.createdByLabel')}</span>
                <span className="font-bold text-slate-800">{preparedBy}</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Supplier Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <User className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.supplierInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.companyNameLabel')}</span>
              <span className="font-black text-slate-900 text-sm">{supplierName}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.representativeContactLabel')}</span>
              <span className="font-bold text-slate-800">{supplierContact}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.mobileNoLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{supplierPhone ? formatDigits(supplierPhone) : '—'}</span>
            </div>

            <div className="flex justify-between items-start">
              <span className="text-slate-500 shrink-0">{t('printMemos.addressLabel')}</span>
              <span className="font-bold text-slate-800 text-right leading-tight">{supplierAddress}</span>
            </div>

            {previousSupplierDue > 0 && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                <span className="text-slate-500">{t('printMemos.previousPayableLabel')}</span>
                <span className="font-mono font-bold text-slate-900">৳ {formatDigits(previousSupplierDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-1 border-t border-slate-100">
              <span className="text-slate-500 font-bold">{t('detailsViews.currentRemainingPayable')}</span>
              <span className="font-mono font-black text-rose-600 text-sm">৳ {formatDigits(finalGrandDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Transport & Delivery Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Truck className="w-4 h-4 text-blue-600" />
            <h3>{t('printMemos.transportChalanInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-start">
              <span className="text-slate-500 shrink-0">{t('printMemos.destWarehouseLabel')}</span>
              <span className="font-bold text-slate-800 text-right leading-tight">{deliveryAddress}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.vehicleNoLabel')}</span>
              <span className="font-mono font-bold text-slate-900">{vehicleNo ? formatDigits(vehicleNo) : '—'}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.driverFullNameLabel')}</span>
              <span className="font-bold text-slate-800">{driverName || '—'}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.driverPhoneLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{driverPhone ? formatDigits(driverPhone) : '—'}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.receiveDateLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{dateStr}</span>
            </div>
          </div>
        </div>

      </div>

      {/* --- SECTION 2: PURCHASED ITEMS --- */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-600" />
            <h3>{t('printMemos.purchasedItemsTitle')}</h3>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {t('detailsViews.totalGoodsSummary', { qty: totalQuantitySummary })}
          </span>
        </div>

        {/* Mobile Purchased Item Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {items.length === 0 ? (
            <div className="py-6 text-center text-slate-400 font-bold text-xs">{t('printMemos.noProductsFound')}</div>
          ) : (
            items.map((item: any, idx: number) => {
              const storedPrice = Number(item.price || item.buyPrice || 0);
              const itemQty = Number(item.quantity || 0);
              const baseUnitPrice = isStoredAsLandedCost ? Math.max(0, storedPrice - extraPerUnit) : storedPrice;
              const landedUnitPrice = isStoredAsLandedCost ? storedPrice : baseUnitPrice + extraPerUnit;
              const baseItemTotal = baseUnitPrice * itemQty;
              const landedItemTotal = landedUnitPrice * itemQty;
              const v = item.variant || parseProductDetails(item).sizeName;

              return (
                <div key={idx} className="rounded-2xl border border-[#e8dfd0] bg-[#faf8f5]/60 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 leading-snug">
                        {formatDigits(idx + 1)}. {item.name}
                      </p>
                      {item.bundle && (
                        <p className="text-[11px] text-slate-500">{t('printMemos.bundleCountParen', { count: formatDigits(item.bundle) })}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {item.brand && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-bold">
                            {item.brand}
                          </span>
                        )}
                        {v && (
                          <span className={v === 'OPC' ? 'px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200' : v === 'PCC' ? 'px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200' : 'px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold'}>
                            {v === 'OPC' || v === 'PCC' ? v : td(v)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-black text-slate-900 text-sm whitespace-nowrap">
                        ৳ {formatDigits(baseItemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                      </p>
                      {showLandedBreakdown && (
                        <p className="text-[10px] font-mono text-blue-700 font-extrabold">
                          {t('printMemos.withCostAmount', { amount: formatDigits(landedItemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })) })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl px-2.5 py-1.5 border border-slate-100 text-[11px]">
                    <span className="font-mono font-bold text-slate-700">
                      {formatDigits(itemQty.toLocaleString('en-IN'))} {td(item.unit || 'পিস')}
                    </span>
                    <span className="font-mono font-bold text-slate-600">
                      @ ৳ {formatDigits(baseUnitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (>= md, unchanged) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-black">
                <th className="py-2.5 px-3 text-center w-12">{t('printMemos.colSl')}</th>
                <th className="py-2.5 px-3">{t('printMemos.colProductDesc')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colBrand')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colGradeSize')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colQty')}</th>
                <th className="py-2.5 px-3 text-center">{t('printMemos.colUnit')}</th>
                <th className="py-2.5 px-3 text-right">{t('detailsViews.colUnitBuyPriceTaka')}</th>
                <th className="py-2.5 px-3 text-right">{t('detailsViews.colTotalProductPriceTaka')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-bold">
                    {t('printMemos.noProductsFound')}
                  </td>
                </tr>
              ) : (
                items.map((item: any, idx: number) => {
                  const storedPrice = Number(item.price || item.buyPrice || 0);
                  const itemQty = Number(item.quantity || 0);

                  const baseUnitPrice = isStoredAsLandedCost 
                    ? Math.max(0, storedPrice - extraPerUnit) 
                    : storedPrice;

                  const landedUnitPrice = isStoredAsLandedCost 
                    ? storedPrice 
                    : baseUnitPrice + extraPerUnit;

                  const baseItemTotal = baseUnitPrice * itemQty;
                  const landedItemTotal = landedUnitPrice * itemQty;

                  return (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-500">
                        {formatDigits(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {item.name}
                        {item.bundle && <span className="text-[11px] font-normal text-slate-500 block">{t('printMemos.bundleCountParen', { count: formatDigits(item.bundle) })}</span>}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">{item.brand || '—'}</td>
                      <td className="py-2.5 px-3 text-center text-slate-600 font-bold">
                        {(() => {
                          const v = item.variant || parseProductDetails(item).sizeName;
                          if (v === 'OPC') return <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200">OPC</span>;
                          if (v === 'PCC') return <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">PCC</span>;
                          return v ? td(v) : '—';
                        })()}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900">
                        {formatDigits(itemQty.toLocaleString('en-IN'))}
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600">{td(item.unit || 'পিস')}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                        <div className="font-bold">৳ {formatDigits(baseUnitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</div>
                        {showLandedBreakdown && (
                          <div className="text-[10px] text-blue-700 font-extrabold" title={t('printMemos.landedUnitTooltip')}>
                            {t('printMemos.withCostAmount', { amount: formatDigits(landedUnitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })) })}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                        <div className="font-black text-slate-900">৳ {formatDigits(baseItemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</div>
                        {showLandedBreakdown && (
                          <div className="text-[10px] text-blue-700 font-extrabold" title={t('printMemos.landedTotalTooltip')}>
                            {t('printMemos.withCostAmount', { amount: formatDigits(landedItemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })) })}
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

      </div>

      {/* --- SECTION 3: 2 CARDS (FINANCIAL BREAKDOWN & PAYMENT DETAILS) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Card 1: Financial Payable Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.financialPayableSummaryTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.totalGoodsBuyPrice')}</span>
              <span className="font-mono font-bold text-slate-900">৳ {formatDigits(subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            {commission > 0 && (
              <div className="flex justify-between items-center text-emerald-800 bg-emerald-50/80 p-2 rounded-md border border-emerald-200">
                <div>
                  <span className="font-bold flex items-center gap-1 text-emerald-950">
                    {t('detailsViews.companyCommissionLabel')} {commissionRate > 0 ? t('detailsViews.rateParen', { rate: formatDigits(commissionRate) }) : ''}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-semibold block">
                    {commissionAdjustment === 'pending' ? t('detailsViews.commissionPendingDesc') : t('detailsViews.commissionDeductDesc')}
                  </span>
                </div>
                <span className="font-mono font-black text-emerald-800">৳ {formatDigits(commission.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-1 border-t border-slate-100 font-bold text-slate-900">
              <span className="text-slate-700">{t('detailsViews.companyGoodsPayable')}</span>
              <span className="font-mono font-black text-indigo-700">৳ {formatDigits(goodsTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            {shippingCost > 0 && (
              <div className="flex justify-between items-center text-blue-700 bg-blue-50/60 p-1.5 rounded-md border border-blue-100">
                <span className="text-blue-900 font-bold flex items-center gap-1">
                  {t('detailsViews.transportFreightEmoji')}{' '}
                  <span className={cn(
                    "text-[10px] px-1 py-0.5 rounded",
                    shippingPayer === 'supplier' 
                      ? "bg-orange-100 text-orange-800 font-bold" 
                      : isShippingPaid
                        ? "bg-emerald-100 text-emerald-800 font-bold"
                        : "bg-blue-100 text-blue-800 font-normal"
                  )}>
                    {shippingPayer === 'supplier' 
                      ? t('detailsViews.addedToSupplierLedger')
                      : isShippingPaid 
                        ? t('detailsViews.paidFromDrawerParen')
                        : t('detailsViews.addedToTruckRentBook')}
                  </span>
                </span>
                <span className="font-mono font-bold">+ ৳ {formatDigits(shippingCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            {laborCost > 0 && (
              <div className="flex justify-between items-center text-amber-700 bg-amber-50/60 p-1.5 rounded-md border border-amber-100">
                <span className="text-amber-900 font-bold flex items-center gap-1">
                  {t('detailsViews.unloadingLaborEmoji')}{' '}
                  <span className={cn(
                    "text-[10px] px-1 py-0.5 rounded",
                    laborPayer === 'supplier' 
                      ? "bg-orange-100 text-orange-800 font-bold" 
                      : isLaborPaid
                        ? "bg-emerald-100 text-emerald-800 font-bold"
                        : "bg-amber-100 text-amber-800 font-normal"
                  )}>
                    {laborPayer === 'supplier' 
                      ? t('detailsViews.addedToSupplierLedger')
                      : isLaborPaid 
                        ? t('detailsViews.paidFromDrawerParen')
                        : t('detailsViews.addedToLaborBook')}
                  </span>
                </span>
                <span className="font-mono font-bold">+ ৳ {formatDigits(laborCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-bold text-slate-900">
              <span>{t('detailsViews.chalanTotalCost')}</span>
              <span className="font-mono font-black text-slate-900 text-base">৳ {formatDigits(totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center pt-1 border-t border-slate-100 text-rose-700 font-bold">
              <span className="text-slate-600">{t('detailsViews.companyPreviousPayable')}</span>
              <span className="font-mono font-bold text-slate-900">+ ৳ {formatDigits(previousSupplierDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center p-2 rounded-lg bg-blue-50 border border-blue-200 font-black text-xs text-blue-950">
              <span>{t('printMemos.grandTotalPayableWithDue')}</span>
              <span className="font-mono text-sm">৳ {formatDigits(grandTotalPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center pt-1 border-t border-slate-100">
              <span className="text-slate-500">{t('printMemos.todayPaidDeposit')}</span>
              <span className="font-mono font-bold text-emerald-600">৳ {formatDigits(paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="font-black text-rose-600 text-sm">{t('printMemos.finalRemainingPayable')}</span>
              <span className="font-mono font-black text-rose-600 text-lg">৳ {formatDigits(finalGrandDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Payment & Bank Account Details */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <h3>{t('detailsViews.paymentAndBankDetailsTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.paymentMethodLabel')}</span>
              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {isBankToBank ? t('detailsViews.methodBankToBank') :
                 isBank ? t('detailsViews.methodBankTransfer') :
                 isCheque ? t('detailsViews.methodChequeShort') :
                 isSplit ? t('detailsViews.methodSplitPayment') :
                 t('detailsViews.methodCashShort')}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.companyGoodsPaid')}</span>
              <span className="font-mono font-bold text-emerald-600">৳ {formatDigits(paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            {(shippingCost > 0 || laborCost > 0) && (
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-600 block border-b border-slate-200/60 pb-1">{t('detailsViews.transportLaborPaymentTitle')}</span>
                {shippingCost > 0 && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-600">{t('detailsViews.truckRentBullet', { amount: formatDigits(shippingCost.toLocaleString('en-IN')) })}</span>
                    <span className={cn(
                      "font-bold px-1.5 py-0.5 rounded text-[10px]",
                      shippingPayer === 'supplier' ? "bg-orange-100 text-orange-800" :
                      isShippingPaid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    )}>
                      {shippingPayer === 'supplier' ? t('detailsViews.supplierWillBear') :
                       isShippingPaid ? t('detailsViews.paidCashStatus') : t('detailsViews.payablePendingDrawer')}
                    </span>
                  </div>
                )}
                {laborCost > 0 && (
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-slate-600">{t('detailsViews.laborChargeBullet', { amount: formatDigits(laborCost.toLocaleString('en-IN')) })}</span>
                    <span className={cn(
                      "font-bold px-1.5 py-0.5 rounded text-[10px]",
                      laborPayer === 'supplier' ? "bg-orange-100 text-orange-800" :
                      isLaborPaid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    )}>
                      {laborPayer === 'supplier' ? t('detailsViews.supplierWillBear') :
                       isLaborPaid ? t('detailsViews.paidCashStatus') : t('detailsViews.payablePendingDrawer')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* SPLIT PAYMENT BREAKDOWN */}
            {isSplit && (
              <div className="p-2 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">{t('detailsViews.cashGivenBullet')}</span>
                  <span className="font-mono font-bold text-emerald-700">৳ {formatDigits(cashPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">{t('detailsViews.chequeGivenBullet')}</span>
                  <span className="font-mono font-bold text-blue-700">৳ {formatDigits(chequePaid.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                </div>
              </div>
            )}

            {/* BANK DETAILS */}
            {(isBank || isBankToBank) && (
              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg space-y-1.5 text-blue-950">
                {shopBank && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('detailsViews.senderBankShopBullet')}</span>
                    <span className="font-bold font-mono">{shopBank}</span>
                  </div>
                )}
                {supplierBank && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('printMemos.receiverSupplierBankBullet')}</span>
                    <span className="font-bold font-mono">{supplierBank}</span>
                  </div>
                )}
                {supplierAcc && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('printMemos.accountNumberBullet')}</span>
                    <span className="font-mono font-bold">{formatDigits(supplierAcc)}</span>
                  </div>
                )}
                {txnRef && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('printMemos.txnRefIdBullet')}</span>
                    <span className="font-mono font-bold">{formatDigits(txnRef)}</span>
                  </div>
                )}
              </div>
            )}

            {/* CHEQUE DETAILS */}
            {(isCheque || isSplit) && (chqNo || chqDate) && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                {chqNo && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('printMemos.chequeNoBullet')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(chqNo)}</span>
                  </div>
                )}
                {chqDate && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">{t('printMemos.chequeDateBullet')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(chqDate)}</span>
                  </div>
                )}
              </div>
            )}

            {cleanUserNote && (
              <div className="pt-2 border-t border-slate-100">
                <span className="text-slate-500 block mb-1">{t('printMemos.noteRemarksColon')}</span>
                <p className="p-2 bg-slate-50 rounded border border-slate-200 text-slate-700 italic">
                  {cleanUserNote}
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
