'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Headphones,
  ArrowLeft,
  Globe,
  Phone,
  MessageCircle,
  ExternalLink,
  ChevronDown,
  Send,
  ShieldCheck,
  Clock,
  HelpCircle,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '@/lib/languageContext';
import { useAuth } from '@/lib/authContext';

const SUPPORT_PHONE = '01349345353';
const SUPPORT_WA = '8801349345353';
const SUPPORT_WEBSITE = 'https://www.hasanahtech.vercel.app';

export default function SupportPage() {
  const router = useRouter();
  const { lang, setLang } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const isEn = lang === 'en';

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [name, setName] = useState(user?.full_name || user?.username || '');
  const [shopName, setShopName] = useState(user?.shop?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');

  const categories = isEn
    ? [
        { value: 'general', label: 'General Help / Training' },
        { value: 'login', label: 'Login / Password / OTP Issue' },
        { value: 'erp', label: 'Invoice, Stock & Accounts' },
        { value: 'subscription', label: 'Subscription & Renewal' },
        { value: 'bug', label: 'Report a Bug / Error' },
        { value: 'deletion', label: 'Account / Data Deletion Request' },
      ]
    : [
        { value: 'general', label: 'সাধারণ সহায়তা / ট্রেনিং' },
        { value: 'login', label: 'লগইন / পাসওয়ার্ড / OTP সমস্যা' },
        { value: 'erp', label: 'ইনভয়েস, স্টক ও হিসাব সংক্রান্ত' },
        { value: 'subscription', label: 'সাবস্ক্রিপশন ও নবায়ন' },
        { value: 'bug', label: 'বাগ বা টেকনিক্যাল ত্রুটি রিপোর্ট' },
        { value: 'deletion', label: 'অ্যাকাউন্ট / ডেটা ডিলিট অনুরোধ' },
      ];

  const faqs = isEn
    ? [
        {
          q: 'How do I reset my forgotten password?',
          a: 'On the Login screen, tap "Forgot Password?", enter your registered email address, verify the 6-digit OTP sent to your email, and set a new password immediately.',
        },
        {
          q: 'How can I install HTS GHOR on my Android or iPhone?',
          a: 'Open HTS GHOR in Chrome (Android) or Safari (iPhone) and tap the "Install App" option at the bottom of the login page, or choose "Add to Home Screen" from your browser menu.',
        },
        {
          q: 'How do I add Staff, Manager, Customer, or Engineer accounts?',
          a: 'Shop Admins can go to Settings → User Access to create Manager or Staff accounts with Role-Based Access Control. Customer and Engineer portal logins can be managed from their respective party profiles.',
        },
        {
          q: 'How do I renew or upgrade my shop subscription?',
          a: 'Open the Subscription page from the sidebar menu to view your current plan, expiry date, and payment history, or contact Hasanah Tech Solution support for assistance.',
        },
        {
          q: 'How can I request account or data deletion?',
          a: 'Submit a request using the Support Form below (select "Account / Data Deletion Request") or call/WhatsApp 01349345353. Verified requests are completed within 30 days.',
        },
      ]
    : [
        {
          q: 'পাসওয়ার্ড ভুলে গেলে কীভাবে রিসেট করব?',
          a: 'লগইন পেজে "পাসওয়ার্ড ভুলে গেছেন?" বাটনে ক্লিক করে আপনার রেজিস্টার্ড ইমেইল দিন। ইমেইলে আসা ৬ সংখ্যার OTP যাচাই করেই সাথে সাথে নতুন পাসওয়ার্ড সেট করতে পারবেন।',
        },
        {
          q: 'মোবাইলে অ্যাপ হিসেবে HTS GHOR কীভাবে ইনস্টল করব?',
          a: 'Android-এ Chrome বা iPhone-এ Safari ব্রাউজারে ওয়েবসাইট খুলে লগইন পেজের নিচে থাকা "অ্যাপ ইনস্টল করুন" বাটনে ক্লিক করুন, অথবা ব্রাউজার মেনু থেকে "Add to Home Screen" নির্বাচন করুন।',
        },
        {
          q: 'স্টাফ, ম্যানেজার বা কাস্টমার/ইঞ্জিনিয়ার অ্যাকাউন্ট কীভাবে যুক্ত করব?',
          a: 'দোকানের অ্যাডমিন Settings → ইউজার অ্যাক্সেস সেকশন থেকে আলাদা রোলসহ ম্যানেজার ও স্টাফ অ্যাকাউন্ট তৈরি করতে পারবেন। কাস্টমার ও ইঞ্জিনিয়ার পোর্টাল অ্যাক্সেস তাদের প্রোফাইল থেকেই ম্যানেজ করা যায়।',
        },
        {
          q: 'দোকানের সাবস্ক্রিপশন কীভাবে নবায়ন বা আপগ্রেড করব?',
          a: 'মেনু থেকে সাবস্ক্রিপশন পেজে গিয়ে বর্তমান প্ল্যান, মেয়াদ ও পেমেন্ট হিস্ট্রি দেখতে পারবেন। যেকোনো সহায়তার জন্য Hasanah Tech Solution-এর হটলাইনে যোগাযোগ করুন।',
        },
        {
          q: 'আমার অ্যাকাউন্ট বা ডেটা স্থায়ীভাবে ডিলিট করতে চাইলে কী করব?',
          a: 'নিচের সাপোর্ট ফর্মে "অ্যাকাউন্ট / ডেটা ডিলিট অনুরোধ" সিলেক্ট করে মেসেজ পাঠান অথবা ০১৩৪৯৩৪৫৩৫৩ নম্বরে কল/হোয়াটসঅ্যাপ করুন। যাচাইকৃত অনুরোধ ৩০ দিনের মধ্যে সম্পন্ন করা হয়।',
        },
      ];

  const handleWhatsAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedCat = categories.find((c) => c.value === category)?.label || category;
    const lines = [
      'HTS GHOR ERP — Support Request',
      `Topic: ${selectedCat}`,
      name.trim() ? `Name: ${name.trim()}` : '',
      shopName.trim() ? `Shop: ${shopName.trim()}` : '',
      phone.trim() ? `Phone: ${phone.trim()}` : '',
      `Details: ${message.trim()}`,
    ].filter(Boolean);

    const url = `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className={`min-h-screen bg-[#faf8f5] text-[#2e2316] ${isEn ? 'font-sans' : 'font-bengali'}`}>
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#e8dfd0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.history.length > 1) {
                  router.back();
                } else {
                  router.push(isAuthenticated ? '/' : '/login');
                }
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#e5d5b3] bg-[#faf8f5] hover:bg-amber-50 text-[#6b583e] transition-colors cursor-pointer shrink-0"
              aria-label={isEn ? 'Go back' : 'ফিরে যান'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 rounded-lg bg-white border border-amber-200/80 p-1 flex items-center justify-center shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.webp" alt="HTS GHOR" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#0f293a] truncate leading-tight">HTS GHOR</p>
              <p className="text-[11px] font-semibold text-[#8c6b1c] truncate leading-tight">
                {isEn ? 'Help & Support' : 'সাপোর্ট ও হেল্প'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang(isEn ? 'bn' : 'en')}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-amber-50/80 hover:bg-amber-100/80 border border-[#e5d5b3] text-xs font-bold text-[#7c5c12] transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isEn ? 'বাংলা' : 'English'}</span>
            </button>
            <Link
              href={isAuthenticated ? '/' : '/login'}
              className="hidden sm:inline-flex items-center h-9 px-3.5 rounded-xl bg-[#0f293a] hover:bg-[#1a3c54] text-white text-xs font-bold transition-colors"
            >
              {isAuthenticated
                ? isEn
                  ? 'Dashboard'
                  : 'ড্যাশবোর্ড'
                : isEn
                  ? 'Sign In'
                  : 'লগইন করুন'}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5 sm:space-y-6">
        {/* Hero Card */}
        <section className="rounded-2xl bg-gradient-to-br from-[#0f293a] via-[#15354a] to-[#1e4359] text-white p-5 sm:p-8 shadow-sm border border-[#1e4359]">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#b88e2d]/20 border border-[#d4af37]/40 flex items-center justify-center shrink-0">
              <Headphones className="w-6 h-6 text-[#f5c33b]" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#f5c33b] text-[11px] font-bold">
                <span>Hasanah Tech Solution</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight">
                {isEn ? 'Help & Support Center' : 'সাপোর্ট ও হেল্প সেন্টার'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {isEn
                  ? 'Need help with HTS GHOR ERP, billing, staff setup, or your account? Reach our support team directly via phone or WhatsApp.'
                  : 'HTS GHOR ইআরপি ব্যবহার, বিলিং, স্টাফ সেটআপ বা অ্যাকাউন্ট সংক্রান্ত যেকোনো সহায়তার জন্য সরাসরি আমাদের সাপোর্ট টিমের সাথে যোগাযোগ করুন।'}
              </p>
              <div className="flex items-center gap-2 pt-1 text-[11px] sm:text-xs font-semibold text-amber-200/90">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn
                    ? 'Support Hours: Saturday – Thursday, 9:00 AM – 10:00 PM (BST)'
                    : 'সাপোর্ট সময়: শনিবার – বৃহস্পতিবার, সকাল ৯:০০ – রাত ১০:০০'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Direct Contact Channels */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <a
            href={`tel:${SUPPORT_PHONE}`}
            className="rounded-2xl bg-white border border-[#ebe2d3] border-l-4 border-l-emerald-600 p-4 shadow-xs hover:border-[#b88e2d] transition-colors flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Call Hotline' : 'হটলাইন কল'}
              </p>
              <p className="text-sm font-extrabold text-[#0f293a]">{SUPPORT_PHONE}</p>
              <p className="text-[11px] font-semibold text-emerald-700">
                {isEn ? 'Tap to call now' : 'এখনই কল করুন'}
              </p>
            </div>
          </a>

          <a
            href={`https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(
              isEn
                ? 'Assalamu Alaikum, I need support for HTS GHOR ERP.'
                : 'আসসালামু আলাইকুম, HTS GHOR ইআরপি নিয়ে আমার কিছু সহায়তা প্রয়োজন।'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl bg-white border border-[#ebe2d3] border-l-4 border-l-green-600 p-4 shadow-xs hover:border-[#b88e2d] transition-colors flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-xl bg-green-50 border border-green-200/70 text-green-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">WhatsApp</p>
              <p className="text-sm font-extrabold text-[#0f293a]">{SUPPORT_PHONE}</p>
              <p className="text-[11px] font-semibold text-green-700">
                {isEn ? 'Fast chat support' : 'দ্রুত চ্যাট সাপোর্ট'}
              </p>
            </div>
          </a>

          <a
            href={SUPPORT_WEBSITE}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl bg-white border border-[#ebe2d3] border-l-4 border-l-[#b88e2d] p-4 shadow-xs hover:border-[#b88e2d] transition-colors flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200/70 text-[#9a741c] flex items-center justify-center shrink-0">
              <ExternalLink className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Official Website' : 'অফিশিয়াল ওয়েবসাইট'}
              </p>
              <p className="text-sm font-extrabold text-[#0f293a] truncate">
                hasanahtech.vercel.app
              </p>
              <p className="text-[11px] font-semibold text-[#8c6b1c]">
                {isEn ? 'Visit developer site' : 'ওয়েবসাইট ভিজিট করুন'}
              </p>
            </div>
          </a>
        </section>

        {/* Quick Support Message Form */}
        <section className="rounded-2xl bg-white border border-[#ebe2d3] p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-[#9a741c] shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f293a]">
                {isEn ? 'Send a Support Request' : 'সাপোর্ট মেসেজ পাঠান'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Fill in the details below to open a pre-filled WhatsApp support ticket.'
                  : 'নিচের তথ্য পূরণ করে পাঠালে সরাসরি আমাদের WhatsApp সাপোর্টে মেসেজ চলে যাবে।'}
              </p>
            </div>
          </div>

          <form onSubmit={handleWhatsAppSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {isEn ? 'Your Name' : 'আপনার নাম'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? 'e.g. Rahim Uddin' : 'যেমন: রহিম উদ্দিন'}
                  className="w-full h-10 px-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c2] text-sm text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {isEn ? 'Shop / Business Name' : 'দোকান / প্রতিষ্ঠানের নাম'}
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={isEn ? 'e.g. Bismillah Traders' : 'যেমন: বিসমিল্লাহ ট্রেডার্স'}
                  className="w-full h-10 px-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c2] text-sm text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {isEn ? 'Phone Number' : 'মোবাইল নম্বর'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-10 px-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c2] text-sm text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {isEn ? 'Topic' : 'সমস্যার ধরন'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c2] text-sm text-[#0f293a] focus:outline-none focus:border-[#b88e2d]"
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">
                {isEn ? 'Describe Your Issue' : 'বিস্তারিত লিখুন'}
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isEn
                    ? 'Briefly describe how we can help you...'
                    : 'আপনার সমস্যা বা প্রশ্নটি সংক্ষেপে লিখুন...'
                }
                className="w-full p-3 rounded-xl bg-[#faf8f5] border border-[#e2d7c2] text-sm text-[#0f293a] focus:outline-none focus:border-[#b88e2d] resize-y"
                required
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {isEn
                    ? 'Usually replies within 15–30 minutes during support hours.'
                    : 'সাপোর্ট সময়ে সাধারণত ১৫–৩০ মিনিটের মধ্যে উত্তর দেওয়া হয়।'}
                </span>
              </p>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white text-sm font-bold shadow-xs transition-all cursor-pointer shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{isEn ? 'Send via WhatsApp' : 'WhatsApp-এ পাঠান'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* FAQ Section */}
        <section className="rounded-2xl bg-white border border-[#ebe2d3] p-4 sm:p-6 shadow-xs space-y-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-[#9a741c] shrink-0">
              <HelpCircle className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f293a]">
              {isEn ? 'Frequently Asked Questions' : 'সাধারণ জিজ্ঞাসা (FAQ)'}
            </h2>
          </div>

          <div className="space-y-2.5">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[#ebe2d3] bg-[#faf8f5]/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-50/50 transition-colors"
                  >
                    <span className="text-sm font-bold text-[#0f293a] leading-snug">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#8c6b1c] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-0.5 text-sm text-[#4a3b28] leading-relaxed border-t border-[#ebe2d3]/70 bg-white">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Legal & Quick Links Footer */}
        <footer className="pt-2 pb-6 flex flex-col items-center gap-2.5 text-center text-xs font-semibold text-slate-500">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/privacy-policy"
              className="inline-flex items-center gap-1.5 text-[#8c6b1c] hover:underline"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isEn ? 'Privacy Policy' : 'প্রাইভেসি পলিসি'}</span>
            </Link>
            <span className="text-slate-300">•</span>
            <Link
              href={isAuthenticated ? '/' : '/login'}
              className="text-[#0f293a] hover:underline"
            >
              {isAuthenticated
                ? isEn
                  ? 'Back to Dashboard'
                  : 'ড্যাশবোর্ডে ফিরে যান'
                : isEn
                  ? 'Back to Login'
                  : 'লগইন পেজে ফিরে যান'}
            </Link>
          </div>
          <p>
            © {isEn ? '2026' : '২০২৬'} HTS GHOR — Hasanah Tech Solution.{' '}
            {isEn ? 'All rights reserved.' : 'সর্বস্বত্ব সংরক্ষিত।'}
          </p>
        </footer>
      </main>
    </div>
  );
}
