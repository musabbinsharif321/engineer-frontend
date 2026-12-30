'use client';

import React, { useState, useRef, useEffect, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { 
  MoreVertical, Eye, Printer, Edit2, Trash2, CheckCircle2, MessageCircle 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/languageContext';

export interface TableRowActionMenuProps {
  onView?: () => void;
  onPrint?: () => void;
  onWhatsApp?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onApprove?: () => void;
  isPending?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  align?: 'left' | 'right';
}

const emptySubscribe = () => () => {};

export const TableRowActionMenu: React.FC<TableRowActionMenuProps> = ({
  onView,
  onPrint,
  onWhatsApp,
  onEdit,
  onDelete,
  onApprove,
  isPending = false,
  canEdit = true,
  canDelete = true,
  align = 'right'
}) => {
  const { t, isEn } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [menuPosition, setMenuPosition] = useState<{ top: number; left?: number; right?: number }>({ top: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuHeight = 220; // approximate max dropdown height
    const spaceBelow = window.innerHeight - rect.bottom;
    
    // If not enough space below, place above button
    let top = rect.bottom + 4;
    if (spaceBelow < menuHeight && rect.top > menuHeight) {
      top = rect.top - menuHeight - 4;
    }

    const menuWidth = 192;
    if (align === 'right') {
      const right = Math.max(8, Math.min(window.innerWidth - rect.right, window.innerWidth - menuWidth - 8));
      setMenuPosition({ top, right });
    } else {
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
      setMenuPosition({ top, left });
    }
  }, [align]);

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const handleClickOutside = (event: MouseEvent) => {
        if (
          menuRef.current && !menuRef.current.contains(event.target as Node) &&
          buttonRef.current && !buttonRef.current.contains(event.target as Node)
        ) {
          setIsOpen(false);
        }
      };

      const handleScrollOrResize = () => {
        if (window.innerWidth >= 768) {
          setIsOpen(false);
        }
      };

      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);

      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        window.removeEventListener('scroll', handleScrollOrResize, true);
        window.removeEventListener('resize', handleScrollOrResize);
      };
    }
  }, [isOpen, updatePosition]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen(prev => !prev);
  };

  return (
    <div className="relative inline-block text-left" onClick={e => e.stopPropagation()}>
      <div className="flex items-center gap-1">
        {/* Quick Approve Button if Pending */}
        {isPending && onApprove && (
          <Button
            size="icon"
            variant="ghost"
            title={t('actions.approve')}
            onClick={(e) => {
              e.stopPropagation();
              onApprove();
            }}
            className="h-10 w-10 sm:h-8 sm:w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl sm:rounded-md cursor-pointer transition-colors shadow-2xs"
          >
            <CheckCircle2 className="w-4 h-4" />
          </Button>
        )}

        {/* 3-Dot Trigger Button */}
        <Button
          ref={buttonRef}
          size="icon"
          variant="ghost"
          onClick={handleToggle}
          className={cn(
            "h-10 w-10 sm:h-8 sm:w-8 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl sm:rounded-md cursor-pointer transition-colors",
            isOpen && "bg-slate-100 text-slate-900 shadow-2xs"
          )}
          title={t('actions.menuOptions')}
        >
          <MoreVertical className="w-4 h-4" />
        </Button>
      </div>

      {/* Desktop Dropdown Menu + Mobile Native Bottom Action Sheet */}
      {isClient && isOpen && createPortal(
        <>
          {/* Mobile Backdrop (< md) */}
          <div
            className="md:hidden fixed inset-0 z-[99998] bg-black/45 backdrop-blur-[1.5px] animate-in fade-in-0 duration-150"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
          />

          {/* Mobile Bottom Action Sheet (< md) */}
          <div
            className={cn(
              'md:hidden fixed inset-x-0 bottom-0 z-[99999] bg-white rounded-t-3xl border-t border-[#e8dfd0] shadow-[0_-16px_48px_rgba(15,41,58,0.22)] px-4 pt-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 duration-200 select-none',
              isEn ? 'font-sans' : 'font-bengali'
            )}
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3" />
            <div className="space-y-1.5">
              {isPending && onApprove && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onApprove();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-emerald-50/80 active:bg-emerald-100 text-emerald-700 flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </span>
                  <span>{t('actions.approve')}</span>
                </button>
              )}

              {onView && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onView();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl active:bg-slate-100 text-slate-800 flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                    <Eye className="w-4 h-4 text-indigo-600" />
                  </span>
                  <span>{t('actions.viewDetails')}</span>
                </button>
              )}

              {onPrint && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onPrint();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl active:bg-slate-100 text-slate-800 flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
                    <Printer className="w-4 h-4 text-blue-600" />
                  </span>
                  <span>{t('actions.printMemo')}</span>
                </button>
              )}

              {onWhatsApp && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onWhatsApp();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl active:bg-emerald-50 text-emerald-700 flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                  </span>
                  <span>{t('actions.whatsappMessage')}</span>
                </button>
              )}

              {onEdit && canEdit && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onEdit();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl active:bg-amber-50 text-slate-800 flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
                    <Edit2 className="w-4 h-4 text-amber-600" />
                  </span>
                  <span>{t('actions.edit')}</span>
                </button>
              )}

              {onDelete && canDelete && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    onDelete();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl active:bg-rose-50 text-rose-600 flex items-center gap-3 text-sm font-bold transition-colors border-t border-slate-100 mt-1 pt-2.5 cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                    <Trash2 className="w-4 h-4 text-rose-600" />
                  </span>
                  <span>{t('actions.delete')}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="mt-3 w-full min-h-[44px] rounded-2xl bg-slate-100 active:bg-slate-200 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
            >
              {isEn ? 'Cancel' : 'বাতিল'}
            </button>
          </div>

          {/* Desktop Floating Portal Dropdown (>= md, 100% unchanged) */}
          <div 
            ref={menuRef}
            style={{
              position: 'fixed',
              top: `${menuPosition.top}px`,
              left: menuPosition.left !== undefined ? `${menuPosition.left}px` : undefined,
              right: menuPosition.right !== undefined ? `${menuPosition.right}px` : undefined,
              zIndex: 99999
            }}
            className={cn('hidden md:block w-48 rounded-xl bg-white border border-slate-200 shadow-2xl py-1.5 text-xs animate-in fade-in-0 zoom-in-95 duration-150 ease-out transform-gpu select-none ring-1 ring-black/5', isEn ? 'font-sans' : 'font-bengali')}
            onClick={e => e.stopPropagation()}
          >
            {isPending && onApprove && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onApprove();
                }}
                className="w-full text-left px-3.5 py-2 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 font-bold transition-colors border-b border-slate-100 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{t('actions.approve')}</span>
              </button>
            )}

            {onView && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onView();
                }}
                className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 font-bold transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4 text-indigo-600" />
                <span>{t('actions.viewDetails')}</span>
              </button>
            )}

            {onPrint && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onPrint();
                }}
                className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 font-bold transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-blue-600" />
                <span>{t('actions.printMemo')}</span>
              </button>
            )}

            {onWhatsApp && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onWhatsApp();
                }}
                className="w-full text-left px-3.5 py-2 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 font-bold transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>{t('actions.whatsappMessage')}</span>
              </button>
            )}

            {onEdit && canEdit && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onEdit();
                }}
                className="w-full text-left px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 font-bold transition-colors cursor-pointer"
              >
                <Edit2 className="w-4 h-4 text-amber-600" />
                <span>{t('actions.edit')}</span>
              </button>
            )}

            {onDelete && canDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  onDelete();
                }}
                className="w-full text-left px-3.5 py-2 text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 font-bold transition-colors border-t border-slate-100 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>{t('actions.delete')}</span>
              </button>
            )}
          </div>
        </>,
        document.body
      )}
    </div>
  );
};
