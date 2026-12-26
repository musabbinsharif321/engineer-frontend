import { NextRequest, NextResponse } from 'next/server';
import { ERP_SYSTEM_PROMPT, findOfflineErpAnswer } from '@/lib/erpAssistantKnowledge';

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

function buildLivePromptSection(ctx: LiveShopContext): string {
  return [
    '\n\n=== LIVE SHOP DATA (STRICTLY SCOPED TO CURRENTLY LOGGED-IN SHOP ONLY) ===',
    'নিচের JSON ডেটাটি শুধুমাত্র বর্তমান লগইন করা দোকানের লাইভ ডেটা।',
    'কঠোর নিয়মাবলি:',
    '1. লাইভ হিসাব, আজকের বিক্রি, বাকি আদায়, কম স্টক, কাস্টমার/পণ্যের তথ্য সংক্রান্ত প্রশ্নের উত্তর শুধুমাত্র নিচের JSON ডেটা থেকে নির্ভুলভাবে দিন।',
    '2. JSON-এ নেই এমন কোনো সংখ্যা বানিয়ে বলবেন না; প্রয়োজনে বলুন কোন পেজ থেকে বিস্তারিত দেখা যাবে।',
    '3. কখনোই অন্য কোনো দোকান বা অন্য টেন্যান্টের ডেটা নিয়ে অনুমান করবেন না—অন্য দোকানের ডেটা চাইলে পরিষ্কারভাবে বলুন আপনার কাছে শুধুমাত্র বর্তমান লগইন করা দোকানের তথ্যই আছে।',
    '4. যদি ডেটাতে ক্রয়মূল্য বা স্টক ভ্যালু না থাকে (যেমন স্টাফ/ম্যানেজার রোলের কারণে), তাহলে বলুন আপনার রোলে এই তথ্য দেখার অনুমতি নেই।',
    '5. উত্তর সংক্ষিপ্ত, সহজ বাংলায় ও বুলেট পয়েন্টে দিন।',
    JSON.stringify(ctx),
    '=== END LIVE SHOP DATA ===',
  ].join('\n');
}

function tryOfflineLiveAnswer(
  message: string,
  ctx: LiveShopContext
): { reply: string; suggestedRoute: { label: string; href: string } | null } | null {
  const q = message.toLowerCase();
  const c = ctx.currency || '৳';
  const fmt = (n?: number) => Number(n || 0).toLocaleString('en-IN');

  if (
    q.includes('আজ') ||
    q.includes('today') ||
    q.includes('আদায়') ||
    q.includes('আদায়') ||
    q.includes('বিক্রি') ||
    q.includes('বিক্রয়')
  ) {
    const t = ctx.today || {};
    const lines = [
      `**${ctx.shop_name || 'আপনার দোকান'} — আজকের লাইভ সারসংক্ষেপ (${ctx.today_date || ''}):**`,
      `• আজকের বিক্রি: ${c}${fmt(t.sales_total)} (${t.sales_count || 0}টি চালান)`,
      `• বিক্রির নগদ জমা: ${c}${fmt(t.sales_paid)} | আজকের নতুন বাকি: ${c}${fmt(t.sales_due)}`,
      `• আজকের বাকি আদায় (Payment In): ${c}${fmt(t.due_collection_payment_in)} (${t.due_collection_count || 0}টি লেনদেন)`,
      `• আজকের খরচ: ${c}${fmt(t.expenses_total)} | আজকের ক্রয়: ${c}${fmt(t.purchases_total)}`,
    ];
    return {
      reply: lines.join('\n'),
      suggestedRoute: { label: 'ড্যাশবোর্ড দেখুন', href: '/' },
    };
  }

  if (q.includes('কম স্টক') || q.includes('লো-স্টক') || q.includes('low stock') || q.includes('স্টক কম')) {
    const inv = ctx.inventory || {};
    const items = inv.low_stock_items || [];
    if (items.length === 0) {
      return {
        reply: `বর্তমানে **${ctx.shop_name || 'আপনার দোকানে'}** কোনো কম-স্টক পণ্য নেই (মোট পণ্য: ${inv.total_products || 0}টি)।`,
        suggestedRoute: { label: 'স্টক পেজ দেখুন', href: '/inventory' },
      };
    }
    const list = items
      .slice(0, 8)
      .map((it) => `• ${it.name}: **${it.stock} ${it.unit}** (মিনিমাম: ${it.min_stock})`)
      .join('\n');
    return {
      reply: `মোট **${inv.low_stock_count || items.length}টি** পণ্যের স্টক কম আছে (স্টক শেষ: ${inv.out_of_stock_count || 0}টি):\n${list}`,
      suggestedRoute: { label: 'কম স্টক তালিকা দেখুন', href: '/inventory/low-stock' },
    };
  }

  if (q.includes('বাকি') || q.includes('বকেয়া') || q.includes('বকেয়া') || q.includes('due')) {
    const bal = ctx.balances || {};
    const top = (bal.top_due_customers || [])
      .slice(0, 5)
      .map((p) => `• ${p.name} (${p.phone}): **${c}${fmt(p.due)}**`)
      .join('\n');
    const reply = [
      `**${ctx.shop_name || 'আপনার দোকানের'} বকেয়া হিসাব:**`,
      `• মোট কাস্টমার বাকি: **${c}${fmt(bal.customer_total_due)}**`,
      `• মোট সাপ্লায়ার দেনা: ${c}${fmt(bal.supplier_total_due)}`,
      top ? `\n**সর্বোচ্চ বকেয়া কাস্টমার:**\n${top}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return {
      reply,
      suggestedRoute: { label: 'বাকি ও দেনা-পাওনা রিপোর্ট', href: '/reports?tab=dues' },
    };
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const history: ChatTurn[] = Array.isArray(body?.history) ? body.history : [];

    if (!message) {
      return NextResponse.json(
        { error: 'প্রশ্ন খালি রাখা যাবে না।' },
        { status: 400 }
      );
    }

    const authHeader = req.headers.get('authorization');
    const shopIdHeader = req.headers.get('x-shop-id');

    const [offlineMatch, liveContext] = await Promise.all([
      Promise.resolve(findOfflineErpAnswer(message)),
      fetchTenantLiveContext(authHeader, shopIdHeader, message),
    ]);

    const liveDataUsed = Boolean(liveContext);
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      if (liveContext) {
        const offlineLive = tryOfflineLiveAnswer(message, liveContext);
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

    const systemPrompt = liveContext
      ? `${ERP_SYSTEM_PROMPT}${buildLivePromptSection(liveContext)}`
      : ERP_SYSTEM_PROMPT;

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
          const offlineLive = tryOfflineLiveAnswer(message, liveContext);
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
        const offlineLive = tryOfflineLiveAnswer(message, liveContext);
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
      { error: 'চ্যাটবটে সমস্যা হয়েছে, আবার চেষ্টা করুন।' },
      { status: 500 }
    );
  }
}
