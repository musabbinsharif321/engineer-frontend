'use client';

import React, { useEffect, useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  X,
  ArrowRight,
  AlertCircle,
  Loader2,
  KeyRound,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { toEnglishDigits } from '@/lib/bengaliUtils';

interface ForgotPasswordModalProps {
  open: boolean;
  initialEmail?: string;
  lang?: 'bn' | 'en';
  onClose: () => void;
  onResetSuccess: (email: string) => void;
}

const COPY = {
  bn: {
    title: 'পাসওয়ার্ড রিসেট করুন',
    step1Sub: 'আপনার নিবন্ধিত ইমেইল/জিমেইল ঠিকানা দিন। আমরা ৬ সংখ্যার OTP কোড পাঠাব।',
    step2Sub: 'ঠিকানায় ৬ সংখ্যার OTP কোড পাঠানো হয়েছে। নিচে OTP এবং নতুন পাসওয়ার্ড দিন।',
    emailLabel: 'নিবন্ধিত ইমেইল ঠিকানা',
    emailPlaceholder: 'example@gmail.com',
    otpLabel: '৬ সংখ্যার OTP কোড',
    otpHint: 'ইনবক্সে না পেলে Spam/Junk ফোল্ডার চেক করুন।',
    newPassLabel: 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)',
    newPassPlaceholder: 'নতুন পাসওয়ার্ড লিখুন',
    confirmPassLabel: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
    confirmPassPlaceholder: 'পাসওয়ার্ডটি আবার লিখুন',
    sendOtpBtn: 'ইমেইলে OTP পাঠান',
    sendingOtp: 'OTP পাঠানো হচ্ছে...',
    resetBtn: 'পাসওয়ার্ড পরিবর্তন করুন',
    resetting: 'পাসওয়ার্ড পরিবর্তন হচ্ছে...',
    resendOtp: 'আবার OTP পাঠান',
    changeEmail: 'ইমেইল পরিবর্তন করুন',
    invalidEmail: 'অনুগ্রহ করে একটি সঠিক ইমেইল/জিমেইল ঠিকানা দিন।',
    invalidOtp: 'অনুগ্রহ করে ইমেইলে পাওয়া ৬ সংখ্যার সঠিক OTP কোডটি দিন।',
    shortPass: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    mismatchPass: 'নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মেলেনি।',
    otpSentFallback: 'আপনার ইমেইলে ৬ সংখ্যার OTP কোড পাঠানো হয়েছে!',
    resetSuccessFallback: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
    sendErrFallback: 'OTP পাঠানো যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    resetErrFallback: 'পাসওয়ার্ড পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।',
  },
  en: {
    title: 'Reset Password',
    step1Sub: 'Enter your registered email address. We will send a 6-digit OTP code.',
    step2Sub: 'We sent a 6-digit OTP code to this email. Enter the OTP and your new password below.',
    emailLabel: 'Registered Email Address',
    emailPlaceholder: 'example@gmail.com',
    otpLabel: '6-Digit OTP Code',
    otpHint: 'Check your Spam/Junk folder if not in Inbox.',
    newPassLabel: 'New Password (min 6 characters)',
    newPassPlaceholder: 'Enter new password',
    confirmPassLabel: 'Confirm New Password',
    confirmPassPlaceholder: 'Re-enter new password',
    sendOtpBtn: 'Send OTP to Email',
    sendingOtp: 'Sending OTP...',
    resetBtn: 'Reset Password',
    resetting: 'Resetting password...',
    resendOtp: 'Resend OTP',
    changeEmail: 'Change email',
    invalidEmail: 'Please enter a valid email address.',
    invalidOtp: 'Please enter the 6-digit OTP sent to your email.',
    shortPass: 'New password must be at least 6 characters.',
    mismatchPass: 'Passwords do not match.',
    otpSentFallback: 'A 6-digit OTP code has been sent to your email!',
    resetSuccessFallback: 'Password reset successfully! Please log in with your new password.',
    sendErrFallback: 'Could not send OTP. Please try again.',
    resetErrFallback: 'Could not reset password. Please try again.',
  },
};

