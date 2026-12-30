'use client';

import React from 'react';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { 
  ArrowLeft, Printer, Download, Mail, Edit, 
  Receipt, User, Truck, ClipboardList, CreditCard, 
  FileText, Settings, CheckCircle2,
  TrendingUp
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseProductDetails, cleanLegacyBengaliText } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/authContext';
import { api } from '@/lib/api';
import { useLanguage } from '@/lib/languageContext';

export interface SalesInvoiceDetailsViewProps {
  invoice: any;
  onBack?: () => void;
  onEdit?: (invoice: any) => void;
  onPrint?: (invoice: any) => void;
  onDownloadPdf?: (invoice: any) => void;
  onSendEmail?: (invoice: any) => void;
  onApprove?: (invoice: any) => void;
}

export const SalesInvoiceDetailsView: React.FC<SalesInvoiceDetailsViewProps> = ({
  invoice,
  onBack,
  onEdit,
  onPrint,
  onDownloadPdf,
  onSendEmail,
  onApprove
}) => {
  const { canEditInvoice } = useAuth();
  const { isBn, effectivePrintLang, t, td, formatDigits } = useLanguage();
  const [productCostMap, setProductCostMap] = React.useState<Map<string, number>>(new Map());

  React.useEffect(() => {
    api.inventory.list().then((prods: any[]) => {
      const map = new Map<string, number>();
      (prods || []).forEach((p: any) => {
        const cost = Number(p.purchase_price || 0);
        if (cost > 0) {
          map.set(String(p.id), cost);
          map.set(p.name.trim().toLowerCase(), cost);
        }
      });
      setProductCostMap(map);
    }).catch(() => {});
  }, []);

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

  // Helper to extract cost price for an item
  const getItemCost = (item: any) => {
    if (item.buyPrice && Number(item.buyPrice) > 0) return Number(item.buyPrice);
    if (item.buy_price && Number(item.buy_price) > 0) return Number(item.buy_price);
    if (item.cost_price && Number(item.cost_price) > 0) return Number(item.cost_price);
    if (item.purchase_price && Number(item.purchase_price) > 0) return Number(item.purchase_price);
    if (item.productId && productCostMap.has(String(item.productId))) return productCostMap.get(String(item.productId))!;
    if (item.id && productCostMap.has(String(item.id))) return productCostMap.get(String(item.id))!;
    const cleanName = (item.name || '').trim().toLowerCase();
    if (productCostMap.has(cleanName)) return productCostMap.get(cleanName)!;
    return 0;
  };

  // Items & Quantities
  const items = invoice.items || [];
  const subtotal = Number(invoice.subtotal || items.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0));
  
  // Discounts
  const discountPercent = Number(meta.discountPercent || 0);
  const discountFlat = Number(invoice.discount !== undefined ? invoice.discount : (meta.discountFlat || meta.discount || 0));
  const discount = discountFlat > 0 ? discountFlat : (discountPercent > 0 ? (subtotal * discountPercent / 100) : 0);

  // Profit Calculation for this Invoice
  const invoiceProfit = React.useMemo(() => {
    let totalCost = 0;
    (items || []).forEach((item: any) => {
      const c = getItemCost(item);
      totalCost += c * (Number(item.quantity) || 0);
    });

    const netProductRevenue = Math.max(0, subtotal - discount);
    const profit = invoice.profit !== undefined && Number(invoice.profit) !== 0 
      ? Number(invoice.profit) 
      : (netProductRevenue - totalCost);
    const margin = netProductRevenue > 0 ? (profit / netProductRevenue) * 100 : 0;

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      netProductRevenue: Math.round(netProductRevenue * 100) / 100,
      profit: Math.round(profit * 100) / 100,
      margin: Math.round(margin * 10) / 10
    };
  }, [items, subtotal, discount, invoice.profit, productCostMap]);

  // Freight & Labor Charges
  const shippingCost = Number(invoice.shippingCost || invoice.transportCost || meta.transportCost || meta.shippingCost || 0);
  const laborCost = Number(invoice.laborCost || meta.laborCost || 0);
  const totalAmount = Number(invoice.totalAmount || (subtotal - discount + shippingCost + laborCost));
  
  // Category-Specific Freight & Labor Charges Per Unit (Per KG for Rod/Ring, Per Bag for Cement)
  const rodLaborRate = Number(invoice.rodLaborRate !== undefined ? invoice.rodLaborRate : (meta.rodLaborRate || 0));
  const rodShippingRate = Number(invoice.rodShippingRate !== undefined ? invoice.rodShippingRate : (meta.rodShippingRate || 0));
  const cementLaborRate = Number(invoice.cementLaborRate !== undefined ? invoice.cementLaborRate : (meta.cementLaborRate || 0));
  const cementShippingRate = Number(invoice.cementShippingRate !== undefined ? invoice.cementShippingRate : (meta.cementShippingRate || 0));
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

  const cementUnloadingRate = Number(invoice.cementUnloadingRate !== undefined ? invoice.cementUnloadingRate : (meta.cementUnloadingRate || 0));
  const cementUnloadingCost = Number(invoice.cementUnloadingCost !== undefined ? invoice.cementUnloadingCost : (meta.cementUnloadingCost || (cementUnloadingRate > 0 && cementBags > 0 ? cementUnloadingRate * cementBags : 0)));
  const cementUnloadingToCustomer = (invoice as any).cementUnloadingToCustomerLedger !== undefined 
    ? Boolean((invoice as any).cementUnloadingToCustomerLedger) 
    : (meta.cementUnloadingToCustomerLedger !== undefined ? Boolean(meta.cementUnloadingToCustomerLedger) : true);
  const shippingCostToCustomer = (invoice as any).shippingCostToCustomerLedger !== undefined 
    ? Boolean((invoice as any).shippingCostToCustomerLedger) 
    : (meta.shippingCostToCustomerLedger !== undefined ? Boolean(meta.shippingCostToCustomerLedger) : (meta.shippingToCustomerLedger !== undefined ? Boolean(meta.shippingToCustomerLedger) : true));
  const rodLaborCost = Number(invoice.rodLaborCost !== undefined ? invoice.rodLaborCost : (meta.rodLaborCost || (rodLaborRate > 0 && rodRingWeight > 0 ? rodLaborRate * rodRingWeight : 0)));

  const hasExplicitRates = (rodLaborRate > 0 || rodUnloadingRate > 0 || rodShippingRate > 0 || cementLaborRate > 0 || cementShippingRate > 0 || cementUnloadingRate > 0);
  
  const rodUnitExtra = hasExplicitRates
    ? ((rodLoadingToCustomer ? rodLaborRate : 0) + (rodUnloadingToCustomer ? rodUnloadingRate : 0) + rodShippingRate)
    : (rodRingWeight > 0 && cementBags === 0 ? (shippingCost + laborCost) / rodRingWeight : 0);

  const cementUnitExtra = hasExplicitRates
    ? (cementShippingRate + (cementLoadingToCustomer ? cementLaborRate : 0) + (cementUnloadingToCustomer ? cementUnloadingRate : 0))
    : (cementBags > 0 && rodRingWeight === 0 ? (shippingCost + (cementUnloadingToCustomer ? cementUnloadingCost : 0)) / cementBags : 0);

  const paidAmount = Number(invoice.paidAmount || 0);
  const advanceAdjusted = Number(invoice.advanceAdjusted || meta.advanceAdjusted || meta.advanceAdjustedAmount || 0);
  const dueAmount = Number(invoice.dueAmount !== undefined ? invoice.dueAmount : Math.max(0, totalAmount - advanceAdjusted - paidAmount));
  const previousBalance = Number(
    invoice.previousBalance !== undefined ? invoice.previousBalance :
    invoice.previous_balance !== undefined ? invoice.previous_balance :
    invoice.previousDue !== undefined ? invoice.previousDue :
    invoice.previous_due !== undefined ? invoice.previous_due :
    invoice.party_due !== undefined ? invoice.party_due :
    invoice.party?.due !== undefined ? invoice.party?.due :
    invoice.party?.balance !== undefined ? invoice.party?.balance :
    meta.previousBalance !== undefined ? meta.previousBalance :
    meta.previousDue !== undefined ? meta.previousDue :
    0
  );
  const grandTotalPayable = Math.max(0, totalAmount + previousBalance - advanceAdjusted);
  const finalGrandDue = Math.max(0, grandTotalPayable - paidAmount);

  // Logistics & Transport Fields
  const vehicleNo = invoice.vehicleNo || meta.vehicleNo || '';
  const driverName = invoice.driverName || invoice.driverInfo || meta.driverName || '';
  const driverPhone = invoice.driverPhone || meta.driverPhone || '';
  const deliveryAddress = invoice.siteAddress || invoice.deliveryAddress || meta.deliveryAddress || meta.siteAddress || invoice.customerAddress || '';
  const siteContact = invoice.siteContact || meta.contactPerson || meta.siteContact || '';
  const siteName = invoice.siteName || invoice.site_name || meta.siteName || meta.site_name || '';
  const warehouse = invoice.warehouse || meta.warehouse || t('detailsViews.mainWarehouse');

  // System Roles
  const preparedBy = invoice.preparedBy || invoice.operatorName || meta.preparedBy || meta.operatorName || t('detailsViews.cashierFallback');
  const authorizedBy = invoice.authorizedBy || meta.authorizedBy || '';
  const receivedBy = invoice.receivedBy || meta.receivedBy || '';
  
  // Payment Breakdown Fields
  const paymentMethodName = invoice.paymentMethodName || meta.paymentMethodName || invoice.paymentMethod || 'Cash';
  const pmLower = paymentMethodName.toLowerCase();
  const isBankToBank = pmLower.includes('banktobank') || pmLower.includes('ব্যাংক-টু-ব্যাংক');
  const isBank = pmLower.includes('bank') || pmLower.includes('ব্যাংক');
  const isCheque = pmLower.includes('cheque') || pmLower.includes('check') || pmLower.includes('চেক');
  const isSplit = pmLower.includes('split') || pmLower.includes('স্প্লিট');

  const shopBank = invoice.receiverShopBank || invoice.selectedShopBank || meta.selectedShopBank || meta.receiverShopBank || '';
  const shopAccName = invoice.receiverShopAccountName || meta.receiverShopAccountName || meta.selectedShopAccountName || meta.shopAccountName || '';
  const shopAcc = invoice.receiverShopAccountNo || meta.receiverShopAccountNo || meta.selectedShopAccountNo || meta.shopAccountNo || '';
  const shopBranch = invoice.receiverShopBranch || meta.receiverShopBranch || meta.selectedShopBranch || meta.shopBranch || '';

  const custBank = invoice.senderBankName || meta.senderBankName || invoice.bankName || meta.bankName || '';
  const custAccName = invoice.senderAccountName || meta.senderAccountName || invoice.accountName || meta.accountName || '';
  const custAcc = invoice.senderAccountNo || meta.senderAccountNo || invoice.accountNo || meta.accountNo || '';
  const custBranch = invoice.senderBranch || meta.senderBranch || invoice.branch || meta.branch || '';

  const txnRef = invoice.senderTxnRef || meta.senderTxnRef || invoice.transactionRef || meta.transactionRef || meta.txnRef || '';
  const chqNo = invoice.chequeNo || meta.chequeNo || '';
  const chqDate = invoice.chequeDate || meta.chequeDate || '';
  const chqBank = invoice.bankName || meta.bankName || '';
  const cashPaid = Number(invoice.cashPaidAmount || meta.cashPaidAmount || 0);
  const chequePaid = Number(invoice.chequePaidAmount || meta.chequePaidAmount || 0);

  const isPaid = dueAmount <= 0;
  const isPartial = (paidAmount + advanceAdjusted) > 0 && dueAmount > 0;

  // Aggregate quantity by unit
  const aggregatedUnits = items.reduce((acc: Record<string, number>, item: any) => {
    const u = item.unit || 'পিস';
    acc[u] = (acc[u] || 0) + item.quantity;
    return acc;
  }, {});

  const totalQuantitySummary = Object.entries(aggregatedUnits)
    .map(([unit, qty]) => `${formatDigits((qty as number).toLocaleString('en-IN'))} ${td(unit)}`)
    .join(', ');

  const invoiceNo = invoice.orderId || (invoice.id ? (invoice.id.startsWith('INV') || invoice.id.startsWith('SAL') ? invoice.id : `SAL-${invoice.id.slice(-6).toUpperCase()}`) : 'SAL-000101');

  return (
    <div className="w-full bg-slate-100 min-h-screen p-4 sm:p-6 font-bengali space-y-4 text-slate-800">
      
      {/* --- TOP HEADER ACTION BAR --- */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Title with Back Button */}
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
              title={t('detailsViews.backToInvoiceListTitle')}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              {t('detailsViews.salesTitle')}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className="text-xs font-mono text-slate-500 font-bold">{t('detailsViews.chalanNoPrefix', { no: invoiceNo })}</p>
              <span className={cn(
                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black border shadow-2xs",
                invoiceProfit.profit >= 0 ? "bg-emerald-50 text-emerald-800 border-emerald-300" : "bg-rose-50 text-rose-800 border-rose-300"
              )}>
                <TrendingUp className="w-3.5 h-3.5" />
                {t('detailsViews.totalProfitBadge', {
                  sign: invoiceProfit.profit >= 0 ? '+' : '',
                  amount: formatDigits(invoiceProfit.profit.toLocaleString('en-IN')),
                  margin: formatDigits(invoiceProfit.margin),
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons Header */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          
          <Button
            onClick={() => onPrint ? onPrint(invoice) : printElement('printable-memo-wrapper', effectivePrintLang)}
            variant="outline"
            className="rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>{t('detailsViews.printChalanBtn')}</span>
          </Button>

          {onDownloadPdf && (
            <Button
              onClick={() => onDownloadPdf(invoice)}
              className="rounded-xl sm:rounded-lg h-10 sm:h-9 px-4 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>{t('detailsViews.downloadPdfBtn')}</span>
            </Button>
          )}

          {onSendEmail && (
            <Button
              onClick={() => onSendEmail(invoice)}
              variant="outline"
              className="rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.sendEmailBtn')}</span>
            </Button>
          )}

          {onEdit && canEditInvoice && (
            <Button
              onClick={() => onEdit(invoice)}
              variant="outline"
              className="rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('detailsViews.editBtn')}</span>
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
              <p className="text-sm font-black text-amber-900">{t('detailsViews.pendingSalesTitle')}</p>
              <p className="text-amber-700 font-medium text-[11px]">{t('detailsViews.pendingSalesDesc')}</p>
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

      {/* --- SECTION 1: 3 CARDS (INVOICE INFO, CUSTOMER INFO, LOGISTICS INFO) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Card 1: Invoice Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <h3>{t('detailsViews.invoiceInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.chalanNumberLabel')}</span>
              <span className="font-mono font-bold text-slate-900">{formatDigits(invoiceNo)}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.chalanDateLabel')}</span>
              <span className="font-bold text-slate-800">{dateStr}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.chalanTypeLabel')}</span>
              <span className="font-bold text-slate-800">{t('detailsViews.chalanTypeSales')}</span>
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
              <span className="text-slate-500">{t('detailsViews.supplyWarehouseLabel')}</span>
              <span className="font-bold text-slate-800">{warehouse}</span>
            </div>

            {preparedBy && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{t('detailsViews.createdByLabel')}</span>
                <span className="font-bold text-slate-800">{preparedBy}</span>
              </div>
            )}

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.createdAtLabel')}</span>
              <span className="font-mono text-slate-800">{dateStr} {timeStr}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Customer Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <User className="w-4 h-4 text-emerald-600" />
            <h3>{t('detailsViews.customerInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.customerNameLabel')}</span>
              <span className="font-black text-slate-900 text-sm">{invoice.customerName || t('detailsViews.retailCustomerFallback')}</span>
            </div>

            {siteName && (
              <div className="flex justify-between items-center bg-sky-50 px-2.5 py-1.5 rounded-lg border border-sky-200">
                <span className="text-sky-800 font-bold flex items-center gap-1">{t('detailsViews.deliverySiteProject')}</span>
                <span className="font-black text-sky-950 text-right">{siteName}</span>
              </div>
            )}

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.contactPersonLabel')}</span>
              <span className="font-bold text-slate-800">{siteContact || invoice.customerName || '—'}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.mobileNoLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{invoice.customerPhone ? formatDigits(invoice.customerPhone) : '—'}</span>
            </div>

            <div className="flex justify-between items-start">
              <span className="text-slate-500 shrink-0">{t('printMemos.addressLabel')}</span>
              <span className="font-bold text-slate-800 text-right leading-tight">{invoice.customerAddress || '—'}</span>
            </div>

            {invoice.creditLimit !== undefined && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                <span className="text-slate-500">{t('detailsViews.creditLimitLabel')}</span>
                <span className="font-mono font-bold text-slate-900">৳ {formatDigits(Number(invoice.creditLimit).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            {previousBalance > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-slate-500">{t('detailsViews.previousDueLabel')}</span>
                <span className="font-mono font-bold text-slate-900">৳ {formatDigits(previousBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            {(invoice.engineerName || meta.engineerName) && (
              <div className="bg-orange-50/90 p-2.5 rounded-lg border border-orange-200 mt-2 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-orange-800 font-black flex items-center gap-1 text-[11px]">
                    {t('detailsViews.assignedEngineer')}
                  </span>
                  <span className="font-black text-orange-950 text-right text-xs">
                    {invoice.engineerName || meta.engineerName}
                  </span>
                </div>
                {(invoice.engineerPhone || meta.engineerPhone) && (
                  <div className="text-[11px] text-slate-600 font-mono flex justify-between">
                    <span>{t('printMemos.mobileColon')}</span>
                    <span className="font-bold">{formatDigits(invoice.engineerPhone || meta.engineerPhone)}</span>
                  </div>
                )}
                {((meta.engineerTotalCommission || (invoice as any).engineerTotalCommission) > 0 || meta.engineerRodRate || meta.engineerCementRate) && (
                  <div className="pt-1.5 border-t border-orange-200 text-[10px] space-y-0.5">
                    {meta.engineerRodRate > 0 && (
                      <div className="flex justify-between text-slate-700">
                        <span>{t('detailsViews.rodCommissionLine', { weight: formatDigits(meta.engineerRodKg || rodRingWeight), rate: formatDigits(meta.engineerRodRate) })}</span>
                        <span className="font-black text-orange-900">৳ {formatDigits(Number(meta.engineerRodCommission || (meta.engineerRodKg * meta.engineerRodRate)).toLocaleString('en-IN'))}</span>
                      </div>
                    )}
                    {meta.engineerCementRate > 0 && (
                      <div className="flex justify-between text-slate-700">
                        <span>{t('detailsViews.cementCommissionLine', { bags: formatDigits(meta.engineerCementBags || cementBags), rate: formatDigits(meta.engineerCementRate) })}</span>
                        <span className="font-black text-orange-900">৳ {formatDigits(Number(meta.engineerCementCommission || (meta.engineerCementBags * meta.engineerCementRate)).toLocaleString('en-IN'))}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-black text-orange-950 pt-0.5 border-t border-orange-200 text-xs">
                      <span>{t('detailsViews.totalEarnedCommission')}</span>
                      <span>৳ {formatDigits(Number(meta.engineerTotalCommission || (invoice as any).engineerTotalCommission || 0).toLocaleString('en-IN'))}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Delivery & Transport Info */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Truck className="w-4 h-4 text-emerald-600" />
            <h3>{t('printMemos.deliveryInfoTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            {siteName && (
              <div className="flex justify-between items-center bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200">
                <span className="text-emerald-800 font-bold flex items-center gap-1">{t('detailsViews.projectSiteName')}</span>
                <span className="font-black text-emerald-950 text-right">{siteName}</span>
              </div>
            )}

            <div className="flex justify-between items-start">
              <span className="text-slate-500 shrink-0">{t('printMemos.deliveryAddressLabel')}</span>
              <span className="font-bold text-slate-800 text-right leading-tight">{deliveryAddress || '—'}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.siteContactLabel')}</span>
              <span className="font-bold text-slate-800">{siteContact || '—'}</span>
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
              <span className="text-slate-500">{t('printMemos.deliveryDateLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{dateStr}</span>
            </div>
          </div>
        </div>

      </div>

      {/* --- SECTION 2: PRODUCT DETAILS --- */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
          <ClipboardList className="w-4 h-4 text-emerald-600" />
          <h3>{t('printMemos.itemDetailsTitle')}</h3>
        </div>

        {/* Mobile Line-Item Cards (< md) */}
        <div className="md:hidden space-y-2.5">
          {items.length === 0 ? (
            <div className="py-6 text-center text-slate-400 font-bold text-xs">{t('detailsViews.noProductsSelected')}</div>
          ) : (
            items.map((item: any, idx: number) => {
              const itemPrice = Number(item.price || 0);
              const itemQty = Number(item.quantity || 0);
              const itemTotal = Number(item.total || ((itemPrice - Number(item.discount || 0)) * itemQty));
              const itemCost = getItemCost(item);
              const rowProfit = itemTotal - itemCost * itemQty;
              const parsed = parseProductDetails(item);
              const isRing = parsed.categoryName === 'রিং' || (item.name || '').includes('রিং');
              const bundleInfo = item.bundle
                ? t('printMemos.bundleCountParen', { count: formatDigits(item.bundle) })
                : item.pieces
                  ? t('printMemos.piecesCountParen', { count: formatDigits(item.pieces) })
                  : '';

              return (
                <div key={idx} className="rounded-2xl border border-[#e8dfd0] bg-[#faf8f5]/60 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 leading-snug">
                        {formatDigits(idx + 1)}. {cleanLegacyBengaliText(item.name)} {bundleInfo && <span className="text-slate-500 text-[11px] font-normal">{bundleInfo}</span>}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {item.brand && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-bold">
                            {item.brand}
                          </span>
                        )}
                        {item.variant && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                            {td(item.variant)}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="font-mono font-black text-slate-900 text-sm whitespace-nowrap shrink-0">
                      ৳ {formatDigits(itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl px-2.5 py-1.5 border border-slate-100 text-[11px]">
                    <span className="font-mono font-bold text-slate-700">
                      {formatDigits(itemQty.toLocaleString('en-IN'))} {isRing ? td('কেজি') : td(item.unit || 'পিস')} × ৳{formatDigits(itemPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                    </span>
                    {itemCost > 0 && (
                      <span className={cn(
                        "px-2 py-0.5 rounded-md text-[10px] font-black font-mono",
                        rowProfit >= 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"
                      )}>
                        {rowProfit >= 0 ? '+' : ''}৳ {formatDigits(Math.round(rowProfit).toLocaleString('en-IN'))}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (>= md, unchanged) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs border-collapse text-slate-800">
            <thead>
              <tr className="bg-slate-50 font-bold border-y border-slate-200 text-slate-700 text-center">
                <th className="py-2.5 px-2 w-[5%]">{t('printMemos.colSl')}</th>
                <th className="py-2.5 px-3 text-left w-[27%]">{t('printMemos.colProductDesc')}</th>
                <th className="py-2.5 px-2 w-[11%]">{t('printMemos.colBrand')}</th>
                <th className="py-2.5 px-2 w-[10%]">{t('printMemos.colGradeSize')}</th>
                <th className="py-2.5 px-2 w-[8%]">{t('printMemos.colQty')}</th>
                <th className="py-2.5 px-2 text-right w-[11%]">{t('detailsViews.colBuyRateTaka')}</th>
                <th className="py-2.5 px-2 text-right w-[11%]">{t('detailsViews.colSellRateTaka')}</th>
                <th className="py-2.5 px-3 text-right w-[12%]">{t('printMemos.colTotalPrice')}</th>
                <th className="py-2.5 px-3 text-right w-[13%]">{t('detailsViews.colProfit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-4 text-center text-slate-400 font-bold">{t('detailsViews.noProductsSelected')}</td>
                </tr>
              ) : (
                items.map((item: any, idx: number) => {
                  const itemPrice = Number(item.price || 0);
                  const itemQty = Number(item.quantity || 0);
                  const itemTotal = Number(item.total || ((itemPrice - Number(item.discount || 0)) * itemQty));
                  const itemCost = getItemCost(item);
                  const rowCost = itemCost * itemQty;
                  const rowProfit = itemTotal - rowCost;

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
                  void itemExtraPerUnit;

                  const bundleInfo = item.bundle
                    ? t('printMemos.bundleCountParen', { count: formatDigits(item.bundle) })
                    : item.pieces
                      ? t('printMemos.piecesCountParen', { count: formatDigits(item.pieces) })
                      : '';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-2 text-center font-bold text-slate-600">
                        {formatDigits(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 text-left font-bold text-slate-900">
                        <span>{cleanLegacyBengaliText(item.name)}</span> <span className="text-slate-500 text-[11px] font-normal">{bundleInfo}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600">
                        {item.brand || '—'}
                      </td>
                      <td className="py-2.5 px-2 text-center text-slate-600">
                        {item.variant ? td(item.variant) : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-900">
                        {formatDigits(itemQty.toLocaleString('en-IN'))} {isRing ? td('কেজি') : td(item.unit || 'পিস')}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-600">
                        {itemCost > 0 ? `৳ ${formatDigits(itemCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900">
                        ৳ {formatDigits(itemPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                        ৳ {formatDigits(itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {itemCost > 0 ? (
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[11px] font-black inline-block",
                            rowProfit >= 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"
                          )}>
                            {rowProfit >= 0 ? '+' : ''}৳ {formatDigits(Math.round(rowProfit).toLocaleString('en-IN'))}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Summary */}
        <div className="flex justify-between items-center border-t border-slate-200 pt-3 text-xs font-bold text-slate-700 px-1">
          <span>{t('detailsViews.totalProductTypes', { count: formatDigits(items.length) })}</span>
          <span>{t('detailsViews.totalProductQty', { qty: totalQuantitySummary || t('detailsViews.zeroPcs') })}</span>
        </div>

      </div>

      {/* --- SECTION 3: 3 CARDS (FINANCIAL BREAKDOWN, PAYMENT DETAILS & PROFIT ANALYSIS) --- */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Card 1: Financial Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <h3>{t('detailsViews.financialSummaryTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.totalGoodsPrice')}</span>
              <span className="font-mono font-bold text-slate-900">৳ {formatDigits(subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            {discount > 0 && (
              <div className="flex justify-between items-center text-rose-600">
                <span className="text-slate-500">{t('printMemos.specialDiscountShort')} {discountPercent > 0 ? `(${formatDigits(discountPercent)}%)` : ''}</span>
                <span className="font-mono font-bold">- ৳ {formatDigits(discount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            {shippingCost > 0 && (
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-slate-500">
                    {t('printMemos.transportFreightCost')} {shippingCostToCustomer ? t('detailsViews.customerPaysTag') : t('detailsViews.shopPaysNotInBillTag')}
                  </span>
                  {(rodShippingRate > 0 || cementShippingRate > 0) && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      {rodShippingRate > 0 ? `${t('printMemos.rodRatePerKg', { rate: formatDigits(rodShippingRate) })} ` : ''}
                      {cementShippingRate > 0 ? t('printMemos.cementRatePerBag', { rate: formatDigits(cementShippingRate) }) : ''}
                    </span>
                  )}
                </div>
                <div className="text-right space-y-0.5">
                  {shippingCostToCustomer ? (
                    <span className="font-mono font-bold text-slate-900 block">+ ৳ {formatDigits(shippingCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                  ) : (
                    <span className="font-mono font-bold text-emerald-700 block text-xs">{t('printMemos.shopBearsCost')}</span>
                  )}
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.2 rounded inline-block",
                    (meta.salesShippingPaid || meta.shippingPaid) 
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                      : "bg-blue-100 text-blue-800 border border-blue-200"
                  )}>
                    {(meta.salesShippingPaid || meta.shippingPaid) ? t('detailsViews.paidFromDrawer') : t('detailsViews.payableInDrawer')}
                  </span>
                </div>
              </div>
            )}

            {(rodLaborCost > 0 || (laborCost > 0 && cementUnloadingCost === 0 && rodUnloadingCost === 0)) && (
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-slate-500">
                    {t('detailsViews.rodLoadingLabel')} {rodLoadingToCustomer ? t('detailsViews.customerPaysTag') : t('detailsViews.shopPaysNotInBillTag')}
                  </span>
                  {rodLaborRate > 0 && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      {t('printMemos.rodRatePerKg', { rate: formatDigits(rodLaborRate) })}
                    </span>
                  )}
                </div>
                <div className="text-right space-y-0.5">
                  {rodLoadingToCustomer ? (
                    <span className="font-mono font-bold text-slate-900 block">+ ৳ {formatDigits((rodLaborCost > 0 ? rodLaborCost : laborCost).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                  ) : (
                    <span className="font-mono font-bold text-sky-700 block text-xs">{t('printMemos.shopBearsCost')}</span>
                  )}
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.2 rounded inline-block",
                    meta.rodLaborPaid 
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  )}>
                    {meta.rodLaborPaid ? t('detailsViews.paidFromDrawer') : t('detailsViews.payableInDrawer')}
                  </span>
                </div>
              </div>
            )}

            {rodUnloadingCost > 0 && (
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-slate-500">
                    {t('printMemos.rodUnloadingLabor')} {rodUnloadingToCustomer ? t('detailsViews.customerPaysTag') : t('detailsViews.shopPaysNotInBillTag')}
                  </span>
                  {rodUnloadingRate > 0 && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      {t('printMemos.rodWeightRate', { weight: formatDigits(rodRingWeight), rate: formatDigits(rodUnloadingRate) })}
                    </span>
                  )}
                </div>
                <div className="text-right space-y-0.5">
                  {rodUnloadingToCustomer ? (
                    <span className="font-mono font-bold text-slate-900 block">+ ৳ {formatDigits(rodUnloadingCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                  ) : (
                    <span className="font-mono font-bold text-teal-700 block text-xs">{t('printMemos.shopBearsCost')}</span>
                  )}
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.2 rounded inline-block",
                    meta.rodUnloadingPaid 
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  )}>
                    {meta.rodUnloadingPaid ? t('detailsViews.paidFromDrawer') : t('detailsViews.payableInDrawer')}
                  </span>
                </div>
              </div>
            )}

            {cementUnloadingCost > 0 && (
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-slate-500">
                    {t('printMemos.cementUnloadingLabor')} {cementUnloadingToCustomer ? t('detailsViews.customerPaysTag') : t('detailsViews.shopPaysNotInBillTag')}
                  </span>
                  {cementUnloadingRate > 0 && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      {t('printMemos.cementBagsRate', { bags: formatDigits(cementBags), rate: formatDigits(cementUnloadingRate) })}
                    </span>
                  )}
                </div>
                <div className="text-right space-y-0.5">
                  {cementUnloadingToCustomer ? (
                    <span className="font-mono font-bold text-slate-900 block">+ ৳ {formatDigits(cementUnloadingCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                  ) : (
                    <span className="font-mono font-bold text-emerald-700 block text-xs">{t('printMemos.shopBearsCost')}</span>
                  )}
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.2 rounded inline-block",
                    meta.cementUnloadingPaid 
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                      : "bg-amber-100 text-amber-800 border border-amber-200"
                  )}>
                    {meta.cementUnloadingPaid ? t('detailsViews.paidFromDrawer') : t('detailsViews.payableInDrawer')}
                  </span>
                </div>
              </div>
            )}

            {Number(meta.cementLaborCost || meta.cementLoadingCharge || (cementLaborRate > 0 && cementBags > 0 ? cementLaborRate * cementBags : 0)) > 0 && (
              <div className={cn(
                "flex justify-between items-center p-2 rounded-lg border text-xs",
                cementLoadingToCustomer ? "bg-amber-50/50 border-amber-200" : "bg-amber-50/80 border-amber-200"
              )}>
                <div className="flex flex-col">
                  <span className="font-bold text-amber-950 flex items-center gap-1">
                    {t('detailsViews.cementLoadingChargeLabel')} {cementLoadingToCustomer ? t('detailsViews.customerPaysTag') : t('detailsViews.shopPaysShortTag')}
                  </span>
                  <span className="text-[10px] text-amber-800 font-medium">
                    {t('detailsViews.cementBagsRateBill', {
                      bags: formatDigits(cementBags),
                      rate: formatDigits(cementLaborRate),
                      tag: cementLoadingToCustomer ? t('detailsViews.addedToCustomerBill') : t('detailsViews.notAddedToCustomerBill'),
                    })}
                  </span>
                </div>
                <div className="text-right space-y-0.5">
                  {cementLoadingToCustomer ? (
                    <span className="font-mono font-black text-amber-900 block text-xs">
                      + ৳ {formatDigits(Number(meta.cementLaborCost || meta.cementLoadingCharge || (cementLaborRate > 0 && cementBags > 0 ? cementLaborRate * cementBags : 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                    </span>
                  ) : (
                    <span className="font-mono font-bold text-amber-800 block text-xs">{t('printMemos.shopBearsCost')}</span>
                  )}
                  <span className={cn(
                    "text-[9px] font-black px-1.5 py-0.2 rounded inline-block",
                    meta.cementLoadingPaid ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-amber-200 text-amber-900 border border-amber-300"
                  )}>
                    {meta.cementLoadingPaid ? t('detailsViews.paidFromDrawer') : t('detailsViews.payableInDrawer')}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-bold text-slate-900">
              <span>{t('detailsViews.chalanTotalPrice')}</span>
              <span className="font-mono font-black text-slate-900 text-base">৳ {formatDigits(totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            {advanceAdjusted > 0 ? (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100 text-emerald-700 font-bold">
                <span className="text-emerald-700">{t('printMemos.advanceAdjusted')}</span>
                <span className="font-mono font-bold text-emerald-700">- ৳ {formatDigits(advanceAdjusted.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            ) : (
              <div className="flex justify-between items-center pt-1 border-t border-slate-100 text-rose-700 font-bold">
                <span className="text-slate-600">{t('printMemos.previousBalanceDue')}</span>
                <span className="font-mono font-bold text-slate-900">+ ৳ {formatDigits(previousBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
              </div>
            )}

            <div className="flex justify-between items-center p-2 rounded-lg bg-orange-50 border border-orange-200 font-black text-xs text-orange-950">
              <span>{advanceAdjusted > 0 ? t('printMemos.payableAfterAdvance') : t('printMemos.grandTotalPayableWithDue')}</span>
              <span className="font-mono text-sm">৳ {formatDigits(grandTotalPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center pt-1 border-t border-slate-100">
              <span className="text-slate-500">{t('detailsViews.totalPaidDeposit')}</span>
              <span className="font-mono font-bold text-emerald-600">৳ {formatDigits(paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="font-black text-rose-600 text-sm">{t('printMemos.finalRemainingDue')}</span>
              <span className="font-mono font-black text-rose-600 text-lg">৳ {formatDigits(finalGrandDue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Payment Details */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <h3>{t('printMemos.paymentDetailsTitle')}</h3>
          </div>

          <div className="space-y-2 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.paymentMethodLabel')}</span>
              <span className="font-bold text-slate-900">
                {isBankToBank ? t('detailsViews.methodBankToBank') :
                 isBank ? t('detailsViews.methodBankTransfer') :
                 isCheque ? t('detailsViews.methodChequePayment') :
                 isSplit ? t('detailsViews.methodSplitPayment') :
                 pmLower.includes('mobile') ? t('detailsViews.methodMobileBanking') :
                 t('detailsViews.methodCashShort')}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.paidAmountLabel')}</span>
              <span className="font-mono font-bold text-emerald-600">৳ {formatDigits(paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('printMemos.paymentDateLabel')}</span>
              <span className="font-mono font-bold text-slate-800">{dateStr}</span>
            </div>

            {/* Detailed Bank-to-Bank Transfer Breakdown */}
            {isBankToBank && (
              <div className="mt-3 space-y-2 text-[11px] font-medium text-slate-800">
                {/* Sender (Customer Bank) */}
                <div className="bg-indigo-50/80 p-2.5 rounded-lg border border-indigo-200 space-y-1.5">
                  <div className="flex items-center justify-between pb-1 border-b border-indigo-200/60">
                    <span className="font-black text-indigo-950 text-xs">{t('detailsViews.senderCustomerBankTitle')}</span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded font-bold">{t('detailsViews.senderBadge')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-0.5">
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.bankNameColon')}</span>
                      <span className="font-bold text-slate-900">{custBank || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.accountNameColon')}</span>
                      <span className="font-bold text-slate-900">{custAccName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.accountNoColon')}</span>
                      <span className="font-mono font-bold text-slate-900">{formatDigits(custAcc || '—')}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.branchColon')}</span>
                      <span className="font-bold text-slate-900">{custBranch || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Receiver (Shop Bank) */}
                <div className="bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200 space-y-1.5">
                  <div className="flex items-center justify-between pb-1 border-b border-emerald-200/60">
                    <span className="font-black text-emerald-950 text-xs">{t('detailsViews.receiverShopBankTitle')}</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">{t('detailsViews.receiverBadge')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-0.5">
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.bankNameColon')}</span>
                      <span className="font-bold text-slate-900">{shopBank || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.accountNameColon')}</span>
                      <span className="font-bold text-slate-900">{shopAccName || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.accountNoColon')}</span>
                      <span className="font-mono font-bold text-slate-900">{formatDigits(shopAcc || '—')}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">{t('detailsViews.branchColon')}</span>
                      <span className="font-bold text-slate-900">{shopBranch || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Txn / Ref ID */}
                {txnRef && (
                  <div className="bg-slate-100 p-2 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700">{t('detailsViews.txnRefNoColon')}</span>
                    <span className="font-mono text-indigo-700 font-black tracking-wide">{formatDigits(txnRef)}</span>
                  </div>
                )}
              </div>
            )}

            {isBank && !isBankToBank && (
              <div className="mt-2 p-2.5 bg-blue-50/80 border border-blue-200 rounded-lg text-[11px] font-medium space-y-1.5 text-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-500 block text-[10px]">{t('detailsViews.bankNameColon')}</span>
                    <span className="font-bold text-slate-900">{shopBank || custBank || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">{t('detailsViews.accountNoColon')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(custAcc || shopAcc || '—')}</span>
                  </div>
                </div>
                {txnRef && (
                  <div className="flex justify-between pt-1 border-t border-blue-200">
                    <span className="font-bold">{t('detailsViews.refIdColon')}</span>
                    <span className="font-mono font-bold text-blue-900">{formatDigits(txnRef)}</span>
                  </div>
                )}
              </div>
            )}

            {isCheque && (
              <div className="mt-2 p-2.5 bg-amber-50/80 border border-amber-200 rounded-lg text-[11px] font-medium space-y-1 text-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-500 block text-[10px]">{t('detailsViews.chequeNoColon')}</span>
                    <span className="font-mono font-black text-amber-950">{formatDigits(chqNo || '—')}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">{t('detailsViews.issuingBankColon')}</span>
                    <span className="font-bold text-slate-900">{chqBank || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">{t('detailsViews.chequeDateColon')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(chqDate || '—')}</span>
                  </div>
                </div>
              </div>
            )}

            {isSplit && (
              <div className="mt-2 p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-[11px] font-medium space-y-1 text-slate-800">
                <div className="flex justify-between">
                  <span className="font-bold">{t('detailsViews.cashPaidColon')}</span>
                  <span className="font-mono font-bold text-emerald-700">৳ {formatDigits(cashPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">{t('detailsViews.chequePaidColon')}</span>
                  <span className="font-mono font-bold text-indigo-700">৳ {formatDigits(chequePaid.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                </div>
                {chqNo && (
                  <div className="flex justify-between pt-1 border-t border-slate-200">
                    <span className="text-slate-500">{t('detailsViews.chequeNoShortColon')}</span>
                    <span className="font-mono font-bold">{formatDigits(chqNo)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="font-black text-slate-900 text-sm">{t('detailsViews.totalPaidSummary')}</span>
              <span className="font-mono font-black text-emerald-600 text-lg">৳ {formatDigits(paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Profit & Margin Analysis */}
        <div className={cn(
          "rounded-xl border p-4 space-y-3 shadow-xs",
          invoiceProfit.profit >= 0 
            ? "bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/40 border-emerald-200" 
            : "bg-gradient-to-br from-rose-50/80 via-white to-pink-50/40 border-rose-200"
        )}>
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
            <div className="flex items-center gap-2">
              <TrendingUp className={cn("w-4 h-4", invoiceProfit.profit >= 0 ? "text-emerald-600" : "text-rose-600")} />
              <h3>{t('detailsViews.profitMarginTitle')}</h3>
            </div>
            <span className={cn(
              "text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs",
              invoiceProfit.profit >= 0 
                ? "bg-emerald-100 text-emerald-800 border-emerald-300" 
                : "bg-rose-100 text-rose-800 border-rose-300"
            )}>
              {t('detailsViews.marginBadge', { margin: formatDigits(invoiceProfit.margin) })}
            </span>
          </div>

          <div className="space-y-2.5 text-xs font-medium text-slate-700">
            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.netSalesAfterDiscount')}</span>
              <span className="font-mono font-bold text-slate-900">
                ৳ {formatDigits(invoiceProfit.netProductRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-500">{t('detailsViews.totalPurchaseCost')}</span>
              <span className="font-mono font-bold text-slate-700">
                ৳ {formatDigits(invoiceProfit.totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className={cn(
                "p-3 rounded-lg border flex flex-col items-center justify-center text-center shadow-2xs",
                invoiceProfit.profit >= 0 
                  ? "bg-emerald-50/90 border-emerald-300" 
                  : "bg-rose-50/90 border-rose-300"
              )}>
                <span className="text-[11px] font-bold text-slate-600">
                  {invoiceProfit.profit >= 0 ? t('detailsViews.estimatedNetProfit') : t('detailsViews.totalLossLabel')}
                </span>
                <span className={cn(
                  "text-2xl font-black font-mono tracking-tight mt-0.5",
                  invoiceProfit.profit >= 0 ? "text-emerald-700" : "text-rose-700"
                )}>
                  {invoiceProfit.profit >= 0 ? '+' : ''}৳ {formatDigits(invoiceProfit.profit.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 text-center font-bold">
              {t('detailsViews.profitNoteDisclaimer')}
            </p>
          </div>
        </div>

      </div>

      {/* --- SECTION 4: NOTES & TERMS --- */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
          <FileText className="w-4 h-4 text-emerald-600" />
          <h3>{t('detailsViews.notesAndTermsTitle')}</h3>
        </div>

        <div className="space-y-2 text-xs font-medium text-slate-700">
          {cleanUserNote ? (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg leading-relaxed text-slate-800">
              <p className="font-bold text-slate-900 mb-1">{t('detailsViews.customerNoteInstructions')}</p>
              <p>{cleanUserNote}</p>
            </div>
          ) : (
            <p className="text-slate-400 font-bold py-1">{t('detailsViews.noExtraCustomerNote')}</p>
          )}

          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            {t('detailsViews.salesReturnTermsNote')}
          </p>
        </div>
      </div>

      {/* --- SECTION 5: SYSTEM & SIGNATURE INFO FOOTER --- */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm mb-3">
          <Settings className="w-4 h-4 text-emerald-600" />
          <h3>{t('detailsViews.systemSignatureInfoTitle')}</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-medium text-slate-700">
          <div>
            <span className="text-slate-500 block text-[11px]">{t('detailsViews.preparedByName')}</span>
            <span className="font-bold text-slate-900 block pt-0.5">{preparedBy || t('detailsViews.cashierFallback')}</span>
            <span className="text-slate-500 font-mono text-[11px] block">{dateStr} {timeStr}</span>
          </div>

          <div>
            <span className="text-slate-500 block text-[11px]">{t('detailsViews.authorizedByName')}</span>
            <span className="font-bold text-slate-900 block pt-0.5">{authorizedBy || t('detailsViews.managerFallback')}</span>
            <span className="text-slate-500 font-mono text-[11px] block">{dateStr}</span>
          </div>

          <div>
            <span className="text-slate-500 block text-[11px]">{t('detailsViews.receiverSiteRep')}</span>
            <span className="font-bold text-slate-900 block pt-0.5">{receivedBy || siteContact || invoice.customerName || '—'}</span>
            <span className="text-slate-500 font-mono text-[11px] block">{t('detailsViews.signatureOrAck')}</span>
          </div>
        </div>
      </div>

    </div>
  );
};
