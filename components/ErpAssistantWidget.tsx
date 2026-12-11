'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { X, Send, Trash2, ArrowRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedRoute?: { label: string; href: string } | null;
}

function HtsAssistantAvatar({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer circular badge */}
      <circle cx="32" cy="32" r="30" fill="url(#htsBotBg)" stroke="#FDE68A" strokeWidth="2.5" />
      {/* Antenna */}
      <line x1="32" y1="8" x2="32" y2="15" stroke="#FCD34D" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="7" r="3" fill="#34D399" />
      {/* Headset band & earpieces */}
      <path d="M13 33C13 22.5 21.5 14 32 14C42.5 14 51 22.5 51 33" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="29" width="6" height="12" rx="3" fill="#F59E0B" />
      <rect x="49" y="29" width="6" height="12" rx="3" fill="#F59E0B" />
      {/* Assistant Head */}
      <rect x="16" y="18" width="32" height="28" rx="11" fill="#FFFFFF" />
      {/* Screen / Visor */}
      <rect x="20" y="24" width="24" height="13" rx="6" fill="#0F172A" />
      {/* Friendly Eyes */}
      <circle cx="27" cy="30.5" r="2.4" fill="#38BDF8" />
      <circle cx="37" cy="30.5" r="2.4" fill="#38BDF8" />
      {/* Friendly Smile */}
      <path d="M27 41.5C29 43.2 35 43.2 37 41.5" stroke="#B88E2D" strokeWidth="2.4" strokeLinecap="round" />
      {/* Mic boom */}
      <path d="M51 38C50 44 45 47 38 47" stroke="#CBD5E1" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="37" cy="47" r="2.2" fill="#F59E0B" />
      <defs>
        <linearGradient id="htsBotBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F4C5C" />
          <stop offset="0.55" stopColor="#1D3557" />
          <stop offset="1" stopColor="#8C6B1C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function ErpAssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/erp-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      const replyText =
        data?.reply ||
        data?.error ||
        'দুঃখিত, উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';

      const assistantMsg: ChatMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        content: replyText,
        suggestedRoute: data?.suggestedRoute || null,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: 'assistant',
          content: 'সার্ভারের সাথে সংযোগে সমস্যা হয়েছে। একটু পর আবার চেষ্টা করুন।',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="print:hidden font-bengali">
      {/* Floating Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-3 md:bottom-24 md:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[390px] h-[min(72dvh,520px)] bg-white border border-[#e2d7c5] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#0f293a] via-[#1c3b4d] to-[#594414] text-white flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex-shrink-0">
                <HtsAssistantAvatar className="w-10 h-10" />
                <span className="absolute bottom-0 right-0 flex h-3 w-3" title="অনলাইন">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-[#0f293a]" />
                </span>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black leading-tight truncate">HTS Assistant</h3>
                <p className="text-[10px] text-emerald-300 font-bold flex items-center gap-1.5 mt-0.5 truncate">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  অনলাইন • সার্বক্ষণিক সহায়তায়
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="চ্যাট মুছুন"
                  className="p-1.5 rounded-lg text-amber-100/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="বন্ধ করুন"
                className="p-1.5 rounded-lg text-amber-100/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#faf8f5] custom-scrollbar"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div className="relative mb-3">
                  <HtsAssistantAvatar className="w-16 h-16 drop-shadow-md" />
                  <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-[#faf8f5]" />
                  </span>
                </div>
                <p className="text-sm font-black text-slate-900">HTS Assistant</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  সফটওয়্যারের যেকোনো কাজ বা নিয়ম বুঝতে না পারলে নিচে লিখে প্রশ্ন করুন।
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-1.5 max-w-[88%]',
                    msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                  )}
                >
                  <div
                    className={cn(
                      'px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line shadow-2xs',
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-[#8c6b1c] to-[#b88e2d] text-white rounded-br-sm font-semibold'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm font-medium'
                    )}
                  >
                    {msg.content}
                  </div>

                  {msg.role === 'assistant' && msg.suggestedRoute && (
                    <Link
                      href={msg.suggestedRoute.href}
                      onClick={() => setIsOpen(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#8c6b1c] border border-amber-200 text-[11px] font-bold transition-colors"
                    >
                      <span>{msg.suggestedRoute.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              ))
            )}

            {isLoading && (
              <div className="mr-auto flex items-center gap-2 px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-slate-200/80 text-xs text-slate-500 font-semibold shadow-2xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#b88e2d]" />
                <span>উত্তর তৈরি হচ্ছে...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSend}
            className="p-2.5 bg-white border-t border-[#e8dfd0] flex items-center gap-2 flex-shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="HTS Assistant-কে প্রশ্ন করুন..."
              className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-[#faf8f5] border border-[#e2d7c5] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#b88e2d]/30 focus:border-[#b88e2d]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8c6b1c] to-[#b88e2d] text-white flex items-center justify-center shadow-sm disabled:opacity-40 active:scale-95 transition-all flex-shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button with Always-On Green Online Dot */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="HTS Assistant খুলুন"
        title="HTS Assistant (অনলাইন)"
        className="fixed bottom-20 right-3.5 md:bottom-6 md:right-6 z-50 w-13 h-13 md:w-14 md:h-14 rounded-full shadow-xl flex items-center justify-center text-white transition-all active:scale-95 hover:scale-105 cursor-pointer bg-white border-2 border-amber-300/80 p-0.5"
      >
        {isOpen ? (
          <div className="w-full h-full rounded-full bg-gradient-to-br from-[#0f293a] to-[#594414] flex items-center justify-center">
            <X className="w-5 h-5 text-white" />
          </div>
        ) : (
          <HtsAssistantAvatar className="w-full h-full" />
        )}

        {/* Always-on Green Online Indicator */}
        <span className="absolute top-0 right-0 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-white shadow-xs" />
        </span>
      </button>
    </div>
  );
}
