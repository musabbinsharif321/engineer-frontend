'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  ArrowLeft,
  Globe,
  Database,
  Lock,
  Share2,
  Trash2,
  UserCheck,
  Phone,
  ExternalLink,
  FileText,
  Users,
  Bell,
} from 'lucide-react';
import { useLanguage } from '@/lib/languageContext';
import { useAuth } from '@/lib/authContext';

const LAST_UPDATED = {
  en: 'December 29, 2026',
  bn: '২৯ ডিসেম্বর ২০২৬',
};

export default function PrivacyPolicyPage() {
  const router = useRouter();
  const { lang, setLang } = useLanguage();
  const { isAuthenticated } = useAuth();
  const isEn = lang === 'en';

  const sections = isEn
    ? [
        {
          id: 'overview',
          icon: FileText,
          title: '1. Overview & Scope',
          body: [
            'HTS GHOR ("we", "our", or "us"), developed and operated by Hasanah Tech Solution, is a cloud-based Business ERP & Shop Management platform designed for retail, wholesale, rod, cement, and general trading businesses.',
            'This Privacy Policy explains how we collect, use, store, protect, and delete information when you use the HTS GHOR web application, Progressive Web App (PWA), or Android mobile application.',
          ],
        },
        {
          id: 'collection',
          icon: Database,
          title: '2. Information We Collect',
          bullets: [
            'Account & Profile Information: Business/shop name, owner or staff name, phone number, email address, assigned user role (Admin, Manager, Staff, Customer, Engineer), and encrypted authentication credentials.',
            'Business & ERP Records: Sales invoices, purchase records, product catalog and inventory stock, customer/supplier/engineer ledgers, payment vouchers, expenses, loading/shipping charges, and files you explicitly import (such as Excel/CSV sheets or shop logos).',
            'Authentication & Device Security Data: One-Time Passwords (OTP) for account verification or password recovery, session tokens, optional device-local WebAuthn/biometric passkey identifiers (biometric data itself never leaves your device), and basic technical logs for security.',
            'Subscription & Billing Metadata: Active plan tier, billing cycle, and renewal status synced with Hasanah Pay. Payment card or mobile banking PINs/credentials are handled directly by the external payment gateway and are never stored on HTS GHOR servers.',
          ],
        },
        {
          id: 'usage',
          icon: UserCheck,
          title: '3. How We Use Your Information',
          bullets: [
            'To provide, operate, and maintain core ERP features including invoicing, stock management, accounting ledgers, printable memos, and Customer/Engineer portals.',
            'To verify user identity, enforce Role-Based Access Control (RBAC), isolate multi-tenant shop data, and protect accounts against unauthorized access.',
            'To send transactional emails or OTP verification codes for registration, password resets, and important service notices.',
            'To process optional user-initiated queries in the in-app AI Assistant for summarizing your own business records.',
            'To provide technical support, resolve bugs, and improve application performance and reliability.',
          ],
        },
        {
          id: 'security',
          icon: Lock,
          title: '4. Data Storage, Security & Isolation',
          body: [
            'All data transmitted between your device and HTS GHOR servers is encrypted using HTTPS/TLS. Passwords are stored using industry-standard cryptographic hashing and are never stored in plain text.',
            'Each registered business operates inside an isolated multi-tenant workspace so one shop cannot view or modify another shop’s records. Active sessions automatically expire after 30 minutes of inactivity to protect shared shop devices.',
          ],
        },
        {
          id: 'sharing',
          icon: Share2,
          title: '5. Data Sharing & Third-Party Services',
          body: [
            'We do not sell, rent, or trade your personal information or business data to advertisers or third-party data brokers.',
          ],
          bullets: [
            'Infrastructure & Cloud Providers: Secure hosting, database, and backup providers used strictly to operate HTS GHOR.',
            'Subscription & Email Services: Hasanah Pay / Firebase for subscription status synchronization and transactional email providers for OTP delivery.',
            'Legal Compliance: We may disclose information only when required by applicable law, court order, or valid legal process.',
          ],
        },
        {
          id: 'retention',
          icon: Trash2,
          title: '6. Data Retention & Account Deletion',
          body: [
            'We retain your business and account records for as long as your account remains active or as needed to provide the service. You may export your reports, ledgers, and stock sheets at any time.',
            'To request permanent deletion of your user account or shop data, contact Hasanah Tech Solution support at 01349345353 or via your shop administrator. Verified deletion requests are processed within 30 days, except where limited records must be retained to comply with legal or tax obligations.',
          ],
        },
        {
          id: 'children',
          icon: Users,
          title: '7. Children’s Privacy',
          body: [
            'HTS GHOR is a commercial business management platform intended for adults (18 years and older) and authorized business personnel. We do not knowingly collect personal information from children under 13 years of age.',
          ],
        },
        {
          id: 'updates',
          icon: Bell,
          title: '8. Changes to This Privacy Policy',
          body: [
            'We may update this Privacy Policy periodically to reflect improvements to our platform or regulatory requirements. Any changes will be posted on this page with an updated "Last Updated" date.',
          ],
        },
      ]
    : [
        {
          id: 'overview',
          icon: FileText,
          title: '১. পরিচিতি ও প্রযোজ্যতা',
          body: [
            'HTS GHOR ("আমরা" বা "আমাদের"), যা Hasanah Tech Solution দ্বারা তৈরি ও পরিচালিত, একটি ক্লাউড-ভিত্তিক বিজনেস ইআরপি (ERP) ও দোকান ব্যবস্থাপনা সফটওয়্যার। এটি রড, সিমেন্ট, পাইকারি ও খুচরা ব্যবসার ক্রয়-বিক্রয়, স্টক ও হিসাব পরিচালনার জন্য তৈরি।',
            'এই প্রাইভেসি পলিসিতে ব্যাখ্যা করা হয়েছে যে আপনি যখন HTS GHOR ওয়েব অ্যাপ, PWA অথবা Android মোবাইল অ্যাপ ব্যবহার করেন, তখন আমরা কীভাবে আপনার তথ্য সংগ্রহ, ব্যবহার, সংরক্ষণ ও সুরক্ষিত রাখি।',
          ],
        },
        {
          id: 'collection',
          icon: Database,
          title: '২. আমরা যেসব তথ্য সংগ্রহ করি',
          bullets: [
            'অ্যাকাউন্ট ও প্রোফাইল তথ্য: দোকান বা ব্যবসার নাম, মালিক বা কর্মীর নাম, মোবাইল নম্বর, ইমেইল ঠিকানা, ইউজার রোল (Admin, Manager, Staff, Customer, Engineer) এবং এনক্রিপ্টেড লগইন তথ্য।',
            'ব্যবসায়িক ও ইআরপি ডেটা: বিক্রয় ইনভয়েস, ক্রয় হিসাব, পণ্যের স্টক ও ইনভেন্টরি, কাস্টমার/সাপ্লায়ার/ইঞ্জিনিয়ার লেজার, পেমেন্ট ভাউচার, খরচ, লোডিং ও গাড়ি ভাড়া এবং আপনার আপলোড করা ফাইল (যেমন Excel/CSV ফাইল বা দোকানের লোগো)।',
            'নিরাপত্তা ও ডিভাইস তথ্য: অ্যাকাউন্ট ভেরিফিকেশন বা পাসওয়ার্ড রিসেটের জন্য OTP, সেশন টোকেন, ঐচ্ছিক ডিভাইস-লোকাল বায়োমেট্রিক/ফিঙ্গারপ্রিন্ট ক্রেডেনশিয়াল আইডি (আপনার ফিঙ্গারপ্রিন্টের ডেটা কখনোই আপনার ডিভাইসের বাইরে যায় না) এবং নিরাপত্তার জন্য মৌলিক টেকনিক্যাল লগ।',
            'সাবস্ক্রিপশন ও বিলিং তথ্য: সাবস্ক্রিপশন প্ল্যান, মেয়াদ ও নবায়নের স্ট্যাটাস (Hasanah Pay-এর সাথে সিঙ্ক করা)। আপনার কার্ড বা মোবাইল ব্যাংকিংয়ের পিন/গোপন তথ্য সরাসরি পেমেন্ট গেটওয়ে দ্বারা প্রসেস হয়; HTS GHOR সার্ভারে সংরক্ষণ করা হয় না।',
          ],
        },
        {
          id: 'usage',
          icon: UserCheck,
          title: '৩. আপনার তথ্য কীভাবে ব্যবহৃত হয়',
          bullets: [
            'ইনভয়েস তৈরি, স্টক ব্যবস্থাপনা, বাকি খাতা, ক্যাশ খাতা, প্রিন্টেবল মেমো এবং কাস্টমার/ইঞ্জিনিয়ার পোর্টালসহ ইআরপি-এর মূল সেবা পরিচালনা করতে।',
            'ব্যবহারকারীর পরিচয় যাচাই, রোল-ভিত্তিক অ্যাক্সেস কন্ট্রোল (RBAC), প্রতিটি দোকানের ডেটা আলাদা রাখা এবং অননুমোদিত প্রবেশ রোধ করতে।',
            'নতুন দোকান রেজিস্ট্রেশন, পাসওয়ার্ড রিসেট এবং জরুরি নোটিফিকেশনের জন্য OTP ও ইমেইল পাঠাতে।',
            'আপনার অনুরোধে ইন-অ্যাপ AI অ্যাসিস্ট্যান্টের মাধ্যমে আপনার নিজস্ব ব্যবসার হিসাব সংক্ষেপে দেখাতে।',
            'টেকনিক্যাল সাপোর্ট দিতে, ত্রুটি সমাধান করতে এবং সফটওয়্যারের মান উন্নত করতে।',
          ],
        },
        {
          id: 'security',
          icon: Lock,
          title: '৪. ডেটা সংরক্ষণ, নিরাপত্তা ও সুরক্ষা',
          body: [
            'আপনার ডিভাইস এবং HTS GHOR সার্ভারের মধ্যে আদান-প্রদান হওয়া সকল তথ্য HTTPS/TLS এনক্রিপশনের মাধ্যমে সুরক্ষিত থাকে। পাসওয়ার্ডগুলো আধুনিক ক্রিপ্টোগ্রাফিক হ্যাশিং পদ্ধতিতে সংরক্ষিত হয়।',
            'প্রতিটি নিবন্ধিত দোকানের ডেটা সম্পূর্ণ আলাদা (Multi-Tenant Isolation) রাখা হয়, ফলে এক দোকানের তথ্য অন্য কেউ দেখতে পারে না। দোকানের শেয়ার্ড ডিভাইস সুরক্ষিত রাখতে ৩০ মিনিট নিষ্ক্রিয় থাকলে সেশন স্বয়ংক্রিয়ভাবে লগআউট হয়ে যায়।',
          ],
        },
        {
          id: 'sharing',
          icon: Share2,
          title: '৫. ডেটা শেয়ারিং ও থার্ড-পার্টি সেবা',
          body: [
            'আমরা কখনোই আপনার ব্যক্তিগত বা ব্যবসার তথ্য কোনো বিজ্ঞাপনদাতা বা তৃতীয় পক্ষের কাছে বিক্রি বা ভাড়া দিই না।',
          ],
          bullets: [
            'ক্লাউড ও হোস্টিং প্রোভাইডার: সফটওয়্যার চালু রাখা ও নিরাপদ ব্যাকআপের জন্য নির্ভরযোগ্য ক্লাউড সার্ভার ও ডেটাবেস সেবা।',
            'সাবস্ক্রিপশন ও ইমেইল সেবা: সাবস্ক্রিপশন স্ট্যাটাস সিঙ্কের জন্য Hasanah Pay / Firebase এবং OTP পাঠানোর জন্য ইমেইল প্রোভাইডার।',
            'আইনি বাধ্যবাধকতা: কেবল প্রযোজ্য আইন বা আদালতের বৈধ নির্দেশ থাকলে প্রয়োজনীয় তথ্য সরবরাহ করা হতে পারে।',
          ],
        },
        {
          id: 'retention',
          icon: Trash2,
          title: '৬. ডেটা সংরক্ষণকাল ও অ্যাকাউন্ট ডিলিট',
          body: [
            'আপনার অ্যাকাউন্ট সক্রিয় থাকা পর্যন্ত ব্যবসার হিসাব ও রেকর্ড নিরাপদে সংরক্ষিত থাকে। আপনি যেকোনো সময় আপনার রিপোর্ট, লেজার ও স্টক শিট এক্সপোর্ট করে নিতে পারেন।',
            'আপনি যদি আপনার অ্যাকাউন্ট বা দোকানের সকল ডেটা স্থায়ীভাবে মুছে ফেলতে চান, তবে Hasanah Tech Solution সাপোর্ট নম্বর ০১৩৪৯৩৪৫৩৫৩-এ যোগাযোগ করুন অথবা দোকানের অ্যাডমিনের মাধ্যমে অনুরোধ করুন। যাচাইকৃত অনুরোধ ৩০ দিনের মধ্যে সম্পন্ন করা হয় (আইনি বা কর-সংক্রান্ত বাধ্যবাধকতা ব্যতীত)।',
          ],
        },
        {
          id: 'children',
          icon: Users,
          title: '৭. শিশুদের গোপনীয়তা',
          body: [
            'HTS GHOR একটি বাণিজ্যিক ব্যবসা পরিচালনা সফটওয়্যার, যা প্রাপ্তবয়স্ক (১৮+) এবং অনুমোদিত ব্যবসায়িক ব্যবহারকারীদের জন্য তৈরি। আমরা জেনেশুনে ১৩ বছরের কম বয়সী কোনো শিশুর ব্যক্তিগত তথ্য সংগ্রহ করি না।',
          ],
        },
        {
          id: 'updates',
          icon: Bell,
          title: '৮. প্রাইভেসি পলিসি পরিবর্তন',
          body: [
            'সফটওয়্যারের নতুন ফিচার বা আইনি প্রয়োজনে আমরা সময়ে সময়ে এই প্রাইভেসি পলিসি আপডেট করতে পারি। যেকোনো পরিবর্তন এই পেজে নতুন "সর্বশেষ আপডেট" তারিখসহ প্রকাশ করা হবে।',
          ],
        },
      ];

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
                {isEn ? 'Privacy Policy' : 'প্রাইভেসি পলিসি'}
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
              <ShieldCheck className="w-6 h-6 text-[#f5c33b]" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#f5c33b] text-[11px] font-bold">
                <span>Hasanah Tech Solution</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight">
                {isEn ? 'Privacy Policy — HTS GHOR ERP' : 'প্রাইভেসি পলিসি — HTS GHOR ইআরপি'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {isEn
                  ? 'Your business data belongs to you. Read how HTS GHOR collects, safeguards, and manages your information.'
                  : 'আপনার ব্যবসার তথ্য সম্পূর্ণ আপনার। HTS GHOR কীভাবে আপনার তথ্য সংগ্রহ, সুরক্ষিত ও পরিচালনা করে তা নিচে বিস্তারিত দেওয়া হলো।'}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-200/90 pt-1">
                {isEn ? `Last Updated: ${LAST_UPDATED.en}` : `সর্বশেষ আপডেট: ${LAST_UPDATED.bn}`}
              </p>
            </div>
          </div>
        </section>

        {/* Policy Sections */}
        <div className="space-y-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.id}
                id={section.id}
                className="rounded-2xl bg-white border border-[#ebe2d3] border-l-4 border-l-[#b88e2d] p-4 sm:p-6 shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center text-[#9a741c] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0f293a]">
                    {section.title}
                  </h2>
                </div>

                {section.body && (
                  <div className="space-y-2.5 text-sm text-[#4a3b28] leading-relaxed">
                    {section.body.map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                  </div>
                )}

                {section.bullets && (
                  <ul className="space-y-2 text-sm text-[#4a3b28] leading-relaxed list-disc pl-5 marker:text-[#b88e2d]">
                    {section.bullets.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        {/* Contact & Account Deletion Support Card */}
        <section className="rounded-2xl bg-white border border-[#e5d5b3] p-4 sm:p-6 shadow-xs">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f293a] mb-2">
            {isEn ? '9. Contact Us' : '৯. যোগাযোগ'}
          </h2>
          <p className="text-sm text-[#4a3b28] leading-relaxed mb-4">
            {isEn
              ? 'If you have any questions about this Privacy Policy, data protection, or account deletion requests, please contact us:'
              : 'এই প্রাইভেসি পলিসি, ডেটা সুরক্ষা অথবা অ্যাকাউন্ট ডিলিট সংক্রান্ত যেকোনো প্রশ্নে আমাদের সাথে যোগাযোগ করুন:'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#faf8f5] border border-[#ebe2d3] rounded-xl p-3.5 sm:p-4">
            <a
              href="tel:01349345353"
              className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#ebe2d3] hover:border-[#b88e2d] transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Support Phone' : 'সাপোর্ট ফোন'}
                </p>
                <p className="text-sm font-extrabold text-[#0f293a]">01349345353</p>
              </div>
            </a>

            <a
              href="https://www.hasanahtech.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#ebe2d3] hover:border-[#b88e2d] transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-[#9a741c] flex items-center justify-center shrink-0">
                <ExternalLink className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500">
                  {isEn ? 'Developer Website' : 'ডেভেলপার ওয়েবসাইট'}
                </p>
                <p className="text-sm font-extrabold text-[#0f293a] truncate">
                  www.hasanahtech.vercel.app
                </p>
              </div>
            </a>
          </div>
        </section>

        {/* Footer */}
        <footer className="pt-2 pb-6 text-center text-xs font-semibold text-slate-500 space-y-2">
          <p>
            © {isEn ? '2026' : '২০২৬'} HTS GHOR — Hasanah Tech Solution.{' '}
            {isEn ? 'All rights reserved.' : 'সর্বস্বত্ব সংরক্ষিত।'}
          </p>
        </footer>
      </main>
    </div>
  );
}
