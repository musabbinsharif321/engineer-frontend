'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, ChevronDown, Check, Plus, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/lib/languageContext';

export interface SupplierOption {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  businessName?: string;
  supplyType?: string;
  totalDue?: number;
}

interface SupplierSearchSelectProps {
  suppliers: SupplierOption[];
  selectedSupplier: SupplierOption | null;
  onSelectSupplier: (supplier: SupplierOption | null) => void;
  placeholder?: string;
  className?: string;
  onAddNewClick?: () => void;
  disabled?: boolean;
}

export function SupplierSearchSelect({
  suppliers,
  selectedSupplier,
  onSelectSupplier,
  placeholder,
  className,
  onAddNewClick,
  disabled = false,
}: SupplierSearchSelectProps) {
  const { t, isEn } = useTranslation();
  const resolvedPlaceholder = placeholder || t('searchSelect.supplierPlaceholder');
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    }
  }, []);

  const openDropdown = () => {
    if (!disabled) {
      updatePosition();
      setIsOpen(true);
      inputRef.current?.focus();
    }
  };

  useEffect(() => {
    if (isOpen) {
      const handleScrollResize = () => updatePosition();
      window.addEventListener('resize', handleScrollResize);
      window.addEventListener('scroll', handleScrollResize, true);
      return () => {
        window.removeEventListener('resize', handleScrollResize);
        window.removeEventListener('scroll', handleScrollResize, true);
      };
    }
  }, [isOpen, updatePosition]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredSuppliers = suppliers.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.phone && s.phone.includes(q)) ||
      (s.businessName && s.businessName.toLowerCase().includes(q)) ||
      (s.address && s.address.toLowerCase().includes(q))
    );
  });

  const handleSelect = (supp: SupplierOption) => {
    onSelectSupplier(supp);
    setSearchQuery('');
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectSupplier(null);
    setSearchQuery('');
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const isClient = typeof document !== 'undefined';
  const displayName = selectedSupplier ? selectedSupplier.businessName || selectedSupplier.name : '';

  return (
    <div ref={containerRef} className={cn('relative w-full', isEn ? 'font-sans' : 'font-bengali', className)}>
      <div
        className={cn(
          'relative flex items-center w-full rounded-xl border bg-slate-50 transition-all cursor-text min-h-[44px]',
          isOpen ? 'border-orange-500 ring-2 ring-orange-500/20 bg-white' : 'border-slate-200 hover:border-slate-300',
          disabled && 'opacity-60 pointer-events-none'
        )}
        onClick={openDropdown}
      >
        <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0 pointer-events-none" />

        {selectedSupplier && !isOpen ? (
          <div className="flex items-center justify-between w-full py-2.5 px-3 text-xs font-bold text-slate-800">
            <div className="flex items-center gap-2 truncate">
              <span className="font-black text-slate-900">{displayName}</span>
              {selectedSupplier.phone && (
                <span className="text-slate-500 font-semibold font-mono">({selectedSupplier.phone})</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors ml-2 shrink-0"
              title={t('searchSelect.clearSupplier')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!isOpen) {
                updatePosition();
                setIsOpen(true);
              }
            }}
            onFocus={openDropdown}
            placeholder={
              selectedSupplier
                ? `${displayName} ${selectedSupplier.phone ? `(${selectedSupplier.phone})` : ''}`
                : resolvedPlaceholder
            }
            className="w-full py-2.5 pl-2.5 pr-8 bg-transparent text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none"
            disabled={disabled}
          />
        )}

        {!selectedSupplier && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchQuery ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery('');
                }}
                className="p-0.5 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <ChevronDown
                className={cn(
                  'w-4 h-4 text-slate-400 transition-transform duration-200 pointer-events-none',
                  isOpen && 'rotate-180 text-orange-500'
                )}
              />
            )}
          </div>
        )}
      </div>

      {isOpen &&
        isClient &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 99999,
            }}
            className={cn('bg-white border border-slate-200/90 rounded-2xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-slate-100 animate-in fade-in-50 zoom-in-95 duration-100', isEn ? 'font-sans' : 'font-bengali')}
          >
            {filteredSuppliers.length > 0 ? (
              <div className="py-1">
                {filteredSuppliers.map((supp) => {
                  const isSelected = selectedSupplier?.id === supp.id;
                  const nameToShow = supp.businessName || supp.name;
                  return (
                    <div
                      key={supp.id}
                      onClick={() => handleSelect(supp)}
                      className={cn(
                        'px-3.5 py-2.5 text-xs flex items-center justify-between cursor-pointer transition-colors',
                        isSelected
                          ? 'bg-amber-50/90 text-amber-900 font-bold border-l-2 border-[#b88e2d]'
                          : 'hover:bg-[#faf8f5] text-slate-700'
                      )}
                    >
                      <div className="space-y-0.5">
                        <div className="font-black text-slate-900 text-xs">
                          {nameToShow}
                        </div>
                        {supp.phone && (
                          <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" /> {supp.phone}
                          </div>
                        )}
                      </div>

                      {isSelected && <Check className="w-4 h-4 text-orange-600 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-slate-400 font-bold">{t('searchSelect.noSupplierFound')}</p>
                {onAddNewClick && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIsOpen(false);
                      onAddNewClick();
                    }}
                    className="rounded-xl h-8 text-xs font-bold text-emerald-600 border-emerald-300 hover:bg-emerald-50"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" /> {t('searchSelect.addNewSupplier')}
                  </Button>
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
