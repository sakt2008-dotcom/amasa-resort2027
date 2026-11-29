import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp, Check, X, Filter } from 'lucide-react';

export interface MultiSelectComboboxProps {
  title: string;
  selectedSummary: string;
  selectedCount?: number;
  badgeText?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  onSaveAndClose?: () => void;
  saveButtonText?: string;
  theme?: 'purple' | 'amber' | 'teal';
  className?: string;
  isOpenControlled?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const MultiSelectCombobox: React.FC<MultiSelectComboboxProps> = ({
  title,
  selectedSummary,
  selectedCount,
  badgeText,
  icon,
  children,
  onSaveAndClose,
  saveButtonText = 'حفظ التحديد وإغلاق القائمة ✓',
  theme = 'purple',
  className = '',
  isOpenControlled,
  onOpenChange,
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isControlled = isOpenControlled !== undefined;
  const isOpen = isControlled ? isOpenControlled : internalIsOpen;

  const containerRef = useRef<HTMLDivElement>(null);

  const setOpen = (open: boolean) => {
    if (!isControlled) {
      setInternalIsOpen(open);
    }
    if (onOpenChange) {
      onOpenChange(open);
    }
  };

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        if (isOpen) {
          setOpen(false);
        }
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const themeColors = {
    purple: {
      border: 'border-purple-200 focus-within:border-purple-600',
      activeBorder: 'border-purple-500 ring-2 ring-purple-200/80',
      bg: 'bg-white hover:bg-purple-50/40',
      openBg: 'bg-purple-50/70',
      badge: 'bg-purple-100 text-purple-900 border-purple-200',
      saveBtn: 'bg-purple-700 hover:bg-purple-800 text-white shadow-xs',
      chevron: 'text-purple-600',
      summary: 'text-purple-950 font-bold',
    },
    amber: {
      border: 'border-amber-200 focus-within:border-amber-600',
      activeBorder: 'border-amber-500 ring-2 ring-amber-200/80',
      bg: 'bg-white hover:bg-amber-50/40',
      openBg: 'bg-amber-50/60',
      badge: 'bg-amber-100 text-amber-950 border-amber-300',
      saveBtn: 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs',
      chevron: 'text-amber-700',
      summary: 'text-amber-950 font-bold',
    },
    teal: {
      border: 'border-teal-200 focus-within:border-teal-600',
      activeBorder: 'border-teal-500 ring-2 ring-teal-200/80',
      bg: 'bg-white hover:bg-teal-50/40',
      openBg: 'bg-teal-50/60',
      badge: 'bg-teal-100 text-teal-900 border-teal-200',
      saveBtn: 'bg-teal-600 hover:bg-teal-700 text-white shadow-xs',
      chevron: 'text-teal-700',
      summary: 'text-teal-950 font-bold',
    },
  }[theme];

  const handleSave = () => {
    if (onSaveAndClose) {
      onSaveAndClose();
    }
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`} dir="rtl">
      {/* Combobox Trigger Bar */}
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        className={`w-full py-2.5 px-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 text-right ${
          isOpen ? `${themeColors.activeBorder} ${themeColors.openBg}` : `${themeColors.border} ${themeColors.bg}`
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <div className="w-7 h-7 rounded-xl bg-white/90 border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-slate-900">{title}</span>
              {badgeText && (
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md border ${themeColors.badge}`}>
                  {badgeText}
                </span>
              )}
            </div>
            <p className={`text-xs truncate mt-0.5 ${themeColors.summary}`}>
              {selectedSummary || 'انقر لفتح الخيارات والتحديد...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedCount !== undefined && selectedCount > 0 && (
            <span className="text-[10px] font-mono font-black bg-purple-100 text-purple-900 px-2 py-0.5 rounded-full border border-purple-200">
              {selectedCount} محدد
            </span>
          )}
          <div className={`w-6 h-6 rounded-lg bg-white/80 border border-slate-200/80 flex items-center justify-center transition-transform ${themeColors.chevron}`}>
            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </div>
      </button>

      {/* Dropdown Menu (Pop-up Combobox) */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-40 bg-white rounded-2xl border-2 border-purple-200 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header of dropdown */}
          <div className="bg-slate-50 border-b border-slate-100 px-3.5 py-2 flex items-center justify-between text-xs font-bold text-slate-700">
            <span className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-purple-600" />
              <span>خيارات شريط القائمة المنسدلة:</span>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer font-sans"
            >
              ✕ إغلاق
            </button>
          </div>

          {/* Children / Items list */}
          <div className="p-3 sm:p-3.5 max-h-80 overflow-y-auto space-y-2.5">
            {children}
          </div>

          {/* Action Footer */}
          <div className="bg-slate-50 border-t border-slate-200 p-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleSave}
              className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer active:scale-95 ${themeColors.saveBtn}`}
            >
              {saveButtonText}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
