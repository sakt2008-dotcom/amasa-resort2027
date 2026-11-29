import React, { useMemo, useState } from 'react';
import { Wallet, Send, AlertCircle, CheckCircle2, Clock, XCircle, Lock, Hourglass, FileText, Receipt } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Head, Seg, Stats, Stat, Infos, Info, Act, Field, Row, Tag } from '../ui/kit';
import { fmtN, localTodayStr } from '../../lib/format';
import type { Booking } from '../../types';
import {
  getBookingCommissionAmount,
  isBookingCheckedOut,
  resolveBookingCommissionType,
  getCommissionRateForBookingType,
} from '../../lib/financials';

type RowState = 'eligible' | 'requested' | 'paid' | 'awaiting';
type Filter = 'all' | RowState;

const STATE_LABEL: Record<RowState, string> = {
  eligible: 'مستحق',
  requested: 'مطلوب صرفه',
  paid: 'مصروف',
  awaiting: 'بانتظار الخروج',
};
const STATE_TONE: Record<RowState, 'jade' | 'sand' | 'amy' | 'garn'> = {
  eligible: 'jade',
  requested: 'sand',
  paid: 'amy',
  awaiting: 'garn',
};

/** أسماء الوحدات/الأقسام التي يشملها الحجز (للتصفية) */
const unitLabels = (b: Booking): string[] =>
  Array.from(new Set([...(b.estateParts || []).map((p) => p.label), b.sectionName || ''].filter(Boolean)));

