'use client';

import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Download,
  Smartphone,
  Share,
  PlusSquare,
  Printer,
  Copy,
  CheckCircle2,
  QrCode,
  ArrowRight,
  Monitor,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const emptySubscribe = () => () => {};

export default function InstallPage() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installUrl, setInstallUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const ua = isClient ? window.navigator.userAgent.toLowerCase() : '';
  const isIosDevice = isClient && /iphone|ipad|ipod/.test(ua);
  const isAndroidDevice = isClient && /android/.test(ua);
  const isNonSafariIos =
    isIosDevice && /crios|fxios|edgios|fban|fbav|instagram|whatsapp/.test(ua);
  const isStandalone =
    isClient &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/install`;
    setInstallUrl(url);

    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      color: {
        dark: '#2e2316',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'H',
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      toast.success('HTS GHOR অ্যাপ সফলভাবে ইনস্টল হয়েছে!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }

    // Fallback to PwaManager's native guide modal
    window.dispatchEvent(new Event('trigger-pwa-install'));
  }, [deferredPrompt]);

  const handleCopyLink = useCallback(async () => {
    const target = installUrl || (typeof window !== 'undefined' ? window.location.href : '');
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      toast.success('ইনস্টল লিঙ্ক কপি করা হয়েছে!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('লিঙ্ক কপি করা যায়নি।');
    }
  }, [installUrl]);

  const handleDownloadQr = useCallback(() => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'hts-ghor-app-install-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success('QR কোড ইমেজ ডাউনলোড হয়েছে!');
  }, [qrDataUrl]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const alreadyInstalled = isStandalone || isInstalled;

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2e2316] font-bengali px-4 py-8 sm:py-12 print:bg-white print:py-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top brand header (hidden on print, poster has its own) */}
        <div className="text-center space-y-3 print:hidden">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-white shadow-[0_10px_30px_rgba(184,142,45,0.18)] border border-[#d4af37]/40 p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.webp" alt="HTS GHOR" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2e2316]">
              HTS GHOR অ্যাপ ইনস্টল করুন
            </h1>
            <p className="text-sm sm:text-base text-[#6b5a45] mt-1">
              Android ও iPhone — দুই ধরনের ফোনেই সরাসরি হোম স্ক্রিনে অ্যাপ হিসেবে ব্যবহার করুন
            </p>
          </div>
        </div>

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* LEFT: Install Actions & Device Guide (hidden on print) */}
          <div className="space-y-4 print:hidden">
            {/* Primary Install Card */}
            <div className="bg-white rounded-3xl p-6 shadow-[0_12px_36px_rgba(184,142,45,0.12)] border border-[#d4af37]/30 space-y-4">
              {alreadyInstalled ? (
                <div className="text-center space-y-3 py-2">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h2 className="text-lg font-bold text-emerald-700">
                    অ্যাপটি ইতিমধ্যেই ইনস্টল করা আছে!
                  </h2>
                  <p className="text-xs text-[#6b5a45]">
                    আপনি চাইলে এখন সরাসরি অ্যাপে প্রবেশ করে কাজ শুরু করতে পারেন।
                  </p>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a17b22] hover:to-[#c29b27] text-white font-bold text-sm py-3 px-5 rounded-2xl shadow-md shadow-[#b88e2d]/20 transition-all"
                  >
                    অ্যাপে প্রবেশ করুন
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#b88e2d]/10 text-[#8a6614] flex items-center justify-center flex-shrink-0">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-bold text-base text-[#2e2316]">
                        {isIosDevice
                          ? 'iPhone / iPad ইনস্টল গাইড'
                          : isAndroidDevice
                            ? 'Android ফোনে ইনস্টল করুন'
                            : 'এক ক্লিকেই অ্যাপ ইনস্টল করুন'}
                      </h2>
                      <p className="text-xs text-[#6b5a45]">
                        কোনো Play Store বা APK ছাড়াই হালকা ও দ্রুত অ্যাপ
                      </p>
                    </div>
                  </div>

                  {/* Non-Safari iOS warning */}
                  {isNonSafariIos && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
                        <p className="font-semibold">
                          আপনি এখন অন্য অ্যাপের ব্রাউজারে আছেন। iPhone-এ ইনস্টল করতে নিচের লিঙ্কটি কপি করে <strong>Safari</strong> ব্রাউজারে খুলুন।
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Safari-তে খোলার লিঙ্ক কপি করুন
                      </button>
                    </div>
                  )}

                  {/* Big Install Button for Android / Desktop */}
                  {!isIosDevice && (
                    <button
                      type="button"
                      onClick={handleInstallClick}
                      className="w-full bg-gradient-to-r from-[#b88e2d] to-[#d4af37] hover:from-[#a17b22] hover:to-[#c29b27] text-white font-bold text-base py-3.5 px-5 rounded-2xl shadow-lg shadow-[#b88e2d]/25 flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <Download className="w-5 h-5" />
                      অ্যাপ ইনস্টল করুন
                    </button>
                  )}

                  {/* Step-by-step instructions based on OS */}
                  {isIosDevice ? (
                    <div className="space-y-3 bg-amber-50/70 p-4 rounded-2xl border border-amber-200/70 text-xs text-[#2e2316]">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#b88e2d] text-white font-bold flex items-center justify-center flex-shrink-0">
                          ১
                        </span>
                        <p>
                          নিচের <strong>Share</strong> (<Share className="w-3.5 h-3.5 inline text-blue-600" />) বাটনে ট্যাপ করুন।
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#b88e2d] text-white font-bold flex items-center justify-center flex-shrink-0">
                          ২
                        </span>
                        <p>
                          মেনু থেকে <strong>&quot;Add to Home Screen&quot;</strong> (<PlusSquare className="w-3.5 h-3.5 inline text-slate-700" />) সিলেক্ট করুন।
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#b88e2d] text-white font-bold flex items-center justify-center flex-shrink-0">
                          ৩
                        </span>
                        <p>
                          উপরে ডান পাশে <strong>&quot;Add&quot;</strong> বাটনে ট্যাপ করলেই অ্যাপটি হোম স্ক্রিনে চলে আসবে।
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5 bg-[#faf8f5] p-4 rounded-2xl border border-[#e6dcc8] text-xs text-[#4a3b2a]">
                      <p className="font-bold text-[#8a6614] flex items-center gap-1.5">
                        <Monitor className="w-4 h-4" />
                        পপআপ না আসলে ম্যানুয়ালি যেভাবে করবেন:
                      </p>
                      <p>১. Chrome/Edge ব্রাউজারের উপরে ডান পাশে <strong>⋮ (মেনু)</strong> বাটনে ট্যাপ করুন।</p>
                      <p>২. <strong>&quot;Install app&quot;</strong> অথবা <strong>&quot;Add to Home screen&quot;</strong> সিলেক্ট করুন।</p>
                      <p>৩. কনফার্ম করলেই ফোনের হোম স্ক্রিনে অ্যাপ আইকন চলে আসবে।</p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Extra link back to login */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white/80 rounded-2xl px-4 py-3 border border-[#e6dcc8]">
              <span className="text-xs text-[#6b5a45]">
                ইনস্টল না করে ব্রাউজারেই ব্যবহার করতে চান?
              </span>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8a6614] hover:text-[#6e500d]"
              >
                লগইন পেজে যান
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* RIGHT: Printable QR Code Poster Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-[0_12px_36px_rgba(184,142,45,0.12)] border border-[#d4af37]/35 text-center space-y-4 print:shadow-none print:border-2 print:border-[#2e2316] print:max-w-sm print:mx-auto">
            <div className="flex flex-col items-center gap-2">
              <div className="hidden print:flex items-center justify-center w-16 h-16 rounded-2xl border border-[#d4af37]/50 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.webp" alt="HTS GHOR" className="w-full h-full object-contain" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#b88e2d]/10 text-[#8a6614] text-xs font-bold print:bg-transparent">
                <QrCode className="w-3.5 h-3.5" />
                QR স্ক্যান করে ইনস্টল করুন
              </div>
              <h2 className="text-xl font-bold text-[#2e2316] hidden print:block">
                HTS GHOR অ্যাপ
              </h2>
              <p className="text-xs text-[#6b5a45]">
                ফোনের ক্যামেরা দিয়ে নিচের QR কোডটি স্ক্যান করলেই সরাসরি এই ইনস্টল পেজটি ওপেন হবে
              </p>
            </div>

            {/* QR Image */}
            <div className="inline-flex items-center justify-center p-3 bg-white rounded-2xl border-2 border-dashed border-[#d4af37]/60 shadow-inner">
              {qrDataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrDataUrl}
                  alt="HTS GHOR App Install QR Code"
                  className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                />
              ) : (
                <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-xs text-[#8a755c]">
                  QR তৈরি হচ্ছে...
                </div>
              )}
            </div>

            {installUrl && (
              <p className="text-[11px] font-mono text-[#6b5a45] break-all px-2">
                {installUrl}
              </p>
            )}

            <p className="text-[11px] text-[#8a755c] hidden print:block font-semibold">
              Android (Chrome) ও iPhone (Safari) — উভয় ফোনেই কাজ করে
            </p>

            {/* Action Buttons (hidden on print) */}
            <div className="grid grid-cols-3 gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={handlePrint}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#2e2316] hover:bg-[#3f301e] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-[#b88e2d]/15 hover:bg-[#b88e2d]/25 text-[#6e500d] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                সেভ QR
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'কপিড' : 'লিঙ্ক'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
