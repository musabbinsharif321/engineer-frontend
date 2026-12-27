import type {
  PortalCustomerProfile,
  PortalCustomerTransaction,
  PortalEngineerProfile,
} from '@/lib/api';
import { translate, translateDomainValue, type AppLanguage } from '@/lib/i18n';

export function fmtTaka(val: number | undefined | null, currency = '৳'): string {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${currency}${formatted}` : `${currency}${formatted}`;
}

export function fmtQty(val: number | undefined | null): string {
  const num = Number(val || 0);
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function fmtRodWeight(kg: number | undefined | null, lang: AppLanguage = 'bn'): string {
  const num = Number(kg || 0);
  if (num >= 1000) {
    return translate(lang, 'portal.rodWeightWithTon', {
      kg: fmtQty(num),
      ton: (num / 1000).toFixed(2),
    });
  }
  return translate(lang, 'portal.rodWeightKgOnly', { kg: fmtQty(num) });
}

export function txTypeLabel(type: string, lang: AppLanguage = 'bn'): string {
  if (type === 'sale') return translate(lang, 'portal.txTypeSale');
  if (type === 'sale_return') return translate(lang, 'portal.txTypeReturn');
  if (type === 'payment_in') return translate(lang, 'portal.txTypePaymentIn');
  return type;
}

export function paymentMethodLabel(method: string, lang: AppLanguage = 'bn'): string {
  const m = (method || '').toLowerCase();
  if (m === 'cash') return translate(lang, 'portal.pmCash');
  if (m === 'bank') return translate(lang, 'portal.pmBank');
  if (m === 'cheque') return translate(lang, 'portal.pmCheque');
  if (m === 'mobile_banking') return translate(lang, 'portal.pmMobileBanking');
  if (m === 'split') return translate(lang, 'portal.pmSplit');
  return method ? translateDomainValue(method, lang) : translate(lang, 'portal.pmCash');
}

export function normalizeBdPhoneForWa(phone: string | undefined | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.length >= 10) return digits;
  return null;
}

export function buildWhatsAppUrl(phone: string | undefined | null, text?: string): string | null {
  const waNum = normalizeBdPhoneForWa(phone);
  if (!waNum) return null;
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${waNum}${q}`;
}

export function buildTelUrl(phone: string | undefined | null): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}

export function getChequeCountdown(
  dueDate: string | null | undefined,
  lang: AppLanguage = 'bn'
): {
  label: string;
  tone: 'rose' | 'amber' | 'emerald' | 'slate';
} {
  if (!dueDate) {
    return { label: translate(lang, 'portal.chequeDateUnset'), tone: 'slate' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) {
    return { label: dueDate, tone: 'slate' };
  }
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: translate(lang, 'portal.chequeOverdueDays', { days: Math.abs(diffDays) }), tone: 'rose' };
  }
  if (diffDays === 0) {
    return { label: translate(lang, 'portal.chequeToday'), tone: 'rose' };
  }
  if (diffDays <= 3) {
    return { label: translate(lang, 'portal.chequeDaysLeft', { days: diffDays }), tone: 'amber' };
  }
  return { label: translate(lang, 'portal.chequeDaysLeft', { days: diffDays }), tone: 'emerald' };
}

