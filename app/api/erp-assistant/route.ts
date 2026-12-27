import { NextRequest, NextResponse } from 'next/server';
import {
  getErpSystemPrompt,
  findOfflineErpAnswer,
  LIVE_INTENT_KEYWORDS,
} from '@/lib/erpAssistantKnowledge';
import { translate, translateDomainValue, type AppLanguage } from '@/lib/i18n';
import { formatDigits } from '@/lib/bengaliUtils';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface LiveShopContext {
  scoped?: boolean;
  shop_name?: string;
  currency?: string;
  role?: string;
  today_date?: string;
  today?: {
    sales_total?: number;
    sales_paid?: number;
    sales_due?: number;
    sales_count?: number;
    due_collection_payment_in?: number;
    due_collection_count?: number;
    payment_out?: number;
    purchases_total?: number;
    expenses_total?: number;
  };
  this_month?: {
    sales_total?: number;
    sales_paid?: number;
    sales_count?: number;
    due_collection_payment_in?: number;
    purchases_total?: number;
    expenses_total?: number;
  };
  balances?: {
    customer_total_due?: number;
    customer_total_advance?: number;
    supplier_total_due?: number;
    unsettled_hawlat_total?: number;
    banks?: { name: string; balance: number }[];
    top_due_customers?: { name: string; phone: string; due: number; credit_limit: number }[];
    upcoming_pending_cheques?: { invoice_no: string; party_name: string; amount: number; due_date: string | null }[];
  };
  inventory?: {
    total_products?: number;
    out_of_stock_count?: number;
    low_stock_count?: number;
    estimated_stock_value?: number;
    low_stock_items?: { name: string; stock: number; min_stock: number; unit: string; sell_price: number }[];
  };
  matched_products?: {
    name: string;
    brand?: string;
    stock: number;
    unit: string;
    sell_price: number;
    purchase_price?: number;
  }[];
  matched_parties?: {
    name: string;
    type: string;
    phone: string;
    due: number;
    advance: number;
    credit_limit: number;
  }[];
}

function getBackendApiBase(): string {
  const raw = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!raw) return '';
  if (raw.endsWith('/api')) return raw;
  return raw.endsWith('/') ? `${raw}api` : `${raw}/api`;
}

async function fetchTenantLiveContext(
  authHeader: string | null,
  shopIdHeader: string | null,
  query: string
): Promise<LiveShopContext | null> {
  const baseUrl = getBackendApiBase();
  if (!baseUrl || !authHeader) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: authHeader,
    };
    if (shopIdHeader) {
      headers['X-Shop-Id'] = shopIdHeader;
    }

    const url = `${baseUrl}/assistant/context/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });

    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = (await res.json()) as LiveShopContext;
    return data?.scoped ? data : null;
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

function buildLivePromptSection(ctx: LiveShopContext, lang: AppLanguage): string {
  const replyLangRule =
    lang === 'en'
      ? '5. Reply concisely in clear English using bullet points.'
      : '5. Reply concisely in clear, natural Bangla using bullet points.';

  return [
    '\n\n=== LIVE SHOP DATA (STRICTLY SCOPED TO CURRENTLY LOGGED-IN SHOP ONLY) ===',
    'The JSON data below is live data strictly for the currently logged-in shop.',
    'Strict rules:',
    '1. Answer live accounting, today sales, due collection, low stock, and customer/product questions accurately using ONLY the JSON data below.',
    '2. Never fabricate any number not present in the JSON; if needed, mention which page shows full details.',
    '3. Never speculate about any other shop or tenant—if asked, clearly state you only have access to the currently logged-in shop.',
    '4. If purchase prices or stock valuation are omitted (e.g., due to Staff/Manager role), state that their role does not have permission to view that info.',
    replyLangRule,
    JSON.stringify(ctx),
    '=== END LIVE SHOP DATA ===',
  ].join('\n');
}

function tryOfflineLiveAnswer(
  message: string,
  ctx: LiveShopContext,
  lang: AppLanguage
): { reply: string; suggestedRoute: { label: string; href: string } | null } | null {
  const q = message.toLowerCase();
  const c = ctx.currency || '৳';
  const fmt = (n?: number) => formatDigits(Number(n || 0).toLocaleString('en-IN'), lang);
  const shopName = ctx.shop_name || translate(lang, 'assistant.yourShopFallback');

  if (LIVE_INTENT_KEYWORDS.today.some((kw) => q.includes(kw))) {
    const td = ctx.today || {};
    const lines = [
      translate(lang, 'assistant.liveTodayHeader', {
        shop: shopName,
        date: ctx.today_date || '',
      }),
      translate(lang, 'assistant.liveTodaySales', {
        c,
        total: fmt(td.sales_total),
        count: formatDigits(td.sales_count || 0, lang),
      }),
      translate(lang, 'assistant.liveTodayCashDue', {
        c,
        paid: fmt(td.sales_paid),
        due: fmt(td.sales_due),
      }),
      translate(lang, 'assistant.liveTodayCollection', {
        c,
        amount: fmt(td.due_collection_payment_in),
        count: formatDigits(td.due_collection_count || 0, lang),
      }),
      translate(lang, 'assistant.liveTodayExpPurch', {
        c,
        expenses: fmt(td.expenses_total),
        purchases: fmt(td.purchases_total),
      }),
    ];
    return {
      reply: lines.join('\n'),
      suggestedRoute: { label: translate(lang, 'assistant.routeDashboard'), href: '/' },
    };
  }

  if (LIVE_INTENT_KEYWORDS.lowStock.some((kw) => q.includes(kw))) {
    const inv = ctx.inventory || {};
    const items = inv.low_stock_items || [];
    if (items.length === 0) {
      return {
        reply: translate(lang, 'assistant.liveNoLowStock', {
          shop: shopName,
          total: formatDigits(inv.total_products || 0, lang),
        }),
        suggestedRoute: { label: translate(lang, 'assistant.routeInventory'), href: '/inventory' },
      };
    }
    const list = items
      .slice(0, 8)
      .map((it) =>
        translate(lang, 'assistant.liveLowStockItem', {
          name: it.name,
          stock: formatDigits(it.stock, lang),
          unit: translateDomainValue(it.unit, lang),
          min: formatDigits(it.min_stock, lang),
        })
      )
      .join('\n');
    const header = translate(lang, 'assistant.liveLowStockHeader', {
      lowCount: formatDigits(inv.low_stock_count || items.length, lang),
      outCount: formatDigits(inv.out_of_stock_count || 0, lang),
    });
    return {
      reply: `${header}\n${list}`,
      suggestedRoute: {
        label: translate(lang, 'assistant.routeLowStock'),
        href: '/inventory/low-stock',
      },
    };
  }

  if (LIVE_INTENT_KEYWORDS.due.some((kw) => q.includes(kw))) {
    const bal = ctx.balances || {};
    const top = (bal.top_due_customers || [])
      .slice(0, 5)
      .map((p) => `• ${p.name} (${p.phone}): **${c}${fmt(p.due)}**`)
      .join('\n');
    const reply = [
      translate(lang, 'assistant.liveDueHeader', { shop: shopName }),
      translate(lang, 'assistant.liveCustomerTotalDue', { c, amount: fmt(bal.customer_total_due) }),
      translate(lang, 'assistant.liveSupplierTotalDue', { c, amount: fmt(bal.supplier_total_due) }),
      top ? `\n${translate(lang, 'assistant.liveTopDueCustomers')}\n${top}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return {
      reply,
      suggestedRoute: {
        label: translate(lang, 'assistant.routeDuesReport'),
        href: '/reports?tab=dues',
      },
    };
  }

  return null;
}

