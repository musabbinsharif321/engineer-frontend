import { translate, translateDomainValue, getStoredLanguage, type AppLanguage } from './i18n';

export function normalizeBdPhoneForWa(rawPhone?: string | null): string {
  if (!rawPhone) return '';
  const en = String(rawPhone).replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09E6));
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
  lang?: AppLanguage;
}) {
  const lang: AppLanguage = params.lang || getStoredLanguage();
  const t = (key: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate(lang, key, p);
  const customer = params.customerName || t('whatsapp.valuedCustomer');
  const shop = params.shopName || 'HTS GHOR';
  const inv = params.invoiceNo || '';
  const itemsList = (params.items || [])
    .map((it) => {
      const name = it.name || it.product_name || t('whatsapp.productFallback');
      const qty = it.qty ?? it.quantity ?? 0;
      const unit = it.unit ? ` ${translateDomainValue(it.unit, lang)}` : '';
      return `${name} (${qty}${unit})`;
    })
    .filter(Boolean)
    .join(', ');

  return (
    `${t('whatsapp.invoiceIntro', { customer, shop, inv })}\n` +
    (itemsList ? `${t('whatsapp.itemsLine', { items: itemsList })}\n` : '') +
    `${t('whatsapp.totalBillLine', { amount: Number(params.total || 0).toLocaleString('en-IN') })}\n` +
    `${t('whatsapp.paidLine', { amount: Number(params.paid || 0).toLocaleString('en-IN') })}\n` +
    `${t('whatsapp.dueLine', { amount: Number(params.due || 0).toLocaleString('en-IN') })}\n` +
    t('whatsapp.thankYou')
  );
}

export function buildPaymentWhatsAppMessage(params: {
  customerName?: string;
  shopName?: string;
  receiptNo?: string;
  paid: number;
  totalDue?: number;
  lang?: AppLanguage;
}) {
  const lang: AppLanguage = params.lang || getStoredLanguage();
  const t = (key: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate(lang, key, p);
  const customer = params.customerName || t('whatsapp.valuedCustomer');
  const shop = params.shopName || 'HTS GHOR';
  const rec = params.receiptNo || '';
  const receipt = rec ? t('whatsapp.receiptPart', { rec }) : '';
  const dueLine =
    params.totalDue !== undefined
      ? `\n${t('whatsapp.currentTotalDueLine', { amount: Math.max(0, Number(params.totalDue || 0)).toLocaleString('en-IN') })}`
      : '';

  return (
    `${t('whatsapp.paymentReceived', { customer, shop, amount: Number(params.paid || 0).toLocaleString('en-IN'), receipt })}${dueLine}\n` +
    t('whatsapp.thankYou')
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
  lang?: AppLanguage;
}) {
  const lang: AppLanguage = params.lang || getStoredLanguage();
  const t = (key: Parameters<typeof translate>[1], p?: Parameters<typeof translate>[2]) => translate(lang, key, p);
  const customer = params.partyName || t('whatsapp.valuedCustomer');
  const shop = params.shopName || 'HTS GHOR';
  const recent = params.entries.slice(-10);

  const lines: string[] = [
    t('whatsapp.ledgerHeader', { shop }),
    t('whatsapp.nameLine', { name: customer }),
  ];

  if (params.siteLabel) {
    lines.push(t('whatsapp.siteLine', { site: params.siteLabel }));
  }

  lines.push('');
  if (params.openingBalance && Math.abs(params.openingBalance) >= 0.5) {
    lines.push(t('whatsapp.openingBalanceLine', { amount: Math.round(params.openingBalance).toLocaleString('en-IN') }));
  }
  lines.push(t('whatsapp.ledgerTotalBillLine', { amount: Math.round(params.totalBill || 0).toLocaleString('en-IN') }));
  lines.push(t('whatsapp.ledgerTotalPaidLine', { amount: Math.round(params.totalPaid || 0).toLocaleString('en-IN') }));
  if (params.advanceBalance && params.advanceBalance > 0) {
    lines.push(t('whatsapp.advanceDepositLine', { amount: Math.round(params.advanceBalance).toLocaleString('en-IN') }));
  } else {
    lines.push(t('whatsapp.currentTotalDueBold', { amount: Math.max(0, Math.round(params.totalDue || 0)).toLocaleString('en-IN') }));
  }

  if (recent.length > 0) {
    lines.push('');
    lines.push(t('whatsapp.recentTransactionsHeader', { count: recent.length }));
    recent.forEach((e, idx) => {
      const amtPart =
        e.debit > 0
          ? t('whatsapp.billAmt', { amount: Math.round(e.debit).toLocaleString('en-IN') })
          : t('whatsapp.paidAmt', { amount: Math.round(e.credit).toLocaleString('en-IN') });
      const balPart = t('whatsapp.balanceShort', { amount: Math.round(e.runningBalance).toLocaleString('en-IN') });
      lines.push(`${idx + 1}. ${e.dateStr} | ${e.description} | ${amtPart} (${balPart})`);
    });
  }

  lines.push('');
  lines.push(t('whatsapp.thankYou'));
  return lines.join('\n');
}
