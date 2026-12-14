const BN_TO_EN_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

export function normalizeBdPhoneForWa(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const en = String(rawPhone).replace(/[০-৯]/g, (d) => BN_TO_EN_MAP[d] || d);
  const digits = en.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function openWhatsAppChat(rawPhone: string | undefined | null, message: string): boolean {
  const phone = normalizeBdPhoneForWa(rawPhone);
  if (!phone || phone.length < 11) {
    return false;
  }
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return true;
}

export function buildInvoiceWhatsAppMessage(params: {
  customerName?: string;
  shopName?: string;
  invoiceNo?: string;
  items?: Array<{ name?: string; product_name?: string; qty?: number; quantity?: number; unit?: string }>;
  total: number;
  paid: number;
  due: number;
}) {
  const customer = params.customerName || 'সম্মানিত গ্রাহক';
  const shop = params.shopName || 'HTS GHOR';
  const inv = params.invoiceNo || '';
  const itemsList = (params.items || [])
    .map((it) => {
      const name = it.name || it.product_name || 'পণ্য';
      const qty = it.qty ?? it.quantity ?? 0;
      const unit = it.unit ? ` ${it.unit}` : '';
      return `${name} (${qty}${unit})`;
    })
    .filter(Boolean)
    .join(', ');

  return (
    `প্রিয় ${customer}, ${shop}-এ আপনার ইনভয়েস #${inv} তৈরি হয়েছে।\n` +
    (itemsList ? `পণ্য: ${itemsList}\n` : '') +
    `মোট বিল: ${Number(params.total || 0).toLocaleString('en-IN')} টাকা\n` +
    `জমা: ${Number(params.paid || 0).toLocaleString('en-IN')} টাকা\n` +
    `বাকি: ${Number(params.due || 0).toLocaleString('en-IN')} টাকা\n` +
    `ধন্যবাদ!`
  );
}

export function buildPaymentWhatsAppMessage(params: {
  customerName?: string;
  shopName?: string;
  receiptNo?: string;
  paid: number;
  totalDue?: number;
}) {
  const customer = params.customerName || 'সম্মানিত গ্রাহক';
  const shop = params.shopName || 'HTS GHOR';
  const rec = params.receiptNo || '';
  const dueLine =
    params.totalDue !== undefined
      ? `\nবর্তমান মোট বাকি: ${Math.max(0, Number(params.totalDue || 0)).toLocaleString('en-IN')} টাকা`
      : '';

  return (
    `প্রিয় ${customer}, ${shop}-এ আপনার ${Number(params.paid || 0).toLocaleString('en-IN')} টাকা পেমেন্ট গ্রহণ করা হয়েছে` +
    (rec ? ` (রসিদ #${rec})` : '') +
    `।${dueLine}\nধন্যবাদ!`
  );
}

export function buildLedgerWhatsAppMessage(params: {
  partyName?: string;
  shopName?: string;
  siteLabel?: string;
  openingBalance?: number;
  totalBill: number;
  totalPaid: number;
  totalDue: number;
  advanceBalance?: number;
  entries: Array<{
    dateStr: string;
    description: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }>;
}) {
  const customer = params.partyName || 'সম্মানিত গ্রাহক';
  const shop = params.shopName || 'HTS GHOR';
  const recent = params.entries.slice(-10);

  const lines: string[] = [
    `*${shop} — লেজার / খতিয়ান হিসাব*`,
    `নাম: ${customer}`,
  ];

  if (params.siteLabel) {
    lines.push(`সাইট: ${params.siteLabel}`);
  }

  lines.push('');
  if (params.openingBalance && Math.abs(params.openingBalance) >= 0.5) {
    lines.push(`পূর্বের জের: ${Math.round(params.openingBalance).toLocaleString('en-IN')} টাকা`);
  }
  lines.push(`মোট বিল: ${Math.round(params.totalBill || 0).toLocaleString('en-IN')} টাকা`);
  lines.push(`মোট জমা: ${Math.round(params.totalPaid || 0).toLocaleString('en-IN')} টাকা`);
  if (params.advanceBalance && params.advanceBalance > 0) {
    lines.push(`অগ্রিম জমা: ${Math.round(params.advanceBalance).toLocaleString('en-IN')} টাকা`);
  } else {
    lines.push(`*বর্তমান মোট বাকি: ${Math.max(0, Math.round(params.totalDue || 0)).toLocaleString('en-IN')} টাকা*`);
  }

  if (recent.length > 0) {
    lines.push('');
    lines.push(`*সর্বশেষ ${recent.length}টি লেনদেন:*`);
    recent.forEach((e, idx) => {
      const amtPart =
        e.debit > 0
          ? `বিল ${Math.round(e.debit).toLocaleString('en-IN')}৳`
          : `জমা ${Math.round(e.credit).toLocaleString('en-IN')}৳`;
      lines.push(`${idx + 1}. ${e.dateStr} | ${e.description} | ${amtPart} (জের: ${Math.round(e.runningBalance).toLocaleString('en-IN')}৳)`);
    });
  }

  lines.push('');
  lines.push('ধন্যবাদ!');
  return lines.join('\n');
}
