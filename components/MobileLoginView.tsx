'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Fingerprint,
  User as UserIcon,
  ShieldCheck,
  Store,
  Phone,
  Globe,
  ChevronDown,
  AlertCircle,
  ShieldAlert,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface SavedBiometricInfo {
  credentialId: string;
  identifier: string;
  secret: string;
}

interface MobileLoginViewProps {
  shopName: string;
  authTab: 'login' | 'register';
  setAuthTab: (tab: 'login' | 'register') => void;
  identifier: string;
  setIdentifier: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  rememberMe: boolean;
  setRememberMe: (val: boolean) => void;
  capsLockOn: boolean;
  handleKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  isSubmitting: boolean;
  isBiometricLoading: boolean;
  enableBiometricOnLogin: boolean;
  savedBiometric: SavedBiometricInfo | null;
  errorMessage: string | null;
  setErrorMessage: (val: string | null) => void;
  handleSubmit: (e: React.FormEvent) => void;
  handleRegisterShop: (e: React.FormEvent) => void;
  handleFingerprintTrigger: () => void;
  handleRemoveBiometric: () => void;
  regBusinessName: string;
  setRegBusinessName: (val: string) => void;
  regOwnerName: string;
  setRegOwnerName: (val: string) => void;
  regPhone: string;
  setRegPhone: (val: string) => void;
  regEmail: string;
  setRegEmail: (val: string) => void;
  regPassword: string;
  setRegPassword: (val: string) => void;
  regOtp: string;
  setRegOtp: (val: string) => void;
  otpSent: boolean;
  otpSending: boolean;
  otpCooldown: number;
  handleSendRegistrationOtp: () => void;
  handleBackToRegisterForm: () => void;
}

const TRANSLATIONS = {
  bn: {
    systemTag: 'রড ও সিমেন্ট',
    tagline: 'স্বপ্নের বাড়ি, এখন আরও কাছে',
    tabLogin: 'লগইন করুন',
    tabSignup: 'নতুন অ্যাকাউন্ট',
    namePlaceholder: 'আপনার পূর্ণ নাম (Full Name)',
    shopPlaceholder: 'দোকানের নাম (Shop Name)',
    phonePlaceholder: 'মোবাইল নম্বর (ঐচ্ছিক)',
    emailPlaceholder: 'ইমেইল ঠিকানা (Email Address)',
    passwordPlaceholder: 'পাসওয়ার্ড',
    regPasswordPlaceholder: 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)',
    rememberMe: 'Remember Me',
    forgotPass: 'পাসওয়ার্ড ভুলে গেছেন?',
    loginBtn: 'লগইন করুন →',
    loginLoading: 'লগইন করা হচ্ছে...',
    signupBtn: 'অ্যাকাউন্ট তৈরি করুন →',
    signupLoading: 'দোকান তৈরি হচ্ছে...',
    orText: 'অথবা',
    fpTitle: 'ফিঙ্গারপ্রিন্ট লগইন',
    fpSub: 'লগইন করতে সেন্সরে স্পর্শ করুন',
    fpScanning: 'বায়োমেট্রিক স্ক্যান হচ্ছে...',
    fpSaved: 'ফিঙ্গারপ্রিন্ট সক্রিয়',
    fpRemove: 'সরান',
    fpReadyOnLogin: 'লগইন করলেই ফিঙ্গারপ্রিন্ট সেভ হবে ✓',
    supported: 'Android / iPhone সাপোর্টেড',
    forgotToast: 'পাসওয়ার্ড রিসেট করতে দোকানের অ্যাডমিন বা সাপোর্টের সাথে যোগাযোগ করুন।',
    capsWarning: 'কিবোর্ডে Caps Lock অন রয়েছে',
    sendOtp: 'OTP পাঠান',
    resendOtp: 'আবার OTP পাঠান',
    sendingOtp: 'জিমেইলে OTP পাঠানো হচ্ছে...',
    otpTitle: 'জিমেইল ভেরিফিকেশন (OTP)',
    otpSubtitle: 'ঠিকানায় ৬ সংখ্যার OTP কোড পাঠানো হয়েছে। কোডটি নিচে দিন:',
    otpBack: '← তথ্য পরিবর্তন করুন',
    otpVerifyBtn: 'OTP ভেরিফাই করে দোকান খুলুন →',
    otpVerifying: 'যাচাই করে দোকান খোলা হচ্ছে...',
    otpHint: 'ইনবক্সে না পেলে Spam/Junk ফোল্ডার চেক করুন।',
  },
  en: {
    systemTag: 'Rod & Cement',
    tagline: 'Your dream home, closer now',
    tabLogin: 'Login',
    tabSignup: 'Create Account',
    namePlaceholder: 'Your Full Name',
    shopPlaceholder: 'Shop Name',
    phonePlaceholder: 'Phone Number (Optional)',
    emailPlaceholder: 'Email Address',
    passwordPlaceholder: 'Password',
    regPasswordPlaceholder: 'Password (min 6 characters)',
    rememberMe: 'Remember Me',
    forgotPass: 'Forgot Password?',
    loginBtn: 'Sign In →',
    loginLoading: 'Signing in...',
    signupBtn: 'Create Account →',
    signupLoading: 'Creating shop...',
    orText: 'OR',
    fpTitle: 'Fingerprint Login',
    fpSub: 'Touch the sensor to login',
    fpScanning: 'Scanning biometrics...',
    fpSaved: 'Fingerprint active',
    fpRemove: 'Remove',
    fpReadyOnLogin: 'Will save fingerprint on next login ✓',
    supported: 'Android / iPhone Supported',
    forgotToast: 'Please contact your shop admin or support to reset your password.',
    capsWarning: 'Caps Lock is ON',
    sendOtp: 'Send OTP',
    resendOtp: 'Resend OTP',
    sendingOtp: 'Sending OTP to Gmail...',
    otpTitle: 'Gmail Verification (OTP)',
    otpSubtitle: 'We sent a 6-digit OTP code to this email. Enter it below:',
    otpBack: '← Edit details',
    otpVerifyBtn: 'Verify OTP & Open Shop →',
    otpVerifying: 'Verifying & opening shop...',
    otpHint: 'Check your Spam/Junk folder if not in Inbox.',
  },
};