/** الأمور المالية للمسوق: حجوزاته بفلاتر متعددة + طلب صرف فترة محددة، تُغلق بإيصال الإدارة */
export const MarketerCommissionSection: React.FC = () => {
  const { currentMarketer, bookings, commissionRequests, createCommissionRequest, getEligibleCommissionBookings } = useApp();
  const myId = currentMarketer?.id || '';

  const today = localTodayStr();
  const [fromDate, setFromDate] = useState(today.slice(0, 8) + '01');
  const [toDate, setToDate] = useState(today);
  const [propertyFilter, setPropertyFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const myRequests = useMemo(
    () => commissionRequests.filter((r) => r.marketerId === myId && r.kind !== 'supervisor'),
    [commissionRequests, myId]
  );

  const mine = useMemo(
    () => bookings.filter((b) => b.marketerId === myId && b.status !== 'cancelled'),
    [bookings, myId]
  );

  const propertyOptions = useMemo(() => Array.from(new Set(mine.map((b) => b.propertyName).filter(Boolean))), [mine]);
  const unitOptions = useMemo(
    () =>
      Array.from(
        new Set(
          mine
            .filter((b) => propertyFilter === 'all' || b.propertyName === propertyFilter)
            .flatMap(unitLabels)
        )
      ),
    [mine, propertyFilter]
  );

  const rows = useMemo(() => {
    const pendingIds = new Set(myRequests.filter((r) => r.status === 'pending').flatMap((r) => r.bookingIds));
    const paidIds = new Set(myRequests.filter((r) => r.status === 'transferred').flatMap((r) => r.bookingIds));
    return mine
      .filter(
        (b) =>
          b.checkInDate >= fromDate &&
          b.checkInDate <= toDate &&
          (propertyFilter === 'all' || b.propertyName === propertyFilter) &&
          (unitFilter === 'all' || unitLabels(b).includes(unitFilter))
      )
      .map((b) => {
        const commission = getBookingCommissionAmount(b);
        const state: RowState =
          b.commissionStatus === 'paid' || paidIds.has(b.id)
            ? 'paid'
            : pendingIds.has(b.id)
            ? 'requested'
            : isBookingCheckedOut(b)
            ? 'eligible'
            : 'awaiting';
        return { b, commission, state };
      })
      .sort((a, c) => (a.b.checkInDate < c.b.checkInDate ? 1 : -1));
  }, [mine, myRequests, fromDate, toDate, propertyFilter, unitFilter]);

  const totals = useMemo(() => {
    const t: Record<RowState, { count: number; amount: number }> = {
      eligible: { count: 0, amount: 0 },
      requested: { count: 0, amount: 0 },
      paid: { count: 0, amount: 0 },
      awaiting: { count: 0, amount: 0 },
    };
    let sales = 0;
    rows.forEach(({ b, commission, state }) => {
      t[state].count += 1;
      t[state].amount += commission;
      sales += b.totalPrice || 0;
    });
    return { t, sales };
  }, [rows]);

  const eligibleInPeriod = useMemo(
    () => (myId ? getEligibleCommissionBookings(myId, fromDate, toDate) : []),
    [getEligibleCommissionBookings, myId, fromDate, toDate]
  );
  const eligibleSum = eligibleInPeriod.reduce((s, b) => s + getBookingCommissionAmount(b), 0);

  const money = (n: number) => `${fmtN(n)} ر.س`;
  const shown = rows.filter((r) => stateFilter === 'all' || r.state === stateFilter);
  const visible = showAll ? shown : shown.slice(0, 20);

  if (!currentMarketer) return null;

  const submit = () => {
    setMsg(null);
    const res = createCommissionRequest({ fromDate, toDate });
    setMsg({ ok: res.ok, text: res.message });
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="lux-card p-4 space-y-3.5">
        <Head title="حجوزاتي وعمولاتي" icon={Wallet} tone="jade" />
        <p className="kt-note">
          عمولتك من الحجوزات التي كتبتها: جزئي 5% · كلي 7% من قيمة الحجز. تُضاف بعد خروج العميل، وتُغلق الفترة بعد أن ترفع الإدارة إيصال الحوالة.
        </p>

        <div className="kt-fields">
          <Field label="من تاريخ">
            <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setMsg(null); }} className="kt-input" />
          </Field>
          <Field label="إلى تاريخ">
            <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setMsg(null); }} className="kt-input" />
          </Field>
          <Field label="العقار">
            <select
              value={propertyFilter}
              onChange={(e) => { setPropertyFilter(e.target.value); setUnitFilter('all'); }}
              className="kt-input"
            >
              <option value="all">الكل</option>
              {propertyOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label="الوحدة / القسم">
            <select value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)} className="kt-input">
              <option value="all">الكل</option>
              {unitOptions.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>

        <Stats cols={2}>
          <Stat tone="jade" icon={CheckCircle2} label="مستحق جاهز" value={fmtN(totals.t.eligible.amount)} unit="ر.س" hint={`${fmtN(totals.t.eligible.count)} حجز`} />
          <Stat tone="sand" icon={Clock} label="مطلوب صرفه" value={fmtN(totals.t.requested.amount)} unit="ر.س" hint={`${fmtN(totals.t.requested.count)} حجز`} />
          <Stat tone="amy" icon={Lock} label="مصروف ومغلق" value={fmtN(totals.t.paid.amount)} unit="ر.س" hint={`${fmtN(totals.t.paid.count)} حجز`} />
          <Stat tone="garn" icon={Hourglass} label="بانتظار الخروج" value={fmtN(totals.t.awaiting.amount)} unit="ر.س" hint={`${fmtN(totals.t.awaiting.count)} حجز`} />
        </Stats>
        <Infos cols={2}>
          <Info label="مبيعات الحجوزات المعروضة" value={money(totals.sales)} />
          <Info hi label="عدد الحجوزات" value={fmtN(rows.length)} />
        </Infos>
      </section>

      {/* طلب الصرف */}
      <section className="lux-card p-4 space-y-3">
        <Head title="طلب صرف فترة محددة" icon={Send} />
        <p className="kt-note">يشمل الطلب كل حجوزاتك الجاهزة في الفترة (من وإلى) أعلاه، بغض النظر عن فلتر العقار والوحدة.</p>
        <Infos cols={2}>
          <Info label="حجوزات جاهزة" value={fmtN(eligibleInPeriod.length)} />
          <Info hi label="المبلغ" value={money(eligibleSum)} />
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
          label={`إرسال طلب الصرف للإدارة · ${money(eligibleSum)}`}
          disabled={eligibleInPeriod.length === 0 || eligibleSum <= 0}
          onClick={submit}
        />
      </section>

      {/* طلباتي */}
      <section className="lux-card p-4 space-y-3">
        <Head title="طلبات الصرف والفترات" icon={FileText} count={myRequests.length} />
        {myRequests.length === 0 && <p className="kt-note">لا توجد طلبات بعد.</p>}
        {myRequests.map((r) => (
          <div key={r.id} className="space-y-1.5">
            <Row
              icon={r.status === 'transferred' ? Lock : r.status === 'pending' ? Clock : XCircle}
              tone={r.status === 'transferred' ? 'jade' : r.status === 'pending' ? 'sand' : 'garn'}
              title={money(r.amount)}
              sub={[
                `من ${r.fromDate} إلى ${r.toDate}`,
                `${fmtN(r.bookingIds.length)} حجز`,
                r.operationNumber ? `عملية: ${r.operationNumber}` : '',
                r.approvalNotes || r.adminNote || '',
              ]
                .filter(Boolean)
                .join(' · ')}
              end={
                <Tag tone={r.status === 'transferred' ? 'jade' : r.status === 'pending' ? 'sand' : 'garn'}>
                  {r.status === 'transferred' ? 'مغلقة' : r.status === 'pending' ? 'قيد المراجعة' : 'مرفوض'}
                </Tag>
              }
            />
            {r.status === 'transferred' && r.receiptDataUrl && (
              <a href={r.receiptDataUrl} download={r.receiptFileName || 'receipt'} target="_blank" rel="noreferrer" className="kt-note underline block">
                عرض إيصال الحوالة {r.receiptFileName ? `(${r.receiptFileName})` : ''}
              </a>
            )}
          </div>
        ))}
      </section>

      {/* سجل الحجوزات */}
      <section className="lux-card p-4 space-y-3">
        <Head title="سجل حجوزاتي" icon={Receipt} count={shown.length} />
        <Seg
          compact
          label="الحالة"
          value={stateFilter}
          onChange={(v) => { setStateFilter(v as Filter); setShowAll(false); }}
          items={[
            { id: 'all', label: 'الكل' },
            { id: 'eligible', label: 'مستحق' },
            { id: 'requested', label: 'مطلوب' },
            { id: 'paid', label: 'مصروف' },
            { id: 'awaiting', label: 'بانتظار' },
          ]}
        />
        {shown.length === 0 && <p className="kt-note">لا توجد حجوزات تطابق الفلاتر.</p>}
        {visible.map(({ b, commission, state }) => {
          const type = resolveBookingCommissionType(b);
          const rate = getCommissionRateForBookingType(type, b.commissionRatePercent);
          const where = unitLabels(b).join('، ');
          return (
            <Row
              key={b.id}
              icon={state === 'paid' ? Lock : state === 'requested' ? Clock : state === 'awaiting' ? Hourglass : CheckCircle2}
              tone={STATE_TONE[state]}
              title={`${b.customerName} · ${b.propertyName}${where ? ` (${where})` : ''}`}
              sub={`${b.checkInDate} ← ${b.checkOutDate} · ${fmtN(b.nightsCount)} ليلة · قيمة الحجز ${fmtN(b.totalPrice || 0)} · ${type === 'full' ? 'كلي' : 'جزئي'} ${rate}%`}
              end={
                <div className="flex flex-col items-end gap-1">
                  <Tag tone={STATE_TONE[state]}>{money(commission)}</Tag>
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
    </div>
  );
};
