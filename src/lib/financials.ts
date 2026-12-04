import { Booking, Property, SpecialAdminFeeBox } from '../types';
import { isWeekendDateKey } from './propertyUtils';

/**
 * التحقق من أن العميل قد خرج فعلياً من الاستراحة (تأكيد الخروج / النظافة / اكتمال الحجز)
 * القاعدة المالية: لا تُضاف مبالغ الإيجارات أو العمولات أو الرسوم الإدارية في الأمور المالية العامة إلا بعد خروج العميل.
 */
export function isBookingCheckedOut(booking: Booking): boolean {
  if (booking.status === 'cancelled') return false;
  return Boolean(
    booking.checkedOut === true ||
      booking.cleanlinessApproved === true ||
      booking.status === 'completed'
  );
}

/**
 * هل الحجز من فئة "Supervisor" (حجز المشرف)
 */
export function isSupervisorBooking(booking: Booking): boolean {
  return Boolean(
    booking.isSupervisorBooking === true ||
      booking.bookingType === 'supervisor' ||
      booking.bookingCategory === 'supervisor'
  );
}

/**
 * هل الحجز من فئة "حجز خاص" قديم (معفى من عمولة المسوق)
 */
export function isSpecialFeeBooking(booking: Booking): boolean {
  return Boolean(
    !isSupervisorBooking(booking) &&
      (booking.isSpecialBooking === true ||
        booking.bookingType === 'special' ||
        booking.bookingCategory === 'special')
  );
}

/**
 * هل الحجز "حجز إدارة مباشر" (معفى من الرسوم الإدارية 0 ر.س ومن العمولة 0%)
 */
export function isAdminDirectBooking(booking: Booking): boolean {
  return Boolean(
    booking.isAdminBooking === true ||
      booking.bookingType === 'admin' ||
      booking.bookingCategory === 'admin'
  );
}

/**
 * حساب إجمالي الرسم الإداري أو رسوم (Supervisor) المستحقة على الحجز
 */
export function getBookingAdminFeeAmount(
  booking: Booking,
  properties: Property[] = [],
  specialAdminFeeBoxes: SpecialAdminFeeBox[] = []
): number {
  if (isAdminDirectBooking(booking)) {
    return 0;
  }

  if (isSupervisorBooking(booking) && booking.supervisorFee !== undefined && booking.supervisorFee !== null) {
    return Math.max(0, Number(booking.supervisorFee) || 0);
  }

  if (booking.adminFee !== undefined && booking.adminFee !== null) {
    return Math.max(0, Number(booking.adminFee) || 0);
  }

  const nights = Math.max(1, booking.nightsCount || 1);
  const isWeekend = booking.checkInDate ? isWeekendDateKey(booking.checkInDate) : false; // الخميس والجمعة ويكند

  if (isSpecialFeeBooking(booking) || isSupervisorBooking(booking)) {
    const matchedBox =
      specialAdminFeeBoxes.find(
        (box) =>
          (box.propertyId === booking.propertyId || box.propertyId === 'all') &&
          box.period === (isWeekend ? 'weekend' : 'weekday')
      ) ||
      specialAdminFeeBoxes.find(
        (box) => box.propertyId === booking.propertyId || box.propertyId === 'all'
      );

    const specialPerNight = matchedBox
      ? matchedBox.specialAdminFee
      : isWeekend
      ? 500
      : 400;

    return specialPerNight * nights;
  }

  const prop = properties.find((p) => p.id === booking.propertyId);
  if (!prop) {
    return (isWeekend ? 100 : 50) * nights;
  }

  const feePerNight = isWeekend
    ? (prop.administrativeFees?.weekend ?? 100)
    : (prop.administrativeFees?.weekday ?? 50);

  return feePerNight * nights;
}

export interface BookingAdminFeeBreakdown {
  normalAdminFee: number;
  specialAdminFee: number;
  totalAdminFee: number;
  feeType: 'normal' | 'special' | 'admin' | 'supervisor';
}

