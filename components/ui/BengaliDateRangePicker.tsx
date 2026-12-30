'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, Check } from 'lucide-react';
import { formatDigits, toBengaliDigits } from '@/lib/bengaliUtils';
import { useTranslation } from '@/lib/languageContext';
import type { AppLanguage } from '@/lib/i18n';

export const BENGALI_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

export const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const BENGALI_WEEKDAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
export const ENGLISH_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface BengaliDateRangePickerProps {
  startDate: string; // 'YYYY-MM-DD'
  endDate: string;   // 'YYYY-MM-DD'
  onChange: (start: string, end: string) => void;
  placeholder?: string;
  className?: string;
  align?: 'left' | 'right';
  compact?: boolean;
}

// Helper to format YYYY-MM-DD to DD/MM/YYYY with locale digits
export const formatBengaliDate = (isoStr?: string, lang: AppLanguage = 'bn'): string => {
  if (!isoStr) return '';
  const parts = isoStr.split('-');
  if (parts.length !== 3) return isoStr;
  const [y, m, d] = parts;
  return lang === 'en' ? `${d}/${m}/${y}` : toBengaliDigits(`${d}/${m}/${y}`);
};

export const BengaliDateRangePicker: React.FC<BengaliDateRangePickerProps> = ({
  startDate,
  endDate,
  onChange,
  placeholder,
  className = '',
  align = 'left',
  compact = false,
}) => {
  const { t, lang, isEn } = useTranslation();
  const resolvedPlaceholder = placeholder || t('datePicker.selectDate');
  const months = isEn ? ENGLISH_MONTHS : BENGALI_MONTHS;
  const weekdays = isEn ? ENGLISH_WEEKDAYS : BENGALI_WEEKDAYS;
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [viewDate, setViewDate] = useState<Date>(() => {
    if (startDate) {
      const d = new Date(startDate);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  });
  const [tempStart, setTempStart] = useState<string>(startDate);
  const [tempEnd, setTempEnd] = useState<string>(endDate);
  const [hoverDate, setHoverDate] = useState<string>('');

  // Handle open toggle with state sync
  const toggleOpen = () => {
    if (!isOpen) {
      setTempStart(startDate);
      setTempEnd(endDate);
      if (startDate) {
        const d = new Date(startDate);
        if (!isNaN(d.getTime())) setViewDate(d);
      }
    }
    setIsOpen(!isOpen);
  };

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-indexed

  const prevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  // Generate days in month
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const handleDateClick = (dayStr: string) => {
    if (!tempStart || (tempStart && tempEnd)) {
      // First click: set start, clear end
      setTempStart(dayStr);
      setTempEnd('');
    } else if (tempStart && !tempEnd) {
      // Second click: set end
      if (dayStr < tempStart) {
        setTempEnd(tempStart);
        setTempStart(dayStr);
      } else {
        setTempEnd(dayStr);
      }
    }
  };

  const handleApply = () => {
    if (tempStart && !tempEnd) {
      onChange(tempStart, tempStart);
    } else {
      onChange(tempStart, tempEnd);
    }
    setIsOpen(false);
  };

  const handleClear = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTempStart('');
    setTempEnd('');
    onChange('', '');
    setIsOpen(false);
  };

  // Quick Preset Handlers
  const applyPreset = (type: 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'all') => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (type === 'today') {
      const iso = toISO(now);
      setTempStart(iso);
      setTempEnd(iso);
      onChange(iso, iso);
      setIsOpen(false);
    } else if (type === 'yesterday') {
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      const iso = toISO(yest);
      setTempStart(iso);
      setTempEnd(iso);
      onChange(iso, iso);
      setIsOpen(false);
    } else if (type === 'last7') {
      const past = new Date(now);
      past.setDate(now.getDate() - 6);
      const startIso = toISO(past);
      const endIso = toISO(now);
      setTempStart(startIso);
      setTempEnd(endIso);
      onChange(startIso, endIso);
      setIsOpen(false);
    } else if (type === 'thisMonth') {
      const startM = new Date(now.getFullYear(), now.getMonth(), 1);
      const endM = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const startIso = toISO(startM);
      const endIso = toISO(endM);
      setTempStart(startIso);
      setTempEnd(endIso);
      onChange(startIso, endIso);
      setIsOpen(false);
    } else if (type === 'lastMonth') {
      const startM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endM = new Date(now.getFullYear(), now.getMonth(), 0);
      const startIso = toISO(startM);
      const endIso = toISO(endM);
      setTempStart(startIso);
      setTempEnd(endIso);
      onChange(startIso, endIso);
      setIsOpen(false);
    } else if (type === 'thisYear') {
      const startY = new Date(now.getFullYear(), 0, 1);
      const endY = new Date(now.getFullYear(), 11, 31);
      const startIso = toISO(startY);
      const endIso = toISO(endY);
      setTempStart(startIso);
      setTempEnd(endIso);
      onChange(startIso, endIso);
      setIsOpen(false);
    } else if (type === 'all') {
      handleClear();
    }
  };

  // Display Text on Trigger
  const getDisplayText = () => {
    if (!startDate && !endDate) return resolvedPlaceholder;
    if (startDate && endDate) {
      if (startDate === endDate) {
        return formatBengaliDate(startDate, lang);
      }
      return `${formatBengaliDate(startDate, lang)} - ${formatBengaliDate(endDate, lang)}`;
    }
    if (startDate) return isEn ? `${t('datePicker.fromPrefix')} ${formatBengaliDate(startDate, lang)}` : `${formatBengaliDate(startDate, lang)} ${t('datePicker.fromPrefix')}`;
    if (endDate) return `${t('datePicker.untilPrefix')} ${formatBengaliDate(endDate, lang)}`;
    return resolvedPlaceholder;
  };

  const isSelectedRange = (dayStr: string) => {
    if (!tempStart) return false;
    if (tempStart && tempEnd) {
      return dayStr >= tempStart && dayStr <= tempEnd;
    }
    if (tempStart && !tempEnd && hoverDate) {
      const start = tempStart < hoverDate ? tempStart : hoverDate;
      const end = tempStart < hoverDate ? hoverDate : tempStart;
      return dayStr >= start && dayStr <= end;
    }
    return dayStr === tempStart;
  };

  const isEdgeStart = (dayStr: string) => {
    if (tempStart && tempEnd) return dayStr === tempStart;
    if (tempStart && !tempEnd && hoverDate) {
      return dayStr === (tempStart < hoverDate ? tempStart : hoverDate);
    }
    return dayStr === tempStart;
  };

  const isEdgeEnd = (dayStr: string) => {
    if (tempStart && tempEnd) return dayStr === tempEnd;
    if (tempStart && !tempEnd && hoverDate) {
      return dayStr === (tempStart < hoverDate ? hoverDate : tempStart);
    }
    return dayStr === tempStart;
  };

  return (
    <div className={`relative inline-block ${isEn ? 'font-sans' : 'font-bengali'} text-xs ${isOpen ? 'z-50' : 'z-10'} ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <div
        onClick={toggleOpen}
        className={`flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer transition-all shadow-2xs select-none ${
          (startDate || endDate) ? 'text-blue-700 font-black border-blue-200 bg-blue-50/40' : 'text-slate-700 font-bold'
        } ${compact ? 'h-9 text-xs' : 'h-10 text-xs'}`}
      >
        <CalendarIcon className={`w-3.5 h-3.5 shrink-0 ${startDate || endDate ? 'text-blue-600' : 'text-slate-400'}`} />
        <span className="truncate max-w-[200px]">{getDisplayText()}</span>
        {(startDate || endDate) ? (
          <button
            type="button"
            onClick={handleClear}
            className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-0.5 rounded-full transition-colors ml-auto cursor-pointer"
            title={t('datePicker.clearFilter')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {/* Popover Dropdown (Mobile Bottom Sheet / Desktop Popover) */}
      {isOpen && (
        <>
          <div
            className="sm:hidden fixed inset-0 z-[110] bg-black/45 backdrop-blur-[1px]"
            onClick={() => setIsOpen(false)}
          />
          <div
            className={`fixed sm:absolute inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-2 z-[120] bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl sm:shadow-xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 w-full sm:w-[500px] max-h-[88dvh] sm:max-h-none overflow-y-auto sm:overflow-visible flex flex-col sm:flex-row gap-3 sm:gap-4 animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-150 ${
              align === 'right' ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-slate-200 mx-auto -mt-1 mb-0.5 shrink-0" />
            {/* Quick Presets Column */}
            <div className="sm:w-36 flex sm:flex-col gap-1.5 sm:gap-1 border-b sm:border-b-0 sm:border-r border-slate-100 pb-3 sm:pb-0 sm:pr-3 shrink-0 overflow-x-auto no-scrollbar">
              <span className="text-[11px] font-bold text-slate-400 px-2 hidden sm:block mb-1">{t('datePicker.quickSelect')}</span>
              {[
                { id: 'today', label: t('datePicker.today') },
                { id: 'yesterday', label: t('datePicker.yesterday') },
                { id: 'last7', label: t('datePicker.last7Days') },
                { id: 'thisMonth', label: t('datePicker.thisMonth') },
                { id: 'lastMonth', label: t('datePicker.lastMonth') },
                { id: 'thisYear', label: t('datePicker.thisYear') },
                { id: 'all', label: t('datePicker.allTimeReset') },
              ].map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id as any)}
                  className="text-left px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-xl sm:rounded-lg bg-slate-50 sm:bg-transparent border border-slate-200/70 sm:border-transparent text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Calendar Month & Grid */}
            <div className="flex-1 flex flex-col justify-between">
              <div>
                {/* Header: Month & Year Navigator */}
                <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={prevMonth}
                    className="p-2 sm:p-1 rounded-xl sm:rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors"
                    title={t('datePicker.prevMonth')}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="font-black text-sm text-slate-800">
                    {months[month]} {formatDigits(year, lang)}
                  </div>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="p-2 sm:p-1 rounded-xl sm:rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors"
                    title={t('datePicker.nextMonth')}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekdays Row */}
                <div className="grid grid-cols-7 text-center font-bold text-[11px] text-slate-400 mb-1.5">
                  {weekdays.map(w => (
                    <div key={w} className="py-1">{w}</div>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
                  {/* Previous month leading days */}
                  {Array.from({ length: firstDayIndex }).map((_, idx) => {
                    const d = daysInPrevMonth - firstDayIndex + idx + 1;
                    return (
                      <div key={`prev-${idx}`} className="py-2.5 sm:py-1.5 text-slate-300 font-medium select-none">
                        {formatDigits(d, lang)}
                      </div>
                    );
                  })}

                  {/* Current month days */}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const day = idx + 1;
                    const pad = (n: number) => String(n).padStart(2, '0');
                    const dayStr = `${year}-${pad(month + 1)}-${pad(day)}`;

                    const isSelected = isSelectedRange(dayStr);
                    const isStart = isEdgeStart(dayStr);
                    const isEnd = isEdgeEnd(dayStr);

                    return (
                      <div
                        key={dayStr}
                        onClick={() => handleDateClick(dayStr)}
                        onMouseEnter={() => {
                          if (tempStart && !tempEnd) setHoverDate(dayStr);
                        }}
                        className={`py-2.5 sm:py-1.5 font-bold cursor-pointer transition-all select-none relative ${
                          isSelected ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-100 active:bg-slate-200 text-slate-700'
                        } ${isStart ? 'rounded-l-xl sm:rounded-l-lg bg-blue-600 text-white hover:bg-blue-700' : ''} ${
                          isEnd ? 'rounded-r-xl sm:rounded-r-lg bg-blue-600 text-white hover:bg-blue-700' : ''
                        } ${isStart && isEnd ? 'rounded-xl sm:rounded-lg' : ''}`}
                      >
                        {formatDigits(day, lang)}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Status & Actions */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-500 font-bold truncate">
                  {tempStart ? (
                    <span>
                      {formatBengaliDate(tempStart, lang)} {tempEnd ? `${isEn ? 'to' : 'থেকে'} ${formatBengaliDate(tempEnd, lang)}` : t('datePicker.selectEndDate')}
                    </span>
                  ) : (
                    <span>{t('datePicker.noDateSelected')}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-lg border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 text-xs cursor-pointer"
                  >
                    {t('datePicker.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleApply}
                    className="px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 text-xs flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('datePicker.apply')}</span>
                  </button>
                </div>
              </div>

            </div>
          </div>
        </>
      )}
    </div>
  );
};
