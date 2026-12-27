'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Package, ShoppingCart, Users, Settings, LogOut, ShoppingBag,
  TrendingUp, ChevronDown, ChevronRight, Truck, BarChart3,
  AlertTriangle, FileText, Receipt, RotateCcw, Building2,
  DollarSign, PieChart, Landmark, ArrowUpCircle, ArrowDownCircle, PlusCircle, BookOpen, ArrowRightLeft, Scale, PanelLeftClose, PanelLeftOpen, Wallet, Percent, HardHat, Download, CreditCard, ShieldCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useTranslation } from '@/lib/languageContext';
import type { TranslationKey } from '@/lib/i18n';

type MenuItem = {
  id: string;
  labelKey: TranslationKey;
  icon: any;
  href?: string;
  children?: { id: string; labelKey: TranslationKey; href: string; icon?: any }[];
};

const menuStructure: MenuItem[] = [
  {
    id: 'dashboard',
    labelKey: 'nav.dashboard',
    icon: LayoutDashboard,
    href: '/',
  },
  {
    id: 'inventory',
    labelKey: 'nav.inventoryGroup',
    icon: Package,
    href: '/inventory',
    children: [
      { id: 'all-products', labelKey: 'nav.allProducts', href: '/inventory', icon: Package },
      { id: 'low-stock', labelKey: 'nav.lowStock', href: '/inventory/low-stock', icon: AlertTriangle },
    ],
  },
  {
    id: 'sales',
    labelKey: 'nav.salesGroup',
    icon: ShoppingCart,
    href: '/orders',
    children: [
      { id: 'customers', labelKey: 'nav.customers', href: '/customers', icon: Users },
      { id: 'orders', labelKey: 'nav.salesOrders', href: '/orders', icon: ShoppingCart },
      { id: 'invoices', labelKey: 'nav.salesInvoices', href: '/invoices', icon: Receipt },
      { id: 'returns', labelKey: 'nav.salesReturns', href: '/sales/returns', icon: RotateCcw },
    ],
  },
  {
    id: 'purchases',
    labelKey: 'nav.purchaseGroup',
    icon: Truck,
    href: '/purchases',
    children: [
      { id: 'suppliers', labelKey: 'nav.suppliers', href: '/suppliers', icon: Building2 },
      { id: 'purchase-invoices', labelKey: 'nav.purchaseInvoices', href: '/purchases', icon: Truck },
    ],
  },
  {
    id: 'transactions',
    labelKey: 'nav.transactionsGroup',
    icon: ArrowUpCircle,
    href: '/transactions',
    children: [
      { id: 'all-tx', labelKey: 'nav.allTransactions', href: '/transactions', icon: ArrowRightLeft },
      { id: 'pay-out', labelKey: 'nav.paymentOut', href: '/transactions?type=expense&action=create', icon: ArrowDownCircle },
      { id: 'pay-in', labelKey: 'nav.paymentIn', href: '/transactions?type=income&action=create', icon: ArrowUpCircle },
      { id: 'add-money', labelKey: 'nav.addMoney', href: '/transactions?type=contra', icon: PlusCircle },
    ],
  },
  {
    id: 'expenses',
    labelKey: 'nav.expenses',
    icon: Wallet,
    href: '/expenses',
  },
  {
    id: 'reports',
    labelKey: 'nav.reportsGroup',
    icon: BarChart3,
    href: '/reports',
    children: [
      { id: 'rep-hub', labelKey: 'nav.reportsHub', href: '/reports?tab=hub', icon: BarChart3 },
      { id: 'rep-sales', labelKey: 'nav.salesProfitReport', href: '/reports?tab=sales', icon: ShoppingBag },
      { id: 'rep-purchases', labelKey: 'nav.purchaseExpenseReport', href: '/reports?tab=purchases', icon: ShoppingCart },
      { id: 'rep-pl', labelKey: 'nav.profitLossReport', href: '/reports?tab=profit_loss', icon: TrendingUp },
      { id: 'rep-stock', labelKey: 'nav.stockValuationReport', href: '/reports?tab=stock', icon: Package },
      { id: 'rep-dues', labelKey: 'nav.duesReport', href: '/reports?tab=dues', icon: Users },
      { id: 'rep-closing', labelKey: 'nav.dailyClosingReport', href: '/reports?tab=daily_closing', icon: Landmark },
    ]
  },
  {
    id: 'engineers',
    labelKey: 'nav.engineers',
    icon: HardHat,
    href: '/engineers',
  },
  {
    id: 'subscription',
    labelKey: 'nav.subscription',
    icon: CreditCard,
    href: '/subscription',
  },
  {
    id: 'settings',
    labelKey: 'nav.settings',
    icon: Settings,
    href: '/settings',
  },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, isAdmin, isDeveloper, logout } = useAuth();
  const { shopName } = useShopSettings();
  const { t, isEn } = useTranslation();
  const searchParams = useSearchParams();
  const currentType = searchParams?.get('type');
  
  // State for hover-expand sidebar (Off/Collapsed by default, opens on mouse hover)
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false); // Option to pin sidebar if user clicks pin

  useEffect(() => {
    try {
      if (localStorage.getItem('hts_sidebar_pinned') === 'true') {
        setIsPinned(true);
      }
    } catch {}
  }, []);

  const togglePin = () => {
    setIsPinned(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hts_sidebar_pinned', String(next));
      } catch {}
      return next;
    });
  };

  const isExpanded = isHovered || isPinned;

  const [openMenus, setOpenMenus] = useState<string[]>(() => {
    const active = menuStructure.find(m =>
      m.children?.some(c => {
        const [baseHref] = c.href.split('?');
        return pathname === baseHref || pathname.startsWith(baseHref + '/');
      })
    );
    return active ? [active.id] : [];
  });

  const toggleMenu = (id: string) => {
    setOpenMenus(prev =>
      prev.includes(id) ? prev.filter(n => n !== id) : [...prev, id]
    );
  };

  const handleLogout = async () => {
    try { 
      await logout();
    } catch (e) { 
      console.error(e); 
      window.location.href = '/login';
    }
  };

  const handleNavClick = () => {
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const isChildActive = (children: { href: string }[]) =>
    children.some(c => {
      const [baseHref, query] = c.href.split('?');
      if (pathname === baseHref) {
        if (query) {
          const childParams = new URLSearchParams(query);
          let matches = true;
          childParams.forEach((val, key) => {
            if (searchParams?.get(key) !== val) matches = false;
          });
          return matches;
        }
        return true;
      }
      return !query && baseHref !== '/' && pathname.startsWith(baseHref + '/');
    });

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      <div
        className={cn(
          'fixed inset-0 bg-slate-900/40 z-[65] md:hidden transition-opacity duration-300 ease-out',
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
      />

      <div 
        className="relative z-[70] flex-shrink-0 print:hidden"
        onMouseEnter={() => { if (typeof window !== 'undefined' && window.innerWidth >= 768) setIsHovered(true); }}
        onMouseLeave={() => { if (typeof window !== 'undefined' && window.innerWidth >= 768) setIsHovered(false); }}
      >
        {/* Responsive spacer for desktop only */}
        <div 
          className={cn(
            "h-screen hidden md:block pointer-events-none transition-[width] duration-300",
            isPinned ? "w-[260px]" : "w-[72px]"
          )} 
        />

        {/* Animated Sidebar Wrapper (Transparent Frosted Glass + Golden Accent) */}
        <aside 
          className={cn(
            'fixed top-0 left-0 h-[100dvh] md:h-screen flex flex-col bg-white/75 md:bg-white/55 backdrop-blur-md md:backdrop-blur-2xl border-r border-[#e6dcc8]/80 shadow-[4px_0_24px_rgba(184,142,45,0.08)] transition-transform md:transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] transform-gpu will-change-transform overflow-hidden z-[70] text-[#2e2316]',
            isEn ? 'font-sans' : 'font-bengali',
            // Mobile: translate in/out as 280px drawer; Desktop: 72px or 260px width
            'w-[280px] max-w-[85vw] md:max-w-none',
            mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
            isExpanded ? 'md:w-[260px]' : 'md:w-[72px]'
          )}
        >
          {/* LOGO HEADER */}
          <div className="p-3 sm:p-3.5 border-b border-[#e8dfd0]/70 bg-white/35 relative overflow-hidden flex items-center justify-between min-h-[68px] flex-shrink-0">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-11 h-11 rounded-xl bg-white/80 p-1 border border-[#d4af37]/35 shadow-2xs flex items-center justify-center flex-shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img 
                  src="/logo.webp" 
                  alt={shopName} 
                  className="w-full h-full object-contain"
                />
              </div>
              <div className={cn('overflow-hidden whitespace-nowrap', !isExpanded && 'md:hidden')}>
                <h1 className="text-sm font-black text-[#2e2316] leading-tight">{shopName}</h1>
                <p className="text-[10px] text-[#9a741c] font-bold">{t('app.titleSuffix')}</p>
              </div>
            </div>

            {/* Desktop Pin Toggle */}
            <div className="flex items-center gap-1">
              {isExpanded && (
                <button 
                  onClick={togglePin}
                  title={isPinned ? t('nav.unpinSidebar') : t('nav.pinSidebar')}
                  className="hidden md:flex text-[#6b583e] hover:text-[#2e2316] p-1 rounded-lg hover:bg-[#b88e2d]/15 transition-colors cursor-pointer"
                >
                  {isPinned ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
                </button>
              )}

              {/* Mobile Close Button */}
              <button
                onClick={onCloseMobile}
                className="md:hidden text-[#6b583e] hover:text-[#2e2316] p-1.5 rounded-lg hover:bg-[#b88e2d]/15 transition-colors cursor-pointer"
                title={t('nav.closeMenu')}
              >
                <PanelLeftClose className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* MENU SCROLL AREA */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-3 custom-scrollbar">
            <nav className="space-y-1">
              {menuStructure.filter(m => (m.href !== '/settings' || isAdmin || isDeveloper)).map((item) => {
                const itemLabel = t(item.labelKey);
                const isOpen = openMenus.includes(item.id);
                const hasChildren = !!item.children && item.children.length > 0;
                const isParentActive = hasChildren
                    ? isChildActive(item.children!)
                    : pathname === item.href;

                if (!hasChildren && item.href) {
                  return (
                    <Link key={item.id} href={item.href} onClick={handleNavClick}>
                      <div 
                        title={!isExpanded && !mobileOpen ? itemLabel : undefined}
                        className={cn(
                          'flex items-center gap-3 px-3 py-3 rounded-xl transition-all cursor-pointer text-sm font-medium relative group',
                          isParentActive
                            ? 'bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white font-bold shadow-md shadow-[#b88e2d]/25'
                            : 'text-[#4a3b2c] hover:bg-[#b88e2d]/12 hover:text-[#8c6b1c]'
                        )}
                      >
                        <item.icon className={cn('w-5 h-5 flex-shrink-0', isParentActive ? 'text-white' : 'text-[#7a6751] group-hover:text-[#9a741c]')} />
                        <span className={cn('whitespace-nowrap overflow-hidden', !isExpanded && 'md:hidden')}>
                          {itemLabel}
                        </span>

                        {/* Tooltip hint when collapsed on desktop */}
                        {!isExpanded && (
                          <div className="hidden md:block absolute left-full ml-2 px-2.5 py-1 bg-[#2e2316] text-white text-xs font-medium rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg z-50">
                            {itemLabel}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                }

                return (
                  <div key={item.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isExpanded) setIsHovered(true);
                        toggleMenu(item.id);
                      }}
                      title={!isExpanded && !mobileOpen ? itemLabel : undefined}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-3 rounded-xl transition-all cursor-pointer text-sm font-medium group relative',
                        isParentActive
                          ? 'bg-[#b88e2d]/15 text-[#7c5d14] font-bold border border-[#d4af37]/40'
                          : 'text-[#4a3b2c] hover:bg-[#b88e2d]/10 hover:text-[#8c6b1c]'
                      )}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <item.icon className={cn('w-5 h-5 flex-shrink-0 transition-colors', isParentActive ? 'text-[#b88e2d]' : 'text-[#7a6751] group-hover:text-[#9a741c]')} />
                        <span className={cn('flex-1 text-left whitespace-nowrap overflow-hidden', !isExpanded && 'md:hidden')}>
                          {itemLabel}
                        </span>
                      </div>

                      <div className={cn(!isExpanded && 'md:hidden')}>
                        {isOpen
                          ? <ChevronDown className="w-4 h-4 text-slate-400" />
                          : <ChevronRight className="w-4 h-4 text-slate-400" />}
                      </div>

                      {/* Tooltip hint when collapsed on desktop */}
                      {!isExpanded && (
                        <div className="hidden md:block absolute left-full ml-2 px-2.5 py-1 bg-slate-900 text-white text-xs font-medium rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg z-50">
                          {itemLabel}
                        </div>
                      )}
                    </button>

                    {/* SUBMENU ITEMS */}
                    {isOpen && item.children && (
                      <div className={cn('ml-4 mt-1 mb-2 space-y-1 border-l-2 border-[#d4af37]/45 pl-3 py-1', !isExpanded && 'md:hidden')}>
                        {item.children.map(child => {
                          const childLabel = t(child.labelKey);
                          const [baseHref, query] = child.href.split('?');
                          let isActive = false;
                          if (pathname === baseHref) {
                            if (query) {
                              const childParams = new URLSearchParams(query);
                              let matches = true;
                              childParams.forEach((val, key) => {
                                if (searchParams?.get(key) !== val) matches = false;
                              });
                              isActive = matches;
                            } else {
                              const currentTab = searchParams?.get('tab');
                              const currentTypeParam = searchParams?.get('type');
                              isActive = !currentTab && !currentTypeParam;
                            }
                          } else if (!query && baseHref !== '/' && pathname.startsWith(baseHref + '/')) {
                            const hasCloserSibling = item.children?.some(other => {
                              const [otherBase] = other.href.split('?');
                              return otherBase !== baseHref && pathname.startsWith(otherBase);
                            });
                            if (!hasCloserSibling) {
                              isActive = true;
                            }
                          }
                          
                          return (
                            <Link key={child.id} href={child.href} onClick={handleNavClick}>
                              <div className={cn(
                                'flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all cursor-pointer text-xs font-bold relative',
                                isActive
                                  ? 'bg-gradient-to-r from-[#b88e2d] to-[#d4af37] text-white shadow-xs'
                                  : 'text-[#5c4c3a] hover:bg-[#b88e2d]/10 hover:text-[#8c6b1c]'
                              )}>
                                {child.icon && <child.icon className={cn("w-4 h-4 flex-shrink-0", isActive ? "text-white" : "text-[#8c7a65]")} />}
                                <span className="whitespace-nowrap">{childLabel}</span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* FOOTER USER INFO & LOGOUT */}
          <div className="p-3 border-t border-[#e8dfd0]/70 bg-white/35 space-y-2 flex-shrink-0">
            {user && (
              <div className={cn('flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/75 border border-[#e6dcc8] shadow-2xs', !isExpanded && 'md:hidden')}>
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm text-white flex-shrink-0 shadow-2xs",
                  role === 'developer' ? "bg-purple-600 shadow-purple-600/20" : role === 'manager' ? "bg-emerald-600 shadow-emerald-600/20" : role === 'staff' ? "bg-blue-600 shadow-blue-600/20" : "bg-[#b88e2d] shadow-[#b88e2d]/20"
                )}>
                  {role === 'developer' ? '🛠️' : role === 'manager' ? '💼' : role === 'staff' ? '👔' : '👑'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#2e2316] truncate">
                    {user.full_name || user.email || user.username}
                  </p>
                  <p className="text-[10px] font-bold text-[#9a741c] truncate">
                    {role === 'developer' ? t('nav.roleDeveloper') : role === 'manager' ? t('nav.roleManager') : role === 'staff' ? t('nav.roleStaffViewer') : t('nav.roleAdmin')}
                    {user.shop?.id ? ` • Shop #${user.shop.id}` : ''}
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('trigger-pwa-install'));
                }
              }}
              title={!isExpanded ? t('nav.downloadAppTooltip') : undefined}
              className="w-full flex items-center justify-start gap-3 px-3 py-2 rounded-xl text-[#8c6b1c] hover:text-[#6b5011] bg-[#b88e2d]/12 hover:bg-[#b88e2d]/20 transition-colors text-xs font-bold relative group cursor-pointer border border-[#d4af37]/35"
            >
              <Download className="w-4 h-4 flex-shrink-0 text-[#b88e2d]" />
              <span className={cn('whitespace-nowrap', !isExpanded && 'md:hidden')}>{t('nav.downloadApp')}</span>

              {!isExpanded && (
                <div className="hidden md:block absolute left-full ml-2 px-2.5 py-1 bg-[#2e2316] text-white text-xs font-medium rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg z-50">
                  {t('nav.downloadApp')}
                </div>
              )}
            </button>

            <button
              onClick={handleLogout}
              title={!isExpanded ? t('nav.logoutShort') : undefined}
              className="w-full flex items-center justify-start gap-3 px-3 py-2 rounded-xl text-[#5c4c3a] hover:text-rose-600 hover:bg-rose-50/80 transition-colors text-xs font-bold relative group cursor-pointer"
            >
              <LogOut className="w-4 h-4 flex-shrink-0 text-rose-500" />
              <span className={cn('whitespace-nowrap', !isExpanded && 'md:hidden')}>{t('nav.logout')}</span>

              {!isExpanded && (
                <div className="hidden md:block absolute left-full ml-2 px-2.5 py-1 bg-rose-900 text-white text-xs font-medium rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg z-50">
                  {t('nav.logoutShort')}
                </div>
              )}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