function escapeHtml(val: string | number | null | undefined): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintHtml(title: string, bodyHtml: string, lang: AppLanguage = 'bn') {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Hind Siliguri', Arial, sans-serif;
      color: #1e293b;
      margin: 0;
      padding: 24px;
      background: #fff;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f293a;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .shop-name { font-size: 20px; font-weight: 700; color: #0f293a; margin: 0; }
    .muted { color: #64748b; font-size: 12px; margin: 2px 0 0; }
    .doc-badge {
      background: #0f293a;
      color: #fff;
      padding: 4px 12px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 12px;
      display: inline-block;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px;
      background: #fff;
    }
    .kpi-label { font-size: 11px; color: #64748b; font-weight: 600; }
    .kpi-val { font-size: 16px; font-weight: 700; color: #0f293a; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 8px;
      border: 1px solid #cbd5e1;
      font-size: 12px;
    }
    td {
      padding: 7px 8px;
      border: 1px solid #e2e8f0;
      font-size: 12px;
      vertical-align: top;
    }
    .right { text-align: right; }
    .bold { font-weight: 700; }
    .rose { color: #be123c; }
    .emerald { color: #047857; }
    .totals {
      margin-top: 14px;
      margin-left: auto;
      width: 280px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 3px 0;
    }
    .totals-row.grand {
      border-top: 1px solid #cbd5e1;
      margin-top: 4px;
      padding-top: 6px;
      font-weight: 700;
      font-size: 14px;
    }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      text-align: center;
      font-size: 11px;
      color: #64748b;
    }
    @media print {
      body { padding: 0; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 350);
    };
  </script>
</body>
</html>`);
  win.document.close();
}

export function printCustomerInvoice(
  profile: PortalCustomerProfile,
  tx: PortalCustomerTransaction,
  lang: AppLanguage = 'bn'
) {
  const c = profile.shop.currency || '৳';
  const pt = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
    translate(lang, key, params);

  const itemsRows = (tx.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td class="bold">${escapeHtml(it.product_name)}</td>
        <td class="right">${fmtQty(it.quantity)} ${escapeHtml(translateDomainValue(it.unit, lang))}</td>
        <td class="right">${fmtTaka(it.price, c)}</td>
        <td class="right bold">${fmtTaka(it.total, c)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <h1 class="shop-name">${escapeHtml(profile.shop.business_name)}</h1>
        <p class="muted">${escapeHtml(profile.shop.address)}</p>
        ${profile.shop.phone ? `<p class="muted">${escapeHtml(pt('portal.phonePrefix', { phone: profile.shop.phone }))}</p>` : ''}
      </div>
      <div class="right">
        <span class="doc-badge">${escapeHtml(txTypeLabel(tx.transaction_type, lang))}</span>
        <p class="muted" style="margin-top:6px;">${escapeHtml(pt('portal.invoiceNoLabel'))} <strong>${escapeHtml(tx.invoice_no)}</strong></p>
        <p class="muted">${escapeHtml(pt('portal.datePrefix', { date: tx.date }))}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.customerInfoHeading'))}</div>
        <div class="bold">${escapeHtml(profile.name)}${profile.business_name ? ` (${escapeHtml(profile.business_name)})` : ''}</div>
        <div class="muted">${escapeHtml(pt('portal.phonePrefix', { phone: profile.phone }))}</div>
        ${profile.address ? `<div class="muted">${escapeHtml(profile.address)}</div>` : ''}
      </div>
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.deliveryPaymentHeading'))}</div>
        ${tx.site_name ? `<div>${escapeHtml(pt('portal.siteLabel'))} <strong>${escapeHtml(tx.site_name)}</strong></div>` : ''}
        ${tx.site_address ? `<div class="muted">${escapeHtml(tx.site_address)}</div>` : ''}
        <div>${escapeHtml(pt('portal.methodLabel'))} <strong>${escapeHtml(paymentMethodLabel(tx.payment_method, lang))}</strong></div>
        ${tx.cheque_number ? `<div class="muted">${escapeHtml(pt('portal.chequeNoPrefix'))} ${escapeHtml(tx.cheque_number)} ${tx.cheque_bank ? `(${escapeHtml(tx.cheque_bank)})` : ''}</div>` : ''}
      </div>
    </div>

    ${
      tx.items && tx.items.length > 0
        ? `<table>
            <thead>
              <tr>
                <th style="width:40px;">#</th>
                <th>${escapeHtml(pt('portal.colProductDesc'))}</th>
                <th class="right">${escapeHtml(pt('portal.colQty'))}</th>
                <th class="right">${escapeHtml(pt('portal.colRate'))}</th>
                <th class="right">${escapeHtml(pt('portal.colTotal'))}</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>`
        : `<p class="muted" style="margin:12px 0;">${tx.note ? escapeHtml(pt('portal.notePrefix', { note: tx.note })) : escapeHtml(pt('portal.directPaymentReceipt'))}</p>`
    }

    <div class="totals">
      ${tx.transaction_type !== 'payment_in' ? `<div class="totals-row"><span>${escapeHtml(pt('portal.subtotalLabel'))}</span><span>${fmtTaka(tx.subtotal || tx.total_amount, c)}</span></div>` : ''}
      ${tx.discount > 0 ? `<div class="totals-row"><span>${escapeHtml(pt('portal.discountLabel'))}</span><span>- ${fmtTaka(tx.discount, c)}</span></div>` : ''}
      ${tx.transaction_type !== 'payment_in' ? `<div class="totals-row grand"><span>${escapeHtml(pt('portal.totalBillLabel'))}</span><span>${fmtTaka(tx.total_amount, c)}</span></div>` : ''}
      <div class="totals-row emerald bold"><span>${escapeHtml(pt('portal.paidLabel'))}</span><span>${fmtTaka(tx.paid_amount, c)}</span></div>
      ${tx.due_amount > 0 ? `<div class="totals-row rose bold"><span>${escapeHtml(pt('portal.dueOnInvoiceLabel'))}</span><span>${fmtTaka(tx.due_amount, c)}</span></div>` : ''}
      ${typeof tx.running_balance === 'number' ? `<div class="totals-row" style="border-top:1px dashed #cbd5e1;margin-top:4px;padding-top:4px;"><span>${escapeHtml(pt('portal.balanceAfterInvoiceLabel'))}</span><span class="bold">${fmtTaka(tx.running_balance, c)}</span></div>` : ''}
    </div>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || pt('portal.defaultReceiptFooter'))} • ${escapeHtml(pt('portal.digitalPortalBrand'))}
    </div>
  `;
  openPrintHtml(pt('portal.printTitleInvoice', { no: tx.invoice_no }), html, lang);
}

export function printCustomerStatement(
  profile: PortalCustomerProfile,
  txs: PortalCustomerTransaction[],
  filterNote?: string,
  lang: AppLanguage = 'bn'
) {
  const c = profile.shop.currency || '৳';
  const pt = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
    translate(lang, key, params);

  const rows = txs
    .map(
      (tx) => `
      <tr>
        <td><div class="bold">${escapeHtml(tx.invoice_no)}</div><div class="muted">${escapeHtml(tx.date)}</div></td>
        <td>${escapeHtml(txTypeLabel(tx.transaction_type, lang))}${tx.site_name ? `<div class="muted">${escapeHtml(tx.site_name)}</div>` : ''}</td>
        <td>${escapeHtml(paymentMethodLabel(tx.payment_method, lang))}</td>
        <td class="right">${tx.transaction_type === 'payment_in' ? '-' : fmtTaka(tx.total_amount, c)}</td>
        <td class="right emerald bold">${fmtTaka(tx.paid_amount, c)}</td>
        <td class="right rose">${tx.due_amount > 0 ? fmtTaka(tx.due_amount, c) : '-'}</td>
        <td class="right bold">${typeof tx.running_balance === 'number' ? fmtTaka(tx.running_balance, c) : '-'}</td>
      </tr>`
    )
    .join('');

  const printDate = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'bn-BD');

  const html = `
    <div class="header">
      <div>
        <h1 class="shop-name">${escapeHtml(profile.shop.business_name)}</h1>
        <p class="muted">${escapeHtml(profile.shop.address)} ${profile.shop.phone ? `• ${escapeHtml(profile.shop.phone)}` : ''}</p>
      </div>
      <div class="right">
        <span class="doc-badge">${escapeHtml(pt('portal.customerStatementBadge'))}</span>
        <p class="muted" style="margin-top:6px;">${escapeHtml(pt('portal.printDatePrefix', { date: printDate }))}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.customerLabel'))}</div>
        <div class="bold">${escapeHtml(profile.name)}${profile.business_name ? ` (${escapeHtml(profile.business_name)})` : ''}</div>
        <div class="muted">${escapeHtml(pt('portal.phonePrefix', { phone: profile.phone }))}</div>
      </div>
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.filterInfoLabel'))}</div>
        <div>${escapeHtml(filterNote || pt('portal.allTransactionsLabel'))}</div>
        <div class="muted">${escapeHtml(pt('portal.totalTransactionsCount', { count: txs.length }))}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.totalPurchasesLabel'))}</div><div class="kpi-val">${fmtTaka(profile.summary.total_sales, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.totalPaidLabel'))}</div><div class="kpi-val emerald">${fmtTaka(profile.summary.total_paid, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.currentDueLabel'))}</div><div class="kpi-val rose">${fmtTaka(profile.summary.total_due, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.advanceBalanceLabel'))}</div><div class="kpi-val">${fmtTaka(profile.summary.advance_balance, c)}</div></div>
    </div>

    <table>
      <thead>
        <tr>
          <th>${escapeHtml(pt('portal.colInvoiceDate'))}</th>
          <th>${escapeHtml(pt('portal.colTypeSite'))}</th>
          <th>${escapeHtml(pt('portal.colMethod'))}</th>
          <th class="right">${escapeHtml(pt('portal.colBill'))}</th>
          <th class="right">${escapeHtml(pt('portal.colDeposit'))}</th>
          <th class="right">${escapeHtml(pt('portal.colDue'))}</th>
          <th class="right">${escapeHtml(pt('portal.colBalance'))}</th>
        </tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="7" style="text-align:center;padding:16px;">${escapeHtml(pt('portal.noTransactionsFound'))}</td></tr>`}</tbody>
    </table>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || pt('portal.defaultReceiptFooter'))} • ${escapeHtml(pt('portal.customerPortalBrand'))}
    </div>
  `;
  openPrintHtml(pt('portal.printTitleCustomerStatement', { name: profile.name }), html, lang);
}

export function printEngineerStatement(
  profile: PortalEngineerProfile,
  entries: PortalEngineerProfile['commission_entries'],
  payouts: PortalEngineerProfile['payouts'],
  filterNote?: string,
  lang: AppLanguage = 'bn'
) {
  const c = profile.shop.currency || '৳';
  const pt = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) =>
    translate(lang, key, params);

  const kgUnit = escapeHtml(pt('portal.kgUnit'));
  const bagUnit = escapeHtml(pt('portal.bagUnit'));

  const commRows = entries
    .map(
      (e) => `
      <tr>
        <td><div class="bold">${escapeHtml(e.invoice_no)}</div><div class="muted">${escapeHtml(e.date)}</div></td>
        <td><div class="bold">${escapeHtml(e.customer_name || '-')}</div>${e.site_name ? `<div class="muted">${escapeHtml(e.site_name)}</div>` : ''}</td>
        <td class="right">${fmtQty(e.rod_kg)} ${kgUnit}</td>
        <td class="right">${fmtQty(e.cement_bags)} ${bagUnit}</td>
        <td class="right emerald bold">${fmtTaka(e.commission, c)}</td>
      </tr>`
    )
    .join('');

  const payoutRows = payouts
    .map(
      (p) => `
      <tr>
        <td><div class="bold">${escapeHtml(p.invoice_no)}</div><div class="muted">${escapeHtml(p.date)}</div></td>
        <td>${escapeHtml(paymentMethodLabel(p.payment_method, lang))}</td>
        <td>${escapeHtml(p.note || '-')}</td>
        <td class="right emerald bold">${fmtTaka(p.amount, c)}</td>
      </tr>`
    )
    .join('');

  const printDate = new Date().toLocaleDateString(lang === 'en' ? 'en-US' : 'bn-BD');

  const html = `
    <div class="header">
      <div>
        <h1 class="shop-name">${escapeHtml(profile.shop.business_name)}</h1>
        <p class="muted">${escapeHtml(profile.shop.address)} ${profile.shop.phone ? `• ${escapeHtml(profile.shop.phone)}` : ''}</p>
      </div>
      <div class="right">
        <span class="doc-badge">${escapeHtml(pt('portal.engineerStatementBadge'))}</span>
        <p class="muted" style="margin-top:6px;">${escapeHtml(pt('portal.printDatePrefix', { date: printDate }))}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.engineerLabel'))}</div>
        <div class="bold">${escapeHtml(profile.name)}</div>
        <div class="muted">${escapeHtml(pt('portal.phonePrefix', { phone: profile.phone }))}</div>
      </div>
      <div>
        <div class="kpi-label">${escapeHtml(pt('portal.commissionRatesFilterLabel'))}</div>
        <div><strong>${escapeHtml(pt('portal.rodRateShort', { rate: fmtTaka(profile.summary.rod_commission_rate, c) }))}</strong> • <strong>${escapeHtml(pt('portal.cementRateShort', { rate: fmtTaka(profile.summary.cement_commission_rate, c) }))}</strong></div>
        <div class="muted">${escapeHtml(filterNote || pt('portal.allRecordsLabel'))}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.totalCommissionEarned'))}</div><div class="kpi-val">${fmtTaka(profile.summary.total_commission_earned, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.totalWithdrawn'))}</div><div class="kpi-val emerald">${fmtTaka(profile.summary.total_commission_paid, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.currentPayable'))}</div><div class="kpi-val rose">${fmtTaka(profile.summary.commission_due, c)}</div></div>
      <div class="kpi"><div class="kpi-label">${escapeHtml(pt('portal.referredVolume'))}</div><div class="kpi-val" style="font-size:12px;">${escapeHtml(pt('portal.rodVolumeLine', { qty: fmtQty(profile.summary.total_rod_kg) }))}<br/>${escapeHtml(pt('portal.cementVolumeLine', { qty: fmtQty(profile.summary.total_cement_bags) }))}</div></div>
    </div>

    <h3 style="margin:14px 0 6px;color:#0f293a;">${escapeHtml(pt('portal.referredSalesCommHeading', { count: entries.length }))}</h3>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(pt('portal.colInvoiceDate'))}</th>
          <th>${escapeHtml(pt('portal.colCustomerSite'))}</th>
          <th class="right">${escapeHtml(pt('portal.colRod'))}</th>
          <th class="right">${escapeHtml(pt('portal.colCement'))}</th>
          <th class="right">${escapeHtml(pt('portal.colCommission'))}</th>
        </tr>
      </thead>
      <tbody>${commRows || `<tr><td colspan="5" style="text-align:center;padding:12px;">${escapeHtml(pt('portal.noCommissionRecords'))}</td></tr>`}</tbody>
    </table>

    <h3 style="margin:18px 0 6px;color:#0f293a;">${escapeHtml(pt('portal.payoutHistoryHeading', { count: payouts.length }))}</h3>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(pt('portal.colVoucherDate'))}</th>
          <th>${escapeHtml(pt('portal.colMethod'))}</th>
          <th>${escapeHtml(pt('portal.colNote'))}</th>
          <th class="right">${escapeHtml(pt('portal.colAmount'))}</th>
        </tr>
      </thead>
      <tbody>${payoutRows || `<tr><td colspan="4" style="text-align:center;padding:12px;">${escapeHtml(pt('portal.noPayoutRecords'))}</td></tr>`}</tbody>
    </table>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || pt('portal.defaultThankYou'))} • ${escapeHtml(pt('portal.engineerPortalBrand'))}
    </div>
  `;
  openPrintHtml(pt('portal.printTitleEngineerStatement', { name: profile.name }), html, lang);
}
