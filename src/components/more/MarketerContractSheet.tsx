import React from 'react';
import { FileCheck, Printer, X } from 'lucide-react';
import type { Marketer } from '../../types';
import { Sheet, Acts, Act, Infos, Info } from '../ui/kit';

/** عرض العقد المبرم بين المسوق والإدارة (للاطلاع) */
export const MarketerContractSheet: React.FC<{ marketer: Marketer; onClose: () => void }> = ({ marketer, onClose }) => {
  const c = marketer.contract;
  return (
    <Sheet
      wide
      title="العقد المبرم مع الإدارة"
      icon={FileCheck}
      tone="amy"
      onClose={onClose}
      footer={
        <Acts cols={2}>
          <Act tone="ink" icon={Printer} label="طباعة العقد" onClick={() => window.print()} />
          <Act tone="line" icon={X} label="إغلاق" onClick={onClose} />
        </Acts>
      }
    >
      <Infos cols={2}>
        <Info ltr label="رقم العقد" value={c?.contractNumber || `MKT-CTR-2026-${marketer.code.replace('MK-', '')}`} />
        <Info ltr label="التاريخ" value={c?.contractDate || marketer.joinDate} />
        <Info ltr label="الانتهاء" value={c?.expiryDate || '—'} />
        <Info hi label="الحالة" value={c?.isSigned === false ? 'غير موقّع' : 'ساري وموثق'} />
        <Info wide label="العمولة" value="جزئي 5% · كلي 7%" />
      </Infos>

      <div className="kt-sub">
        <p className="kt-sub-t">الطرف الأول</p>
        <Infos cols={1}>
          <Info label="المنشأة" value={c?.firstParty || 'إدارة AMASA RESORT'} />
          <Info label="يمثلها" value={c?.firstPartyRepresentative || 'المدير العام التنفيذي'} />
        </Infos>
      </div>

      <div className="kt-sub">
        <p className="kt-sub-t">الطرف الثاني (المسوق)</p>
        <Infos cols={2}>
          <Info wide label="الاسم" value={marketer.name} />
          <Info ltr label="الهوية" value={marketer.nationalId || '—'} />
          <Info ltr label="الجوال" value={marketer.phone} />
          <Info ltr wide label="رخصة فال العقارية" value={marketer.falLicenseNumber || c?.secondPartyFalLicense || '—'} />
        </Infos>
      </div>

      <div className="kt-sub">
        <p className="kt-sub-t">بنود الاتفاقية</p>
        {(c?.terms || []).length === 0 && <p className="kt-note">لا توجد بنود مسجلة.</p>}
        {(c?.terms || []).map((term, idx) => (
          <div key={idx} className="flex items-start gap-2.5">
            <span
              className="shrink-0 w-7 h-7 rounded-full inline-flex items-center justify-center text-[13px] font-extrabold"
              style={{ background: '#EAE3F4', color: '#2D1664' }}
            >
              {idx + 1}
            </span>
            <p className="flex-1 min-w-0 text-[14px] leading-7 font-semibold" style={{ color: '#1A0F2E' }}>
              {term}
            </p>
          </div>
        ))}
      </div>
    </Sheet>
  );
};