/**
 * فصل الرسوم الإدارية للحجز:
 * - الرسوم الإدارية العادية على حدة
 * - رسوم (Supervisor) / الخاصة على حدة
 * - مجموع الرسوم الكلية مجتمعة
 */
export function getBookingAdminFeeBreakdown(
  booking: Booking,
  properties: Property[] = [],
  specialAdminFeeBoxes: SpecialAdminFeeBox[] = []
): BookingAdminFeeBreakdown {
  if (isAdminDirectBooking(booking)) {
    return {
      normalAdminFee: 0,
      specialAdminFee: 0,
      totalAdminFee: 0,
      feeType: 'admin',
    };
  }

  const amount = getBookingAdminFeeAmount(booking, properties, specialAdminFeeBoxes);

  if (isSupervisorBooking(booking)) {
    return {
      normalAdminFee: 0,
      specialAdminFee: amount,
      totalAdminFee: amount,
      feeType: 'supervisor',
    };
  }

  if (isSpecialFeeBooking(booking)) {
    return {
      normalAdminFee: 0,
      specialAdminFee: amount,
      totalAdminFee: amount,
      feeType: 'special',
    };
  }

  return {
    normalAdminFee: amount,
    specialAdminFee: 0,
    totalAdminFee: amount,
    feeType: 'normal',
  };
}

export type BookingCommissionType = 'partial' | 'full' | 'special' | 'admin' | 'supervisor';

export const BOOKING_COMMISSION_SERVICE_RULES: Record<
  'partial' | 'full',
  { type: 'partial' | 'full'; rate: 5 | 7; title: string; shortLabel: string; description: string }
> = {
  partial: {
    type: 'partial',
    rate: 5,
    title: 'حجز جزئي (5%)',
    shortLabel: 'جزئي 5%',
    description: 'يكتب المسوّق العقد فقط',
  },
  full: {
    type: 'full',
    rate: 7,
    title: 'حجز كلي (7%)',
    shortLabel: 'كلي 7%',
    description:
      'يكتب العقد، ويستقبل العميل، ويطلب المتبقي، ويستلم التأمين، ويذكّر العميل بالخروج، ويعيد التأمين',
  },
};

/**
 * توحيد تخزين نسبة العمولة كرقم صحيح (5 تعني 5%، وليس 0.05)
 */
export function normalizeCommissionRatePercent(rate?: number | null, fallback = 5): number {
  if (rate === undefined || rate === null || Number.isNaN(Number(rate))) {
    return fallback;
  }
  const n = Number(rate);
  if (n <= 0) return 0;
  if (n > 0 && n < 1) {
    return Math.round(n * 10000) / 100;
  }
  return Math.round(n * 100) / 100;
}

/**
 * تحديد نوع الحجز الصريح استناداً إلى الخدمة أو الحقل المخزّن
 */
export function resolveBookingCommissionType(
  booking: Pick<
    Booking,
    | 'bookingType'
    | 'bookingCategory'
    | 'isSupervisorBooking'
    | 'isSpecialBooking'
    | 'isAdminBooking'
    | 'adminApprovedFullBooking'
    | 'commissionRatePercent'
  >
): BookingCommissionType {
  if (
    booking.isAdminBooking === true ||
    booking.bookingType === 'admin' ||
    booking.bookingCategory === 'admin'
  ) {
    return 'admin';
  }
  if (
    booking.isSupervisorBooking === true ||
    booking.bookingType === 'supervisor' ||
    booking.bookingCategory === 'supervisor'
  ) {
    return 'supervisor';
  }
  if (
    booking.isSpecialBooking === true ||
    booking.bookingType === 'special' ||
    booking.bookingCategory === 'special'
  ) {
    return 'special';
  }
  if (booking.bookingType === 'full' || booking.adminApprovedFullBooking === true) {
    return 'full';
  }
  if (booking.bookingType === 'partial') {
    return 'partial';
  }
  const normalizedRate = normalizeCommissionRatePercent(booking.commissionRatePercent, 5);
  return normalizedRate === 7 ? 'full' : 'partial';
}

