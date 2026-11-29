import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  FileCheck,
  Send,
  Download,
  Printer,
  Loader2,
  Edit3,
  Check,
  Copy,
  BellRing,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { Booking, Property } from '../../types';
import { useApp } from '../../context/AppContext';
import { OfficialContractDocument } from '../contracts/OfficialContractDocument';
import { sendOrDownloadContractPdf, SendContractPdfResult } from '../../lib/contractPdf';
import {
  buildCoordinatorCardData,
  buildCoordinatorWhatsappUrl,
} from '../../lib/coordinatorNotification';
import { buildCustomerWhatsappUrl } from '../../lib/customerLinks';

interface PostDepositModalProps {
  booking: Partial<Booking> | null;
  property?: Property;
  onClose: () => void;
  title?: string;
  initialStep?: 'contract' | 'coordinator';
}

export const PostDepositModal: React.FC<PostDepositModalProps> = ({
  booking,
  property: propOverride,
  onClose,
  title,
  initialStep = 'contract',
}) => {
  const {
    properties,
    guardsList,
    marketers,
    coordinators,
    bookings,
    updateBookingContractFields,
  } = useApp();

  const contractRef = useRef<HTMLDivElement>(null);

  const liveBooking: Partial<Booking> | null = booking
    ? booking.id
      ? bookings.find((b) => b.id === booking.id) || booking
      : booking
    : null;

  const resolvedProperty =
    propOverride ||
    properties.find((p) => p.id === liveBooking?.propertyId) ||
    properties.find((p) => p.name === liveBooking?.propertyName);

  const [activeStep, setActiveStep] = useState<'contract' | 'coordinator'>(initialStep);
  const [showEditStrip, setShowEditStrip] = useState(false);
  const [nationalIdInput, setNationalIdInput] = useState('');
  const [vehiclePlateInput, setVehiclePlateInput] = useState('');
  const [guestsCountInput, setGuestsCountInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const [isExportingPdf, setIsExportingPdf] = useState<'whatsapp' | 'download' | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<SendContractPdfResult | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [selectedCoordPhone, setSelectedCoordPhone] = useState<string>('');
  const [copiedCoordinatorMsg, setCopiedCoordinatorMsg] = useState(false);

  useEffect(() => {
    if (!liveBooking) return;
    setActiveStep(initialStep);
    setNationalIdInput(liveBooking.customerNationalId || '');
    setVehiclePlateInput(liveBooking.vehiclePlate || '');
    setGuestsCountInput(
      liveBooking.guestsCount
        ? String(liveBooking.guestsCount)
        : resolvedProperty?.capacity
        ? String(resolvedProperty.capacity)
        : ''
    );
    const defaultCoordPhone =
      liveBooking.coordinatorPhone ||
      liveBooking.coordinatorServicesList?.[0]?.coordinatorPhone ||
      coordinators[0]?.phone ||
      '';
    setSelectedCoordPhone(defaultCoordPhone);
    setCopiedCoordinatorMsg(false);
    setPdfFeedback(null);
    setPdfError(null);
  }, [liveBooking?.id, liveBooking?.bookingNumber, resolvedProperty?.id, initialStep]);

  if (!liveBooking) return null;

  const mergedBooking: Partial<Booking> = {
    ...liveBooking,
    customerNationalId: nationalIdInput.trim() || liveBooking.customerNationalId,
    vehiclePlate: vehiclePlateInput.trim() || liveBooking.vehiclePlate,
    guestsCount:
      guestsCountInput.trim() && Number(guestsCountInput) > 0
        ? Number(guestsCountInput)
        : liveBooking.guestsCount,
  };

  const coordinatorCard = buildCoordinatorCardData(mergedBooking, resolvedProperty);
  const coordinatorWhatsappHref = buildCoordinatorWhatsappUrl(
    selectedCoordPhone,
    coordinatorCard.messageText
  );

  const customerWhatsappText =
    mergedBooking.contractMessage?.trim() ||
    `تم تأكيد حجزكم في ${coordinatorCard.unitName} (${mergedBooking.bookingNumber || 'معتمد'})\nالإجمالي الشامل: ${Number(mergedBooking.totalPrice || 0).toLocaleString()} ريال\nالعربون المدفوع: ${Number(mergedBooking.depositPaid || 0).toLocaleString()} ريال\nالمتبقي: ${Number(mergedBooking.remainingAmount || 0).toLocaleString()} ريال`;
  const customerWhatsappHref = mergedBooking.customerPhone
    ? buildCustomerWhatsappUrl(mergedBooking.customerPhone, customerWhatsappText)
    : `https://wa.me/?text=${encodeURIComponent(customerWhatsappText)}`;

  const handleSaveContractFields = () => {
    if (liveBooking.id) {
      updateBookingContractFields(liveBooking.id, {
        customerNationalId: nationalIdInput.trim(),
        vehiclePlate: vehiclePlateInput.trim(),
        guestsCount: Number(guestsCountInput) > 0 ? Number(guestsCountInput) : undefined,
      });
    }
    setSavedNotice(true);
    setShowEditStrip(false);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handlePdfAction = async (mode: 'whatsapp' | 'download') => {
    if (!contractRef.current) return;
    setIsExportingPdf(mode);
    setPdfError(null);
    try {
      const result = await sendOrDownloadContractPdf({
        element: contractRef.current,
        booking: mergedBooking,
        property: resolvedProperty,
        mode,
      });
      setPdfFeedback(result);
    } catch (err: any) {
      setPdfError(err?.message || 'تعذر إنشاء ملف PDF للعقد حالياً.');
    } finally {
      setIsExportingPdf(null);
    }
  };

  const handleCopyCoordinatorCard = async () => {
    try {
      await navigator.clipboard.writeText(coordinatorCard.messageText);
      setCopiedCoordinatorMsg(true);
      window.setTimeout(() => setCopiedCoordinatorMsg(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/55 backdrop-blur-xs font-['Tajawal',sans-serif]"
      dir="rtl"
    >
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[94vh] overflow-hidden shadow-2xl border border-purple-200 flex flex-col">
        {/* Clean White Header with Soft Purple Accents */}
        <div className="px-4 sm:px-6 py-4 bg-white border-b border-purple-100 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
              <FileCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                {title || 'تم تأكيد دفع العربون واعتماد الحجز'}
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 truncate">
                <span className="font-mono tabular-nums text-purple-700 font-bold">
                  #{mergedBooking.bookingNumber || 'معتمد'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{coordinatorCard.unitName}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two Clear Step Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-purple-50/70 border-b border-purple-100 flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setActiveStep('contract')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              activeStep === 'contract'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-white text-purple-900 border border-purple-200 hover:bg-purple-100/60'
            }`}
          >
            <FileCheck className="w-4 h-4 shrink-0" />
            <span>1. عقد الزبون</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveStep('coordinator')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
              activeStep === 'coordinator'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-white text-purple-900 border border-purple-200 hover:bg-purple-100/60'
            }`}
          >
            <BellRing className="w-4 h-4 shrink-0" />
            <span>2. إشعار المنسقة</span>
          </button>
        </div>

        {/* STEP 1: Customer Contract Window */}
        {activeStep === 'contract' && (
          <>
            <div className="px-4 sm:px-6 py-3 bg-white border-b border-purple-100 flex flex-wrap items-center justify-between gap-2 print:hidden">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={isExportingPdf !== null}
                  onClick={() => handlePdfAction('whatsapp')}
                  className="px-3.5 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
                >
                  {isExportingPdf === 'whatsapp' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>مشاركة / إرسال PDF للزبون</span>
                </button>

                <a
                  href={customerWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-purple-700" />
                  <span>إرسال نص العقد واتساب</span>
                </a>

                <button
                  type="button"
                  disabled={isExportingPdf !== null}
                  onClick={() => handlePdfAction('download')}
                  className="px-3 py-2 bg-white hover:bg-purple-50 border border-purple-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isExportingPdf === 'download' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-purple-700" />
                  )}
                  <span>تحميل PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-2 bg-white hover:bg-purple-50 border border-purple-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-purple-700" />
                  <span className="hidden sm:inline">طباعة</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditStrip((v) => !v)}
                  className="px-3 py-2 bg-white hover:bg-purple-50 border border-purple-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5 text-purple-700" />
                  <span>{showEditStrip ? 'إغلاق التعديل' : 'الهوية واللوحة'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveStep('coordinator')}
                className="px-3.5 py-2 bg-purple-100/80 hover:bg-purple-200/80 text-purple-950 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>التالي: إشعار المنسقة</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {showEditStrip && (
              <div className="px-4 sm:px-6 py-3 bg-purple-50/60 border-b border-purple-100 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end print:hidden">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">رقم الهوية</label>
                  <input
                    type="text"
                    value={nationalIdInput}
                    onChange={(e) => setNationalIdInput(e.target.value)}
                    placeholder="10xxxxxxxx"
                    dir="ltr"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-mono text-right focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    لوحة السيارة المصرح لها
                  </label>
                  <input
                    type="text"
                    value={vehiclePlateInput}
                    onChange={(e) => setVehiclePlateInput(e.target.value)}
                    placeholder="مثال: د ب ي 8972"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">عدد الأشخاص</label>
                  <input
                    type="number"
                    min={1}
                    value={guestsCountInput}
                    onChange={(e) => setGuestsCountInput(e.target.value)}
                    placeholder="مثال: 30"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveContractFields}
                  className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>تحديث البيانات</span>
                </button>
              </div>
            )}

            {(savedNotice || pdfFeedback || pdfError) && (
              <div className="px-4 sm:px-6 py-2.5 border-b border-purple-100 bg-purple-50/70 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
                {savedNotice && (
                  <span className="font-bold text-purple-900">
                    ✓ تم تحديث بيانات المستأجر والمركبة داخل العقد بنجاح.
                  </span>
                )}
                {pdfError && <span className="font-bold text-rose-700">{pdfError}</span>}
                {pdfFeedback && (
                  <>
                    <span className="font-bold text-purple-950">{pdfFeedback.message}</span>
                    {pdfFeedback.whatsappUrl && pdfFeedback.status === 'downloaded' && (
                      <a
                        href={pdfFeedback.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح واتساب العميل لإرفاق PDF</span>
                      </a>
                    )}
                  </>
                )}
              </div>
            )}

            <div
              id="printable-contract"
              className="p-3 sm:p-6 overflow-y-auto flex-1 bg-[#FAF8FE] print:p-0 print:bg-white"
            >
              <OfficialContractDocument
                ref={contractRef}
                booking={mergedBooking}
                property={resolvedProperty}
                guards={guardsList}
                marketers={marketers}
              />
            </div>
          </>
        )}

        {/* STEP 2: Dedicated Coordinator Notification Card Window (Strictly 4 Fields) */}
        {activeStep === 'coordinator' && (
          <div className="p-5 sm:p-8 overflow-y-auto flex-1 bg-white flex flex-col justify-between gap-6">
            <div className="max-w-lg w-full mx-auto space-y-5">
              <div className="text-center space-y-1">
                <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
                  بطاقة إشعار المنسقة
                </h4>
                <p className="text-xs text-slate-500">
                  بيانات الحجز الأساسية المخصصة للإرسال السريع للمنسقة عبر واتساب أو النسخ
                </p>
              </div>

              {/* Clean White Card with Light Purple Accents — ONLY the 4 requested fields */}
              <div className="bg-white border border-purple-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="px-5 py-3 bg-purple-50/80 border-b border-purple-100 flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-purple-700 shrink-0" />
                  <span className="text-xs sm:text-sm font-extrabold text-purple-950">
                    بيانات إشعار المنسقة
                  </span>
                </div>

                <div className="divide-y divide-purple-100">
                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold text-slate-500 shrink-0">اسم الفيلا / الوحدة</span>
                    <span className="text-sm font-extrabold text-slate-900 text-left">
                      {coordinatorCard.unitName}
                    </span>
                  </div>

                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold text-slate-500 shrink-0">اسم العميل</span>
                    <span className="text-sm font-extrabold text-slate-900 text-left">
                      {coordinatorCard.customerName}
                    </span>
                  </div>

                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold text-slate-500 shrink-0">رقم الجوال</span>
                    <span
                      dir="ltr"
                      className="text-sm font-extrabold font-mono tabular-nums text-purple-900"
                    >
                      {coordinatorCard.customerPhone}
                    </span>
                  </div>

                  <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold text-slate-500 shrink-0">تاريخ الحجز</span>
                    <span className="text-sm font-extrabold text-slate-900 tabular-nums text-left">
                      {coordinatorCard.bookingDate}
                    </span>
                  </div>
                </div>
              </div>

              {/* Optional coordinator phone picker above buttons (outside the 4-field card) */}
              {coordinators.length > 0 && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-purple-50/50 border border-purple-100 rounded-xl text-xs">
                  <label className="font-bold text-purple-950 shrink-0">رقم واتساب المنسقة:</label>
                  <select
                    value={selectedCoordPhone}
                    onChange={(e) => setSelectedCoordPhone(e.target.value)}
                    className="flex-1 max-w-xs px-3 py-1.5 bg-white border border-purple-200 rounded-lg font-bold text-slate-800 focus:outline-hidden focus:border-purple-600"
                  >
                    {coordinators.map((c) => (
                      <option key={c.id} value={c.phone}>
                        {c.name} — {c.phone}
                      </option>
                    ))}
                    <option value="">فتح واتساب واختيار جهة الاتصال يدوياً</option>
                  </select>
                </div>
              )}

              {/* Primary WhatsApp & One-Click Copy Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={coordinatorWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3 px-5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال للواتساب</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyCoordinatorCard}
                  className="py-3 px-5 bg-purple-50 hover:bg-purple-100 text-purple-950 border border-purple-200 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedCoordinatorMsg ? (
                    <>
                      <Check className="w-4 h-4 text-purple-700" />
                      <span>تم النسخ بنجاح ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-purple-700" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-purple-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveStep('contract')}
                className="px-4 py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة لعقد الزبون</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
