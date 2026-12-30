'use client';

import React from 'react';
import { format } from 'date-fns';
import { bn } from 'date-fns/locale';
import { 
  ArrowLeft, Printer, Download, Mail, Edit, 
  Receipt, User, CreditCard, FileText, Trash2, 
  ArrowUpRight, ArrowDownRight, Wallet, HandCoins
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { numberToWords } from '@/lib/bengaliUtils';
import { printElement } from '@/lib/printUtils';
import { useAuth } from '@/lib/authContext';
import { useLanguage } from '@/lib/languageContext';

export interface PaymentVoucherDetailsViewProps {
  voucher: any;
  onBack?: () => void;
  onEdit?: (voucher: any) => void;
  onDelete?: (voucher: any) => void;
  onPrint?: (voucher: any) => void;
  onDownloadPdf?: (voucher: any) => void;
  onSendEmail?: (voucher: any) => void;
}

export const PaymentVoucherDetailsView: React.FC<PaymentVoucherDetailsViewProps> = ({
  voucher,
  onBack,
  onEdit,
  onDelete,
  onPrint,
  onDownloadPdf,
  onSendEmail
}) => {
  const { canEditInvoice, canDeleteInvoice } = useAuth();
  const { lang, isBn, effectivePrintLang, t, td, formatDigits } = useLanguage();
  if (!voucher) return null;

  // Format Date & Time
  const rawDate = voucher.createdAt;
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

  // Metadata extraction for Add Money or normal transactions
  let meta: any = {};
  let userNote = voucher.description || (voucher as any).notes || '';
  const rawNoteStr = String((voucher as any).notes || voucher.description || '');
  if (userNote && typeof userNote === 'string' && userNote.trim().startsWith('{')) {
    try {
      const idx = userNote.indexOf('\n');
      if (idx !== -1) {
        meta = JSON.parse(userNote.substring(0, idx));
        userNote = meta.userNote !== undefined ? meta.userNote : userNote.substring(idx + 1).trim();
      } else {
        meta = JSON.parse(userNote);
        userNote = meta.userNote !== undefined ? meta.userNote : '';
      }
    } catch {}
  }

  const rawType = (voucher.type || '').toLowerCase();
  const isAddMoney = meta.isAddMoney === true || 
                     voucher.category === 'টাকা যোগ' || 
                     rawType === 'contra' ||
                     rawNoteStr.includes('[টাকা যোগ');

  const rawAddMoneyCategory = meta.addMoneyCategory || 
                           (rawNoteStr.match(/\[টাকা যোগ - ([^\]]+)\]/)?.[1]) || 
                           (voucher.partyName && voucher.partyName !== 'কাস্টমার' && voucher.partyName !== 'সরবরাহকারী' && voucher.partyName !== 'দোকান ক্যাশ / মূলধন' ? voucher.partyName : '') || 
                           '';
  const addMoneyCategory = rawAddMoneyCategory ? td(rawAddMoneyCategory) : t('printMemos.addMoneyCategoryDefault');

  const isLoanIn = meta.isLoanIn === true || 
                   voucher.category === 'লোন গ্রহণ' || 
                   voucher.raw?.transaction_type === 'loan_in' ||
                   rawNoteStr.includes('[লোন গ্রহণ');

  const isIncome = (rawType === 'income' || rawType === 'payment_in' || isLoanIn) && !isAddMoney;
  const isExpense = (rawType === 'expense' || rawType === 'payment_out') && !isAddMoney && !isLoanIn;

  const amount = Number(voucher.amount || 0);
  const discountAmount = Number(voucher.discountAmount || 0);
  const previousBalance = Number(voucher.previousBalance || 0);
  const remainingBalance = isLoanIn 
    ? (previousBalance + amount) 
    : isIncome 
      ? (previousBalance - amount - discountAmount) 
      : (previousBalance - amount);

  const voucherNo = voucher.voucherNo || voucher.paymentId || (voucher.id ? (voucher.id.startsWith('TRX') || voucher.id.startsWith('RCV') || voucher.id.startsWith('PAY') || voucher.id.startsWith('LOAN') ? voucher.id : `${isLoanIn ? 'LOAN' : isAddMoney ? 'ADD' : isIncome ? 'RCV' : 'PAY'}-${voucher.id.slice(-6).toUpperCase()}`) : 'RCV-000101');

  const pm = (voucher.paymentMethod || meta.paymentMethodName || 'Cash').toLowerCase();
  const isBank = pm.includes('bank') || pm.includes('ব্যাংক');
  const isCheque = pm.includes('check') || pm.includes('cheque') || pm.includes('চেক');
  const paymentMethodLabel = isBank ? t('printMemos.payMethodBankDeposit') : isCheque ? t('printMemos.payMethodCheque') : t('printMemos.payMethodCash');

  const categoryName = isLoanIn
    ? t('detailsViews.badgeLoanIn')
    : isAddMoney
      ? t('printMemos.txnTypeAddMoney')
      : (voucher.category ? td(voucher.category) : (isIncome ? t('printMemos.txnTypePaymentIn') : isExpense ? t('printMemos.txnTypePaymentOut') : t('detailsViews.voucherDetailsGeneric')));

  return (
    <div className="w-full bg-slate-100 min-h-screen p-4 sm:p-6 font-bengali space-y-4 text-slate-800">
      
      {/* --- TOP HEADER ACTION BAR --- */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl sm:rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
        
        {/* Title with Back Button */}
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
          {onBack && (
            <Button
              onClick={onBack}
              variant="outline"
              size="sm"
              className="rounded-xl sm:rounded-lg h-10 sm:h-9 px-3 border-slate-300 text-slate-700 bg-white hover:bg-slate-50 font-bold text-xs shadow-xs cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 mr-1 text-slate-600" />
              <span>{t('detailsViews.backBtn')}</span>
            </Button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                {isAddMoney ? (
                  <Wallet className="w-5 h-5 text-blue-600" />
                ) : isLoanIn ? (
                  <HandCoins className="w-5 h-5 text-purple-600" />
                ) : isIncome ? (
                  <ArrowDownRight className="w-5 h-5 text-emerald-600" />
                ) : (
                  <ArrowUpRight className="w-5 h-5 text-rose-600" />
                )}
                {isLoanIn ? t('detailsViews.voucherDetailsLoanIn') : isAddMoney ? t('detailsViews.voucherDetailsAddMoney') : isIncome ? t('detailsViews.voucherDetailsIncome') : isExpense ? t('detailsViews.voucherDetailsExpense') : t('detailsViews.voucherDetailsGeneric')}
              </h1>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                {formatDigits(voucherNo)}
              </span>
              <span className={cn("text-xs font-black px-2.5 py-0.5 rounded-full border", 
                isLoanIn ? "bg-purple-100 text-purple-800 border-purple-200" : isAddMoney ? "bg-blue-100 text-blue-800 border-blue-200" : isIncome ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-rose-100 text-rose-800 border-rose-200"
              )}>
                {isLoanIn ? t('detailsViews.badgeLoanIn') : isAddMoney ? t('printMemos.txnTypeAddMoney') : isIncome ? t('detailsViews.badgeReceivedDeposit') : t('detailsViews.badgePaidAmount')}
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
            onClick={() => onPrint ? onPrint(voucher) : printElement('printable-memo-wrapper', effectivePrintLang)}
            className={cn("col-span-2 sm:col-span-1 rounded-xl sm:rounded-lg h-10 sm:h-9 px-3.5 text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-xs cursor-pointer",
              isAddMoney ? "bg-blue-600 hover:bg-blue-700" : isIncome ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
            )}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('detailsViews.printReceiptShort')}</span>
          </Button>

          {onDownloadPdf && (
            <Button
              onClick={() => onDownloadPdf(voucher)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.downloadPdfBtn')}</span>
            </Button>
          )}

          {onSendEmail && (
            <Button
              onClick={() => onSendEmail(voucher)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-slate-700 border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-slate-600" />
              <span>{t('detailsViews.sendEmailBtn')}</span>
            </Button>
          )}

          {onEdit && canEditInvoice && (
            <Button
              onClick={() => onEdit(voucher)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('detailsViews.editBtn')}</span>
            </Button>
          )}

          {onDelete && canDeleteInvoice && (
            <Button
              onClick={() => onDelete(voucher)}
              variant="outline"
              className="rounded-lg h-9 px-3.5 text-xs font-bold text-rose-700 border-rose-300 bg-rose-50 hover:bg-rose-100 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>{t('detailsViews.deleteBtn')}</span>
            </Button>
          )}

        </div>

      </div>

      {isAddMoney ? (
        /* --- ADD MONEY SPECIFIC CLEAN VIEW (NO CUSTOMER/SUPPLIER OR DUE DEBT INFO) --- */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Card 1: Add Money Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 text-slate-900 font-black text-sm">
                <Wallet className="w-4 h-4 text-blue-600" />
                <h3>{t('detailsViews.addMoneyInfoTitle')}</h3>
              </div>

              <div className="space-y-2.5 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('detailsViews.addMoneyHeadLabel')}</span>
                  <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 text-xs">
                    {addMoneyCategory}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.voucherNumberLabel')}</span>
                  <span className="font-mono font-bold text-slate-900">{formatDigits(voucherNo)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.ledgerColDate')}</span>
                  <span className="font-mono font-bold text-slate-900">{dateStr}</span>
                </div>
                {timeStr && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('detailsViews.timeLabel')}</span>
                    <span className="font-bold text-slate-900">{timeStr}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('detailsViews.enteredByLabel')}</span>
                  <span className="font-bold text-slate-900">{voucher.operatorName || t('detailsViews.adminCashierFallback')}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Payment Method & Deposit Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 text-slate-900 font-black text-sm">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <h3>{t('detailsViews.paymentMethodDepositInfo')}</h3>
              </div>

              <div className="space-y-2.5 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.paymentMethodLabel')}</span>
                  <span className="font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                    {paymentMethodLabel}
                  </span>
                </div>
                {voucher.bankName && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.bankNameLabel')}</span>
                    <span className="font-bold text-slate-900">{voucher.bankName}</span>
                  </div>
                )}
                {voucher.accountNo && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.accountNoLabel')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(voucher.accountNo)}</span>
                  </div>
                )}
                {voucher.transactionRef && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('detailsViews.txnRefLabel')}</span>
                    <span className="font-mono font-bold text-slate-900">{formatDigits(voucher.transactionRef)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.statusLabel')}</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    {t('detailsViews.statusAddedSuccess')}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 3: Amount & In Words */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 text-slate-900 font-black text-sm">
                  <Receipt className="w-4 h-4 text-blue-600" />
                  <h3>{t('detailsViews.depositAmountTitle')}</h3>
                </div>

                <div>
                  <span className="text-slate-500 text-xs font-bold block mb-1">{t('detailsViews.totalAddedMoneyColon')}</span>
                  <span className="font-mono font-black text-2xl text-blue-600">
                    ৳ {formatDigits(amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                  </span>
                </div>

                <div className="p-3 bg-blue-50/50 rounded-lg border border-blue-100 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 block">{t('detailsViews.inWordsColon')}</span>
                  <p className="font-black text-xs text-slate-900">
                    {numberToWords(amount, lang)}{isBn ? '।' : '.'}
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Card 4: Note & Description */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3>{t('detailsViews.noteDescTitle')}</h3>
            </div>
            <div className="text-xs font-medium text-slate-700">
              <p className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-800 font-bold leading-relaxed">
                {userNote || (rawNoteStr.includes('[টাকা যোগ') ? rawNoteStr.replace(/\[টাকা যোগ - [^\]]+\]\s*/, '') : '') || t('detailsViews.noDescProvided')}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* --- REGULAR PARTY PAYMENT VIEW (WITH CUSTOMER/SUPPLIER & DUE BREAKDOWN) --- */
        <div className="space-y-4">
          {/* --- SECTION 1: 3 CARDS (VOUCHER INFO, PARTY INFO, PAYMENT INFO) --- */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            
            {/* Card 1: Voucher & Transaction Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
                <Receipt className={cn("w-4 h-4", isIncome ? "text-emerald-600" : "text-rose-600")} />
                <h3>{t('detailsViews.voucherTxnInfoTitle')}</h3>
              </div>

              <div className="space-y-2 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.voucherNumberLabel')}</span>
                  <span className="font-mono font-bold text-slate-900">{formatDigits(voucherNo)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('detailsViews.txnDateLabel')}</span>
                  <span className="font-mono font-bold text-slate-900">{dateStr}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.txnTypeLabel')}</span>
                  <span className={cn("font-bold px-2 py-0.5 rounded border", isIncome ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-700 bg-rose-50 border-rose-200")}>
                    {categoryName}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('detailsViews.operatorLabel')}</span>
                  <span className="font-bold text-slate-900">{voucher.operatorName || t('detailsViews.cashierFallback')}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Party Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
                <User className={cn("w-4 h-4", isIncome ? "text-emerald-600" : "text-rose-600")} />
                <h3>{isIncome ? t('detailsViews.customerClientInfoTitle') : t('detailsViews.supplierInfoTitle')}</h3>
              </div>

              <div className="space-y-2 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('detailsViews.partyNameLabel')}</span>
                  <span className="font-bold text-slate-900">
                    {(voucher.partyName && voucher.partyName !== 'কাস্টমার' && voucher.partyName !== 'সরবরাহকারী') 
                      ? voucher.partyName 
                      : (voucher.customerName || (voucher.invoiceNo && voucher.invoiceNo !== '—' ? t('printMemos.invoiceCustomerFallback', { invoiceNo: voucher.invoiceNo }) : t('printMemos.generalPartyFallback')))}
                  </span>
                </div>
                {voucher.businessName && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.companyShortLabel')}</span>
                    <span className="font-bold text-blue-700">{voucher.businessName}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.mobileNoLabel')}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {voucher.partyPhone ? formatDigits(voucher.partyPhone) : '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.addressLabel')}</span>
                  <span className="font-bold text-slate-800 truncate max-w-[180px]">
                    {voucher.partyAddress || '—'}
                  </span>
                </div>
                {(voucher.siteName || meta.siteName) && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.siteLabel')}</span>
                    <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      📍 {voucher.siteName || meta.siteName}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Card 3: Payment & Bank Account Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
                <CreditCard className={cn("w-4 h-4", isIncome ? "text-emerald-600" : "text-rose-600")} />
                <h3>{t('detailsViews.paymentBankAccountInfo')}</h3>
              </div>

              <div className="space-y-2 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{t('printMemos.paymentMethodLabel')}</span>
                  <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {paymentMethodLabel}
                  </span>
                </div>
                {voucher.bankName && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.bankNameLabel')}</span>
                    <span className="font-bold font-mono text-slate-900">{voucher.bankName}</span>
                  </div>
                )}
                {voucher.accountNo && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.accountNoLabel')}</span>
                    <span className="font-mono font-bold">{formatDigits(voucher.accountNo)}</span>
                  </div>
                )}
                {voucher.chequeNo && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.chequeNoLabel')}</span>
                    <span className="font-mono font-bold">{formatDigits(voucher.chequeNo)}</span>
                  </div>
                )}
                {voucher.transactionRef && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">{t('printMemos.txnRefIdLabel')}</span>
                    <span className="font-mono font-bold">{formatDigits(voucher.transactionRef)}</span>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* --- SECTION 2: 2 CARDS (FINANCIAL AMOUNT BREAKDOWN & NOTES) --- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            
            {/* Card 1: Amount & Adjustment Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
                <Receipt className={cn("w-4 h-4", isIncome ? "text-emerald-600" : "text-rose-600")} />
                <h3>{t('detailsViews.amountAdjustmentTitle')}</h3>
              </div>

              <div className="space-y-2 text-xs font-medium text-slate-700">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">{isIncome ? t('detailsViews.todayReceivedLabel') : t('detailsViews.todayPaidLabel')}</span>
                  <span className={cn("font-mono font-black text-lg", isIncome ? "text-emerald-600" : "text-rose-600")}>
                    ৳ {formatDigits(amount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-amber-700">
                    <span>{t('printMemos.specialDiscountShort')}</span>
                    <span className="font-mono font-bold">৳ {formatDigits(discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                  </div>
                )}

                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 block">{t('detailsViews.inWordsColon')}</span>
                  <p className="font-black text-sm text-slate-900">
                    {numberToWords(amount, lang)}{isBn ? '।' : '.'}
                  </p>
                </div>

                {voucher.invoiceNo && (
                  <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                    <span className="text-slate-500">{t('detailsViews.linkedInvoiceNoLabel')}</span>
                    <span className="font-mono font-bold text-blue-700">{formatDigits(voucher.invoiceNo)}</span>
                  </div>
                )}

                {previousBalance > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    <div className="flex justify-between items-center text-slate-600">
                      <span>{t('printMemos.previousTotalDue')}</span>
                      <span className="font-mono font-bold">৳ {formatDigits(previousBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg bg-slate-100 font-black text-xs text-slate-900">
                      <span>{t('printMemos.remainingDuePayable')}</span>
                      <span className="font-mono text-sm">৳ {formatDigits(Math.max(0, remainingBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 }))}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Notes & Description */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-black text-sm">
                <FileText className="w-4 h-4 text-blue-600" />
                <h3>{t('detailsViews.notesAndDescTitle')}</h3>
              </div>

              <div className="space-y-2 text-xs font-medium text-slate-700">
                <div>
                  <span className="text-slate-500 block mb-1">{t('detailsViews.descReasonColon')}</span>
                  <p className="p-2.5 bg-slate-50 rounded border border-slate-200 text-slate-800 font-bold leading-relaxed">
                    {userNote || '—'}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
