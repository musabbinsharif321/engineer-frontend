import type {
  PortalCustomerProfile,
  PortalCustomerTransaction,
  PortalEngineerProfile,
} from '@/lib/api';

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

export function fmtRodWeight(kg: number | undefined | null): string {
  const num = Number(kg || 0);
  if (num >= 1000) {
    return `${fmtQty(num)} কেজি (${(num / 1000).toFixed(2)} টন)`;
  }
  return `${fmtQty(num)} কেজি`;
}

export function txTypeLabel(type: string): string {
  if (type === 'sale') return 'বিক্রয় চালান';
  if (type === 'sale_return') return 'পণ্য রিটার্ন';
  if (type === 'payment_in') return 'পেমেন্ট জমা';
  return type;
}

export function paymentMethodLabel(method: string): string {
  const m = (method || '').toLowerCase();
  if (m === 'cash') return 'ক্যাশ';
  if (m === 'bank') return 'ব্যাংক';
  if (m === 'cheque') return 'চেক';
  if (m === 'mobile_banking') return 'মোবাইল ব্যাংকিং';
  if (m === 'split') return 'মিশ্র';
  return method || 'ক্যাশ';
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

export function getChequeCountdown(dueDate: string | null | undefined): {
  label: string;
  tone: 'rose' | 'amber' | 'emerald' | 'slate';
} {
  if (!dueDate) {
    return { label: 'তারিখ নির্ধারিত নয়', tone: 'slate' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) {
    return { label: dueDate, tone: 'slate' };
  }
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `${Math.abs(diffDays)} দিন অতিক্রান্ত`, tone: 'rose' };
  }
  if (diffDays === 0) {
    return { label: 'আজকের তারিখ', tone: 'rose' };
  }
  if (diffDays <= 3) {
    return { label: `${diffDays} দিন বাকি`, tone: 'amber' };
  }
  return { label: `${diffDays} দিন বাকি`, tone: 'emerald' };
}

