import React, { useMemo, useRef, useState } from 'react';
import { Download, Send, Loader2, FileText, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { Property } from '../../types';
import { useApp } from '../../context/AppContext';
import { resolveBankInfo } from '../../lib/propertyUtils';
import { BankQrField, CopyIbanButton } from '../properties/BankQrField';
import { Act, Acts, Field, Head } from '../ui/kit';
import { DepositRequestDocument, DepositRequestData } from '../contracts/DepositRequestDocument';
import { formatArabicGregorianDate, formatNightsArabicLabel, sendOrDownloadPdfDocument } from '../../lib/contractPdf';

export interface DepositPdfInput {
  property: Property;
  sectionName?: string;
  /** معرّف القسم/الوحدة الداخلية لاختيار آيبانها الخاص */
  sectionId?: string;
  customerName: string;
  customerPhone: string;
  /** تواريخ الإقامة (الليالي المحجوزة) */
  checkInDate: string;
  checkOutDate: string;
  nightsCount: number;
  totalPrice: number;
  depositAmount: number;
  insuranceAmount: number;
  holdMinutes?: number;
}

const bankKey = (propertyId: string) => `amasa_deposit_bank_${propertyId}`;

const readSavedBank = (propertyId: string): { accountCode?: string } => {
  try {
    const raw = localStorage.getItem(bankKey(propertyId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

/** يضيف الأيام إلى تاريخ yyyy-mm-dd */
const timeLabel = (d: Date) => d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

/** PDF طلب العربون بنفس تصميم العقد، مع بيانات البنك قابلة للتعديل وإضافة رمز الحساب */
export const DepositRequestPdfPanel: React.FC<{ input: DepositPdfInput }> = ({ input }) => {
  const { property } = input;
  const docRef = useRef<HTMLDivElement>(null);
  const [issuedAt] = useState(() => new Date());
  const [requestNo] = useState(() => `DEP-${Date.now().toString().slice(-6)}`);

  const { properties } = useApp();
  const bank = useMemo(() => resolveBankInfo(property, input.sectionId, properties), [property, input.sectionId, properties]);
  const [bankName, setBankName] = useState(bank.bankName);
  const [accountHolder, setAccountHolder] = useState(bank.accountHolder);
  const [iban, setIban] = useState(bank.iban);
  const [qrImage, setQrImage] = useState(bank.qrImage);
  const [accountCode, setAccountCode] = useState(() => readSavedBank(property.id).accountCode || '');
  const [note, setNote] = useState(property.depositRequestTemplate || '');
  const [showPreview, setShowPreview] = useState(true);
  const [busy, setBusy] = useState<'share' | 'download' | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const holdMinutes = input.holdMinutes ?? 15;
  const data: DepositRequestData = useMemo(() => {
    const until = new Date(issuedAt.getTime() + holdMinutes * 60 * 1000);
    return {
      requestNo,
      issueDate: issuedAt.toISOString().split('T')[0],
      issueTime: timeLabel(issuedAt),
      holdMinutes,
      holdUntil: timeLabel(until),
      propertyName: property.name,
      sectionName: input.sectionName,
      customerName: input.customerName || 'الضيف الكريم',
      customerPhone: input.customerPhone,
      checkInLabel: formatArabicGregorianDate(input.checkInDate),
      checkOutLabel: formatArabicGregorianDate(input.checkOutDate),
      checkInTime: property.checkInTimeText || 'الساعة 4:00 عصراً',
      checkOutTime: property.checkOutTimeText || 'الساعة 2:00 ظهراً',
      nightsCount: input.nightsCount,
      nightsLabel: formatNightsArabicLabel(input.nightsCount),
      totalPrice: input.totalPrice,
      depositAmount: input.depositAmount,
      remainingAmount: Math.max(0, input.totalPrice - input.depositAmount),
      insuranceAmount: input.insuranceAmount,
      bankName: bankName.trim(),
      accountHolder: accountHolder.trim(),
      iban: iban.trim(),
      accountCode: accountCode.trim() || undefined,
      qrImage: qrImage || undefined,
      note: note.trim() || undefined,
      breakfastText:
        ((property.sections || []).find((s) => s.id === input.sectionId)?.hasBreakfast ?? property.hasBreakfast)
          ? 'يوجد إفطار'
          : 'لا يوجد إفطار',
      coordinatorText:
        ((property.sections || []).find((s) => s.id === input.sectionId)?.hasCoordinatorServices ?? property.hasCoordinatorServices)
          ? 'تتوفر خدمة تنسيق'
          : 'لا توجد خدمة تنسيق',
    };
  }, [issuedAt, requestNo, holdMinutes, property, input, bankName, accountHolder, iban, accountCode, qrImage, note]);

  const run = async (mode: 'share' | 'download') => {
    if (!docRef.current) return;
    setBusy(mode);
    setFeedback(null);
    try {
      try {
        localStorage.setItem(bankKey(property.id), JSON.stringify({ accountCode: accountCode.trim() }));
      } catch {
        /* ignore */
      }
      const cover = `طلب عربون ${property.name}${input.sectionName ? ` (${input.sectionName})` : ''}\nالضيف: ${data.customerName}\nالعربون المطلوب: ${data.depositAmount} ريال خلال ${holdMinutes} دقيقة.\nمرفق ملف الطلب وبيانات التحويل بصيغة PDF.`;
      const res = await sendOrDownloadPdfDocument({
        element: docRef.current,
        fileName: `طلب_عربون_${property.name.replace(/\s+/g, '_')}_${requestNo}.pdf`,
        title: `طلب عربون ${property.name}`,
        coverText: cover,
        phone: input.customerPhone,
        mode,
      });
      setFeedback({ ok: res.status !== 'cancelled', text: res.message });
    } catch (err: any) {
      setFeedback({ ok: false, text: err?.message || 'تعذر إنشاء ملف PDF حالياً.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <Head title="طلب العربون PDF" icon={FileText} />
      <p className="kt-note">بنفس تصميم عقد الإيجار. راجع بيانات البنك وأضف رمز الحساب إن لزم قبل الإرسال.</p>

      <div className="kt-fields">
        <Field label="اسم البنك">
          <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} className="kt-input" />
        </Field>
        <Field label="اسم المستفيد">
          <input type="text" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} className="kt-input" />
        </Field>
        <Field label="رقم الآيبان (IBAN)" className="kt-wide">
          <input type="text" dir="ltr" value={iban} onChange={(e) => setIban(e.target.value)} className="kt-input kt-num" placeholder="SA…" />
          <div style={{ marginTop: 6 }}><CopyIbanButton iban={iban} /></div>
        </Field>
        <Field label="رمز QR للحساب" hint="يُحفظ من صفحة العقار، ويمكن تغييره هنا لهذا الملف فقط" className="kt-wide">
          <BankQrField value={qrImage} onChange={setQrImage} />
        </Field>
        <Field label="رقم / رمز الحساب" hint="اختياري، يظهر في الملف" className="kt-wide">
          <input type="text" dir="ltr" value={accountCode} onChange={(e) => setAccountCode(e.target.value)} className="kt-input kt-num" />
        </Field>
        <Field label="ملاحظة في الملف" hint="اختياري" className="kt-wide">
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} className="kt-input" />
        </Field>
      </div>

      {!iban.trim() && (
        <p className="kt-note" style={{ color: '#B42318' }}>
          <AlertCircle size={14} className="inline-block align-text-bottom me-1" />
          لم تُدخل الإدارة الآيبان لهذه الوحدة بعد. أدخله في صفحة العقار أو اكتبه أعلاه قبل الإرسال.
        </p>
      )}
      <Acts cols={2}>
        <Act tone="ink" icon={busy === 'share' ? Loader2 : Send} label="إرسال PDF للعميل" disabled={busy !== null || !iban.trim()} onClick={() => void run('share')} />
        <Act tone="soft" icon={busy === 'download' ? Loader2 : Download} label="تحميل PDF" disabled={busy !== null} onClick={() => void run('download')} />
      </Acts>
      <Act small tone="line" icon={showPreview ? EyeOff : Eye} label={showPreview ? 'إخفاء المعاينة' : 'إظهار المعاينة'} onClick={() => setShowPreview((v) => !v)} />

      {feedback &&
        (feedback.ok ? (
          <div className="kt-ok" role="status">
            <CheckCircle2 className="w-5 h-5 text-[#2E9E86] shrink-0" />
            <span className="flex-1 min-w-0 text-[14px] font-extrabold text-[#0E5A49]">{feedback.text}</span>
          </div>
        ) : (
          <div className="kt-err" role="alert">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        ))}

      {/* المستند: يبقى في الصفحة حتى مع إخفاء المعاينة لأن التصدير يقرأ منه */}
      <div style={showPreview ? undefined : { position: 'fixed', left: -20000, top: 0, width: 794, pointerEvents: 'none' }}>
        <DepositRequestDocument ref={docRef} data={data} />
      </div>
    </div>
  );
};
