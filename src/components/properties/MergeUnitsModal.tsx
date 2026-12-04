import React, { useState, useMemo } from 'react';
import { GitMerge, X, CheckCircle2, AlertCircle, ChevronDown, Check, Plus, RotateCcw, Layers } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Property } from '../../types';
import { buildDefaultUnitContractTemplate } from '../../lib/propertyUtils';
import { Sheet, Field, Acts, Act, IconBtn, Face, Tag } from '../ui/kit';

interface MergeUnitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newMergedUnit: Property) => void;
}

const DEFAULT_GROUP_TERMS = [
  'هذا العقد يشمل المجموعة بكامل وحداتها المختارة.',
  'يلتزم المستأجر بالمحافظة على جميع مرافق الوحدات.',
];

/** نموذج إضافة مجموعة: اسم + وحدات موجودة (قائمة منسدلة) + قالب العقد + شروط المجموعة */
export const MergeUnitsModal: React.FC<MergeUnitsModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { properties, addProperty, setSelectedPropertyId } = useApp();

  const availableUnits = useMemo(() => {
    // الوحدة تتبع مجموعة واحدة فقط: نستبعد المجموعات والوحدات المرتبطة مسبقاً
    const linked = new Set<string>();
    properties.forEach((p) => {
      [...(p.mergedPropertyIds || []), ...(p.mergedConfig?.linkedPropertyIds || [])].forEach((id) => linked.add(id));
    });
    return properties.filter((p) => !p.isMergedProperty && !linked.has(p.id));
  }, [properties]);

  const [name, setName] = useState('');
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  // الوحدات ذات الأقسام: يجب تحديد القسم أو القسمين معاً
  const [sectionSel, setSectionSel] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState(false);
  const [contractTouched, setContractTouched] = useState(false);
  const [contractTemplate, setContractTemplate] = useState('');
  const [terms, setTerms] = useState<string[]>([...DEFAULT_GROUP_TERMS]);
  const [newTerm, setNewTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedUnits = useMemo(
    () => selectedUnitIds.map((id) => availableUnits.find((u) => u.id === id)).filter((u): u is Property => Boolean(u)),
    [availableUnits, selectedUnitIds]
  );

  const defaultTemplate = buildDefaultUnitContractTemplate({ unitLabel: name.trim() || 'اسم المجموعة' });
  const templateValue = contractTouched ? contractTemplate : defaultTemplate;

  // اختيار الوحدة من القائمة ثم إغلاقها مباشرة
  const toggleUnit = (id: string) => {
    setErrorMsg(null);
    setSelectedUnitIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const u = availableUnits.find((x) => x.id === id);
    if (u && (u.sections || []).length > 0) {
      setSectionSel((prev) => (prev[id] ? prev : { ...prev, [id]: (u.sections || []).map((s) => s.id) }));
    }
    setOpen(false);
  };

  const toggleSection = (unitId: string, secId: string) => {
    setSectionSel((prev) => {
      const cur = prev[unitId] || [];
      return { ...prev, [unitId]: cur.includes(secId) ? cur.filter((s) => s !== secId) : [...cur, secId] };
    });
  };

  const addTerm = () => {
    const t = newTerm.trim();
    if (!t) return;
    setTerms((p) => [...p, t]);
    setNewTerm('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('أدخل اسم المجموعة (مثل: المزرعة)');
      return;
    }
    if (properties.some((p) => (p.name || '').replace(/\s+/g, ' ').trim() === name.replace(/\s+/g, ' ').trim())) {
      setErrorMsg('الاسم (' + name.trim() + ') موجود مسبقاً. اختر اسماً مختلفاً.');
      return;
    }
    if (selectedUnitIds.length < 2) {
      setErrorMsg('اختر وحدتين على الأقل لتكوين المجموعة');
      return;
    }
    for (const u of selectedUnits) {
      if ((u.sections || []).length > 0 && (sectionSel[u.id] || []).length === 0) {
        setErrorMsg('حدّد القسم أو القسمين معاً للوحدة «' + u.name + '»');
        return;
      }
    }

    const sectionSelections: Record<string, string[]> = {};
    selectedUnits.forEach((u) => {
      if ((u.sections || []).length > 0) sectionSelections[u.id] = sectionSel[u.id] || [];
    });

    // الأسعار تُضبط من صفحاتها الخاصة؛ هنا قيمة ابتدائية = مجموع أسعار الوحدات (أو أقسامها المختارة)
    const priceOf = (u: Property, key: 'priceWeekday' | 'priceWeekend', base: number) => {
      const secs = (u.sections || []).filter((s) => (sectionSelections[u.id] || []).includes(s.id));
      return secs.length > 0 ? secs.reduce((a, s) => a + (Number(s[key]) || 0), 0) : base;
    };
    const wd = selectedUnits.reduce((a, u) => a + priceOf(u, 'priceWeekday', u.basePriceWeekday || 0), 0);
    const we = selectedUnits.reduce((a, u) => a + priceOf(u, 'priceWeekend', u.basePriceWeekend || 0), 0);
    const first = selectedUnits[0];
    const ids = selectedUnitIds;
    const cleanTerms = terms.map((t) => t.trim()).filter(Boolean);

    const created = addProperty({
      name: name.trim(),
      subtitle: 'مجموعة: (' + selectedUnits.map((u) => u.name).join(' + ') + ')',
      location: first.location,
      googleMapsUrl: first.googleMapsUrl,
      coordinates: first.coordinates,
      isPublished: true,
      subUnitsCount: selectedUnits.length,
      basePriceWeekday: wd || 1000,
      basePriceWeekend: we || 1400,
      defaultDeposit: Math.max(...selectedUnits.map((u) => u.defaultDeposit || 300)),
      insuranceAmount: Math.max(...selectedUnits.map((u) => u.insuranceAmount || 500)),
      coverImage: first.coverImage || selectedUnits[1]?.coverImage || '',
      images: [],
      hasBreakfast: selectedUnits.some((u) => u.hasBreakfast),
      hasCoordinatorServices: selectedUnits.some((u) => u.hasCoordinatorServices),
      bankName: first.bankName,
      accountHolder: first.accountHolder,
      iban: first.iban,
      bankQrImage: first.bankQrImage,
      isMergedProperty: true,
      mergedPropertyIds: ids,
      mergedConfig: {
        isMerged: true,
        mergeType: 'linked_properties',
        linkedPropertyIds: ids,
        linkedPropertyNames: selectedUnits.map((u) => u.name),
        requireBothAvailable: true,
        sectionSelections,
      },
      contractTemplate: contractTouched && contractTemplate.trim() ? contractTemplate : defaultTemplate,
      contractTerms: cleanTerms,
    });
    setSelectedPropertyId(created.id);
    setSuccessMsg('✓ تم إنشاء المجموعة وربط التقويم بين وحداتها');
    onSuccess?.(created);
    setTimeout(() => {
      onClose();
      setSuccessMsg(null);
    }, 1200);
  };

  if (!isOpen) return null;

  return (
    <Sheet
      wide
      lockBackdrop
      title="إضافة مجموعة جديدة"
      icon={GitMerge}
      tone="amy"
      onClose={onClose}
      footer={
        <Acts cols={2}>
          <Act submit form="merge-form" tone="ink" icon={GitMerge} label="حفظ المجموعة" disabled={!name.trim() || selectedUnitIds.length < 2} />
          <Act tone="line" icon={X} label="إلغاء" onClick={onClose} />
        </Acts>
      }
    >
      <form id="merge-form" onSubmit={handleSubmit} className="flex flex-col gap-3">
        {errorMsg && (
          <div className="kt-err" role="alert">
            <AlertCircle size={20} strokeWidth={1.8} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="kt-ok" role="status">
            <span className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: '#0e5a49' }}>
              <CheckCircle2 size={20} strokeWidth={1.8} className="shrink-0" />
              <span>{successMsg}</span>
            </span>
          </div>
        )}

        {/* 1) اسم المجموعة */}
        <Field label="اسم المجموعة" hint="مطلوب">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: المزرعة" className="kt-input" />
        </Field>

        {/* 2) الوحدات: شريط منسدل يُغلق بعد كل اختيار */}
        <div className="kt-sub">
          <p className="kt-sub-t">وحدات المجموعة ({selectedUnitIds.length})</p>
          <button type="button" onClick={() => setOpen((v) => !v)} className="kt-input flex items-center justify-between cursor-pointer" aria-expanded={open}>
            <span>{selectedUnitIds.length ? 'إضافة وحدة أخرى…' : 'اختر الوحدات…'}</span>
            <ChevronDown size={18} strokeWidth={1.8} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
          </button>
          {open && (
            <div className="kt-bk" role="listbox">
              {availableUnits.length === 0 && <p className="kt-note">لا توجد وحدات متاحة. أضف وحدات أولاً.</p>}
              {availableUnits.map((u) => {
                const on = selectedUnitIds.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => toggleUnit(u.id)}
                    className={'kt-bk-h w-full text-start cursor-pointer lx-press ' + (on ? 'kt-on' : '')}
                  >
                    <Face src={u.coverImage} name={u.name} size={36} square />
                    <span className="kt-row-t">
                      <span className="kt-row-n">{u.name}</span>
                    </span>
                    {on && <Check size={18} strokeWidth={2.2} color="#0e5a49" />}
                  </button>
                );
              })}
            </div>
          )}

          {selectedUnits.map((u) => (
            <div key={u.id} className="kt-bk">
              <div className="kt-bk-h">
                <Face src={u.coverImage} name={u.name} size={40} square />
                <span className="kt-row-t">
                  <span className="kt-row-n">{u.name}</span>
                </span>
                <IconBtn icon={X} tone="garn" label={'إزالة ' + u.name} onClick={() => toggleUnit(u.id)} />
              </div>
              {(u.sections || []).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  <p className="kt-note w-full">حدّد القسم أو القسمين معاً:</p>
                  {(u.sections || []).map((s) => {
                    const on = (sectionSel[u.id] || []).includes(s.id);
                    return (
                      <button key={s.id} type="button" aria-pressed={on} onClick={() => toggleSection(u.id, s.id)} className="cursor-pointer">
                        <Tag tone={on ? 'jade' : 'gray'}>{(on ? '✓ ' : '') + (s.name || s.title)}</Tag>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 3) قالب العقد */}
        <div className="kt-sub">
          <p className="kt-sub-t">قالب عقد المجموعة</p>
          <textarea
            aria-label="قالب عقد المجموعة"
            rows={8}
            value={templateValue}
            onChange={(e) => {
              setContractTouched(true);
              setContractTemplate(e.target.value);
            }}
            className="kt-input kt-ta"
          />
          {contractTouched && (
            <Act tone="soft" icon={RotateCcw} label="الصيغة الافتراضية" onClick={() => { setContractTouched(false); setContractTemplate(''); }} />
          )}
          <p className="kt-note">
            <Layers size={16} strokeWidth={1.8} className="inline-block align-text-bottom me-1.5" />
            عند حجز المجموعة تُدمج شروطها مع شروط كل وحدة، والشرط المتشابه يُسجَّل مرة واحدة.
          </p>
        </div>

        {/* 4) شروط المجموعة */}
        <div className="kt-sub">
          <p className="kt-sub-t">شروط المجموعة في العقد</p>
          {terms.map((t, i) => (
            <div key={i} className="flex items-start gap-2">
              <textarea
                aria-label={'الشرط ' + (i + 1)}
                rows={2}
                value={t}
                onChange={(e) => setTerms((p) => p.map((x, j) => (j === i ? e.target.value : x)))}
                className="kt-input kt-ta flex-1 min-w-0"
              />
              <IconBtn icon={X} tone="garn" label={'حذف الشرط ' + (i + 1)} onClick={() => setTerms((p) => p.filter((_, j) => j !== i))} />
            </div>
          ))}
          <input
            type="text"
            aria-label="شرط جديد"
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTerm();
              }
            }}
            placeholder="أدخل شرطاً جديداً"
            className="kt-input"
          />
          <Act tone="soft" icon={Plus} label="إضافة شرط" disabled={!newTerm.trim()} onClick={addTerm} />
        </div>
      </form>
    </Sheet>
  );
};
