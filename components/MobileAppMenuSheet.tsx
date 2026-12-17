'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Settings,
  LogOut,
  ShoppingBag,
  TrendingUp,
  Truck,
  BarChart3,
  AlertTriangle,
  Receipt,
  RotateCcw,
  Building2,
  Landmark,
  ArrowUpCircle,
  ArrowDownCircle,
  PlusCircle,
  ArrowRightLeft,
  Wallet,
  HardHat,
  Download,
  CreditCard,
  X,
  Search,
  Zap,
  FileWarning,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';

interface MobileAppMenuSheetProps {
  open: boolean;
  onClose: () => void;
}

interface AppTile {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  adminOnly?: boolean;
  devOnly?: boolean;
}

interface AppSection {
  title: string;
  items: AppTile[];
}

const APP_SECTIONS: AppSection[] = [
  {
    title: 'দ্রুত কাজ',
    items: [
      {
        name: 'POS বিক্রি',
        href: '/pos',
        icon: Zap,
        iconBg: 'bg-gradient-to-br from-amber-100 to-amber-200/80',
        iconColor: 'text-amber-800',
      },
      {
        name: 'ক্রয় এন্ট্রি',
        href: '/purchases',
        icon: Truck,
        iconBg: 'bg-gradient-to-br from-blue-100 to-blue-200/80',
        iconColor: 'text-blue-800',
      },
      {
        name: 'টাকা গ্রহণ',
        href: '/transactions?type=income&action=create',
        icon: ArrowUpCircle,
        iconBg: 'bg-gradient-to-br from-emerald-100 to-emerald-200/80',
        iconColor: 'text-emerald-800',
      },
      {
        name: 'পেমেন্ট দিন',
        href: '/transactions?type=expense&action=create',
        icon: ArrowDownCircle,
        iconBg: 'bg-gradient-to-br from-rose-100 to-rose-200/80',
        iconColor: 'text-rose-800',
      },
      {
        name: 'গ্রাহক বকেয়া',
        href: '/customers/dues',
        icon: FileWarning,
        iconBg: 'bg-gradient-to-br from-orange-100 to-orange-200/80',
        iconColor: 'text-orange-800',
      },
      {
        name: 'কম স্টক',
        href: '/inventory/low-stock',
        icon: AlertTriangle,
        iconBg: 'bg-gradient-to-br from-red-100 to-red-200/80',
        iconColor: 'text-red-700',
      },
      {
        name: 'টাকা যোগ',
        href: '/transactions?type=contra',
        icon: PlusCircle,
        iconBg: 'bg-gradient-to-br from-lime-100 to-lime-200/80',
        iconColor: 'text-lime-800',
      },
      {
        name: 'খরচ এন্ট্রি',
        href: '/expenses',
        icon: Wallet,
        iconBg: 'bg-gradient-to-br from-pink-100 to-rose-200/70',
        iconColor: 'text-rose-700',
      },
    ],
  },
  {
    title: 'ব্যবসা ও খাতা',
    items: [
      {
        name: 'ড্যাশবোর্ড',
        href: '/',
        icon: LayoutDashboard,
        iconBg: 'bg-slate-100',
        iconColor: 'text-slate-700',
      },
      {
        name: 'বিক্রয় চালান',
        href: '/invoices',
        icon: Receipt,
        iconBg: 'bg-amber-50',
        iconColor: 'text-[#8c6b1c]',
      },
      {
        name: 'বিক্রয় অর্ডার',
        href: '/orders',
        icon: ShoppingCart,
        iconBg: 'bg-indigo-50',
        iconColor: 'text-indigo-700',
      },
      {
        name: 'বিক্রয় রিটার্ন',
        href: '/sales/returns',
        icon: RotateCcw,
        iconBg: 'bg-purple-50',
        iconColor: 'text-purple-700',
      },
      {
        name: 'সব পণ্য',
        href: '/inventory',
        icon: Package,
        iconBg: 'bg-teal-50',
        iconColor: 'text-teal-700',
      },
      {
        name: 'গ্রাহক',
        href: '/customers',
        icon: Users,
        iconBg: 'bg-sky-50',
        iconColor: 'text-sky-700',
      },
      {
        name: 'সাপ্লায়ার',
        href: '/suppliers',
        icon: Building2,
        iconBg: 'bg-cyan-50',
        iconColor: 'text-cyan-700',
      },
      {
        name: 'সব লেনদেন',
        href: '/transactions',
        icon: ArrowRightLeft,
        iconBg: 'bg-emerald-50',
        iconColor: 'text-emerald-700',
      },
      {
        name: 'ইঞ্জিনিয়ার',
        href: '/engineers',
        icon: HardHat,
        iconBg: 'bg-yellow-50',
        iconColor: 'text-yellow-700',
      },
      {
        name: 'লোডিং চার্জ',
        href: '/loading-charges',
        icon: Truck,
        iconBg: 'bg-slate-100',
        iconColor: 'text-slate-700',
      },
    ],
  },
  {
    title: 'রিপোর্ট ও সিস্টেম',
    items: [
      {
        name: 'রিপোর্ট হাব',
        href: '/reports?tab=hub',
        icon: BarChart3,
        iconBg: 'bg-violet-50',
        iconColor: 'text-violet-700',
      },
      {
        name: 'বিক্রয় ও লাভ',
        href: '/reports?tab=sales',
        icon: ShoppingBag,
        iconBg: 'bg-amber-50',
        iconColor: 'text-amber-700',
      },
      {
        name: 'আয় বিবরণী',
        href: '/reports?tab=profit_loss',
        icon: TrendingUp,
        iconBg: 'bg-emerald-50',
        iconColor: 'text-emerald-700',
      },
      {
        name: 'দৈনিক ক্লোজিং',
        href: '/reports?tab=daily_closing',
        icon: Landmark,
        iconBg: 'bg-blue-50',
        iconColor: 'text-blue-700',
      },
      {
        name: 'সাবস্ক্রিপশন',
        href: '/subscription',
        icon: CreditCard,
        iconBg: 'bg-fuchsia-50',
        iconColor: 'text-fuchsia-700',
      },
      {
        name: 'সেটিংস',
        href: '/settings',
        icon: Settings,
        iconBg: 'bg-slate-200/80',
        iconColor: 'text-slate-700',
        adminOnly: true,
      },
      {
        name: 'সুপার অ্যাডমিন',
        href: '/super-admin',
        icon: ShieldCheck,
        iconBg: 'bg-purple-100',
        iconColor: 'text-purple-700',
        devOnly: true,
      },
    ],
  },
];

