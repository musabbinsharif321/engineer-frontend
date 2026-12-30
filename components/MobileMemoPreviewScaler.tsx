'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useLanguage } from '@/lib/languageContext';

interface MobileMemoPreviewScalerProps {
  children: React.ReactNode;
  /** Target natural width of the A4 memo in pixels (default 760) */
  baseWidth?: number;
}

/**
 * Wraps fixed-width A4 print memos so they cleanly fit mobile screens (< 768px)
 * with a Fit / 100% Zoom toggle, while leaving desktop (>= 768px) and @media print
 * 100% untouched.
 */
export const MobileMemoPreviewScaler: React.FC<MobileMemoPreviewScalerProps> = ({
  children,
  baseWidth = 760,
}) => {
  const { isEn } = useLanguage();
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [fitToScreen, setFitToScreen] = useState(true);
  const [scale, setScale] = useState(1);
  const [scaledHeight, setScaledHeight] = useState<number | undefined>(undefined);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    const updateMetrics = () => {
      if (typeof window === 'undefined') return;
      const mobile = window.innerWidth < 768;
      setIsMobileViewport(mobile);

      if (!mobile || !fitToScreen) {
        setScale(1);
        setScaledHeight(undefined);
        return;
      }

      const outerWidth = outerRef.current?.clientWidth || window.innerWidth - 24;
      const naturalWidth = Math.max(innerRef.current?.scrollWidth || baseWidth, baseWidth);
      const nextScale = Math.min(1, Math.max(0.35, outerWidth / naturalWidth));
      setScale(nextScale);

      if (innerRef.current) {
        const naturalHeight = innerRef.current.scrollHeight;
        if (naturalHeight > 0) {
          setScaledHeight(Math.ceil(naturalHeight * nextScale));
        }
      }
    };

    updateMetrics();

    const ro = new ResizeObserver(() => updateMetrics());
    if (outerRef.current) ro.observe(outerRef.current);
    if (innerRef.current) ro.observe(innerRef.current);
    window.addEventListener('resize', updateMetrics);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateMetrics);
    };
  }, [fitToScreen, baseWidth]);

  const activeScale = isMobileViewport && fitToScreen && scale < 0.99;

  return (
    <div ref={outerRef} className="w-full">
      {/* Mobile-only zoom toggle bar (hidden on desktop and print) */}
      <div className="md:hidden print:hidden flex items-center justify-between gap-2 mb-2 px-1">
        <span className="text-[11px] font-bold text-slate-500">
          {isEn ? 'Memo Preview' : 'মেমো প্রিভিউ'}
          {activeScale ? ` (${Math.round(scale * 100)}%)` : ' (100%)'}
        </span>
        <button
          type="button"
          onClick={() => setFitToScreen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
        >
          {fitToScreen ? (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-amber-600" />
              <span>{isEn ? '100% Zoom' : '১০০% জুম'}</span>
            </>
          ) : (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>{isEn ? 'Fit Screen' : 'স্ক্রিনে ফিট'}</span>
            </>
          )}
        </button>
      </div>

      {/* Scaled container on mobile when Fit is active; untouched on desktop & print */}
      <div
        className={activeScale ? 'overflow-hidden w-full' : 'overflow-x-auto md:overflow-visible w-full'}
        style={activeScale && scaledHeight ? { height: `${scaledHeight}px` } : undefined}
      >
        <div
          ref={innerRef}
          style={
            activeScale
              ? {
                  width: `${baseWidth}px`,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }
              : undefined
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
};
