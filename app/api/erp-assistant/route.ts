import { NextRequest, NextResponse } from 'next/server';
import { ERP_SYSTEM_PROMPT, findOfflineErpAnswer } from '@/lib/erpAssistantKnowledge';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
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

    const offlineMatch = findOfflineErpAnswer(message);
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        reply: offlineMatch.reply,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'offline',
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
            parts: [{ text: ERP_SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 700,
          },
        }),
      });

      clearTimeout(timeout);

      if (!geminiRes.ok) {
        return NextResponse.json({
          reply: offlineMatch.reply,
          suggestedRoute: offlineMatch.suggestedRoute || null,
          mode: 'offline',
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
        });
      }

      return NextResponse.json({
        reply: aiText,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'ai',
      });
    } catch {
      clearTimeout(timeout);
      return NextResponse.json({
        reply: offlineMatch.reply,
        suggestedRoute: offlineMatch.suggestedRoute || null,
        mode: 'offline',
      });
    }
  } catch {
    return NextResponse.json(
      { error: 'চ্যাটবটে সমস্যা হয়েছে, আবার চেষ্টা করুন।' },
      { status: 500 }
    );
  }
}