export function MobileAppMenuSheet({ open, onClose }: MobileAppMenuSheetProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, role, isAdmin, isDeveloper, logout } = useAuth();
  const { shopName } = useShopSettings();
  const [query, setQuery] = useState('');

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return APP_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.devOnly && !isDeveloper) return false;
        if (item.adminOnly && !isAdmin && !isDeveloper) return false;
        if (!q) return true;
        return item.name.toLowerCase().includes(q);
      }),
    })).filter((s) => s.items.length > 0);
  }, [query, isAdmin, isDeveloper]);

  const isHrefActive = (href: string) => {
    const [base, qs] = href.split('?');
    if (pathname !== base) return false;
    if (!qs) return true;
    const params = new URLSearchParams(qs);
    let match = true;
    params.forEach((val, key) => {
      if (searchParams?.get(key) !== val) match = false;
    });
    return match;
  };

  const handleLogout = async () => {
    onClose();
    try {
      await logout();
    } catch {
      window.location.href = '/login';
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] md:hidden font-bengali">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Bottom Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            className="absolute inset-x-0 bottom-0 max-h-[88dvh] bg-[#faf8f5] rounded-t-[28px] shadow-[0_-20px_50px_rgba(15,41,58,0.32)] border-t border-[#e8dfd0] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
          >
            {/* Premium Brand Header */}
            <div className="bg-gradient-to-r from-[#0f293a] via-[#1c3b4d] to-[#594414] text-white px-4 pt-2.5 pb-3.5 flex-shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mb-3" />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/95 border border-amber-200/60 p-1.5 flex-shrink-0 flex items-center justify-center shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/logo.webp" alt={shopName} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-white truncate tracking-wide">{shopName}</h2>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-[10px] font-bold text-amber-200">
                        {role === 'developer'
                          ? 'ডেভেলপার'
                          : role === 'manager'
                            ? 'ম্যানেজার'
                            : role === 'staff'
                              ? 'স্টাফ'
                              : 'অ্যাডমিন'}
                      </span>
                      <span className="text-[11px] text-slate-200/85 font-semibold truncate">
                        {user?.full_name || user?.username || ''}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="মেনু বন্ধ করুন"
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-92 flex items-center justify-center text-white transition-all cursor-pointer flex-shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Menu Search */}
              <div className="relative mt-3">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="মেনু খুঁজুন (বিক্রি, বকেয়া, স্টক, রিপোর্ট)..."
                  className="w-full pl-9 pr-8 py-2 text-xs bg-white text-slate-900 placeholder:text-slate-400 rounded-xl border border-white/40 shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-300"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* App Grid Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4 custom-scrollbar">
              {filteredSections.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 font-semibold">
                  কোনো মেনু পাওয়া যায়নি
                </div>
              ) : (
                filteredSections.map((section) => (
                  <div
                    key={section.title}
                    className="bg-white rounded-2xl border border-[#ebe2d3] p-3 shadow-2xs"
                  >
                    <h3 className="text-[11px] font-black text-[#8c6b1c] tracking-wide px-0.5 mb-2.5 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#b88e2d]" />
                      {section.title}
                    </h3>
                    <div className="grid grid-cols-3 min-[380px]:grid-cols-4 gap-2">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const active = isHrefActive(item.href);
                        return (
                          <Link
                            key={item.href + item.name}
                            href={item.href}
                            onClick={() => {
                              setQuery('');
                              onClose();
                            }}
                            className={cn(
                              'relative flex flex-col items-center justify-start gap-1.5 py-2.5 px-1.5 rounded-2xl transition-all active:scale-93 text-center',
                              active
                                ? 'bg-amber-50/90 ring-1.5 ring-[#b88e2d]'
                                : 'hover:bg-slate-50'
                            )}
                          >
                            <div
                              className={cn(
                                'w-11 h-11 rounded-2xl flex items-center justify-center shadow-2xs border border-black/5',
                                active
                                  ? 'bg-gradient-to-br from-[#8c6b1c] to-[#b88e2d] text-white shadow-amber-700/20'
                                  : cn(item.iconBg, item.iconColor)
                              )}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <span
                              className={cn(
                                'text-[11px] leading-tight line-clamp-2',
                                active ? 'font-black text-[#7a5b12]' : 'font-bold text-slate-700'
                              )}
                            >
                              {item.name}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-3.5 py-2.5 bg-white border-t border-[#e8dfd0] flex items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('trigger-pwa-install'));
                  }
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90 text-xs font-black active:scale-95 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-700" />
                <span>অ্যাপ ইনস্টল</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/90 text-xs font-black active:scale-95 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-600" />
                <span>লগ আউট</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
