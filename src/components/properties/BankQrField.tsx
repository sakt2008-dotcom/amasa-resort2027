import React, { useState } from 'react';
import { QrCode, Trash2, UploadCloud } from 'lucide-react';
import { compressImageFile } from '../../lib/mediaStorage';
import { Act } from '../ui/kit';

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
