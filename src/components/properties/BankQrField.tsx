import React, { useState } from 'react';
import { Check, Copy, QrCode, Trash2, UploadCloud } from 'lucide-react';
import { compressImageFile } from '../../lib/mediaStorage';
import { Act } from '../ui/kit';

/** زر نسخ الآيبان (بدون مسافات) إلى الحافظة */
export const CopyIbanButton: React.FC<{ iban?: string; className?: string }> = ({ iban, className }) => {
  const [done, setDone] = useState(false);
  const clean = (iban || '').replace(/\s+/g, '');
  if (!clean) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = clean;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(ta);
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button type="button" onClick={copy} className={className} aria-label="نسخ الآيبان"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 10, border: '1px solid #C9A24D', background: done ? '#E8F5EE' : '#FFF8E6', color: done ? '#0F6B4B' : '#6B4F10', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
      {done ? <Check size={14} /> : <Copy size={14} />}
      {done ? 'تم النسخ' : 'نسخ الآيبان'}
    </button>
  );
};

/** رفع صورة رمز QR الخاص بالحساب البنكي (يؤخذ من تطبيق البنك) */
export const BankQrField: React.FC<{ value?: string; onChange: (dataUrl: string) => void }> = ({ value, onChange }) => {
  const [err, setErr] = useState<string | null>(null);

  const pick = async (file?: File) => {
    setErr(null);
    if (!file) return;
    try {
      const url = await compressImageFile(file, 700, 0.92);
      onChange(url);
    } catch (e: any) {
      setErr(e?.message || 'تعذر قراءة الصورة');
    }
  };

  return (
    <div className="space-y-2">
      <label className="kt-file">
        <UploadCloud size={20} strokeWidth={1.8} />
        <span>{value ? 'تغيير صورة رمز QR' : 'رفع صورة رمز QR للحساب'}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      </label>
      {value && (
        <div className="flex items-center gap-3">
          <img src={value} alt="رمز QR للحساب" className="w-24 h-24 rounded-xl border border-[#E8DEC4] bg-white object-contain p-1" />
          <Act small tone="garnS" icon={Trash2} label="حذف" onClick={() => onChange('')} />
        </div>
      )}
      {!value && (
        <p className="kt-note">
          <QrCode size={14} className="inline-block align-text-bottom me-1" />
          صوّر رمز QR من تطبيق البنك وارفعه ليظهر في ملف طلب العربون.
        </p>
      )}
      {err && <p className="kt-note" style={{ color: '#B42318' }}>{err}</p>}
    </div>
  );
};
