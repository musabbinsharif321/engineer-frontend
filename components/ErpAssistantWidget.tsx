'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/languageContext';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedRoute?: { label: string; href: string } | null;
  liveDataUsed?: boolean;
}

function HtsAssistantAvatar({
  className = 'w-7 h-7',
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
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
      {animated ? (
        <motion.circle
          cx="32"
          cy="7"
          r="3"
          fill="#34D399"
          animate={{ scale: [1, 1.3, 1], opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '32px 7px' }}
        />
      ) : (
        <circle cx="32" cy="7" r="3" fill="#34D399" />
      )}
      {/* Headset band & earpieces */}
      <path d="M13 33C13 22.5 21.5 14 32 14C42.5 14 51 22.5 51 33" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="29" width="6" height="12" rx="3" fill="#F59E0B" />
      <rect x="49" y="29" width="6" height="12" rx="3" fill="#F59E0B" />
      {/* Assistant Head */}
      <rect x="16" y="18" width="32" height="28" rx="11" fill="#FFFFFF" />
      {/* Screen / Visor */}
      <rect x="20" y="24" width="24" height="13" rx="6" fill="#0F172A" />
      {/* Friendly Eyes */}
      {animated ? (
        <>
          <motion.circle
            cx="27"
            cy="30.5"
            r="2.4"
            fill="#38BDF8"
            animate={{ scaleY: [1, 1, 0.12, 1] }}
            transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.92, 0.96, 1], ease: 'easeInOut' }}
            style={{ transformOrigin: '27px 30.5px' }}
          />
          <motion.circle
            cx="37"
            cy="30.5"
            r="2.4"
            fill="#38BDF8"
            animate={{ scaleY: [1, 1, 0.12, 1] }}
            transition={{ duration: 3.6, repeat: Infinity, times: [0, 0.92, 0.96, 1], ease: 'easeInOut' }}
            style={{ transformOrigin: '37px 30.5px' }}
          />
        </>
      ) : (
        <>
          <circle cx="27" cy="30.5" r="2.4" fill="#38BDF8" />
          <circle cx="37" cy="30.5" r="2.4" fill="#38BDF8" />
        </>
      )}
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
  const { lang, t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const quickPrompts = [
    t('assistant.quickPrompt1'),
    t('assistant.quickPrompt2'),
    t('assistant.quickPrompt3'),
    t('assistant.quickPrompt4'),
  ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 180);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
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
      const token =
        typeof window !== 'undefined' ? sessionStorage.getItem('dokan_auth_token') : null;
      const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token && /^[a-f0-9]{30,}$/i.test(token.trim())) {
        reqHeaders['Authorization'] = `Token ${token.trim()}`;
      }

      const res = await fetch('/api/erp-assistant', {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          message: trimmed,
          lang,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      const replyText =
        data?.reply ||
        data?.error ||
        t('assistant.noReplyFallback');

      const assistantMsg: ChatMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        content: replyText,
        suggestedRoute: data?.suggestedRoute || null,
        liveDataUsed: Boolean(data?.liveDataUsed),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: 'assistant',
          content: t('assistant.connectionError'),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="print:hidden font-bengali">
      {/* Floating Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="erp-chat-panel"
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 md:bottom-24 md:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[400px] h-[min(74dvh,540px)] bg-white/95 backdrop-blur-xl border border-[#e2d7c5] rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,41,58,0.28)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="relative px-4 py-3.5 bg-gradient-to-r from-[#0f293a] via-[#1c3b4d] to-[#594414] text-white flex items-center justify-between gap-2 flex-shrink-0 overflow-hidden">
              {/* Subtle ambient header shimmer */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-y-10 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent skew-x-12"
                animate={{ x: ['0%', '420%'] }}
                transition={{ duration: 5.5, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
              />

              <div className="relative flex items-center gap-2.5 min-w-0">
                <motion.div
                  whileHover={{ rotate: [0, -6, 6, 0] }}
                  transition={{ duration: 0.45 }}
                  className="relative flex-shrink-0"
                >
                  <HtsAssistantAvatar className="w-10 h-10 drop-shadow-sm" animated />
                  <span className="absolute bottom-0 right-0 flex h-3 w-3" title={t('assistant.onlineTitle')}>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-[#0f293a]" />
                  </span>
                </motion.div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs sm:text-sm font-black leading-tight truncate tracking-wide">
                      HTS Assistant
                    </h3>
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-[9px] font-bold text-amber-200">
                      <Sparkles className="w-2.5 h-2.5" />
                      AI
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-300 font-bold flex items-center gap-1.5 mt-0.5 truncate">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {t('assistant.onlineSubtitle')}
                  </p>
                </div>
              </div>

              <div className="relative flex items-center gap-1 flex-shrink-0">
                <AnimatePresence>
                  {messages.length > 0 && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => setMessages([])}
                      title={t('assistant.clearChatTitle')}
                      className="p-1.5 rounded-xl text-amber-100/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </motion.button>
                  )}
                </AnimatePresence>
                <motion.button
                  whileHover={{ scale: 1.08, rotate: 90 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title={t('assistant.closeTitle')}
                  className="p-1.5 rounded-xl text-amber-100/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            {/* Messages Area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-gradient-to-b from-[#faf8f5] to-[#f4efe6]/70 custom-scrollbar"
            >
              {messages.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className="h-full flex flex-col items-center justify-center text-center px-3 py-2"
                >
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative mb-3"
                  >
                    <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-xl scale-110" />
                    <HtsAssistantAvatar className="relative w-16 h-16 drop-shadow-md" animated />
                    <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-[#faf8f5]" />
                    </span>
                  </motion.div>

                  <p className="text-sm font-black text-slate-900">HTS Assistant</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed max-w-[270px]">
                    {t('assistant.welcomeDesc')}
                  </p>

                  {/* Quick Prompt Chips */}
                  <div className="mt-4 w-full flex flex-wrap items-center justify-center gap-1.5">
                    {quickPrompts.map((prompt, idx) => (
                      <motion.button
                        key={prompt}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 + idx * 0.06, duration: 0.25 }}
                        whileHover={{ scale: 1.03, y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => void sendMessage(prompt)}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50/90 text-[#594414] border border-[#e2d7c5] hover:border-[#b88e2d]/60 text-[11px] font-semibold shadow-2xs transition-colors cursor-pointer text-left"
                      >
                        {prompt}
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 12, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                      className={cn(
                        'flex flex-col gap-1.5 max-w-[88%]',
                        msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                      )}
                    >
                      <div
                        className={cn(
                          'px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line shadow-xs',
                          msg.role === 'user'
                            ? 'bg-gradient-to-br from-[#8c6b1c] via-[#a37d24] to-[#b88e2d] text-white rounded-br-sm font-semibold shadow-amber-900/10'
                            : 'bg-white text-slate-800 border border-[#e6dccb] rounded-bl-sm font-medium'
                        )}
                      >
                        {msg.content}
                      </div>

                      {msg.role === 'assistant' && msg.suggestedRoute && (
                        <motion.div
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.12 }}
                          whileHover={{ x: 2 }}
                        >
                          <Link
                            href={msg.suggestedRoute.href}
                            onClick={() => setIsOpen(false)}
                            className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#8c6b1c] border border-amber-200/90 text-[11px] font-bold transition-colors shadow-2xs"
                          >
                            <span>{msg.suggestedRoute.label}</span>
                            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </motion.div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {/* Animated 3-dot Typing Indicator */}
              <AnimatePresence>
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    aria-label={t('assistant.typingAria')}
                    className="mr-auto flex items-center gap-2"
                  >
                    <HtsAssistantAvatar className="w-6 h-6 flex-shrink-0 drop-shadow-2xs" animated />
                    <div className="flex items-center gap-1.5 px-4 py-3 rounded-2xl rounded-bl-sm bg-white border border-[#e6dccb] shadow-xs">
                      {[0, 1, 2].map((dot) => (
                        <motion.span
                          key={dot}
                          className="w-2 h-2 rounded-full bg-gradient-to-tr from-[#8c6b1c] to-[#d4af37]"
                          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4], scale: [0.9, 1.1, 0.9] }}
                          transition={{
                            duration: 0.8,
                            repeat: Infinity,
                            delay: dot * 0.15,
                            ease: 'easeInOut',
                          }}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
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
                placeholder={t('assistant.inputPlaceholder')}
                className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-[#faf8f5] border border-[#e2d7c5] rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#b88e2d]/30 focus:border-[#b88e2d] transition-all"
              />
              <motion.button
                type="submit"
                disabled={!input.trim() || isLoading}
                aria-label={t('assistant.sendAria')}
                whileHover={input.trim() && !isLoading ? { scale: 1.06 } : undefined}
                whileTap={input.trim() && !isLoading ? { scale: 0.92 } : undefined}
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8c6b1c] to-[#b88e2d] text-white flex items-center justify-center shadow-sm disabled:opacity-40 transition-opacity flex-shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button with Ambient Glow & Online Dot */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={t('assistant.openAria')}
        title={t('assistant.toggleTitle')}
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        className={cn(
          "fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3.5 md:bottom-6 md:right-6 z-50 w-13 h-13 md:w-14 md:h-14 rounded-full shadow-[0_10px_28px_-4px_rgba(15,41,58,0.4)] flex items-center justify-center text-white cursor-pointer bg-white border-2 border-amber-300/90 p-0.5",
          isOpen && "hidden md:flex"
        )}
      >
        {/* Subtle breathing halo when closed */}
        {!isOpen && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-[#0f4c5c]/30 via-amber-400/35 to-emerald-400/25 blur-sm"
            animate={{ scale: [1, 1.12, 1], opacity: [0.45, 0.8, 0.45] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        <AnimatePresence mode="wait" initial={false}>
          {isOpen ? (
            <motion.div
              key="close-icon"
              initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
              transition={{ duration: 0.18 }}
              className="relative w-full h-full rounded-full bg-gradient-to-br from-[#0f293a] to-[#594414] flex items-center justify-center"
            >
              <X className="w-5 h-5 text-white" />
            </motion.div>
          ) : (
            <motion.div
              key="avatar-icon"
              initial={{ opacity: 0, rotate: 20, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -20, scale: 0.7 }}
              transition={{ duration: 0.2 }}
              className="relative w-full h-full"
            >
              <HtsAssistantAvatar className="w-full h-full" animated />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Always-on Green Online Indicator */}
        <span className="absolute top-0 right-0 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-white shadow-xs" />
        </span>
      </motion.button>
    </div>
  );
}
