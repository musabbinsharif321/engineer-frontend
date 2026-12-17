'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  ShieldAlert,
  Loader2,
  Fingerprint,
  CheckCircle2,
  TrendingUp,
  Package,
  FileText,
  ShieldCheck,
  User as UserIcon,
  Home,
  Globe,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { api } from '@/lib/api';
import { ensureHasanahPaySession } from '@/lib/hasanahPayFirebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { toEnglishDigits } from '@/lib/bengaliUtils';
import { cn } from '@/lib/utils';
import { MobileLoginView } from '@/components/MobileLoginView';

const SAVED_IDENTIFIER_KEY = 'dokan_saved_identifier';
const REMEMBER_ME_KEY = 'dokan_remember_me';
const BIOMETRIC_AUTH_KEY = 'dokan_biometric_auth';

interface SavedBiometricData {
  credentialId: string;
  identifier: string;
  secret: string;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function encodeSecret(text: string): string {
  return btoa(unescape(encodeURIComponent(text)));
}

function decodeSecret(encoded: string): string {
  return decodeURIComponent(escape(atob(encoded)));
}

const FEATURE_PILLS = [
  { icon: TrendingUp, title: 'Easy', subtitle: 'Sales' },
  { icon: Package, title: 'Stock', subtitle: 'Management' },
  { icon: FileText, title: 'Detailed', subtitle: 'Reports' },
  { icon: ShieldCheck, title: 'Secure &', subtitle: 'Reliable' },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { shopName } = useShopSettings();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [enableBiometricOnLogin, setEnableBiometricOnLogin] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regOtp, setRegOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  const [biometricSupported, setBiometricSupported] = useState(false);
  const [savedBiometric, setSavedBiometric] = useState<SavedBiometricData | null>(null);

  useEffect(() => {
    try {
      const isRemembered = localStorage.getItem(REMEMBER_ME_KEY) === 'true';
      const savedIdentifier = localStorage.getItem(SAVED_IDENTIFIER_KEY);
      if (isRemembered && savedIdentifier) {
        setIdentifier(savedIdentifier);
        setRememberMe(true);
      }
      const rawBio = localStorage.getItem(BIOMETRIC_AUTH_KEY);
      if (rawBio) {
        const parsed = JSON.parse(rawBio) as SavedBiometricData;
        if (parsed?.credentialId && parsed?.identifier && parsed?.secret) {
          setSavedBiometric(parsed);
        }
      }
    } catch {}

    if (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then((available) => setBiometricSupported(available))
        .catch(() => setBiometricSupported(false));
    }
  }, []);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const navigateAfterLogin = () => {
    let targetPath = '/';
    try {
      const saved = localStorage.getItem('dokan_auth_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role === 'developer' && !parsed?.shop) {
          targetPath = '/super-admin';
        }
      }
    } catch {}
    router.push(targetPath);
  };