export function ForgotPasswordModal({
  open,
  initialEmail = '',
  lang = 'bn',
  onClose,
  onResetSuccess,
}: ForgotPasswordModalProps) {
  const t = COPY[lang];
  const [step, setStep] = useState<'email' | 'verify'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const prefill = initialEmail && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(initialEmail.trim())
        ? initialEmail.trim()
        : '';
      setEmail(prefill);
      setStep('email');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPass(false);
      setShowConfirmPass(false);
      setErrorMsg(null);
      setInfoMsg(null);
    }
  }, [open, initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sendingOtp && !resetting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, sendingOtp, resetting, onClose]);

  if (!open) return null;

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setErrorMsg(t.invalidEmail);
      return;
    }

    try {
      setSendingOtp(true);
      const res = await api.auth.sendPasswordResetOtp({ email: cleanEmail });
      setEmail(cleanEmail);
      setStep('verify');
      setCooldown(res.cooldown || 60);
      const msg = res.message || t.otpSentFallback;
      setInfoMsg(msg);
      toast.success(msg);
    } catch (err: any) {
      const msg = err?.message || t.sendErrFallback;
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = toEnglishDigits(otp).replace(/\D/g, '');

    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg(t.invalidOtp);
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg(t.shortPass);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t.mismatchPass);
      return;
    }

    try {
      setResetting(true);
      const res = await api.auth.resetPasswordWithOtp({
        email: cleanEmail,
        otp: cleanOtp,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      toast.success(res.message || t.resetSuccessFallback);
      onResetSuccess(cleanEmail);
      onClose();
    } catch (err: any) {
      const msg = err?.message || t.resetErrFallback;
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs font-bengali"
      onClick={() => {
        if (!sendingOtp && !resetting) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white border border-[#e6dcc8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Golden Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#8c6b1c] via-[#e0b84c] to-[#b88e2d]" />

        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#b88e2d] to-[#e0b84c] text-white flex items-center justify-center shadow-md shadow-[#b88e2d]/25 shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 leading-tight">{t.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {step === 'email' ? (
                    t.step1Sub
                  ) : (
                    <>
                      <span className="font-bold text-[#8c6b1c] break-all">{email}</span> {t.step2Sub}
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={sendingOtp || resetting}
              aria-label="Close"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && !errorMsg && step === 'verify' && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">{t.emailLabel}</label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla w-full h-11 pl-10 pr-4 rounded-xl bg-[#faf8f4] border border-[#e2d7c2] focus:border-[#b88e2d] focus:bg-white focus:ring-2 focus:ring-[#b88e2d]/20 text-sm text-slate-900 outline-none font-sans transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingOtp}
                className="w-full h-11 rounded-full bg-gradient-to-r from-[#8c6b1c] via-[#b88e2d] to-[#e0b84c] hover:from-[#7a5b14] hover:via-[#a37c22] hover:to-[#cfa539] text-white font-bold text-sm shadow-lg shadow-[#b88e2d]/25 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
              >
                {sendingOtp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.sendingOtp}</span>
                  </>
                ) : (
                  <>
                    <span>{t.sendOtpBtn}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              {/* OTP Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">{t.otpLabel}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  required
                  value={otp}
                  onChange={(e) =>
                    setOtp(toEnglishDigits(e.target.value).replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="• • • • • •"
                  className="w-full h-12 rounded-xl bg-[#faf8f4] border border-[#d4af37]/60 focus:border-[#b88e2d] focus:bg-white focus:ring-2 focus:ring-[#b88e2d]/20 text-lg font-black tracking-[0.45em] text-center text-slate-900 outline-none font-mono transition-all"
                />
                <div className="flex items-center justify-between text-[11px] pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email');
                      setOtp('');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>{t.changeEmail}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendOtp()}
                    disabled={sendingOtp || cooldown > 0}
                    className="font-bold text-[#9a741c] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {sendingOtp
                      ? t.sendingOtp
                      : cooldown > 0
                        ? `${t.resendOtp} (${cooldown}s)`
                        : t.resendOtp}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">{t.otpHint}</p>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">{t.newPassLabel}</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.newPassPlaceholder}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla w-full h-11 pl-10 pr-10 rounded-xl bg-[#faf8f4] border border-[#e2d7c2] focus:border-[#b88e2d] focus:bg-white focus:ring-2 focus:ring-[#b88e2d]/20 text-sm text-slate-900 outline-none font-sans transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">{t.confirmPassLabel}</label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t.confirmPassPlaceholder}
                    data-no-bangla="true"
                    lang="en"
                    dir="ltr"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="no-bangla w-full h-11 pl-10 pr-10 rounded-xl bg-[#faf8f4] border border-[#e2d7c2] focus:border-[#b88e2d] focus:bg-white focus:ring-2 focus:ring-[#b88e2d]/20 text-sm text-slate-900 outline-none font-sans transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={resetting || otp.length < 6}
                className="w-full h-11 mt-1 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
              >
                {resetting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.resetting}</span>
                  </>
                ) : (
                  <>
                    <span>{t.resetBtn}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