function escapeHtml(val: string | number | null | undefined): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintHtml(title: string, bodyHtml: string) {
  if (typeof window === 'undefined') return;
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="bn">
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
  tx: PortalCustomerTransaction
) {
  const c = profile.shop.currency || '৳';
  const itemsRows = (tx.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td class="bold">${escapeHtml(it.product_name)}</td>
        <td class="right">${fmtQty(it.quantity)} ${escapeHtml(it.unit)}</td>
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
        ${profile.shop.phone ? `<p class="muted">ফোন: ${escapeHtml(profile.shop.phone)}</p>` : ''}
      </div>
      <div class="right">
        <span class="doc-badge">${escapeHtml(txTypeLabel(tx.transaction_type))}</span>
        <p class="muted" style="margin-top:6px;">চালান নং: <strong>${escapeHtml(tx.invoice_no)}</strong></p>
        <p class="muted">তারিখ: ${escapeHtml(tx.date)}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">গ্রাহকের তথ্য</div>
        <div class="bold">${escapeHtml(profile.name)}${profile.business_name ? ` (${escapeHtml(profile.business_name)})` : ''}</div>
        <div class="muted">ফোন: ${escapeHtml(profile.phone)}</div>
        ${profile.address ? `<div class="muted">${escapeHtml(profile.address)}</div>` : ''}
      </div>
      <div>
        <div class="kpi-label">ডেলিভারি / পেমেন্ট তথ্য</div>
        ${tx.site_name ? `<div>সাইট: <strong>${escapeHtml(tx.site_name)}</strong></div>` : ''}
        ${tx.site_address ? `<div class="muted">${escapeHtml(tx.site_address)}</div>` : ''}
        <div>মাধ্যম: <strong>${escapeHtml(paymentMethodLabel(tx.payment_method))}</strong></div>
        ${tx.cheque_number ? `<div class="muted">চেক নং: ${escapeHtml(tx.cheque_number)} ${tx.cheque_bank ? `(${escapeHtml(tx.cheque_bank)})` : ''}</div>` : ''}
      </div>
    </div>

    ${
      tx.items && tx.items.length > 0
        ? `<table>
            <thead>
              <tr>
                <th style="width:40px;">#</th>
                <th>পণ্যের বিবরণ</th>
                <th class="right">পরিমাণ</th>
                <th class="right">দর</th>
                <th class="right">মোট</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>`
        : `<p class="muted" style="margin:12px 0;">${tx.note ? `নোট: ${escapeHtml(tx.note)}` : 'সরাসরি পেমেন্ট রিসিপ্ট'}</p>`
    }

    <div class="totals">
      ${tx.transaction_type !== 'payment_in' ? `<div class="totals-row"><span>সাবটোটাল</span><span>${fmtTaka(tx.subtotal || tx.total_amount, c)}</span></div>` : ''}
      ${tx.discount > 0 ? `<div class="totals-row"><span>ডিসকাউন্ট</span><span>- ${fmtTaka(tx.discount, c)}</span></div>` : ''}
      ${tx.transaction_type !== 'payment_in' ? `<div class="totals-row grand"><span>মোট বিল</span><span>${fmtTaka(tx.total_amount, c)}</span></div>` : ''}
      <div class="totals-row emerald bold"><span>পরিশোধিত</span><span>${fmtTaka(tx.paid_amount, c)}</span></div>
      ${tx.due_amount > 0 ? `<div class="totals-row rose bold"><span>এই চালানে বাকি</span><span>${fmtTaka(tx.due_amount, c)}</span></div>` : ''}
      ${typeof tx.running_balance === 'number' ? `<div class="totals-row" style="border-top:1px dashed #cbd5e1;margin-top:4px;padding-top:4px;"><span>চালান শেষে মোট বাকি</span><span class="bold">${fmtTaka(tx.running_balance, c)}</span></div>` : ''}
    </div>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || 'ধন্যবাদ, আবার আসবেন!')} • HTS GHOR ডিজিটাল পোর্টাল
    </div>
  `;
  openPrintHtml(`চালান - ${tx.invoice_no}`, html);
}

export function printCustomerStatement(
  profile: PortalCustomerProfile,
  txs: PortalCustomerTransaction[],
  filterNote?: string
) {
  const c = profile.shop.currency || '৳';
  const rows = txs
    .map(
      (tx) => `
      <tr>
        <td><div class="bold">${escapeHtml(tx.invoice_no)}</div><div class="muted">${escapeHtml(tx.date)}</div></td>
        <td>${escapeHtml(txTypeLabel(tx.transaction_type))}${tx.site_name ? `<div class="muted">${escapeHtml(tx.site_name)}</div>` : ''}</td>
        <td>${escapeHtml(paymentMethodLabel(tx.payment_method))}</td>
        <td class="right">${tx.transaction_type === 'payment_in' ? '-' : fmtTaka(tx.total_amount, c)}</td>
        <td class="right emerald bold">${fmtTaka(tx.paid_amount, c)}</td>
        <td class="right rose">${tx.due_amount > 0 ? fmtTaka(tx.due_amount, c) : '-'}</td>
        <td class="right bold">${typeof tx.running_balance === 'number' ? fmtTaka(tx.running_balance, c) : '-'}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <h1 class="shop-name">${escapeHtml(profile.shop.business_name)}</h1>
        <p class="muted">${escapeHtml(profile.shop.address)} ${profile.shop.phone ? `• ${escapeHtml(profile.shop.phone)}` : ''}</p>
      </div>
      <div class="right">
        <span class="doc-badge">গ্রাহক হিসাব বিবরণী</span>
        <p class="muted" style="margin-top:6px;">প্রিন্ট তারিখ: ${new Date().toLocaleDateString('bn-BD')}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">গ্রাহক</div>
        <div class="bold">${escapeHtml(profile.name)}${profile.business_name ? ` (${escapeHtml(profile.business_name)})` : ''}</div>
        <div class="muted">ফোন: ${escapeHtml(profile.phone)}</div>
      </div>
      <div>
        <div class="kpi-label">ফিল্টার তথ্য</div>
        <div>${escapeHtml(filterNote || 'সকল লেনদেন')}</div>
        <div class="muted">মোট লেনদেন: ${txs.length}টি</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">মোট কেনাকাটা</div><div class="kpi-val">${fmtTaka(profile.summary.total_sales, c)}</div></div>
      <div class="kpi"><div class="kpi-label">মোট পরিশোধ</div><div class="kpi-val emerald">${fmtTaka(profile.summary.total_paid, c)}</div></div>
      <div class="kpi"><div class="kpi-label">বর্তমান বাকি</div><div class="kpi-val rose">${fmtTaka(profile.summary.total_due, c)}</div></div>
      <div class="kpi"><div class="kpi-label">অগ্রিম ব্যালেন্স</div><div class="kpi-val">${fmtTaka(profile.summary.advance_balance, c)}</div></div>
    </div>

    <table>
      <thead>
        <tr>
          <th>চালান ও তারিখ</th>
          <th>ধরন / সাইট</th>
          <th>মাধ্যম</th>
          <th class="right">বিল</th>
          <th class="right">জমা</th>
          <th class="right">বাকি</th>
          <th class="right">ব্যালেন্স</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="7" style="text-align:center;padding:16px;">কোনো লেনদেন পাওয়া যায়নি</td></tr>'}</tbody>
    </table>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || 'ধন্যবাদ, আবার আসবেন!')} • HTS GHOR গ্রাহক পোর্টাল
    </div>
  `;
  openPrintHtml(`গ্রাহক স্টেটমেন্ট - ${profile.name}`, html);
}

export function printEngineerStatement(
  profile: PortalEngineerProfile,
  entries: PortalEngineerProfile['commission_entries'],
  payouts: PortalEngineerProfile['payouts'],
  filterNote?: string
) {
  const c = profile.shop.currency || '৳';
  const commRows = entries
    .map(
      (e) => `
      <tr>
        <td><div class="bold">${escapeHtml(e.invoice_no)}</div><div class="muted">${escapeHtml(e.date)}</div></td>
        <td><div class="bold">${escapeHtml(e.customer_name || '-')}</div>${e.site_name ? `<div class="muted">${escapeHtml(e.site_name)}</div>` : ''}</td>
        <td class="right">${fmtQty(e.rod_kg)} কেজি</td>
        <td class="right">${fmtQty(e.cement_bags)} বস্তা</td>
        <td class="right emerald bold">${fmtTaka(e.commission, c)}</td>
      </tr>`
    )
    .join('');

  const payoutRows = payouts
    .map(
      (p) => `
      <tr>
        <td><div class="bold">${escapeHtml(p.invoice_no)}</div><div class="muted">${escapeHtml(p.date)}</div></td>
        <td>${escapeHtml(paymentMethodLabel(p.payment_method))}</td>
        <td>${escapeHtml(p.note || '-')}</td>
        <td class="right emerald bold">${fmtTaka(p.amount, c)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div class="header">
      <div>
        <h1 class="shop-name">${escapeHtml(profile.shop.business_name)}</h1>
        <p class="muted">${escapeHtml(profile.shop.address)} ${profile.shop.phone ? `• ${escapeHtml(profile.shop.phone)}` : ''}</p>
      </div>
      <div class="right">
        <span class="doc-badge">ইঞ্জিনিয়ার কমিশন বিবরণী</span>
        <p class="muted" style="margin-top:6px;">প্রিন্ট তারিখ: ${new Date().toLocaleDateString('bn-BD')}</p>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="kpi-label">ইঞ্জিনিয়ার</div>
        <div class="bold">${escapeHtml(profile.name)}</div>
        <div class="muted">ফোন: ${escapeHtml(profile.phone)}</div>
      </div>
      <div>
        <div class="kpi-label">কমিশন রেট ও ফিল্টার</div>
        <div>রড: <strong>${fmtTaka(profile.summary.rod_commission_rate, c)}/কেজি</strong> • সিমেন্ট: <strong>${fmtTaka(profile.summary.cement_commission_rate, c)}/বস্তা</strong></div>
        <div class="muted">${escapeHtml(filterNote || 'সকল রেকর্ড')}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">মোট অর্জিত কমিশন</div><div class="kpi-val">${fmtTaka(profile.summary.total_commission_earned, c)}</div></div>
      <div class="kpi"><div class="kpi-label">মোট উত্তোলন</div><div class="kpi-val emerald">${fmtTaka(profile.summary.total_commission_paid, c)}</div></div>
      <div class="kpi"><div class="kpi-label">বর্তমান পাওনা</div><div class="kpi-val rose">${fmtTaka(profile.summary.commission_due, c)}</div></div>
      <div class="kpi"><div class="kpi-label">রেফার্ড ভলিউম</div><div class="kpi-val" style="font-size:12px;">রড ${fmtQty(profile.summary.total_rod_kg)} কেজি<br/>সিমেন্ট ${fmtQty(profile.summary.total_cement_bags)} বস্তা</div></div>
    </div>

    <h3 style="margin:14px 0 6px;color:#0f293a;">রেফার্ড সেলস ও কমিশন (${entries.length}টি)</h3>
    <table>
      <thead>
        <tr>
          <th>চালান ও তারিখ</th>
          <th>গ্রাহক / সাইট</th>
          <th class="right">রড</th>
          <th class="right">সিমেন্ট</th>
          <th class="right">কমিশন</th>
        </tr>
      </thead>
      <tbody>${commRows || '<tr><td colspan="5" style="text-align:center;padding:12px;">কোনো কমিশন রেকর্ড নেই</td></tr>'}</tbody>
    </table>

    <h3 style="margin:18px 0 6px;color:#0f293a;">কমিশন উত্তোলন হিস্ট্রি (${payouts.length}টি)</h3>
    <table>
      <thead>
        <tr>
          <th>ভাউচার ও তারিখ</th>
          <th>মাধ্যম</th>
          <th>নোট</th>
          <th class="right">পরিমাণ</th>
        </tr>
      </thead>
      <tbody>${payoutRows || '<tr><td colspan="4" style="text-align:center;padding:12px;">কোনো উত্তোলন রেকর্ড নেই</td></tr>'}</tbody>
    </table>

    <div class="footer">
      ${escapeHtml(profile.shop.receipt_footer || 'ধন্যবাদ!')} • HTS GHOR ইঞ্জিনিয়ার পোর্টাল
    </div>
  `;
  openPrintHtml(`ইঞ্জিনিয়ার স্টেটমেন্ট - ${profile.name}`, html);
}
