import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { C, FONT, Ornament, Diamond, SectionTitle, Pair, Money, PageFrame, CONTRACT_PAGE_W, CONTRACT_PAGE_H } from './OfficialContractDocument';

export interface DepositRequestData {
  requestNo: string;
  issueDate: string;
  issueTime: string;
  holdMinutes: number;
  holdUntil: string;
  propertyName: string;
  sectionName?: string;
  customerName: string;
  customerPhone: string;
  checkInLabel: string;
  checkOutLabel: string;
  checkInTime: string;
  checkOutTime: string;
  nightsCount: number;
  nightsLabel: string;
  totalPrice: number;
  depositAmount: number;
  remainingAmount: number;
  insuranceAmount: number;
  bankName: string;
  accountHolder: string;
  iban: string;
  /** رمز/رقم حساب إضافي يضيفه المستخدم (اختياري) */
  accountCode?: string;
  /** صورة رمز QR للحساب (data URL) */
  qrImage?: string;
  note?: string;
  /** هل يوجد إفطار / خدمة تنسيق (يُذكر في الطلب) */
  breakfastText?: string;
  coordinatorText?: string;
}

/** طلب عربون رسمي بنفس تصميم عقد الإيجار (صفحة A4 واحدة) */
export const DepositRequestDocument = forwardRef<HTMLDivElement, { data: DepositRequestData }>(({ data }, ref) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => setScale(Math.min(1, wrap.clientWidth / CONTRACT_PAGE_W));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const subtitle = data.sectionName ? `${data.propertyName} — ${data.sectionName}` : data.propertyName;
  const ibanClean = (data.iban || '').replace(/\s+/g, '');
  const ibanSpaced = ibanClean ? ibanClean.replace(/(.{4})/g, '$1 ').trim() : '—';

  return (
    <div ref={wrapRef} style={{ width: '100%', maxWidth: CONTRACT_PAGE_W, margin: '0 auto' }}>
      <div style={{ width: '100%', height: CONTRACT_PAGE_H * scale, position: 'relative', overflow: 'hidden' }}>
        <div
          ref={ref}
          dir="rtl"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: CONTRACT_PAGE_W,
            transform: `scale(${scale})`,
            transformOrigin: 'top right',
            fontFamily: FONT,
          }}
        >
          <PageFrame>
            {/* الترويسة */}
            <div
              style={{
                position: 'relative',
                backgroundImage: `linear-gradient(160deg, ${C.deep} 0%, ${C.emerald} 55%, ${C.emeraldSoft} 150%)`,
                padding: '26px 40px 38px',
                textAlign: 'center',
                overflow: 'hidden',
              }}
            >
              <Ornament id="amasa-star-dep" />
              <div style={{ position: 'absolute', inset: 10, border: '1px solid rgba(201,164,92,0.7)' }} />
              <div style={{ position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, margin: '8px 0 9px' }}>
                  <span style={{ width: 60, height: 1, backgroundColor: C.gold }} />
                  <Diamond size={6} />
                  <span style={{ width: 60, height: 1, backgroundColor: C.gold }} />
                </div>
                <h1 style={{ margin: 0, color: '#FFFFFF', fontSize: 32, fontWeight: 800, lineHeight: 1.3 }}>طلب عربون</h1>
                <div style={{ marginTop: 4, color: C.goldLight, fontSize: 14, fontWeight: 500 }}>{subtitle}</div>
              </div>
            </div>

            {/* شريط الطلب */}
            <div
              style={{
                margin: '-20px 40px 0',
                position: 'relative',
                backgroundColor: C.cream,
                border: `1px solid ${C.gold}`,
                display: 'flex',
                textAlign: 'center',
              }}
            >
              {[
                { k: 'رقم الطلب', v: `#${data.requestNo}` },
                { k: 'تاريخ الإصدار', v: `${data.issueDate} · ${data.issueTime}` },
                { k: 'مدة الإقامة', v: data.nightsLabel },
              ].map((it, i) => (
                <div key={it.k} style={{ flex: 1, padding: '7px 6px', borderRight: i > 0 ? `1px solid ${C.line}` : undefined }}>
                  <div style={{ fontSize: 10.5, color: C.muted, fontWeight: 600 }}>{it.k}</div>
                  <div style={{ fontSize: 14, color: C.emerald, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{it.v}</div>
                </div>
              ))}
            </div>

            <div style={{ padding: '16px 40px 8px' }}>
              {/* ١ العميل */}
              <div style={{ marginBottom: 14 }}>
                <SectionTitle no="١" title="بيانات العميل" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 32 }}>
                  <Pair label="اسم الضيف" value={data.customerName} />
                  <Pair label="رقم جوال التواصل" value={data.customerPhone} ltr />
                </div>
              </div>

              {/* ٢ الإقامة */}
              <div style={{ marginBottom: 14 }}>
                <SectionTitle no="٢" title="تفاصيل الإقامة" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 32 }}>
                  <Pair label="الدخول" value={`${data.checkInLabel} · ${data.checkInTime}`} />
                  <Pair label="الخروج" value={`${data.checkOutLabel} · ${data.checkOutTime}`} />
                  {data.breakfastText && <Pair label="الإفطار" value={data.breakfastText} />}
                  {data.coordinatorText && <Pair label="خدمة التنسيق" value={data.coordinatorText} />}
                </div>
              </div>

              {/* ٣ المالي */}
              <div style={{ marginBottom: 14 }}>
                <SectionTitle no="٣" title="الملخص المالي" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 32 }}>
                  <Pair label="إجمالي قيمة الحجز" value={<Money n={data.totalPrice} />} />
                  <Pair label="المتبقي عند الدخول" value={<Money n={data.remainingAmount} />} />
                  <Pair label="التأمين المسترد" value={<Money n={data.insuranceAmount} />} />
                </div>
                <div
                  style={{
                    marginTop: 10,
                    backgroundColor: C.goldPale,
                    border: `1px solid ${C.gold}`,
                    padding: '10px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 800, color: C.emerald }}>العربون المطلوب تحويله الآن</span>
                  <Money n={data.depositAmount} size={26} color={C.emerald} unitColor={C.emerald} />
                </div>
              </div>

              {/* ٤ البنك */}
              <div style={{ marginBottom: 14 }}>
                <SectionTitle no="٤" title="بيانات التحويل البنكي" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 32 }}>
                  <Pair label="اسم البنك" value={data.bankName || '—'} />
                  <Pair label="اسم المستفيد" value={data.accountHolder || '—'} />
                </div>
                <div style={{ marginTop: 8, border: `1px solid ${C.gold}`, backgroundColor: C.cream, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: C.muted, marginBottom: 4 }}>رقم الآيبان (IBAN)</div>
                    <div dir="ltr" style={{ fontSize: data.qrImage ? 18 : 21, fontWeight: 800, color: C.emerald, letterSpacing: 1.2, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                      {ibanSpaced}
                    </div>
                  </div>
                  {data.qrImage && (
                    <div style={{ textAlign: 'center' }}>
                      <img src={data.qrImage} alt="QR" style={{ width: 92, height: 92, objectFit: 'contain', backgroundColor: '#fff', border: `1px solid ${C.line}`, padding: 3 }} />
                      <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>امسح للتحويل</div>
                    </div>
                  )}
                </div>
                {data.accountCode && (
                  <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', borderBottom: `1px solid ${C.line}` }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>رقم / رمز الحساب</span>
                    <span dir="ltr" style={{ fontSize: 17, fontWeight: 800, color: C.ink, fontVariantNumeric: 'tabular-nums' }}>{data.accountCode}</span>
                  </div>
                )}
              </div>

              {/* ٥ المهلة */}
              <div style={{ marginBottom: 6 }}>
                <SectionTitle no="٥" title="مهلة تثبيت الحجز" />
                <div style={{ backgroundColor: C.emerald, color: C.goldLight, padding: '12px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ fontSize: 30, fontWeight: 800, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{data.holdMinutes}</div>
                  <div style={{ flex: 1, fontSize: 14, fontWeight: 600, lineHeight: 1.7 }}>
                    دقيقة لتحويل العربون وإرسال الإيصال، وتنتهي المهلة الساعة{' '}
                    <strong style={{ color: '#fff' }}>{data.holdUntil}</strong>. بعد انتهائها تُعاد التواريخ للتقويم.
                  </div>
                </div>
                <div style={{ marginTop: 8, fontSize: 12.5, lineHeight: 1.8, color: C.muted }}>
                  {data.note || 'يرجى إرسال صورة إيصال التحويل بعد السداد لتأكيد الحجز وإصدار العقد الرسمي.'}
                </div>
              </div>
            </div>
          </PageFrame>
        </div>
      </div>
    </div>
  );
});

DepositRequestDocument.displayName = 'DepositRequestDocument';