export async function POST(req: NextRequest) {
  let lang: AppLanguage = 'bn';
  try {
    const body = await req.json();
    lang = body?.lang === 'en' ? 'en' : 'bn';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const history: ChatTurn[] = Array.isArray(body?.history) ? body.history : [];

    if (!message) {
      return NextResponse.json(
        { error: translate(lang, 'assistant.emptyQuestionError') },
        { status: 400 }
      );
    }

    const authHeader = req.headers.get('authorization');
    const shopIdHeader = req.headers.get('x-shop-id');

    const [offlineMatch, liveContext] = await Promise.all([
      Promise.resolve(findOfflineErpAnswer(message, lang)),
      fetchTenantLiveContext(authHeader, shopIdHeader, message),
    ]);

    const liveDataUsed = Boolean(liveContext);
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      if (liveContext) {
        const offlineLive = tryOfflineLiveAnswer(message, liveContext, lang);
        if (offlineLive) {
          return NextResponse.json({
            reply: offlineLive.reply,
            suggestedRoute: offlineLive.suggestedRoute,
            mode: 'live-offline',
            liveDataUsed: true,
          });
        }
      }
      return NextResponse.json({
        reply: offlineMatch.reply,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'offline',
        liveDataUsed: false,
      });
    }

    const recentHistory = history
      .filter((h) => h && typeof h.content === 'string' && h.content.trim().length > 0)
      .slice(-8)
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      }));

    const contents = [
      ...recentHistory,
      { role: 'user', parts: [{ text: message }] },
    ];

    const basePrompt = getErpSystemPrompt(lang);
    const systemPrompt = liveContext
      ? `${basePrompt}${buildLivePromptSection(liveContext, lang)}`
      : basePrompt;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const geminiRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents,
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 700,
          },
        }),
      });

      clearTimeout(timeout);

      if (!geminiRes.ok) {
        if (liveContext) {
          const offlineLive = tryOfflineLiveAnswer(message, liveContext, lang);
          if (offlineLive) {
            return NextResponse.json({
              reply: offlineLive.reply,
              suggestedRoute: offlineLive.suggestedRoute,
              mode: 'live-offline',
              liveDataUsed: true,
            });
          }
        }
        return NextResponse.json({
          reply: offlineMatch.reply,
          suggestedRoute: offlineMatch.suggestedRoute || null,
          mode: 'offline',
          liveDataUsed: false,
        });
      }

      const data = await geminiRes.json();
      const aiText =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('')
          .trim() || '';

      if (!aiText) {
        return NextResponse.json({
          reply: offlineMatch.reply,
          suggestedRoute: offlineMatch.suggestedRoute || null,
          mode: 'offline',
          liveDataUsed: false,
        });
      }

      return NextResponse.json({
        reply: aiText,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'ai',
        liveDataUsed,
      });
    } catch {
      clearTimeout(timeout);
      if (liveContext) {
        const offlineLive = tryOfflineLiveAnswer(message, liveContext, lang);
        if (offlineLive) {
          return NextResponse.json({
            reply: offlineLive.reply,
            suggestedRoute: offlineLive.suggestedRoute,
            mode: 'live-offline',
            liveDataUsed: true,
          });
        }
      }
      return NextResponse.json({
        reply: offlineMatch.reply,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'offline',
        liveDataUsed: false,
      });
    }
  } catch {
    return NextResponse.json(
      { error: translate(lang, 'assistant.chatbotError') },
      { status: 500 }
    );
  }
}