  const registerDeviceBiometric = async (cleanId: string, cleanPass: string) => {
    if (!window.PublicKeyCredential) return false;
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(cleanId).slice(0, 32);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: shopName || 'HTS ERP' },
        user: {
          id: userIdBytes,
          name: cleanId,
          displayName: cleanId,
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) return false;
    const payload: SavedBiometricData = {
      credentialId: bufferToBase64Url(credential.rawId),
      identifier: cleanId,
      secret: encodeSecret(cleanPass),
    };
    localStorage.setItem(BIOMETRIC_AUTH_KEY, JSON.stringify(payload));
    setSavedBiometric(payload);
    return true;
  };

  const handleBiometricUnlock = async () => {
    if (!savedBiometric || isBiometricLoading || isSubmitting) return;
    setErrorMessage(null);
    setIsBiometricLoading(true);
    try {
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              id: base64UrlToBuffer(savedBiometric.credentialId),
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      if (!assertion) {
        toast.error('ফিঙ্গারপ্রিন্ট যাচাই সম্পন্ন হয়নি।');
        return;
      }

      const decodedPass = decodeSecret(savedBiometric.secret);
      const success = await login(savedBiometric.identifier, decodedPass);
      if (success) {
        toast.success('ফিঙ্গারপ্রিন্ট যাচাই সফল! স্বাগতম।');
        navigateAfterLogin();
      }
    } catch (err: any) {
      const msg =
        err?.name === 'NotAllowedError'
          ? 'ফিঙ্গারপ্রিন্ট যাচাই বাতিল করা হয়েছে।'
          : err?.name === 'SecurityError'
            ? 'ফিঙ্গারপ্রিন্ট ব্যবহারের জন্য নিরাপদ HTTPS সংযোগ প্রয়োজন।'
            : err?.message || 'ফিঙ্গারপ্রিন্ট দিয়ে লগইন করা যায়নি। পাসওয়ার্ড দিয়ে চেষ্টা করুন।';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsBiometricLoading(false);
    }
  };

  const handleFingerprintTrigger = () => {
    if (savedBiometric) {
      void handleBiometricUnlock();
    } else if (!biometricSupported) {
      toast.info('ফিঙ্গারপ্রিন্ট ব্যবহারের জন্য মোবাইলে HTTPS সংযোগ ও বায়োমেট্রিক সাপোর্ট প্রয়োজন।');
    } else {
      setEnableBiometricOnLogin((prev) => {
        const next = !prev;
        if (next) {
          toast.success('ফিঙ্গারপ্রিন্ট নির্বাচন করা হয়েছে — এখন লগইন করলে সেভ হয়ে যাবে!');
        }
        return next;
      });
    }
  };

  const handleRemoveBiometric = () => {
    try {
      localStorage.removeItem(BIOMETRIC_AUTH_KEY);
    } catch {}
    setSavedBiometric(null);
    toast.info('এই ডিভাইস থেকে ফিঙ্গারপ্রিন্ট লগইন সরানো হয়েছে।');
  };

  const handleBackToRegisterForm = () => {
    setOtpSent(false);
    setRegOtp('');
    setErrorMessage(null);
  };

  const handleSendRegistrationOtp = async () => {
    setErrorMessage(null);
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      const msg = 'OTP পেতে অনুগ্রহ করে একটি সঠিক ইমেইল/জিমেইল ঠিকানা দিন।';
      setErrorMessage(msg);
      toast.error(msg);
      return false;
    }
    try {
      setOtpSending(true);
      const res = await api.auth.sendRegistrationOtp({
        email: cleanEmail,
        business_name: regBusinessName.trim() || shopName,
      });
      setOtpSent(true);
      setOtpCooldown(res.cooldown || 60);
      toast.success(res.message || 'আপনার জিমেইলে ৬ সংখ্যার OTP কোড পাঠানো হয়েছে!');
      return true;
    } catch (err: any) {
      const msg = err?.message || 'OTP পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
      setErrorMessage(msg);
      toast.error(msg);
      return false;
    } finally {
      setOtpSending(false);
    }
  };

  const handleRegisterShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!regBusinessName.trim() || !regOwnerName.trim() || !regEmail.trim() || regPassword.length < 6) {
      setErrorMessage('দোকানের নাম, আপনার নাম, ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।');
      return;
    }

    // Step 1: Send OTP to Gmail and open the dedicated OTP verification interface
    if (!otpSent) {
      await handleSendRegistrationOtp();
      return;
    }

    // Step 2: Verify OTP & create shop with 7-day free trial
    const cleanOtp = toEnglishDigits(regOtp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMessage('অনুগ্রহ করে জিমেইলে পাওয়া ৬ সংখ্যার সঠিক OTP কোডটি লিখুন।');
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await api.auth.registerShop({
        business_name: regBusinessName.trim(),
        owner_name: regOwnerName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        password: regPassword,
        otp: cleanOtp,
      });
      if (res.token && res.user) {
        localStorage.setItem('dokan_auth_token', res.token);
        localStorage.setItem('dokan_auth_user', JSON.stringify(res.user));
        await ensureHasanahPaySession(res.user);
        toast.success(res.message || 'আপনার দোকান তৈরি হয়েছে (৭ দিনের ফ্রি ট্রায়াল চালু)!');
        window.location.href = '/';
      }
    } catch (err: any) {
      const msg = err?.message || 'দোকান রেজিস্ট্রেশন করা যায়নি।';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = toEnglishDigits(identifier).trim();
    const cleanPass = password;

    if (!cleanId) {
      setErrorMessage('অনুগ্রহ করে আপনার ইমেইল, ইউজারনেম অথবা মোবাইল নম্বর দিন।');
      return;
    }

    if (!cleanPass) {
      setErrorMessage('অনুগ্রহ করে পাসওয়ার্ড দিন।');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const success = await login(cleanId, cleanPass);
      if (success) {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_ME_KEY, 'true');
          localStorage.setItem(SAVED_IDENTIFIER_KEY, cleanId);
        } else {
          localStorage.removeItem(REMEMBER_ME_KEY);
          localStorage.removeItem(SAVED_IDENTIFIER_KEY);
        }

        if (enableBiometricOnLogin && biometricSupported) {
          try {
            const bioOk = await registerDeviceBiometric(cleanId, cleanPass);
            if (bioOk) {
              toast.success('ফিঙ্গারপ্রিন্ট লগইন সফলভাবে সেটআপ হয়েছে!');
            }
          } catch {
            toast.info('লগইন হয়েছে, তবে এই ব্রাউজারে ফিঙ্গারপ্রিন্ট সেভ করা যায়নি (HTTPS প্রয়োজন)।');
          }
        }

        toast.success('স্বাগতম! সফলভাবে লগইন হয়েছে।');
        navigateAfterLogin();
      }
    } catch (err: any) {
      const msg = err.message || 'ভুল ইমেইল/ইউজারনেম অথবা পাসওয়ার্ড! সঠিক তথ্য দিন।';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <MobileLoginView
        shopName={shopName}
        authTab={authTab}
        setAuthTab={setAuthTab}
        identifier={identifier}
        setIdentifier={setIdentifier}
        password={password}
        setPassword={setPassword}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        rememberMe={rememberMe}
        setRememberMe={setRememberMe}
        capsLockOn={capsLockOn}
        handleKeyUp={handleKeyUp}
        isSubmitting={isSubmitting}
        isBiometricLoading={isBiometricLoading}
        enableBiometricOnLogin={enableBiometricOnLogin}
        savedBiometric={savedBiometric}
        errorMessage={errorMessage}
        setErrorMessage={setErrorMessage}
        handleSubmit={handleSubmit}
        handleRegisterShop={handleRegisterShop}
        handleFingerprintTrigger={handleFingerprintTrigger}
        handleRemoveBiometric={handleRemoveBiometric}
        regBusinessName={regBusinessName}
        setRegBusinessName={setRegBusinessName}
        regOwnerName={regOwnerName}
        setRegOwnerName={setRegOwnerName}
        regPhone={regPhone}
        setRegPhone={setRegPhone}
        regEmail={regEmail}
        setRegEmail={setRegEmail}
        regPassword={regPassword}
        setRegPassword={setRegPassword}
        regOtp={regOtp}
        setRegOtp={(val) => setRegOtp(toEnglishDigits(val).replace(/\D/g, '').slice(0, 6))}
        otpSent={otpSent}
        otpSending={otpSending}
        otpCooldown={otpCooldown}
        handleSendRegistrationOtp={handleSendRegistrationOtp}
        handleBackToRegisterForm={handleBackToRegisterForm}
      />
      <div className="hidden lg:flex relative min-h-screen bg-[#faf6ee] text-[#1e293b] flex-col justify-between overflow-hidden font-bengali">
      {/* Desktop Full-Bleed Construction Hero Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-90 lg:opacity-100"
        style={{ backgroundImage: "url('/login-bg.jpg')" }}
      />
      {/* Soft Bright Gradient Overlay for Readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-white/75 via-white/35 to-[#faf6ee]/85 lg:bg-gradient-to-r lg:from-white/80 lg:via-white/45 lg:to-white/60"
      />

      {/* Top-Left Golden Ribbon Curve (Desktop) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 180"
        fill="none"
        className="pointer-events-none fixed top-0 left-0 w-72 xl:w-96 z-0 hidden lg:block"
      >
        <path
          d="M0 0H340C240 60 150 130 0 165V0Z"
          fill="url(#topGoldRibbon)"
          opacity="0.92"
        />
        <path
          d="M0 120C140 95 250 38 395 0H420C275 55 155 125 0 155V120Z"
          fill="url(#topGoldStreak)"
        />
        <defs>
          <linearGradient id="topGoldRibbon" x1="0" y1="0" x2="340" y2="165" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f8f2e4" />
            <stop offset="1" stopColor="#efe3c8" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="topGoldStreak" x1="0" y1="155" x2="420" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#b88e2d" />
            <stop offset="0.5" stopColor="#e3c066" />
            <stop offset="1" stopColor="#a37b1d" />
          </linearGradient>
        </defs>
      </svg>

      {/* Bottom-Right Golden Wave Curve (Desktop) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 500 220"
        fill="none"
        className="pointer-events-none fixed bottom-0 right-0 w-80 xl:w-[460px] z-0 hidden lg:block"
      >
        <path
          d="M500 220H40C185 170 330 105 500 10V220Z"
          fill="url(#botGoldWave)"
        />
        <path
          d="M120 220C260 165 385 100 500 35V62C395 125 275 182 155 220H120Z"
          fill="#f4e2b2"
          opacity="0.7"
        />
        <defs>
          <linearGradient id="botGoldWave" x1="40" y1="220" x2="500" y2="10" gradientUnits="userSpaceOnUse">
            <stop stopColor="#d4af37" stopOpacity="0.75" />
            <stop offset="0.6" stopColor="#b88e2d" stopOpacity="0.9" />
            <stop offset="1" stopColor="#8c6b1c" />
          </linearGradient>
        </defs>
      </svg>

      {/* Top-Right Language Pill */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-4 sm:pt-5 flex justify-end">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-[#e6dcc8] shadow-xs text-xs font-bold text-slate-700">
          <Globe className="w-3.5 h-3.5 text-[#8c6b1c]" />
          <span>বাংলা</span>
        </div>
      </div>

      {/* Main Split-Screen Container */}
      <div className="relative z-10 flex-1 flex items-center justify-center w-full max-w-7xl mx-auto px-4 sm:px-8 py-4 lg:py-6">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
          {/* LEFT HERO SECTION (PC / Desktop Only) */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:flex lg:col-span-6 flex-col items-center text-center px-2"
          >
            {/* Brand Logo + Title */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="w-20 h-20 rounded-2xl bg-white/90 border border-amber-200/70 p-2 shadow-md mb-3 flex items-center justify-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.webp" alt={shopName} className="w-full h-full object-contain" />
            </motion.div>

            <h2 className="text-3xl xl:text-4xl font-black text-[#0f293a] tracking-tight">
              {shopName}
            </h2>
            <p className="text-xs xl:text-sm font-semibold text-slate-700 mt-1">
              অনুমোদিত জিমেইল ও পাসওয়ার্ড দিয়ে স্মার্ট ইআরপিতে প্রবেশ করুন
            </p>

            {/* Headline */}
            <div className="mt-6 space-y-1">
              <h1 className="text-4xl xl:text-5xl font-black text-[#0f293a] tracking-tight leading-none font-sans">
                Rod &amp; Cement
              </h1>
              <p className="text-2xl xl:text-3xl font-black text-[#b88e2d] tracking-tight font-sans">
                Shop Management System
              </p>
              <p className="text-base font-bold italic text-slate-800 pt-1.5 font-sans">
                Manage Your Business Smartly
                <br />
                with {shopName}
              </p>
            </div>

            {/* 4 Feature Pills Row */}
            <div className="grid grid-cols-4 gap-3 mt-7 w-full max-w-lg">
              {FEATURE_PILLS.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <motion.div
                    key={feat.title}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + idx * 0.06 }}
                    whileHover={{ y: -4, scale: 1.03 }}
                    className="rounded-2xl bg-white/85 backdrop-blur-md border border-[#e5d5b3] p-3 shadow-sm hover:shadow-md hover:border-[#b88e2d] transition-all flex flex-col items-center text-center cursor-default"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-amber-50 border border-amber-200/80 flex items-center justify-center text-[#b88e2d] mb-2">
                      <Icon className="w-5 h-5" />
                    </div>
                    <p className="text-[11px] font-black text-slate-800 leading-tight font-sans">
                      {feat.title}
                    </p>
                    <p className="text-[10.5px] font-bold text-slate-600 leading-tight font-sans">
                      {feat.subtitle}
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Signature Tag */}
            <p className="mt-10 text-base font-black italic text-[#0f293a]/90 tracking-wide font-sans">
              Build a Better Tomorrow
            </p>
          </motion.div>

          {/* RIGHT LOGIN CARD (PC + Mobile) */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="lg:col-span-6 flex justify-center w-full"
          >
            <div className="w-full max-w-[430px] bg-white/94 backdrop-blur-2xl border border-[#e4cf9c] rounded-[30px] p-5 sm:p-7 shadow-[0_24px_70px_-15px_rgba(15,41,58,0.22)] relative overflow-hidden transition-shadow duration-300 hover:shadow-[0_28px_75px_-12px_rgba(184,142,45,0.26)]">
              {/* Top Gradient Accent */}
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#0f293a] via-[#b88e2d] to-[#e6c465]" />

              {/* Card Header */}
              <div className="text-center mb-5">
                <motion.div
                  whileHover={{ scale: 1.07, rotate: [0, -3, 3, 0] }}
                  transition={{ duration: 0.35 }}
                  className="inline-flex items-center justify-center w-16 h-16 sm:w-18 sm:h-18 mb-2.5 rounded-2xl bg-gradient-to-br from-[#faf8f5] to-amber-50 border border-amber-200/80 p-1.5 shadow-sm cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo.webp" alt={shopName} className="w-full h-full object-contain" />
                </motion.div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight">{shopName}</h2>
                <p className="text-xs text-slate-500 font-semibold mt-0.5">
                  স্বপ্নের বাড়ি, এখন আরও কাছে
                </p>
                <div className="flex items-center justify-center gap-2 mt-2.5">
                  <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#d4af37]/60" />
                  <Home className="w-3.5 h-3.5 text-[#b88e2d]" />
                  <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#d4af37]/60" />
                </div>
              </div>

              {/* Pill Tab Switcher */}
              <div className="relative grid grid-cols-2 gap-1 bg-[#f5f1e8] p-1 rounded-full mb-5 border border-[#e6dcc8]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMessage(null);
                  }}
                  className={cn(
                    'relative z-10 py-2 px-3 rounded-full text-xs font-black transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                    authTab === 'login' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {authTab === 'login' && (
                    <motion.span
                      layoutId="authTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#b88e2d] to-[#e0b84c] shadow-sm -z-10"
                    />
                  )}
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>লগইন করুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMessage(null);
                  }}
                  className={cn(
                    'relative z-10 py-2 px-3 rounded-full text-xs font-black transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                    authTab === 'register' ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {authTab === 'register' && (
                    <motion.span
                      layoutId="authTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#8c6b1c] to-[#d4af37] shadow-sm -z-10"
                    />
                  )}
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>নতুন অ্যাকাউন্ট খুলুন</span>
                </button>
              </div>

              <AnimatePresence mode="wait">
                {authTab === 'login' ? (
                  <motion.div
                    key="login-tab"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <AnimatePresence>
                      {errorMessage && (
                        <motion.div
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-start gap-2 font-bold"
                        >
                          <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
                          <span className="leading-snug">{errorMessage}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <form onSubmit={handleSubmit} className="space-y-3.5">
                      {/* Email / Username Input */}
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <Mail className="w-4 h-4 text-[#8c6b1c] group-focus-within:scale-110 transition-transform" />
                        </div>
                        <Input
                          type="text"
                          required
                          autoFocus
                          placeholder="ইমেইল ঠিকানা (Email Address)"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          data-no-bangla="true"
                          lang="en"
                          dir="ltr"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="no-bangla pl-11 pr-4 bg-[#faf8f4] border-[#e2d7c2] hover:border-[#b88e2d]/70 focus:bg-white focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20 text-xs sm:text-sm h-11 rounded-full transition-all font-sans font-medium"
                        />
                      </div>

                      {/* Password Input + Fingerprint Button Beside It */}
                      <div className="space-y-1.5 group">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                              <Lock className="w-4 h-4 text-slate-500 group-focus-within:text-[#b88e2d] group-focus-within:scale-110 transition-all" />
                            </div>
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              required
                              placeholder="পাসওয়ার্ড"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              onKeyUp={handleKeyUp}
                              onKeyDown={handleKeyUp}
                              data-no-bangla="true"
                              lang="en"
                              dir="ltr"
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              className="no-bangla pl-11 pr-10 bg-[#faf8f4] border-[#e2d7c2] hover:border-[#b88e2d]/70 focus:bg-white focus:border-[#b88e2d] focus:ring-2 focus:ring-[#b88e2d]/20 text-xs sm:text-sm h-11 rounded-full transition-all font-sans font-medium"
                            />
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                              title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.07 }}
                            whileTap={{ scale: 0.92 }}
                            disabled={isBiometricLoading || isSubmitting}
                            onClick={handleFingerprintTrigger}
                            title={
                              savedBiometric
                                ? `ফিঙ্গারপ্রিন্ট দিয়ে লগইন (${savedBiometric.identifier})`
                                : 'ফিঙ্গারপ্রিন্ট লগইন চালু করুন'
                            }
                            aria-label="ফিঙ্গারপ্রিন্ট লগইন"
                            className={cn(
                              'relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer shadow-xs',
                              savedBiometric
                                ? 'bg-gradient-to-br from-[#0f293a] via-[#1c3b4d] to-[#594414] text-amber-300 border-amber-400/60 shadow-md'
                                : enableBiometricOnLogin
                                  ? 'bg-gradient-to-br from-[#8c6b1c] to-[#d4af37] text-white border-amber-500 shadow-md'
                                  : 'bg-amber-50 hover:bg-amber-100 text-[#8c6b1c] border-[#e2d7c2]'
                            )}
                          >
                            {isBiometricLoading ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <Fingerprint className="w-5 h-5" />
                            )}
                          </motion.button>
                        </div>

                        {capsLockOn && (
                          <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] font-bold flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                            <span>কিবোর্ডে Caps Lock অন রয়েছে</span>
                          </div>
                        )}
                      </div>

                      {/* Remember Me & Forgot Password */}
                      <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-[#b88e2d] focus:ring-[#b88e2d] cursor-pointer accent-[#b88e2d]"
                          />
                          <span className="text-xs font-semibold text-slate-600">
                            Remember Me
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            toast.info('পাসওয়ার্ড রিসেট করতে দোকানের অ্যাডমিন বা সাপোর্টের সাথে যোগাযোগ করুন।')
                          }
                          className="text-xs font-bold text-[#9a741c] hover:underline cursor-pointer"
                        >
                          পাসওয়ার্ড ভুলে গেছেন?
                        </button>
                      </div>

                      {/* Login Submit Pill Button */}
                      <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}>
                        <Button
                          type="submit"
                          disabled={isSubmitting}
                          className="group w-full h-11.5 bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#e0b84c] hover:from-[#7a5b14] hover:via-[#a37c22] hover:to-[#cfa539] text-white font-black text-sm rounded-full shadow-lg shadow-[#b88e2d]/30 gap-2 cursor-pointer transition-all"
                        >
                          {isSubmitting ? (
                            <span className="flex items-center gap-2">
                              <Loader2 className="w-4 h-4 animate-spin text-white" />
                              <span>লগইন করা হচ্ছে...</span>
                            </span>
                          ) : (
                            <>
                              <span>লগইন করুন</span>
                              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                            </>
                          )}
                        </Button>
                      </motion.div>
                    </form>

                    {/* Divider "অথবা" + Glowing Circular Fingerprint Login */}
                    <div className="mt-5">
                      <div className="relative flex items-center justify-center mb-4">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span className="px-3 text-[11px] font-bold text-slate-500">অথবা</span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={handleFingerprintTrigger}
                        disabled={isBiometricLoading || isSubmitting}
                        className="w-full flex items-center justify-center gap-3.5 py-2.5 px-4 rounded-2xl bg-[#faf6ec] hover:bg-amber-50/90 border border-[#ead9b4] transition-all cursor-pointer group"
                      >
                        <div className="relative w-12 h-12 rounded-full bg-gradient-to-br from-[#f8e6b8] to-[#ebd089] border-2 border-[#d4af37]/60 flex items-center justify-center shadow-sm shrink-0">
                          {isBiometricLoading ? (
                            <Loader2 className="w-6 h-6 animate-spin text-[#8c6b1c]" />
                          ) : (
                            <Fingerprint className="w-7 h-7 text-[#8c6b1c] group-hover:scale-110 transition-transform" />
                          )}
                          <span className="absolute -inset-1 rounded-full border border-[#d4af37]/50 animate-ping opacity-25 pointer-events-none" />
                        </div>
                        <div className="text-left">
                          <p className="text-xs sm:text-sm font-black text-slate-900 font-sans">
                            Fingerprint Login
                          </p>
                          <p className="text-[11px] text-slate-500 font-semibold">
                            {savedBiometric
                              ? `টাচ করুন (${savedBiometric.identifier})`
                              : enableBiometricOnLogin
                                ? 'লগইন করলেই ফিঙ্গারপ্রিন্ট সেভ হবে ✓'
                                : 'Touch the sensor to login'}
                          </p>
                        </div>
                      </motion.button>

                      {savedBiometric && (
                        <div className="mt-2 flex items-center justify-center gap-2 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ফিঙ্গারপ্রিন্ট সক্রিয়</span>
                          <button
                            type="button"
                            onClick={handleRemoveBiometric}
                            className="text-rose-500 hover:text-rose-700 underline ml-1 cursor-pointer"
                          >
                            সরান
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="register-tab"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    {errorMessage && (
                      <div className="mb-3.5 p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-start gap-2 font-bold">
                        <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    {!otpSent ? (
                      <form onSubmit={handleRegisterShop} className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-700 block">দোকান / প্রতিষ্ঠানের নাম</label>
                          <Input
                            value={regBusinessName}
                            onChange={(e) => setRegBusinessName(e.target.value)}
                            placeholder="যেমন: মেসার্স করিম এন্টারপ্রাইজ"
                            className="h-10 rounded-xl text-xs bg-[#faf8f4] border-[#e2d7c2]"
                            required
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700 block">আপনার নাম</label>
                            <Input
                              value={regOwnerName}
                              onChange={(e) => setRegOwnerName(e.target.value)}
                              placeholder="মালিকের নাম"
                              className="h-10 rounded-xl text-xs bg-[#faf8f4] border-[#e2d7c2]"
                              required
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700 block">মোবাইল নম্বর</label>
                            <Input
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="017XXXXXXXX"
                              className="h-10 rounded-xl text-xs bg-[#faf8f4] border-[#e2d7c2]"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-700 block">ইমেইল / জিমেইল (লগইনের জন্য)</label>
                          <Input
                            type="email"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="example@gmail.com"
                            className="h-10 rounded-xl text-xs bg-[#faf8f4] border-[#e2d7c2]"
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-700 block">পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
                          <Input
                            type="password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="••••••••"
                            className="h-10 rounded-xl text-xs bg-[#faf8f4] border-[#e2d7c2]"
                            required
                          />
                        </div>
                        <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}>
                          <Button
                            type="submit"
                            disabled={otpSending || isSubmitting}
                            className="group w-full h-11 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm rounded-full shadow-md gap-2 cursor-pointer mt-1"
                          >
                            {otpSending ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-white" />
                                <span>জিমেইলে OTP পাঠানো হচ্ছে...</span>
                              </span>
                            ) : (
                              <>
                                <span>ফ্রি দোকান চালু করুন</span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                              </>
                            )}
                          </Button>
                        </motion.div>
                      </form>
                    ) : (
                      <motion.form
                        key="desktop-otp-step"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22 }}
                        onSubmit={handleRegisterShop}
                        className="space-y-4"
                      >
                        <div className="p-4 rounded-2xl bg-gradient-to-b from-amber-50/90 to-white border border-[#d4af37]/45 text-center space-y-2">
                          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-[#b88e2d] to-[#d4af37] text-white flex items-center justify-center shadow-md shadow-[#b88e2d]/25">
                            <Mail className="w-6 h-6" />
                          </div>
                          <h3 className="text-sm font-black text-slate-900">জিমেইল ভেরিফিকেশন (OTP)</h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-bold text-[#8c6b1c]">{regEmail}</span> ঠিকানায় ৬ সংখ্যার OTP কোড পাঠানো হয়েছে। কোডটি নিচে দিন:
                          </p>
                          <div className="pt-1">
                            <Input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              autoFocus
                              value={regOtp}
                              onChange={(e) => setRegOtp(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 6))}
                              placeholder="• • • • • •"
                              className="h-12 rounded-xl text-lg font-black tracking-[0.45em] text-center bg-white border-[#d4af37]/60 focus:border-[#b88e2d] font-mono"
                              required
                            />
                          </div>
                          <div className="flex items-center justify-between pt-1 text-[11px]">
                            <button
                              type="button"
                              onClick={handleBackToRegisterForm}
                              className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              ← তথ্য পরিবর্তন করুন
                            </button>
                            <button
                              type="button"
                              onClick={handleSendRegistrationOtp}
                              disabled={otpSending || otpCooldown > 0}
                              className="font-bold text-[#9a741c] hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              {otpSending
                                ? 'পাঠানো হচ্ছে...'
                                : otpCooldown > 0
                                  ? `আবার পাঠান (${otpCooldown}s)`
                                  : 'আবার OTP পাঠান'}
                            </button>
                          </div>
                        </div>

                        <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}>
                          <Button
                            type="submit"
                            disabled={isSubmitting || regOtp.length < 6}
                            className="group w-full h-11 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm rounded-full shadow-md gap-2 cursor-pointer"
                          >
                            {isSubmitting ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-white" />
                                <span>যাচাই করে দোকান খোলা হচ্ছে...</span>
                              </span>
                            ) : (
                              <>
                                <span>OTP ভেরিফাই করে দোকান খুলুন</span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                              </>
                            )}
                          </Button>
                        </motion.div>
                      </motion.form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Android / iPhone Supported Install Trigger */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.dispatchEvent(new Event('trigger-pwa-install'));
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-[#8c6b1c] transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Android / iPhone সাপোর্টেড • অ্যাপ ইনস্টল</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bottom Footer */}
      <footer className="relative z-10 w-full py-3 px-4 text-center text-[11px] font-semibold text-slate-600 bg-white/60 backdrop-blur-xs border-t border-[#e8dfd0]/70">
        © ২০২৬ {shopName}. All rights reserved. &nbsp;|&nbsp; Privacy Policy &nbsp;|&nbsp; Terms of Service &nbsp;|&nbsp; Help
      </footer>
    </div>
    </>
  );
}
