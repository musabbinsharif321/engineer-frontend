'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDigits } from '@/lib/bengaliUtils';
import { useTranslation } from '@/lib/languageContext';
import { BENGALI_MONTHS, BENGALI_WEEKDAYS, ENGLISH_MONTHS, ENGLISH_WEEKDAYS, formatBengaliDate } from './BengaliDateRangePicker';

interface BengaliDatePickerProps {
  value: string; // 'YYYY-MM-DD'
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  align?: 'left' | 'right';
  disabled?: boolean;
}

export const BengaliDatePicker: React.FC<BengaliDatePickerProps> = ({
  value,
  onChange,
  placeholder,
  className = '',
  align = 'left',
  disabled = false,
}) => {
  const { t, lang, isEn } = useTranslation();
  const resolvedPlaceholder = placeholder || t('datePicker.selectDate');
  const months = isEn ? ENGLISH_MONTHS : BENGALI_MONTHS;
  const weekdays = isEn ? ENGLISH_WEEKDAYS : BENGALI_WEEKDAYS;
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [viewDate, setViewDate] = useState<Date>(() => {
    if (value) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  });

  const toggleOpen = () => {
    if (!disabled) {
      if (!isOpen && value) {
        const d = new Date(value);
        if (!isNaN(d.getTime())) setViewDate(d);
      }
      setIsOpen(!isOpen);
    }
  };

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
  const month = viewDate.getMonth();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const handleSelectDay = (dayStr: string) => {
    onChange(dayStr);
    setIsOpen(false);
  };

  const handleToday = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const dayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    onChange(dayStr);
    setIsOpen(false);
  };

  return (
    <div className={`relative inline-block ${isEn ? 'font-sans' : 'font-bengali'} text-xs ${isOpen ? 'z-50' : 'z-10'} ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <div
        onClick={toggleOpen}
        className={`flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer transition-all shadow-2xs select-none ${
          disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''
        } ${value ? 'text-slate-900 font-bold' : 'text-slate-400 font-medium'}`}
      >
        <CalendarIcon className={`w-3.5 h-3.5 shrink-0 ${value ? 'text-blue-600' : 'text-slate-400'}`} />
        <span className="truncate">{value ? formatBengaliDate(value, lang) : resolvedPlaceholder}</span>
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="text-slate-400 hover:text-rose-600 p-0.5 rounded-full ml-auto cursor-pointer"
            title={t('datePicker.clearDate')}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Calendar Popover (Mobile Bottom Sheet / Desktop Popover) */}
      {isOpen && (
        <>
          <div
            className="sm:hidden fixed inset-0 z-[110] bg-black/45 backdrop-blur-[1px]"
            onClick={() => setIsOpen(false)}
          />
          <div
            className={`fixed sm:absolute inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto sm:top-full sm:mt-2 z-[120] bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl sm:shadow-xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 w-full sm:w-[290px] animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-150 ${
              align === 'right' ? 'sm:left-auto sm:right-0' : 'sm:left-0'
            }`}
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3" />
            {/* Header */}
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={prevMonth}
                className="p-2 sm:p-1 rounded-xl sm:rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors"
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
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekdays */}
            <div className="grid grid-cols-7 text-center font-bold text-[11px] text-slate-400 mb-1.5">
              {weekdays.map(w => (
                <div key={w} className="py-1">{w}</div>
              ))}
            </div>

            {/* Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {Array.from({ length: firstDayIndex }).map((_, idx) => {
                const d = daysInPrevMonth - firstDayIndex + idx + 1;
                return (
                  <div key={`prev-${idx}`} className="py-2.5 sm:py-1.5 text-slate-300 font-medium select-none">
                    {formatDigits(d, lang)}
                  </div>
                );
              })}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const pad = (n: number) => String(n).padStart(2, '0');
                const dayStr = `${year}-${pad(month + 1)}-${pad(day)}`;
                const isSelected = value === dayStr;

                return (
                  <div
                    key={dayStr}
                    onClick={() => handleSelectDay(dayStr)}
                    className={`py-2.5 sm:py-1.5 font-bold rounded-xl sm:rounded-lg cursor-pointer transition-all select-none ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'hover:bg-slate-100 active:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {formatDigits(day, lang)}
                  </div>
                );
              })}
            </div>

            {/* Footer Today Button */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-blue-50 sm:bg-transparent text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {t('datePicker.todayDate')}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3 py-2 sm:p-0 rounded-xl sm:rounded-none bg-slate-100 sm:bg-transparent text-xs font-bold text-slate-600 hover:text-slate-700 cursor-pointer"
              >
                {t('datePicker.close')}
              </button>
            </div>

          </div>
        </>
      )}
    </div>
  );
};