export function getCommissionRateForBookingType(
  type: BookingCommissionType,
  fallbackRate?: number | null
): number {
  if (type === 'admin' || type === 'special') return 0;
  if (type === 'full') return 7;
  if (type === 'partial') return 5;
  // حجز المشرف: بلا نسبة مسوق، وربح المشرف هو هامش الربح فقط
  if (type === 'supervisor') return 0;
  return normalizeCommissionRatePercent(fallbackRate, 5);
}

export function formatBookingCommissionTypeLabel(type: BookingCommissionType): string {
  switch (type) {
    case 'full':
      return BOOKING_COMMISSION_SERVICE_RULES.full.title;
    case 'partial':
      return BOOKING_COMMISSION_SERVICE_RULES.partial.title;
    case 'special':
      return 'حجز خاص (0%)';
    case 'admin':
      return 'حجز إدارة (0%)';
    case 'supervisor':
      return 'حجز مشرف';
  }
}

export function calculateCommissionAmount(baseAmount: number, ratePercent: number): number {
  const cleanBase = Math.max(0, Number(baseAmount) || 0);
  const cleanRate = Math.max(0, normalizeCommissionRatePercent(ratePercent, 0));
  if (cleanBase <= 0 || cleanRate <= 0) return 0;
  return Math.round(cleanBase * (cleanRate / 100));
}

export function getBookingCommissionBaseAmount(
  booking: Pick<Booking, 'baseNightlyTotal' | 'totalPrice' | 'nightsCount' | 'nightlyPrice'>
): number {
  if (booking.baseNightlyTotal !== undefined && booking.baseNightlyTotal !== null && booking.baseNightlyTotal > 0) {
    return Number(booking.baseNightlyTotal) || 0;
  }
  if (booking.totalPrice !== undefined && booking.totalPrice !== null && booking.totalPrice > 0) {
    return Number(booking.totalPrice) || 0;
  }
  if ((booking.nightsCount || 0) > 0 && (booking.nightlyPrice || 0) > 0) {
    return Number(booking.nightsCount) * Number(booking.nightlyPrice);
  }
  return 0;
}

/**
 * حساب عمولة المسوق / المشرف الفعلية للحجز
 * القاعدة:
 * - الحجوزات القديمة المحفوظ لها marketerCommission صريح تُحفظ قيمتها ولا تتغير تلقائياً
 * - الحجوزات الجديدة أو غير المحتسبة تُحسب حسب نوع الخدمة: جزئي 5% / كلي 7%
 */
export function getBookingCommissionAmount(booking: Booking): number {
  if (isAdminDirectBooking(booking) || isSpecialFeeBooking(booking)) {
    return 0;
  }
  if (booking.marketerCommission !== undefined && booking.marketerCommission !== null) {
    return Math.max(0, Number(booking.marketerCommission) || 0);
  }
  if (!booking.marketerId && !booking.supervisorId) return 0;
  const bookingType = resolveBookingCommissionType(booking);
  const rate =
    bookingType === 'supervisor'
      ? getCommissionRateForBookingType('supervisor', booking.commissionRatePercent)
      : booking.commissionRatePercent !== undefined && booking.commissionRatePercent !== null
      ? normalizeCommissionRatePercent(booking.commissionRatePercent, getCommissionRateForBookingType(bookingType))
      : getCommissionRateForBookingType(bookingType);
  return calculateCommissionAmount(getBookingCommissionBaseAmount(booking), rate);
}

/**
 * إجمالي المستحق لرصيد المشرف عند خروج العميل (مبلغ العمولة + رسوم Supervisor)
 */
