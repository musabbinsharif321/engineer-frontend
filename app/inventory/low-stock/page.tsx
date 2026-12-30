'use client';

import { Shell } from '@/components/Shell';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ProductData } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/languageContext';

interface Product { id: string; name: string; category: string; stock: number; unit: string; alertThreshold: number; sellPrice: number; }

export default function LowStockPage() {
  const { t, td, lang, formatDigits } = useLanguage();
  const fontClass = lang === 'en' ? 'font-sans' : 'font-bengali';
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.inventory.getLowStock().then(data => {
      setProducts(data.map(p => ({
        id: String(p.id),
        name: p.name,
        category: p.category_name || 'অন্যান্য',
        stock: Number(p.stock || 0),
        unit: p.unit || 'পিস',
        alertThreshold: Number(p.min_stock || 10),
        sellPrice: Number(p.sell_price || 0)
      })));
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  return (
    <Shell>
      <div className={cn("space-y-4 sm:space-y-6", fontClass)}>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-rose-500 shrink-0" />{t('lowStock.title')}
          </h2>
          <p className="text-xs sm:text-base text-slate-500 mt-0.5 sm:mt-1">{t('lowStock.subtitle')}</p>
        </div>

        {loading ? (
          <div className="text-center py-16 text-slate-400 text-lg">{t('lowStock.loading')}</div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl">
            <div className="text-6xl mb-4">✅</div>
            <p className="text-slate-700 text-xl font-bold">{t('lowStock.allStockOk')}</p>
            <p className="text-slate-400 mt-2">{t('lowStock.noAlerts')}</p>
          </div>
        ) : (
          <div className="space-y-2.5 sm:space-y-3">
            {products.map(p => (
              <div key={p.id} className="bg-white border sm:border-2 border-rose-200 border-l-4 sm:border-l-2 border-l-rose-500 sm:border-l-rose-200 shadow-xs sm:shadow-none rounded-2xl p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-rose-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base sm:text-xl font-black text-slate-900 truncate">{p.name}</p>
                  <span className={cn("inline-block mt-0.5 text-[11px] sm:text-xs font-bold uppercase px-2 py-0.5 rounded", p.category === 'রড' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700')}>
                    {td(p.category)}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-2xl sm:text-3xl font-black text-rose-600">{formatDigits(p.stock)}</p>
                  <p className="text-[11px] sm:text-xs text-slate-500">{t('lowStock.unitPrefix')} {td(p.unit)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
