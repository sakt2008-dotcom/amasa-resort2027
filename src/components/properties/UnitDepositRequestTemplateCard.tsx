import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Save,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { Property } from '../../types';
import { fillTemplate, useApp } from '../../context/AppContext';
import { Head, Row, Acts, Act, Acc, Tag, IconBtn } from '../ui/kit';
import { openExternalUrlSafely } from '../../lib/customerLinks';

export const DEFAULT_DEPOSIT_REQUEST_TEMPLATE = `أهلاً وسهلاً بك أخي الكريم {customerName} 🌿
نود إفادتك بأنه تم حجز {propertyName} مبدئياً لتاريخ {تاريخ_الدخول}.
لتأكيد حجزك، يرجى تحويل العربون ({مبلغ_العربون} ريال) خلال 15 دقيقة على الحساب البنكي الآتي وإرسال إيصال التحويل:
• اسم البنك: {البنك}
• الآيبان: {الآيبان}
• باسم: {اسم_المستفيد}

مع تمنياتنا لكم بقضاء أوقات سعيدة! 🏕️`;

export const DEPOSIT_TEMPLATE_VARIABLES = [
  { tag: '{customerName}', label: 'اسم العميل' },
  { tag: '{propertyName}', label: 'اسم العقار' },
  { tag: '{مبلغ_العربون}', label: 'مبلغ العربون' },
  { tag: '{تاريخ_الدخول}', label: 'تاريخ الدخول' },
  { tag: '{تاريخ_الخروج}', label: 'تاريخ الخروج' },
  { tag: '{البنك}', label: 'اسم البنك' },
  { tag: '{الآيبان}', label: 'رقم الآيبان IBAN' },
  { tag: '{اسم_المستفيد}', label: 'اسم المستفيد' },
];

interface UnitDepositRequestTemplateCardProps {
  property: Property;
  canEdit: boolean;
  onSaved?: (message: string) => void;
}

export const UnitDepositRequestTemplateCard: React.FC<UnitDepositRequestTemplateCardProps> = ({
  property,
  canEdit,
  onSaved,
}) => {
  const { updateProperty, messageTemplates } = useApp();

  const savedTemplate = property.depositRequestTemplate || '';
  const initialDisplayTemplate = savedTemplate.trim()
    ? savedTemplate
    : messageTemplates?.depositRequest?.trim() || DEFAULT_DEPOSIT_REQUEST_TEMPLATE;

  const [draftTemplate, setDraftTemplate] = useState<string>(initialDisplayTemplate);
  const [isExpanded, setIsExpanded] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const nextSaved = property.depositRequestTemplate || '';
    const nextDisplay = nextSaved.trim() ? nextSaved : messageTemplates?.depositRequest?.trim() || DEFAULT_DEPOSIT_REQUEST_TEMPLATE;
    setDraftTemplate(nextDisplay);
  }, [property.id, property.depositRequestTemplate, messageTemplates?.depositRequest]);

  const insertTag = (tag: string) => {
    const textarea = textareaRef.current;
    const start = textarea ? textarea.selectionStart : draftTemplate.length;
    const end = textarea ? textarea.selectionEnd : draftTemplate.length;

    const updated = draftTemplate.slice(0, start) + tag + draftTemplate.slice(end);
    setDraftTemplate(updated);
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(start + tag.length, start + tag.length);
      }
    }, 50);
  };

  const handleSave = () => {
    updateProperty(property.id, {
      depositRequestTemplate: draftTemplate.trim(),
    });
    setSavedNotice(true);
    if (onSaved) onSaved('تم حفظ قالب طلب العربون بنجاح');
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    const def = messageTemplates?.depositRequest?.trim() || DEFAULT_DEPOSIT_REQUEST_TEMPLATE;
    setDraftTemplate(def);
    updateProperty(property.id, { depositRequestTemplate: '' });
    if (onSaved) onSaved('تمت استعادة قالب طلب العربون الافتراضي');
  };

  const sampleFilledText = fillTemplate(draftTemplate, {
    customerName: 'محمد أحمد',
    propertyName: property.name,
    مبلغ_العربون: property.defaultDeposit || 250,
    تاريخ_الدخول: 'الخميس 2026/06/10',
    تاريخ_الخروج: 'الجمعة 2026/06/11',
    البنك: property.bankName || 'مصرف الراجحي',
    الآيبان: property.iban || 'SA0380000000608010000001',
    اسم_المستفيد: property.accountHolder || property.name,
  });

  return (
    <section className="lux-card p-4 space-y-3.5 border border-stone-200 bg-white">
      <div className="flex items-center justify-between cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-slate-900">صيغة طلب العربون (واتساب)</h4>
            <p className="text-[11px] text-stone-500">
              {property.depositRequestTemplate ? 'مخصص لهذا العقار' : 'القالب الافتراضي العام'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && <Tag tone="jade">تم الحفظ ✓</Tag>}
          <span className="text-xs text-stone-600 font-bold underline">
            {isExpanded ? 'إخفاء' : 'تعديل القالب'}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-3 pt-2 border-t border-stone-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-stone-700">متغيرات القالب الجاهزة:</span>
            <button
              type="button"
              onClick={() => setVarsOpen(!varsOpen)}
              className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>{varsOpen ? 'إخفاء المتغيرات' : 'إدراج متغير'}</span>
            </button>
          </div>

          {varsOpen && (
            <div className="p-2.5 bg-stone-50 rounded-xl border border-stone-200 flex flex-wrap gap-1.5">
              {DEPOSIT_TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.tag}
                  type="button"
                  onClick={() => insertTag(v.tag)}
                  className="px-2 py-1 bg-white hover:bg-amber-50 border border-stone-200 hover:border-amber-300 text-slate-800 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer"
                  title={`إدراج ${v.label}`}
                >
                  {v.tag} <span className="text-[10px] text-stone-600 font-normal">({v.label})</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <textarea
              ref={textareaRef}
              rows={6}
              value={draftTemplate}
              onChange={(e) => setDraftTemplate(e.target.value)}
              disabled={!canEdit}
              dir="rtl"
              className="w-full p-3 rounded-xl border border-stone-300 bg-stone-50/50 text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              placeholder="اكتب صيغة طلب العربون هنا..."
            />
          </div>

          {/* معاينة حية */}
          <div className="p-3 bg-emerald-50/60 rounded-2xl border border-emerald-200/70 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-900 flex items-center gap-1">
                <span>👁️ معاينة حية للرسالة:</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(sampleFilledText);
                  setCopiedPreview(true);
                  setTimeout(() => setCopiedPreview(false), 2000);
                }}
                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedPreview ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPreview ? 'تم النسخ' : 'نسخ المعاينة'}</span>
              </button>
            </div>
            <div className="p-2.5 bg-white rounded-xl border border-emerald-100 text-xs font-sans text-stone-800 whitespace-pre-line leading-relaxed">
              {sampleFilledText}
            </div>
          </div>

          {canEdit && (
            <Acts cols={2}>
              <Act
                tone="line"
                icon={RotateCcw}
                label="استعادة الافتراضي"
                onClick={handleReset}
              />
              <Act
                tone="jade"
                icon={Save}
                label="حفظ القالب"
                onClick={handleSave}
              />
            </Acts>
          )}
        </div>
      )}
    </section>
  );
};
