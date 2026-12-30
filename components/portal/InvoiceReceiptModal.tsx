'use client';

import React from 'react';
import {
  Building2,
  Calendar,
  CreditCard,
  MapPin,
  MessageCircle,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import type { PortalCustomerProfile, PortalCustomerTransaction } from '@/lib/api';
import { useLanguage } from '@/lib/languageContext';
import {
  buildWhatsAppUrl,
  fmtQty,
  fmtTaka,
  paymentMethodLabel,
  printCustomerInvoice,
  txTypeLabel,
} from './portalUtils';

interface InvoiceReceiptModalProps {
  profile: PortalCustomerProfile;
  tx: PortalCustomerTransaction | null;
  onClose: () => void;
}

export function InvoiceReceiptModal({ profile, tx, onClose }: InvoiceReceiptModalProps) {
  const { lang, t, td } = useLanguage();
  if (!tx) return null;
  const c = profile.shop.currency || '৳';
  const waUrl = buildWhatsAppUrl(
    profile.shop.phone,
    t('portal.waInvoiceInquiryMsg', { name: profile.name, no: tx.invoice_no, date: tx.date })
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#e6dcc8] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="bg-gradient-to-r from-[#0f293a] to-[#1b3f57] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <Receipt className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-amber-200 font-semibold">
                {txTypeLabel(tx.transaction_type, lang)}
              </p>
              <h3 className="text-sm sm:text-base font-extrabold truncate">{tx.invoice_no}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
            aria-label={t('portal.closeLabel')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
          {/* Shop & Meta */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-dashed border-[#e6dcc8]">
            <div>
              <p className="font-extrabold text-[#0f293a] text-sm flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#b88e2d]" />
                {profile.shop.business_name}
              </p>
              {profile.shop.address && (
                <p className="text-xs text-[#6b583e] mt-0.5">{profile.shop.address}</p>
              )}
              {profile.shop.phone && (
                <p className="text-xs text-[#6b583e]">{t('portal.phonePrefix', { phone: profile.shop.phone })}</p>
              )}
            </div>
            <div className="text-left sm:text-right space-y-1">
              <p className="inline-flex items-center gap-1 text-xs font-bold text-[#4a3b2c] bg-[#faf8f5] border border-[#e6dcc8] px-2.5 py-1 rounded-lg">
                <Calendar className="w-3.5 h-3.5 text-[#b88e2d]" />
                {tx.date}
              </p>
              <p className="text-xs text-[#6b583e]">
                {t('portal.methodLabel')} <span className="font-bold text-[#2e2316]">{paymentMethodLabel(tx.payment_method, lang)}</span>
              </p>
            </div>
          </div>

          {/* Site / Cheque Info */}
          {(tx.site_name || tx.cheque_number || tx.note) && (
            <div className="bg-[#faf8f5] border border-[#ece2d0] rounded-2xl p-3.5 space-y-1.5 text-xs">
              {tx.site_name && (
                <p className="flex items-center gap-1.5 text-[#5c4514] font-bold">
                  <MapPin className="w-3.5 h-3.5 text-[#b88e2d] flex-shrink-0" />
                  <span>
                    {t('portal.siteLabel')} {tx.site_name}
                    {tx.site_address ? ` — ${tx.site_address}` : ''}
                  </span>
                </p>
              )}
              {tx.cheque_number && (
                <p className="flex items-center gap-1.5 text-[#4a3b2c]">
                  <CreditCard className="w-3.5 h-3.5 text-[#b88e2d] flex-shrink-0" />
                  <span>
                    {t('portal.chequeNoPrefix')} <strong>{tx.cheque_number}</strong>
                    {tx.cheque_bank ? ` (${tx.cheque_bank})` : ''}
                    {tx.cheque_due_date ? ` • ${t('portal.datePrefix', { date: tx.cheque_due_date })}` : ''}
                  </span>
                </p>
              )}
              {tx.note && <p className="text-[#6b583e]">{t('portal.notePrefix', { note: tx.note })}</p>}
            </div>
          )}

          {/* Items Table (Mobile Cards + Desktop Table) */}
          {tx.items && tx.items.length > 0 && (
            <div className="border border-[#ece2d0] rounded-2xl overflow-hidden">
              {/* Mobile Item Cards (< md) */}
              <div className="md:hidden divide-y divide-[#f3ece0] bg-white">
                {tx.items.map((it, idx) => (
                  <div key={idx} className="p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-[#2e2316] text-xs leading-snug">{it.product_name}</p>
                      <p className="font-black text-[#0f293a] text-xs whitespace-nowrap shrink-0">
                        {fmtTaka(it.total, c)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#6b583e] bg-[#faf8f5] rounded-lg px-2.5 py-1">
                      <span>{fmtQty(it.quantity)} {td(it.unit)}</span>
                      <span>@ {fmtTaka(it.price, c)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md, unchanged) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#faf8f5] text-[#6b583e] border-b border-[#ece2d0]">
                    <tr>
                      <th className="py-2.5 px-3 text-left">{t('portal.colProductShort')}</th>
                      <th className="py-2.5 px-2 text-right">{t('portal.colQty')}</th>
                      <th className="py-2.5 px-2 text-right">{t('portal.colRate')}</th>
                      <th className="py-2.5 px-3 text-right">{t('portal.colTotal')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3ece0]">
                    {tx.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-semibold text-[#2e2316]">
                          {it.product_name}
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          {fmtQty(it.quantity)} {td(it.unit)}
                        </td>
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          {fmtTaka(it.price, c)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold whitespace-nowrap">
                          {fmtTaka(it.total, c)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Totals Card */}
          <div className="bg-[#faf8f5] border border-[#e6dcc8] rounded-2xl p-4 space-y-2 text-xs sm:text-sm">
            {tx.transaction_type !== 'payment_in' && (
              <>
                <div className="flex justify-between text-[#5c4c3a]">
                  <span>{t('portal.subtotalLabel')}</span>
                  <span className="font-semibold">{fmtTaka(tx.subtotal || tx.total_amount, c)}</span>
                </div>
                {tx.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{t('portal.discountLabel')}</span>
                    <span className="font-semibold">- {fmtTaka(tx.discount, c)}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-[#0f293a] pt-1.5 border-t border-[#e6dcc8]">
                  <span>{t('portal.totalBillLabel')}</span>
                  <span>{fmtTaka(tx.total_amount, c)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between font-bold text-emerald-700">
              <span>{t('portal.paidDepositLabel')}</span>
              <span>{fmtTaka(tx.paid_amount, c)}</span>
            </div>
            {tx.due_amount > 0 && (
              <div className="flex justify-between font-bold text-rose-600">
                <span>{t('portal.dueOnInvoiceLabel')}</span>
                <span>{fmtTaka(tx.due_amount, c)}</span>
              </div>
            )}
            {typeof tx.running_balance === 'number' && (
              <div className="flex justify-between font-extrabold text-[#2e2316] pt-2 border-t border-dashed border-[#d9ccb5]">
                <span>{t('portal.balanceAfterTxLabel')}</span>
                <span className={tx.running_balance > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  {fmtTaka(tx.running_balance, c)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#faf8f5] border-t border-[#ece2d0] flex flex-wrap items-center justify-end gap-2">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {t('portal.askOnWhatsappBtn')}
            </a>
          )}
          <button
            onClick={() => printCustomerInvoice(profile, tx, lang)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0f293a] to-[#1e425b] hover:opacity-95 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('portal.printSavePdfBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