export function getSupervisorBookingTotalCredit(
  booking: Booking,
  properties: Property[] = [],
  specialAdminFeeBoxes: SpecialAdminFeeBox[] = []
): number {
  if (!isSupervisorBooking(booking)) return 0;
  const fee =
    booking.supervisorFee !== undefined && booking.supervisorFee !== null
      ? Math.max(0, Number(booking.supervisorFee) || 0)
      : getBookingAdminFeeAmount(booking, properties, specialAdminFeeBoxes);
  return fee;
}

/**
 * الحجوزات الجديدة (غير حجوزات المشرف) تُسجَّل بـ supervisorFeeStatus فيذهب رسمها الإداري لرصيد المشرف
 * بغض النظر عمّن كتب الحجز، ويُصرف بحالة مستقلة لا تتأثر بعمولة المسوق.
 */
export function hasSupervisorFeeTracking(booking: Pick<Booking, 'supervisorFeeStatus'>): boolean {
  return booking.supervisorFeeStatus === 'pending' || booking.supervisorFeeStatus === 'paid';
}

/** هل تم صرف حصة المشرف من هذا الحجز؟ (حجز جديد: بالحقل المستقل، حجز قديم: بحالة العمولة) */
export function isSupervisorShareSettled(
  booking: Pick<Booking, 'supervisorFeeStatus' | 'commissionStatus'>
): boolean {
  return hasSupervisorFeeTracking(booking)
    ? booking.supervisorFeeStatus === 'paid'
    : booking.commissionStatus === 'paid';
}

/** هل الحجز ضمن رصيد هذا المشرف؟ حجوزاته هو، أو أي حجز جديد (رسمه الإداري يذهب للمشرف) */
export function isSupervisorWalletBooking(
  booking: Pick<Booking, 'supervisorId' | 'marketerId' | 'supervisorFeeStatus'>,
  supervisorId: string
): boolean {
  if (!supervisorId) return false;
  return (
    booking.supervisorId === supervisorId ||
    booking.marketerId === supervisorId ||
    hasSupervisorFeeTracking(booking)
  );
}

export interface SupervisorPayoutParts {
  adminFee: number; // الرسوم الإدارية العادية (حجوزات صفحة الحجوزات)
  supervisorFee: number; // رسوم المشرف (حجوزات صفحة المشرف)
  percent: number; // النسبة المئوية (حجوزات صفحة المشرف فقط)
  total: number;
}

/** مستحق المشرف من حجز واحد: حجز المشرف = رسوم المشرف + النسبة، أي حجز آخر = الرسوم الإدارية العادية فقط */
export function getSupervisorPayoutParts(
  booking: Booking,
  properties: Property[] = [],
  specialAdminFeeBoxes: SpecialAdminFeeBox[] = []
): SupervisorPayoutParts {
  if (isAdminDirectBooking(booking)) return { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 };
  const fee = getBookingAdminFeeAmount(booking, properties, specialAdminFeeBoxes);
  if (isSupervisorBooking(booking)) {
    // المشرف يربح هامش الربح (الرسوم) فقط بلا نسبة
    return { adminFee: 0, supervisorFee: fee, percent: 0, total: fee };
  }
  return { adminFee: fee, supervisorFee: 0, percent: 0, total: fee };
}

export function sumSupervisorPayout(
  bookings: Booking[],
  properties: Property[] = [],
  specialAdminFeeBoxes: SpecialAdminFeeBox[] = []
): SupervisorPayoutParts {
  return bookings.reduce(
    (acc, b) => {
      const p = getSupervisorPayoutParts(b, properties, specialAdminFeeBoxes);
      return {
        adminFee: acc.adminFee + p.adminFee,
        supervisorFee: acc.supervisorFee + p.supervisorFee,
        percent: acc.percent + p.percent,
        total: acc.total + p.total,
      };
    },
    { adminFee: 0, supervisorFee: 0, percent: 0, total: 0 }
  );
}