export function MobileLoginView({
  shopName,
  authTab,
  setAuthTab,
  identifier,
  setIdentifier,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  rememberMe,
  setRememberMe,
  capsLockOn,
  handleKeyUp,
  isSubmitting,
  isBiometricLoading,
  enableBiometricOnLogin,
  savedBiometric,
  errorMessage,
  setErrorMessage,
  handleSubmit,
  handleRegisterShop,
  handleFingerprintTrigger,
  handleRemoveBiometric,
  regBusinessName,
  setRegBusinessName,
  regOwnerName,
  setRegOwnerName,
  regPhone,
  setRegPhone,
  regEmail,
  setRegEmail,
  regPassword,
  setRegPassword,
  regOtp,
  setRegOtp,
  otpSent,
  otpSending,
  otpCooldown,
  handleSendRegistrationOtp,
  handleBackToRegisterForm,
}: MobileLoginViewProps) {
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const particlesRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    const container = particlesRef.current;
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('span');
      p.className = 'hts-login-particle';
      const size = Math.random() * 8 + 4;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.left = `${Math.random() * 100}%`;
      p.style.animationDuration = `${Math.random() * 8 + 9}s`;
      p.style.animationDelay = `${Math.random() * 7}s`;
      container.appendChild(p);
    }
  }, []);

  useEffect(() => {
    if (!langMenuOpen) return;
    const close = () => setLangMenuOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [langMenuOpen]);

  const isLogin = authTab === 'login';

  return (
    <div className="lg:hidden relative min-h-[100dvh] w-full overflow-x-hidden bg-gradient-to-b from-[#e8f0f9] via-[#fbf9f4] to-[#f4ecda] text-[#0F1B2E] flex flex-col justify-between font-bengali">
      {/* Background Decorative Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Subtle Golden Dot Grid */}
        <div className="absolute inset-0 hts-login-dot-grid opacity-60" />

        {/* Construction Skyline & Crane Silhouette */}
        <svg
          className="absolute bottom-0 left-0 w-full h-56 opacity-[0.11] text-[#0F1B2E]"
          viewBox="0 0 430 220"
          fill="currentColor"
          preserveAspectRatio="xMidYMax slice"
        >
          <rect x="20" y="120" width="55" height="100" rx="2" />
          <rect x="85" y="90" width="70" height="130" rx="2" />
          <rect x="280" y="110" width="60" height="110" rx="2" />
          <rect x="350" y="135" width="65" height="85" rx="2" />
          <rect x="195" y="35" width="8" height="185" />
          <rect x="145" y="45" width="135" height="6" />
          <rect x="155" y="51" width="3" height="32" />
          <path d="M199 18 L145 45 M199 18 L280 45" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>

        {/* Top-Left Flowing Golden Wave */}
        <svg
          className="absolute -top-6 -left-10 w-64 h-44 hts-login-ribbon-float"
          viewBox="0 0 260 180"
          fill="none"
        >
          <defs>
            <linearGradient id="mobGoldWaveTop" x1="0" y1="0" x2="260" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5C33B" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#D49A1A" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#B87B0A" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path d="M0 0 H230 C175 65 95 45 0 155 V0 Z" fill="url(#mobGoldWaveTop)" />
          <path d="M0 28 C88 68 150 28 215 0" stroke="#FFF6D6" strokeWidth="2" strokeOpacity="0.7" />
        </svg>

        {/* Bottom-Right Flowing Golden Wave */}
        <svg
          className="absolute -bottom-8 -right-10 w-72 h-48 hts-login-ribbon-float"
          style={{ animationDelay: '-3s' }}
          viewBox="0 0 300 200"
          fill="none"
        >
          <defs>
            <linearGradient id="mobGoldWaveBot" x1="300" y1="200" x2="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#B87B0A" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#F5C33B" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#D49A1A" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M300 200 H30 C120 140 200 155 300 45 V200 Z" fill="url(#mobGoldWaveBot)" />
          <path d="M90 200 C175 155 235 125 300 80" stroke="#FFF6D6" strokeWidth="2" strokeOpacity="0.6" />
        </svg>

        {/* Floating Golden Shimmer Particles */}
        <div ref={particlesRef} className="absolute inset-0" />
      </div>

      {/* Top Bar with Status Tag & Language Switcher */}
      <header
        className="relative z-20 flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2 hts-login-fade-up"
      >
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/75 backdrop-blur-md border border-[#D49A1A]/25 shadow-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-semibold text-[#0F1B2E]/80 tracking-wide">{t.systemTag}</span>
        </div>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setLangMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-[#D49A1A]/30 shadow-sm active:scale-95 transition text-xs font-semibold text-[#0F1B2E]"
          >
            <Globe className="w-3.5 h-3.5 text-[#B87B0A]" />
            <span>{lang === 'bn' ? 'বাংলা' : 'English'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#0F1B2E]/60" />
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-28 rounded-2xl bg-white/95 backdrop-blur-lg border border-[#D49A1A]/25 shadow-lg overflow-hidden z-30">
              <button
                type="button"
                onClick={() => {
                  setLang('bn');
                  setLangMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-amber-50 text-[#0F1B2E] flex items-center justify-between"
              >
                <span>বাংলা</span>
                {lang === 'bn' && <span className="text-[#B87B0A]">✓</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLang('en');
                  setLangMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-semibold hover:bg-amber-50 text-[#0F1B2E] flex items-center justify-between border-t border-slate-100"
              >
                <span>English</span>
                {lang === 'en' && <span className="text-[#B87B0A]">✓</span>}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Frosted Glass Card */}
      <main className="relative z-10 px-4 py-2 flex-1 flex flex-col justify-center w-full max-w-[430px] mx-auto">
        <div className="w-full rounded-[28px] bg-white/82 backdrop-blur-xl border border-[#F5C33B]/45 shadow-[0_20px_50px_-15px_rgba(184,123,10,0.22)] px-5 pt-6 pb-6">
          {/* Brand Logo & Title */}
          <div className="flex flex-col items-center text-center hts-login-fade-up" style={{ animationDelay: '0.08s' }}>
            <div className="relative p-2 rounded-2xl bg-gradient-to-br from-white to-amber-50/90 border border-[#D49A1A]/30 shadow-[0_8px_20px_-6px_rgba(212,154,26,0.35)]">
              <div className="w-14 h-14 flex items-center justify-center overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.webp" alt={shopName} className="w-full h-full object-contain" />
              </div>
              <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0F1B2E] border-2 border-white flex items-center justify-center shadow">
                <svg className="w-3 h-3 text-[#F5C33B]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#0F1B2E] leading-none">
              {shopName}
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-600">{t.tagline}</p>

            {/* Golden House Icon Divider */}
            <div className="w-full flex items-center justify-center gap-2.5 mt-3 mb-4">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D49A1A]/50" />
              <svg className="w-4 h-4 text-[#D49A1A] flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
                <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.43z" />
              </svg>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D49A1A]/50" />
            </div>
          </div>

          {/* Sliding Segmented Pill Tabs */}
          <div
            className="relative flex p-1 rounded-full bg-slate-100/90 border border-slate-200/80 mb-5 hts-login-fade-up"
            style={{ animationDelay: '0.16s' }}
          >
            <div
              className="absolute top-1 left-1 w-[calc(50%-4px)] h-[calc(100%-8px)] rounded-full bg-gradient-to-r from-[#F5C33B] via-[#D49A1A] to-[#B87B0A] shadow-md transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
              style={{ transform: isLogin ? 'translateX(0%)' : 'translateX(100%)' }}
            />

            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setErrorMessage(null);
              }}
              className={cn(
                'relative z-10 flex-1 py-2 text-xs font-bold rounded-full transition-colors duration-300 flex items-center justify-center gap-1.5',
                isLogin ? 'text-white' : 'text-slate-600'
              )}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{t.tabLogin}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setErrorMessage(null);
              }}
              className={cn(
                'relative z-10 flex-1 py-2 text-xs font-bold rounded-full transition-colors duration-300 flex items-center justify-center gap-1.5',
                !isLogin ? 'text-white' : 'text-slate-600'
              )}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t.tabSignup}</span>
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-3.5 p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-start gap-2 font-bold">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
          )}

          {/* Auth Form */}
          <form
            onSubmit={isLogin ? handleSubmit : handleRegisterShop}
            className="hts-login-fade-up"
            style={{ animationDelay: '0.24s' }}
          >
            {isLogin ? (
              <div className="space-y-3.5">
                {/* Email / Phone / Username */}
                <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Mail className="w-5 h-5 text-slate-500 flex-shrink-0" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none font-sans"
                  />
                </div>

                {/* Password */}
                <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Lock className="w-5 h-5 text-slate-500 flex-shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={handleKeyUp}
                    onKeyDown={handleKeyUp}
                    placeholder={t.passwordPlaceholder}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="p-1 text-slate-400 hover:text-[#B87B0A] transition shrink-0"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>

                {capsLockOn && (
                  <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] font-bold flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                    <span>{t.capsWarning}</span>
                  </div>
                )}

                {/* Remember Me & Forgot Password */}
                <div className="flex items-center justify-between text-xs pt-0.5 pb-1 px-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded-md border border-[#D49A1A]/60 accent-[#B87B0A] cursor-pointer"
                    />
                    <span className="font-medium text-[#0F1B2E]/85">{t.rememberMe}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => toast.info(t.forgotToast)}
                    className="font-semibold text-[#B87B0A] hover:underline"
                  >
                    {t.forgotPass}
                  </button>
                </div>
              </div>
            ) : !otpSent ? (
              <div className="space-y-3 mb-4">
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <UserIcon className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <input
                    type="text"
                    required
                    value={regOwnerName}
                    onChange={(e) => setRegOwnerName(e.target.value)}
                    placeholder={t.namePlaceholder}
                    className="w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Store className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <input
                    type="text"
                    required
                    value={regBusinessName}
                    onChange={(e) => setRegBusinessName(e.target.value)}
                    placeholder={t.shopPlaceholder}
                    className="w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Phone className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder={t.phonePlaceholder}
                    className="w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Mail className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none font-sans"
                  />
                </div>

                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50/90 border border-slate-200 focus-within:border-[#D49A1A] focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] transition-all duration-200">
                  <Lock className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <input
                    type="password"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={t.regPasswordPlaceholder}
                    className="w-full bg-transparent text-sm text-[#0F1B2E] placeholder-slate-400 outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="mb-4 p-4 rounded-2xl bg-gradient-to-b from-amber-50/90 to-white border border-[#D49A1A]/40 text-center space-y-2.5 erp-tab-enter">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D49A1A] to-[#F5C33B] text-white flex items-center justify-center shadow-md shadow-[#b88e2d]/25">
                  <Mail className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-extrabold text-[#0F1B2E]">{t.otpTitle}</h3>
                <p className="text-[11.5px] text-slate-600 leading-relaxed">
                  <span className="font-bold text-[#8A5A00] break-all">{regEmail}</span>{' '}
                  {t.otpSubtitle}
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  required
                  value={regOtp}
                  onChange={(e) => setRegOtp(e.target.value)}
                  placeholder="• • • • • •"
                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#D49A1A]/55 focus:border-[#b88e2d] focus:shadow-[0_0_0_4px_rgba(245,195,59,0.22)] text-center text-lg font-extrabold tracking-[0.45em] text-[#0F1B2E] outline-none font-mono"
                />
                <p className="text-[10.5px] text-slate-500 font-medium">{t.otpHint}</p>
                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <button
                    type="button"
                    onClick={handleBackToRegisterForm}
                    className="font-bold text-slate-500 hover:text-[#0F1B2E]"
                  >
                    {t.otpBack}
                  </button>
                  <button
                    type="button"
                    onClick={handleSendRegistrationOtp}
                    disabled={otpSending || otpCooldown > 0}
                    className="font-bold text-[#B87B0A] hover:underline disabled:opacity-50"
                  >
                    {otpSending
                      ? '...'
                      : otpCooldown > 0
                        ? `${t.resendOtp} (${otpCooldown}s)`
                        : t.resendOtp}
                  </button>
                </div>
              </div>
            )}

            {/* Shimmer Golden Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || otpSending || (!isLogin && otpSent && regOtp.length < 6)}
              className="hts-login-shimmer mt-3 w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D49A1A] via-[#F5C33B] to-[#B87B0A] text-white font-bold text-sm shadow-[0_10px_22px_-6px_rgba(184,123,10,0.55)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {isSubmitting || otpSending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {isLogin
                      ? t.loginLoading
                      : otpSending
                        ? t.sendingOtp
                        : t.otpVerifying}
                  </span>
                </>
              ) : (
                <span>
                  {isLogin ? t.loginBtn : otpSent ? t.otpVerifyBtn : t.signupBtn}
                </span>
              )}
            </button>
          </form>

          {/* Divider + Animated Fingerprint Sensor (Login tab) */}
          {isLogin && (
            <>
              <div
                className="flex items-center gap-3 my-5 hts-login-fade-up"
                style={{ animationDelay: '0.32s' }}
              >
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-semibold text-slate-400">{t.orText}</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="hts-login-fade-up" style={{ animationDelay: '0.40s' }}>
                <button
                  type="button"
                  onClick={handleFingerprintTrigger}
                  disabled={isBiometricLoading || isSubmitting}
                  className="w-full p-3 rounded-2xl bg-gradient-to-r from-amber-50/80 via-white to-amber-50/80 border border-[#D49A1A]/25 hover:border-[#D49A1A]/50 shadow-sm active:scale-[0.99] transition flex items-center justify-center gap-4"
                >
                  <div
                    className={cn(
                      'relative w-14 h-14 flex items-center justify-center shrink-0',
                      isBiometricLoading && 'hts-login-scanning'
                    )}
                  >
                    <span className="hts-login-radar-ring" />
                    <span className="hts-login-radar-ring" style={{ animationDelay: '1.2s' }} />
                    <div className="relative z-10 p-2.5 rounded-full bg-gradient-to-br from-[#FFF4CC] to-[#F5C33B]/45 border-2 border-[#D49A1A] shadow-inner flex items-center justify-center overflow-hidden">
                      <Fingerprint
                        className={cn(
                          'w-7 h-7 transition-colors duration-300',
                          isBiometricLoading ? 'text-emerald-600' : 'text-[#8A5A00]'
                        )}
                      />
                      <div className="hts-login-scan-line" />
                    </div>
                  </div>

                  <div className="text-left">
                    <h3 className="text-sm font-bold text-[#0F1B2E] leading-tight">{t.fpTitle}</h3>
                    <p
                      className={cn(
                        'text-[11px] font-medium mt-0.5',
                        isBiometricLoading ? 'text-[#B87B0A] font-semibold' : 'text-slate-500'
                      )}
                    >
                      {isBiometricLoading
                        ? t.fpScanning
                        : savedBiometric
                          ? savedBiometric.identifier
                          : enableBiometricOnLogin
                            ? t.fpReadyOnLogin
                            : t.fpSub}
                    </p>
                  </div>
                </button>

                {savedBiometric && (
                  <div className="mt-2.5 flex items-center justify-center gap-2 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{t.fpSaved}</span>
                    <button
                      type="button"
                      onClick={handleRemoveBiometric}
                      className="text-rose-500 underline ml-1"
                    >
                      {t.fpRemove}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer
        className="relative z-10 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 flex flex-col items-center gap-1.5 text-center hts-login-fade-up"
        style={{ animationDelay: '0.48s' }}
      >
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('trigger-pwa-install'));
            }
          }}
          className="flex items-center gap-2 text-xs font-semibold text-[#0F1B2E]/75 active:scale-95 transition"
        >
          <svg className="w-4 h-4 text-emerald-600 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.463 11.463 0 00-8.94 0L5.65 5.67c-.19-.29-.58-.38-.87-.2-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 001 18h22a10.78 10.78 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z" />
          </svg>
          <svg className="w-4 h-4 text-[#0F1B2E] flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3z" />
          </svg>
          <span>{t.supported}</span>
        </button>
        <p className="text-[11px] font-medium text-slate-500">© ২০২৬ {shopName}. All rights reserved.</p>
      </footer>
    </div>
  );
}
