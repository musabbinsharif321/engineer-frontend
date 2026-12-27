import type { Metadata, Viewport } from 'next';
import { Inter, Hind_Siliguri } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
import { AuthProvider } from '@/lib/authContext';
import { ShopSettingsProvider } from '@/lib/shopSettingsContext';
import { LanguageProvider } from '@/lib/languageContext';
import { BanglaInputProvider } from '@/components/BanglaInputProvider';
import { PwaManager } from '@/components/PwaManager';
import { NumberInputWheelDisable } from '@/components/NumberInputWheelDisable';
import { TopProgressBar } from '@/components/TopProgressBar';
import { PersistentShellProvider } from '@/components/PersistentShellProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const hindSiliguri = Hind_Siliguri({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['bengali'],
  variable: '--font-bengali',
});

export const viewport: Viewport = {
  themeColor: '#b88e2d',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'HTS GHOR - স্মার্ট বিজনেস ইআরপি',
  description: 'HTS GHOR - সম্পূর্ণ ডিজিটাল ক্রয়-বিক্রয়, স্টক ও হিসাব পরিচালনা ব্যবস্থা',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'HTS GHOR',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/logo.webp', type: 'image/webp' },
    ],
    shortcut: '/logo.webp',
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={cn(inter.variable, hindSiliguri.variable, "font-bengali")} suppressHydrationWarning>
      <body suppressHydrationWarning className="bg-[#faf8f5] text-[#2e2316] min-h-screen antialiased">
        <TopProgressBar />
        <AuthProvider>
          <ShopSettingsProvider>
            <LanguageProvider>
              <BanglaInputProvider>
                <PersistentShellProvider>
                  {children}
                </PersistentShellProvider>
                <NumberInputWheelDisable />
                <PwaManager />
                <Toaster position="top-center" richColors />
              </BanglaInputProvider>
            </LanguageProvider>
          </ShopSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

