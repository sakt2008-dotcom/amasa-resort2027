import { Booking, Coordinator, CoordinatorServiceItem, Property } from '../types';
import { formatArabicGregorianDate } from './contractPdf';
import { formatBookedTargetsLabel } from './propertyUtils';

export interface ExtraServiceOption {
  id: string;
  title: string;
  price: number;
  coordinatorId?: string;
  coordinatorName: string;
  coordinatorPhone: string;
}

export const DEFAULT_FALLBACK_EXTRA_SERVICES: Omit<ExtraServiceOption, 'coordinatorId'>[] = [
  {
    id: 'fallback-royal-kosha',
    title: 'باقة كوشة وضيافة ملكية VIP',
    price: 1500,
    coordinatorName: '',
    coordinatorPhone: '',
  },
  {
    id: 'fallback-pool-decor',
    title: 'باقة تزيين مسبح وبالونات',
    price: 1200,
    coordinatorName: '',
    coordinatorPhone: '',
  },
  {
    id: 'fallback-honeymoon',
    title: 'باقة استقبال عرسان خاصة',
    price: 950,
    coordinatorName: '',
    coordinatorPhone: '',
  },
  {
    id: 'fallback-najdi-hospitality',
    title: 'باقة ضيافة نجدية وقهوة وشاي',
    price: 800,
    coordinatorName: '',
    coordinatorPhone: '',
  },
];

export function getAvailableExtraServices(
  coordinatorServices: CoordinatorServiceItem[],
  coordinators: Coordinator[]
): ExtraServiceOption[] {
  const active = coordinatorServices.filter((s) => s.isActive !== false);
  const defaultCoord = coordinators[0];
  if (active.length > 0) {
    return active.map((s) => {
      const matchedCoord = coordinators.find((c) => c.id === s.coordinatorId) || defaultCoord;
      return {
        id: s.id,
        title: s.title,
        price: Number(s.price) || 0,
        coordinatorId: s.coordinatorId || matchedCoord?.id,
        coordinatorName: s.coordinatorName || matchedCoord?.name || 'المنسقة',
        coordinatorPhone: s.coordinatorPhone || matchedCoord?.phone || '',
      };
    });
  }
  return DEFAULT_FALLBACK_EXTRA_SERVICES.map((s) => ({
    ...s,
    coordinatorId: defaultCoord?.id,
    coordinatorName: defaultCoord?.name || 'المنسقة',
    coordinatorPhone: defaultCoord?.phone || '',
  }));
}

export interface CoordinatorCardData {
  unitName: string;
  customerName: string;
  customerPhone: string;
  bookingDate: string;
  messageText: string;
}

export function buildCoordinatorCardData(
  booking: Partial<Booking>,
  property?: Property
): CoordinatorCardData {
  const targetsSummary = formatBookedTargetsLabel(booking.bookedTargets);
  const rawPropName = (booking.propertyName || property?.name || 'الوحدة المحجوزة').trim();
  const sectionLabel = booking.sectionName?.trim() || targetsSummary;
  const unitName =
    sectionLabel && !rawPropName.includes(sectionLabel)
      ? `${rawPropName} (${sectionLabel})`
      : rawPropName;

  const customerName = booking.customerName?.trim() || 'الضيف الكريم';
  const customerPhone = booking.customerPhone?.trim() || '—';

  const checkIn = booking.checkInDate ? formatArabicGregorianDate(booking.checkInDate) : '—';
  const checkOut = booking.checkOutDate ? formatArabicGregorianDate(booking.checkOutDate) : '';
  const nights = Math.max(1, Number(booking.nightsCount || 1));
  const bookingDate =
    nights > 1 && checkOut && checkOut !== '—'
      ? `${checkIn} إلى ${checkOut}`
      : checkIn;

  const messageText = [
    'إشعار حجز جديد للمنسقة:',
    `• اسم الفيلا / الوحدة: ${unitName}`,
    `• اسم العميل: ${customerName}`,
    `• رقم الجوال: ${customerPhone}`,
    `• تاريخ الحجز: ${bookingDate}`,
  ].join('\n');

  return {
    unitName,
    customerName,
    customerPhone,
    bookingDate,
    messageText,
  };
}

export function buildCoordinatorWhatsappUrl(
  coordinatorPhone: string | undefined,
  messageText: string
): string {
  const cleanDigits = (coordinatorPhone || '').replace(/\D/g, '');
  if (!cleanDigits) {
    return `https://wa.me/?text=${encodeURIComponent(messageText)}`;
  }
  const intlPhone = cleanDigits.startsWith('966')
    ? cleanDigits
    : cleanDigits.replace(/^0/, '966');
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(messageText)}`;
}
