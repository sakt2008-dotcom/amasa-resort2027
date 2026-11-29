import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Send,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Percent,
  ShieldCheck,
  Receipt,
  UploadCloud,
  Check,
  X,
  Lock,
  FileText,
  Hourglass,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Head, Seg, Stats, Stat, Infos, Info, Acts, Act, Field, Row, Tag, Sheet } from '../ui/kit';
import { fmtN, localTodayStr } from '../../lib/format';
import type { CommissionRequest } from '../../types';
import {
  getSupervisorPayoutParts,
  sumSupervisorPayout,
  isBookingCheckedOut,
  isSupervisorShareSettled,
  isSupervisorWalletBooking,
  isSupervisorBooking,
  getCommissionRateForBookingType,
} from '../../lib/financials';

type RowState = 'eligible' | 'requested' | 'paid' | 'awaiting';
type Filter = 'all' | RowState;

const STATE_LABEL: Record<RowState, string> = {
  eligible: 'مستحق',
  requested: 'أمر صرف',
  paid: 'مصروف',
  awaiting: 'بانتظار الخروج',
};

/** عمولة المشرف تفصيلياً: الرسوم الإدارية + رسوم الإشراف + نسبة حجوزاته، مع أمر صرف لفترة وإغلاقها بإيصال من الإدارة */
export const SupervisorCommissionSection: React.FC = () => {
  const {
    isAdmin,
    canApprovePayouts,
    marketers,
    currentMarketer,
    bookings,
    properties,
    specialAdminFeeBoxes,
    commissionRequests,
    getEligibleCommissionBookings,
    createCommissionRequest,
    markCommissionTransferred,
    rejectCommissionRequest,
  } = useApp();

  const hasAdminAccess = isAdmin || canApprovePayouts;
  const supervisor = useMemo(
    () => (currentMarketer?.isSupervisor ? currentMarketer : marketers.find((m) => m.isSupervisor)),
    [currentMarketer, marketers]
  );
  const supervisorId = supervisor?.id || '';

  const today = localTodayStr();
  const [fromDate, setFromDate] = useState(today.slice(0, 8) + '01');
  const [toDate, setToDate] = useState(today);
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // اعتماد الصرف
  const [payModal, setPayModal] = useState<CommissionRequest | null>(null);
  const [receipt, setReceipt] = useState<{ name: string; dataUrl: string } | null>(null);
  const [opNumber, setOpNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<CommissionRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const supRequests = useMemo(
    () => commissionRequests.filter((r) => r.kind === 'supervisor' && r.marketerId === supervisorId),
    [commissionRequests, supervisorId]
  );

  const rows = useMemo(() => {
    if (!supervisorId) return [];
    const pendingIds = new Set(supRequests.filter((r) => r.status === 'pending').flatMap((r) => r.bookingIds));
    const paidIds = new Set(supRequests.filter((r) => r.status === 'transferred').flatMap((r) => r.bookingIds));
    return bookings
      .filter(
        (b) =>
          isSupervisorWalletBooking(b, supervisorId) &&
          b.status !== 'cancelled' &&
          b.checkInDate >= fromDate &&
          b.checkInDate <= toDate
      )
      .map((b) => {
        const parts = getSupervisorPayoutParts(b, properties, specialAdminFeeBoxes);
        const state: RowState =
          isSupervisorShareSettled(b) || paidIds.has(b.id)
            ? 'paid'
            : pendingIds.has(b.id)
            ? 'requested'
            : isBookingCheckedOut(b)
            ? 'eligible'
            : 'awaiting';
        return { b, parts, state };
      })
      .filter((r) => r.parts.total > 0)
      .sort((a, c) => (a.b.checkInDate < c.b.checkInDate ? 1 : -1));
  }, [bookings, supervisorId, supRequests, fromDate, toDate, properties, specialAdminFeeBoxes]);

  const totalsByState = useMemo(() => {
    const out: Record<RowState, { count: number; parts: ReturnType<typeof sumSupervisorPayout> }> = {
      eligible: { count: 0, parts: { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 } },
      requested: { count: 0, parts: { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 } },
      paid: { count: 0, parts: { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 } },
      awaiting: { count: 0, parts: { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 } },
    };
    rows.forEach(({ parts, state }) => {
      const t = out[state];
      t.count += 1;
      t.parts = {
        adminFee: t.parts.adminFee + parts.adminFee,
        supervisorFee: t.parts.supervisorFee + parts.supervisorFee,
        percent: t.parts.percent + parts.percent,
        total: t.parts.total + parts.total,
      };
    });
    return out;
  }, [rows]);

  const eligibleNow = useMemo(
    () => (supervisorId ? getEligibleCommissionBookings(supervisorId, fromDate, toDate) : []),
    [getEligibleCommissionBookings, supervisorId, fromDate, toDate]
  );

  const money = (n: number) => `${fmtN(n)} ر.س`;
  const shown = rows.filter((r) => filter === 'all' || r.state === filter);
  const visible = showAll ? shown : shown.slice(0, 20);

  if (!supervisor) {
    return (
      <section className="lux-card p-4">
        <Head title="عمولة المشرف" icon={Wallet} tone="jade" />
        <p className="kt-note">لا يوجد مشرف مسجّل في المسوقين بعد.</p>
      </section>
    );
  }

  const issueOrder = () => {
    setMsg(null);
    const res = createCommissionRequest({ fromDate, toDate, marketerId: supervisorId });
    setMsg({ ok: res.ok, text: res.message });
  };

  const onFile = (file?: File) => {
    setPayError(null);
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setPayError('حجم الملف كبير، اختر صورة أو مستنداً أقل من 4 ميجابايت.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setReceipt({ name: file.name, dataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const confirmPay = () => {
    if (!payModal) return;
    if (!receipt?.dataUrl) {
      setPayError('أرفق صورة إيصال التحويل لإغلاق الفترة.');
      return;
    }
    markCommissionTransferred(payModal.id, receipt.name, receipt.dataUrl, notes.trim() || undefined, opNumber.trim() || undefined);
    setMsg({ ok: true, text: `تم الصرف وإغلاق الفترة من ${payModal.fromDate} إلى ${payModal.toDate} ✓` });
    setPayModal(null);
    setReceipt(null);
    setOpNumber('');
    setNotes('');
  };

  const confirmReject = () => {
    if (!rejectModal) return;
    rejectCommissionRequest(rejectModal.id, rejectReason.trim() || undefined);
    setMsg({ ok: false, text: 'تم رفض أمر الصرف، وعادت حجوزاته لتصبح مستحقة.' });
    setRejectModal(null);
    setRejectReason('');
  };

  const ready = totalsByState.eligible.parts;

  return (
    <div className="flex flex-col gap-3">
      {/* الملخص */}
      <section className="lux-card p-4 space-y-3.5">
        <Head title={`عمولة المشرف · ${supervisor.name.replace(/\s*\(.*\)\s*$/, '')}`} icon={Wallet} tone="jade" />
        <p className="kt-note">
          المجموع = الرسوم الإدارية (من صفحة الحجوزات) + رسوم الإشراف (من صفحة المشرف) + نسبة حجوزات المشرف (5% جزئي / 7% كلي). تُحتسب بعد خروج العميل، وللحجوزات الجديدة.
        </p>
        <div className="kt-fields">
          <Field label="من تاريخ">
            <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setMsg(null); }} className="kt-input" />
          </Field>
          <Field label="إلى تاريخ">
            <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setMsg(null); }} className="kt-input" />
          </Field>
        </div>
        <Stats cols={2}>
          <Stat tone="jade" icon={CheckCircle2} label="مستحق جاهز للصرف" value={fmtN(ready.total)} unit="ر.س" hint={`${fmtN(totalsByState.eligible.count)} حجز`} />
          <Stat tone="sand" icon={Clock} label="أمر صرف قائم" value={fmtN(totalsByState.requested.parts.total)} unit="ر.س" hint={`${fmtN(totalsByState.requested.count)} حجز`} />
          <Stat tone="amy" icon={Lock} label="مصروف ومغلق" value={fmtN(totalsByState.paid.parts.total)} unit="ر.س" hint={`${fmtN(totalsByState.paid.count)} حجز`} />
          <Stat tone="garn" icon={Hourglass} label="بانتظار خروج العميل" value={fmtN(totalsByState.awaiting.parts.total)} unit="ر.س" hint={`${fmtN(totalsByState.awaiting.count)} حجز`} />
        </Stats>
      </section>

      {/* تفصيل المستحق الجاهز */}
      <section className="lux-card p-4 space-y-3">
        <Head title="تفصيل المستحق الجاهز" icon={Receipt} />
        <Row icon={Receipt} tone="jade" title="الرسوم الإدارية" sub="من حجوزات المسوقين في صفحة الحجوزات" end={<Tag tone="jade">{money(ready.adminFee)}</Tag>} />
        <Row icon={ShieldCheck} tone="sand" title="رسوم الإشراف" sub="من حجوزات المشرف في صفحة المشرف" end={<Tag tone="sand">{money(ready.supervisorFee)}</Tag>} />
        <Row icon={Percent} tone="amy" title="نسبة حجوزات المشرف" sub="5% جزئي · 7% كلي، من مبلغ الحجز" end={<Tag tone="amy">{money(ready.percent)}</Tag>} />
        <Infos cols={2}>
          <Info label="حجوزات جاهزة" value={fmtN(eligibleNow.length)} />
          <Info hi label="الإجمالي" value={money(ready.total)} />
        </Infos>

        {msg &&
          (msg.ok ? (
            <div className="kt-ok" role="status">
              <CheckCircle2 className="w-5 h-5 text-[#2E9E86] shrink-0" />
              <span className="flex-1 min-w-0 text-[14px] font-extrabold text-[#0E5A49]">{msg.text}</span>
            </div>
          ) : (
            <div className="kt-err" role="alert">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{msg.text}</span>
            </div>
          ))}

        <Act
          tone="ink"
          icon={Send}
          label={hasAdminAccess ? `إصدار أمر صرف للفترة · ${money(ready.total)}` : `طلب صرف للفترة · ${money(ready.total)}`}
          title="يُنشئ أمر صرف لحجوزات الفترة الجاهزة فقط"
          disabled={eligibleNow.length === 0 || ready.total <= 0}
          onClick={issueOrder}
        />
      </section>

      {/* أوامر الصرف */}
      <section className="lux-card p-4 space-y-3">
        <Head title="أوامر الصرف والفترات" icon={FileText} count={supRequests.length} />
        {supRequests.length === 0 && <p className="kt-note">لا توجد أوامر صرف بعد.</p>}
        {supRequests.map((r) => (
          <div key={r.id} className="space-y-2">
            <Row
              icon={r.status === 'transferred' ? Lock : r.status === 'pending' ? Clock : XCircle}
              tone={r.status === 'transferred' ? 'jade' : r.status === 'pending' ? 'sand' : 'garn'}
              title={money(r.amount)}
              sub={[
                `من ${r.fromDate} إلى ${r.toDate}`,
                `${fmtN(r.bookingIds.length)} حجز`,
                `رسوم إدارية ${fmtN(r.adminFeeAmount || 0)} · إشراف ${fmtN(r.supervisorFeeAmount || 0)} · نسبة ${fmtN(r.percentAmount || 0)}`,
                r.operationNumber ? `عملية: ${r.operationNumber}` : '',
                r.approvalNotes || r.adminNote || '',
              ]
                .filter(Boolean)
                .join(' · ')}
              end={
                <Tag tone={r.status === 'transferred' ? 'jade' : r.status === 'pending' ? 'sand' : 'garn'}>
                  {r.status === 'transferred' ? 'مغلقة' : r.status === 'pending' ? 'بانتظار الصرف' : 'مرفوض'}
                </Tag>
              }
            />
            {r.status === 'transferred' && r.receiptDataUrl && (
              <a href={r.receiptDataUrl} download={r.receiptFileName || 'receipt'} target="_blank" rel="noreferrer" className="kt-note underline block">
                عرض إيصال الحوالة {r.receiptFileName ? `(${r.receiptFileName})` : ''}
              </a>
            )}
            {r.status === 'pending' && hasAdminAccess && (
              <Acts cols={2}>
                <Act tone="jade" icon={UploadCloud} label="رفع الإيصال وإغلاق الفترة" onClick={() => { setPayModal(r); setReceipt(null); setPayError(null); }} />
                <Act tone="line" icon={X} label="رفض الأمر" onClick={() => setRejectModal(r)} />
              </Acts>
            )}
          </div>
        ))}
      </section>

      {/* سجل الحجوزات التفصيلي */}
      <section className="lux-card p-4 space-y-3">
        <Head title="سجل الحجوزات التفصيلي" icon={Receipt} count={shown.length} />
        <Seg
          compact
          label="الحالة"
          value={filter}
          onChange={(v) => { setFilter(v as Filter); setShowAll(false); }}
          items={[
            { id: 'all', label: 'الكل' },
            { id: 'eligible', label: 'مستحق' },
            { id: 'requested', label: 'أمر صرف' },
            { id: 'paid', label: 'مصروف' },
            { id: 'awaiting', label: 'بانتظار' },
          ]}
        />
        {shown.length === 0 && <p className="kt-note">لا توجد حجوزات في هذه الفترة.</p>}
        {visible.map(({ b, parts, state }) => {
          const supBooking = isSupervisorBooking(b);
          const rate = getCommissionRateForBookingType('supervisor', b.commissionRatePercent);
          const detail = supBooking
            ? `رسوم إشراف ${fmtN(parts.supervisorFee)} + نسبة ${rate}% = ${fmtN(parts.percent)}`
            : `رسوم إدارية ${fmtN(parts.adminFee)}${b.marketerName ? ` · كتبه ${b.marketerName}` : ''}`;
          return (
            <Row
              key={b.id}
              icon={state === 'paid' ? Lock : state === 'requested' ? Clock : state === 'awaiting' ? Hourglass : CheckCircle2}
              tone={state === 'paid' ? 'amy' : state === 'requested' ? 'sand' : state === 'awaiting' ? 'garn' : 'jade'}
              title={`${b.customerName} · ${b.propertyName}`}
              sub={`${b.checkInDate} ← ${b.checkOutDate} · ${fmtN(b.nightsCount)} ليلة · ${detail}`}
              end={
                <div className="flex flex-col items-end gap-1">
                  <Tag tone={state === 'paid' ? 'amy' : state === 'requested' ? 'sand' : state === 'awaiting' ? 'garn' : 'jade'}>{money(parts.total)}</Tag>
                  <span className="text-[11px] font-bold opacity-70">{STATE_LABEL[state]}</span>
                </div>
              }
            />
          );
        })}
        {shown.length > 20 && (
          <Act small tone="soft" label={showAll ? 'عرض أقل' : `عرض الكل (${shown.length})`} onClick={() => setShowAll((v) => !v)} />
        )}
      </section>

      {/* رفع الإيصال وإغلاق الفترة */}
      {payModal && (
        <Sheet
          lockBackdrop
          title="صرف وإغلاق الفترة"
          icon={CheckCircle2}
          tone="jade"
          onClose={() => setPayModal(null)}
          footer={
            <Acts cols={2}>
              <Act tone="jade" icon={Check} label="اعتماد الصرف وإغلاق الفترة" onClick={confirmPay} />
              <Act tone="line" icon={X} label="إلغاء" onClick={() => setPayModal(null)} />
            </Acts>
          }
        >
          <Infos cols={2}>
            <Info label="الرسوم الإدارية" value={money(payModal.adminFeeAmount || 0)} />
            <Info label="رسوم الإشراف" value={money(payModal.supervisorFeeAmount || 0)} />
            <Info label="النسبة" value={money(payModal.percentAmount || 0)} />
            <Info label="الحجوزات" value={fmtN(payModal.bookingIds.length)} />
            <Info hi label="المبلغ" value={money(payModal.amount)} wide />
            <Info label="الفترة" value={`${payModal.fromDate} ← ${payModal.toDate}`} wide />
          </Infos>
          <Head title="إيصال الحوالة" icon={UploadCloud} />
          <label className="kt-file">
            <UploadCloud size={20} strokeWidth={1.8} />
            <span>{receipt ? receipt.name : 'إرفاق صورة الإيصال (إلزامي)'}</span>
            <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {receipt && <Act small tone="soft" icon={X} label="إزالة الإيصال" onClick={() => setReceipt(null)} />}
          {payError && (
            <div className="kt-err" role="alert">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{payError}</span>
            </div>
          )}
          <Field label="رقم العملية" hint="اختياري">
            <input type="text" dir="ltr" value={opNumber} onChange={(e) => setOpNumber(e.target.value)} placeholder="مثال: 49281" className="kt-input" />
          </Field>
          <Field label="ملاحظات" hint="اختياري">
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="kt-input" />
          </Field>
          <p className="kt-note">بعد الاعتماد تُغلق الفترة وتُعلَّم حجوزاتها مصروفة ولا يمكن طلبها مرة أخرى.</p>
        </Sheet>
      )}

      {rejectModal && (
        <Sheet
          lockBackdrop
          title="رفض أمر الصرف"
          icon={XCircle}
          tone="garn"
          onClose={() => setRejectModal(null)}
          footer={
            <Acts cols={2}>
              <Act tone="line" icon={Check} label="تأكيد الرفض" onClick={confirmReject} />
              <Act tone="line" icon={X} label="تراجع" onClick={() => setRejectModal(null)} />
            </Acts>
          }
        >
          <Field label="سبب الرفض" hint="اختياري">
            <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="kt-input" />
          </Field>
        </Sheet>
      )}
    </div>
  );
};
