import { FollowUpBoard } from './FollowUpBoard';
import {
  Acc,
  Act,
  Acts,
  ActSteps,
  Field,
  Head,
  IconBtn,
  Info,
  Infos,
  Row,
  SearchBox,
  Seg,
  Sheet,
  Stats,
  Tag,
  Tile,
} from '../ui/kit';
import {
  BkHead,
  BkTop,
  BkServiceTags,
  ContactList,
  EmptyBox,
  FilePick,
  GuardCashActs,
  KpiTile,
  LinkBtn,
  MsgBox,
  ServicesStrip,
  StageTrack,
  TextField,
  fmtN,
  nightsText,
} from './DashboardCards';
import React, { useState, useMemo, useEffect, useRef, Suspense } from 'react';
import {
  RotateCcw,
  Plus,
  CalendarDays,
  Search,
  Users,
  Eye,
  MessageCircle,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Check,
  Bell,
  DollarSign,
  Calendar,
  X,
  Play,
  ArrowRight,
  TrendingUp,
  Clock,
  Send,
  AlertTriangle,
  Phone,
  Building2,
  Coffee,
  Sparkles,
  UploadCloud,
  FileText,
  Wallet,
  Camera,
  Image,
  Trash2,
  Percent,
  ShieldAlert,
  ChevronDown,
  ChevronLeft,
  Home,
  Copy,
  Settings,
  Printer,
  Download,
  Receipt,
  LogIn,
  LogOut,
  Edit3,
} from 'lucide-react';
import { useApp, fillTemplate } from '../../context/AppContext';
import { INITIAL_TEMPLATES } from '../../data/mock';
import { Booking } from '../../types';
import { buildCustomerCallUrl, buildCustomerWhatsappUrl, openExternalUrlSafely } from '../../lib/customerLinks';
import {
  downloadReceiptFile,
  getBookingReceiptsList,
  prepareReceiptFileForAppStorage,
} from '../../lib/bookingReceipts';

import { PrintableContractModal } from '../modals/PrintableContractModal';
import { BookingReceiptsModal } from '../modals/BookingReceiptsModal';
import { BankReceiptsHubModal } from '../modals/BankReceiptsHubModal';
import {
  getBookingCommissionAmount,
  getBookingAdminFeeBreakdown,
  resolveBookingCommissionType,
  normalizeCommissionRatePercent,
  BOOKING_COMMISSION_SERVICE_RULES,
  isBookingCheckedOut,
} from '../../lib/financials';
import { resolveBankInfo } from '../../lib/propertyUtils';

interface GuardActionModalData {
  kind: 'arrive' | 'insrecv' | 'exit' | 'insret' | 'remrecv';
  booking: Booking;
}

const PAYMENT_TEMPLATE_TAGS = [
  { tag: '{اسم_العميل}', label: 'اسم العميل' },
  { tag: '{اسم_العقار}', label: 'اسم العقار' },
  { tag: '{رقم_الحجز}', label: 'رقم الحجز' },
  { tag: '{المبلغ_المتبقي}', label: 'المتبقي' },
  { tag: '{مبلغ_التأمين}', label: 'التأمين' },
  { tag: '{المجموع_المطلوب}', label: 'الإجمالي المطلوب' },
  { tag: '{اسم_البنك}', label: 'البنك' },
  { tag: '{اسم_الحساب}', label: 'المستفيد' },
  { tag: '{رقم_الآيبان}', label: 'الآيبان' },
  { tag: '{اسم_الحارس}', label: 'اسم الحارس' },
  { tag: '{رقم_الإدارة}', label: 'واتساب الإدارة' },
];

const CHECKOUT_TEMPLATE_TAGS = [
  { tag: '{اسم_العميل}', label: 'اسم العميل' },
  { tag: '{اسم_العقار}', label: 'اسم العقار' },
  { tag: '{وقت_الخروج}', label: 'وقت الخروج' },
  { tag: '{مبلغ_التأمين}', label: 'التأمين' },
  { tag: '{اسم_الحارس}', label: 'اسم الحارس' },
  { tag: '{رقم_الإدارة}', label: 'واتساب الإدارة' },
];

export const DashboardTab: React.FC = () => {
  const {
    properties,
    bookings,
    filteredBookings,
    todayArrivals,
    todayDepartures,
    sendCheckoutReminder,
    markCheckedOut,
    returnInsuranceDeposit,
    guardMarkArrived,
    guardReceiveInsurance,
    guardRequestInsuranceReturn,
    setBookingModalOpen,
    setSelectedPropertyId,
    setActiveTab,
    openDepositHoldInCalendar,
    updateBookingStatus,
    cancelBooking,
    deleteBooking,
    isAdmin,
    isGuard,
    isRestrictedMarketer,
    activePermissions,
    canViewBookings,
    canApprovePayouts,
    specialAdminFeeBoxes,
    currentMarketerId,
    currentMarketer,
    dateOverrides,
    nowTimestamp,
    completeBookingPayment,
    sendPaymentCompletionRequest,
    guard,
    guardsList,
    recordCustomerArrival,
    recordInsuranceReceived,
    notifyGuardForCashPayment,
    notifyGuardForCashInsurance,
    guardProcessDeparture,
    confirmAttendanceByGuard,
    confirmCashInsuranceByGuard,
    uploadDigitalInsuranceReceipt,
    approveCleanlinessAndExit,
    toggleAdminCommissionApproval,
    uploadRemainingPaymentReceipt,
    toggleGuestArrivalStatus,
    sendQuickAlert,
    requestInsuranceRefundViaBank,
    requestInsuranceRefundViaGuardCash,
    finishBookingAndReturnInsurance,
    confirmCashRemainingByGuard,
    guardConfirmExit,
    guardReturnInsurance,
    sendRefundReceiptToCustomer,
    isSupervisor,
    refreshFromServer,
    messageTemplates,
    updateMessageTemplates,
  } = useApp();

  const [upcomingDashModalOpen, setUpcomingDashModalOpen] = useState(false);
  const [waitingDashModalOpen, setWaitingDashModalOpen] = useState(false);

  const effectiveGuard = guard;
  // المسوّق العادي يرى عملاءه الذين حجز لهم فقط مهما كانت الصلاحيات
  const hasAllBookingsAccess = !isRestrictedMarketer && (isAdmin || !!activePermissions.canViewAllBookings);
  const hasAdminDashboardActions = isAdmin || canApprovePayouts;
  /** الإدارة والمشرف يتجاوزان التسلسل وينوبان عن أي طرف */
  const canOverride = isAdmin || isSupervisor;
  const myMarketerIds = useMemo(() => {
    const ids = new Set<string>();
    if (currentMarketerId) ids.add(currentMarketerId.trim());
    if (currentMarketer?.id) ids.add(currentMarketer.id.trim());
    return ids;
  }, [currentMarketerId, currentMarketer?.id]);
  const myMarketerName = currentMarketer?.name?.trim() || '';

  /** حجز يخص المسوق الحالي */
  const isMineAsMarketer = (bk: Booking) =>
    (!!bk.marketerId && myMarketerIds.has(bk.marketerId.trim())) ||
    (!!myMarketerName && bk.marketerName?.trim() === myMarketerName);
  /** إجراءات المسوق على الحجز: مسوق الحجز نفسه فقط، أو الإدارة/المشرف */
  const canActAsBookingMarketer = (bk: Booking) => canOverride || (isRestrictedMarketer && isMineAsMarketer(bk));
  const denyMarketerAction = (bk: Booking): boolean => {
    if (canActAsBookingMarketer(bk)) return false;
    showToast('هذا الإجراء لمسوق الحجز أو الإدارة فقط');
    return true;
  };
  const [finishPercent, setFinishPercent] = useState<5 | 7>(5);

  const [guardConfirm, setGuardConfirm] = useState<GuardActionModalData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState<Booking | null>(null);
  const [bookingAdminAction, setBookingAdminAction] = useState<{ mode: 'cancel' | 'delete'; booking: Booking } | null>(null);
  const [printableContractBooking, setPrintableContractBooking] = useState<Booking | null>(null);
  const [detailsTitle, setDetailsTitle] = useState('تفاصيل الحجز');

  // استرداد المحول (تأمين الحجز المسترد)
  const [refundModalBooking, setRefundModalBooking] = useState<Booking | null>(null);
  const [refundMethod, setRefundMethod] = useState<'bank' | 'cash'>('bank');
  const [refundBankImageFile, setRefundBankImageFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [refundBankImageError, setRefundBankImageError] = useState<string | null>(null);
  const [refundCustomerIban, setRefundCustomerIban] = useState<string>('');
  const [refundNotes, setRefundNotes] = useState<string>('');
  const [copiedGuardCashRefund, setCopiedGuardCashRefund] = useState<boolean>(false);

  // إنهاء الحجز مع رفع إيصال التأمين
  const [finishBookingModal, setFinishBookingModal] = useState<Booking | null>(null);
  const [boardTabRequest, setBoardTabRequest] = useState<{ tab: 'in' | 'out' | 'track'; n: number } | undefined>(undefined);
  const openBoardTab = (t: 'in' | 'out' | 'track') => {
    setBoardTabRequest({ tab: t, n: Date.now() });
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.querySelectorAll('main, [data-scroll-root]').forEach((el) => (el as HTMLElement).scrollTo?.({ top: 0, behavior: 'smooth' }));
    } catch {
      /* لا شيء */
    }
  };
  const [breakfastInfoBooking, setBreakfastInfoBooking] = useState<Booking | null>(null);
  const [coordinatorInfoBooking, setCoordinatorInfoBooking] = useState<Booking | null>(null);
  const [guardReceiptFile, setGuardReceiptFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [guardReceiptError, setGuardReceiptError] = useState<string | null>(null);
  const [finishNotes, setFinishNotes] = useState<string>('');

  // 1. تذكير الحجز الترحيبي للعميل (الأيقونة الأولى)
  const [welcomeReminderBooking, setWelcomeReminderBooking] = useState<Booking | null>(null);
  const [welcomeReminderCustomText, setWelcomeReminderCustomText] = useState<string>('');
  const [copiedWelcome, setCopiedWelcome] = useState(false);

  // تذكير الدفع: رسالة من المسوق إلى العميل لإكمال المتبقي
  const [paymentReminderBooking, setPaymentReminderBooking] = useState<Booking | null>(null);
  const [paymentReminderText, setPaymentReminderText] = useState<string>('');
  const [copiedPaymentReminder, setCopiedPaymentReminder] = useState(false);
  const [showPaymentTemplateEditor, setShowPaymentTemplateEditor] = useState(false);
  const [tempPaymentTemplate, setTempPaymentTemplate] = useState('');

  // تذكير الخروج: رسالة من المسوقة إلى العميل
  const [reminderModalBooking, setReminderModalBooking] = useState<Booking | null>(null);
  const [customReminderMsg, setCustomReminderMsg] = useState<string>('');
  const [copiedCheckoutReminder, setCopiedCheckoutReminder] = useState(false);
  const [showCheckoutTemplateEditor, setShowCheckoutTemplateEditor] = useState(false);
  const [tempCheckoutTemplate, setTempCheckoutTemplate] = useState('');

  // نافذة إدارة قوالب اللوحة العلوية (الإدارة فقط)
  const [dashTemplatesModalOpen, setDashTemplatesModalOpen] = useState(false);
  const [dashTemplateTab, setDashTemplateTab] = useState<'payment' | 'checkout'>('payment');
  const [tempDashPaymentTpl, setTempDashPaymentTpl] = useState('');
  const [tempDashCheckoutTpl, setTempDashCheckoutTpl] = useState('');

  // 2. سداد وتحصيل المتبقي (الأيقونة الثانية)
  const [remainingPaymentBooking, setRemainingPaymentBooking] = useState<Booking | null>(null);
  const [remainingPaymentTab, setRemainingPaymentTab] = useState<'receipt' | 'cash'>('receipt');
  const [remainingPaymentReceiptFile, setRemainingPaymentReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [remainingPaymentFileError, setRemainingPaymentFileError] = useState<string | null>(null);
  const [remainingPaymentNotes, setRemainingPaymentNotes] = useState('');
  const [copiedRemainingCash, setCopiedRemainingCash] = useState(false);

  // 3. إدارة وتوثيق التأمين (الأيقونة الثالثة)
  const [insuranceActionBooking, setInsuranceActionBooking] = useState<Booking | null>(null);
  const [insuranceActionTab, setInsuranceActionTab] = useState<'receipt' | 'cash'>('receipt');
  const [insuranceActionReceiptFile, setInsuranceActionReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [insuranceActionFileError, setInsuranceActionFileError] = useState<string | null>(null);
  const [insuranceActionCashAmount, setInsuranceActionCashAmount] = useState<number>(500);
  const [insuranceActionNotes, setInsuranceActionNotes] = useState('');
  const [copiedInsuranceCash, setCopiedInsuranceCash] = useState(false);

  // Guard Cash Insurance Modal State
  const [guardCashModalBooking, setGuardCashModalBooking] = useState<Booking | null>(null);
  const [guardCashReceivedAmount, setGuardCashReceivedAmount] = useState<number>(500);
  const [guardCashNotes, setGuardCashNotes] = useState<string>('');

  // Marketer Cash Insurance Alert Modal State
  const [marketerCashAlertBooking, setMarketerCashAlertBooking] = useState<Booking | null>(null);
  const [marketerCashAlertAmount, setMarketerCashAlertAmount] = useState<number>(500);
  const [marketerCashAlertNotes, setMarketerCashAlertNotes] = useState<string>('');

  // Complete payment modal state
  const [paymentModalBooking, setPaymentModalBooking] = useState<Booking | null>(null);
  const [paymentReceiptFile, setPaymentReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [paymentFileError, setPaymentFileError] = useState<string | null>(null);

  // Digital Insurance Receipt Uploader State
  const [digitalInsuranceBooking, setDigitalInsuranceBooking] = useState<Booking | null>(null);
  const [digitalInsuranceFile, setDigitalInsuranceFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [digitalInsuranceError, setDigitalInsuranceError] = useState<string | null>(null);
  const [digitalInsuranceNotes, setDigitalInsuranceNotes] = useState<string>('');

  // New Arrival Modal State
  const [arrivalModalBooking, setArrivalModalBooking] = useState<Booking | null>(null);
  const [arrivalPayMethod, setArrivalPayMethod] = useState<'receipt' | 'cash'>('receipt');
  const [arrivalReceiptFile, setArrivalReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [arrivalFileError, setArrivalFileError] = useState<string | null>(null);
  const [arrivalNotes, setArrivalNotes] = useState('');

  // Marketer Complete Payment Modal State
  const [marketerPaymentModalBooking, setMarketerPaymentModalBooking] = useState<Booking | null>(null);
  const [marketerPaymentTab, setMarketerPaymentTab] = useState<'welcome' | 'payment'>('payment');
  const [marketerPayMethod, setMarketerPayMethod] = useState<'receipt' | 'cash'>('receipt');
  const [marketerReceiptFile, setMarketerReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [marketerFileError, setMarketerFileError] = useState<string | null>(null);
  const [marketerWelcomeCustomText, setMarketerWelcomeCustomText] = useState('');

  // New Insurance Modal State
  const [insuranceModalBooking, setInsuranceModalBooking] = useState<Booking | null>(null);
  const [insurancePayMethod, setInsurancePayMethod] = useState<'receipt' | 'cash'>('receipt');
  const [insuranceReceiptFile, setInsuranceReceiptFile] = useState<{ name: string; dataUrl?: string } | null>(null);
  const [insuranceFileError, setInsuranceFileError] = useState<string | null>(null);
  const [insuranceNotes, setInsuranceNotes] = useState('');

  // Insurance confirmation modal (old quick confirm)
  const [insuranceConfirmBooking, setInsuranceConfirmBooking] = useState<Booking | null>(null);

  // Receipt view & hub modals
  const [viewReceiptBooking, setViewReceiptBooking] = useState<Booking | null>(null);
  const [receiptsModalBooking, setReceiptsModalBooking] = useState<Booking | null>(null);
  const [receiptsHubOpen, setReceiptsHubOpen] = useState<boolean>(false);

  // Guard Departure & Insurance Inspection Modal State (مغادرة اليوم: إعادة التأمين أو خصم مبلغ مع خانة إرفاق صور العبث والأضرار)
  const [guardInspectionBooking, setGuardInspectionBooking] = useState<Booking | null>(null);
  const [guardInspectionResult, setGuardInspectionResult] = useState<'full_refund' | 'deduction'>('full_refund');
  const [guardDeductionAmount, setGuardDeductionAmount] = useState<number>(0);
  const [guardDamageDesc, setGuardDamageDesc] = useState<string>('');
  const [guardDamagePhotos, setGuardDamagePhotos] = useState<{ name: string; dataUrl: string }[]>([]);
  const [guardInspectionError, setGuardInspectionError] = useState<string | null>(null);


  // Filter & search
  const [activeFilter, setActiveFilter] = useState<'all' | 'arrivals' | 'departures' | 'tracking'>('all');
  const [myBookingsView, setMyBookingsView] = useState<'confirmed' | 'waiting'>('confirmed');
  const [myBookingsOpen, setMyBookingsOpen] = useState(false);
  const [trackingSubFilter, setTrackingSubFilter] = useState<'all' | 'todayDepartures'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAvailableProps, setShowAvailableProps] = useState(true);
  const [expandedBookingIds, setExpandedBookingIds] = useState<Record<string, boolean>>({});

  const toggleBookingExpanded = (id: string) => {
    setExpandedBookingIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const todayStr = useMemo(() => {
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  }, []);

  // Available today properties
  const availableTodayProperties = useMemo(() => {
    return properties.filter((prop) => {
      if (!prop.isPublished) return false;
      const isBooked = bookings.some(
        (b) =>
          b.propertyId === prop.id &&
          b.status !== 'cancelled' &&
          todayStr >= b.checkInDate &&
          todayStr < b.checkOutDate
      );
      return !isBooked;
    });
  }, [properties, bookings, todayStr]);

  const activeBookings = useMemo(() => {
    return filteredBookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'pending_payment' || b.status === 'waiting_deposit'
    );
  }, [filteredBookings]);

  // Role & permissions-driven arrivals visibility
  const visibleArrivals = useMemo(() => {
    if (hasAllBookingsAccess) return todayArrivals;
    if (isGuard) {
      const assignedIds = effectiveGuard.assignedPropertyIds && effectiveGuard.assignedPropertyIds.length > 0
        ? effectiveGuard.assignedPropertyIds
        : effectiveGuard.assignedPropertyId
        ? [effectiveGuard.assignedPropertyId]
        : [];
      if (assignedIds.length === 0) return todayArrivals;
      return todayArrivals.filter((b) => assignedIds.includes(b.propertyId));
    }
    return todayArrivals.filter(
      (b) => b.marketerId === currentMarketerId || (currentMarketer && b.marketerName === currentMarketer.name)
    );
  }, [todayArrivals, hasAllBookingsAccess, isGuard, effectiveGuard.assignedPropertyId, effectiveGuard.assignedPropertyIds, currentMarketerId, currentMarketer]);

  // المقيمون الآن (وصلوا ولم يخرجوا) حسب الدور
  const boardInStay = useMemo(() => {
    const assignedIds = effectiveGuard.assignedPropertyIds && effectiveGuard.assignedPropertyIds.length > 0
      ? effectiveGuard.assignedPropertyIds
      : effectiveGuard.assignedPropertyId ? [effectiveGuard.assignedPropertyId] : [];
    return bookings.filter((b) => {
      if (b.status === 'cancelled' || b.status === 'waiting_deposit') return false;
      if (b.checkedOut || !(todayStr >= b.checkInDate && todayStr <= b.checkOutDate)) return false;
      if (hasAllBookingsAccess) return true;
      if (isGuard) return assignedIds.length === 0 || assignedIds.includes(b.propertyId);
      return b.marketerId === currentMarketerId || (!!currentMarketer && b.marketerName === currentMarketer.name);
    });
  }, [bookings, todayStr, hasAllBookingsAccess, isGuard, effectiveGuard.assignedPropertyId, effectiveGuard.assignedPropertyIds, currentMarketerId, currentMarketer]);

  // Role & permissions-driven departures visibility
  const visibleDepartures = useMemo(() => {
    if (hasAllBookingsAccess) return todayDepartures;
    if (isGuard) {
      const assignedIds = effectiveGuard.assignedPropertyIds && effectiveGuard.assignedPropertyIds.length > 0
        ? effectiveGuard.assignedPropertyIds
        : effectiveGuard.assignedPropertyId
        ? [effectiveGuard.assignedPropertyId]
        : [];
      if (assignedIds.length === 0) return todayDepartures;
      return todayDepartures.filter((b) => assignedIds.includes(b.propertyId));
    }
    return todayDepartures.filter(
      (b) => b.marketerId === currentMarketerId || (currentMarketer && b.marketerName === currentMarketer.name)
    );
  }, [todayDepartures, hasAllBookingsAccess, isGuard, effectiveGuard.assignedPropertyId, effectiveGuard.assignedPropertyIds, currentMarketerId, currentMarketer]);

  // All bookings filtered according to permissions & role
  const roleFilteredBookings = useMemo(() => {
    if (hasAllBookingsAccess) return bookings;
    if (isGuard) {
      const assignedIds = effectiveGuard.assignedPropertyIds && effectiveGuard.assignedPropertyIds.length > 0
        ? effectiveGuard.assignedPropertyIds
        : effectiveGuard.assignedPropertyId
        ? [effectiveGuard.assignedPropertyId]
        : [];
      if (assignedIds.length === 0) return bookings;
      return bookings.filter((b) => assignedIds.includes(b.propertyId));
    }
    return bookings.filter(
      (b) => b.marketerId === currentMarketerId || (currentMarketer && b.marketerName === currentMarketer.name)
    );
  }, [bookings, hasAllBookingsAccess, isGuard, effectiveGuard.assignedPropertyId, effectiveGuard.assignedPropertyIds, currentMarketerId, currentMarketer]);

  const upcomingBookingsDashboard = useMemo(() => {
    return roleFilteredBookings.filter((b) => b.status !== 'cancelled' && b.checkOutDate >= todayStr && !isBookingCheckedOut(b));
  }, [roleFilteredBookings, todayStr]);

  const waitingDepositHoldsDashboard = useMemo(() => {
    const list: Array<{
      propertyId: string;
      sectionId?: string;
      dates: string[];
      name: string;
      phone: string;
      amount: number;
      expiresAt: number;
    }> = [];
    const seenKeys = new Set<string>();

    Object.entries(dateOverrides).forEach(([k, ov]) => {
      if (ov?.status === 'waiting_deposit' && ov.waitingDepositExpiresAt && ov.waitingDepositExpiresAt > nowTimestamp) {
        const [propId, maybeSecOrDate, maybeDate] = k.split('_');
        const dateKey = maybeDate || maybeSecOrDate;
        const sectionId = maybeDate ? maybeSecOrDate : undefined;
        const groupKey = `${propId}_${sectionId || 'all'}_${ov.waitingCustomerPhone || ''}`;
        if (!seenKeys.has(groupKey)) {
          seenKeys.add(groupKey);
          list.push({
            propertyId: propId,
            sectionId,
            dates: [dateKey],
            name: ov.waitingCustomerName || 'عميل منتظر',
            phone: ov.waitingCustomerPhone || '',
            amount: ov.waitingDepositAmount || 250,
            expiresAt: ov.waitingDepositExpiresAt,
          });
        } else {
          const existing = list.find((item) => `${item.propertyId}_${item.sectionId || 'all'}_${item.phone}` === groupKey);
          if (existing && !existing.dates.includes(dateKey)) {
            existing.dates.push(dateKey);
            existing.dates.sort();
          }
        }
      }
    });
    return list;
  }, [dateOverrides, nowTimestamp]);

  const waitingDepositBookingsDashboard = useMemo(() => {
    return roleFilteredBookings.filter((b) => b.status === 'waiting_deposit' && b.checkOutDate >= todayStr);
  }, [roleFilteredBookings, todayStr]);

  const totalWaitingDashboard = waitingDepositHoldsDashboard.length + waitingDepositBookingsDashboard.length;

  // Tracking Bookings: support 'all' vs 'todayDepartures'
  const trackingBookings = useMemo(() => {
    let list = roleFilteredBookings.filter((b) => b.status !== 'cancelled');
    if (trackingSubFilter === 'todayDepartures') {
      list = list.filter((b) => b.checkOutDate === todayStr);
    }
    return [...list].sort((a, b) => {
      const aIsToday = a.checkInDate === todayStr || a.checkOutDate === todayStr ? 1 : 0;
      const bIsToday = b.checkInDate === todayStr || b.checkOutDate === todayStr ? 1 : 0;
      if (aIsToday !== bIsToday) return bIsToday - aIsToday;
      return b.checkInDate.localeCompare(a.checkInDate);
    });
  }, [roleFilteredBookings, trackingSubFilter, todayStr]);

  type ReceiptItem = ReturnType<typeof getBookingReceiptsList>[number];
  const [receiptGroup, setReceiptGroup] = useState<{ title: string; items: ReceiptItem[] } | null>(null);
  const receiptsOf = (bk: Booking, kinds: ReceiptItem['kind'][]) =>
    getBookingReceiptsList(bk).filter((r) => kinds.includes(r.kind));
  const openReceiptGroup = (bk: Booking, kinds: ReceiptItem['kind'][], title: string) => {
    const items = receiptsOf(bk, kinds);
    if (items.length === 0) {
      showToast(`لا توجد ${title} مرفوعة لهذا الحجز بعد`);
      return;
    }
    setReceiptGroup({ title, items });
  };

  const matchesSearch = (b: Booking) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase().trim();
    return (
      b.customerName.toLowerCase().includes(term) ||
      b.customerPhone.includes(term) ||
      b.propertyName.toLowerCase().includes(term) ||
      Boolean(b.marketerName && b.marketerName.toLowerCase().includes(term))
    );
  };

  const searchFilteredArrivals = useMemo(() => visibleArrivals.filter(matchesSearch), [visibleArrivals, searchTerm]);
  const searchFilteredDepartures = useMemo(() => visibleDepartures.filter(matchesSearch), [visibleDepartures, searchTerm]);
  const searchFilteredActive = useMemo(() => activeBookings.filter(matchesSearch), [activeBookings, searchTerm]);
  const searchFilteredTracking = useMemo(
    () => trackingBookings.filter(matchesSearch),
    [trackingBookings, searchTerm]
  );
  const waitingDepositBookings = useMemo(
    () => bookings.filter((b) => b.status === 'waiting_deposit').filter(matchesSearch),
    [bookings, searchTerm]
  );

  // مسار تتبع مراحل الحجز التلقائي (الـ 5 مراحل)
  const getBookingStages = (bk: Booking) => {
    // 1- تم الدخول (عند تسجيل دخول النزيل)
    const isEntered = Boolean(bk.guestArrived || bk.arrivalConfirmedAt);

    // 2- تم دفع المتبقي (فور سداد المبلغ المتبقي)
    const isRemainingPaid = Boolean(
      bk.remainingAmount <= 0 ||
      bk.paymentCompleted ||
      bk.arrivalPaymentMethod === 'receipt' ||
      bk.arrivalPaymentMethod === 'cash'
    );

    // 3- تم دفع التأمين (فور استلام أو دفع التأمين)
    const isInsurancePaid = Boolean(
      bk.insuranceReceivedCash ||
      bk.insurancePaymentMethod ||
      bk.cashInsuranceConfirmedByGuard ||
      bk.insuranceReceivedAmount ||
      bk.digitalInsuranceReceiptUrl
    );

    // 4- تم الخروج (فور تسجيل خروج النزيل)
    const isCheckedOut = Boolean(
      bk.checkedOut ||
      bk.cleanlinessApproved ||
      bk.status === 'completed'
    );

    // 5- تم استرجاع التأمين (فور إرجاع التأمين للنزيل)
    const isInsuranceRefunded = Boolean(
      bk.insuranceReturned
    );

    let completedCount = 0;
    if (isEntered) completedCount++;
    if (isRemainingPaid) completedCount++;
    if (isInsurancePaid) completedCount++;
    if (isCheckedOut) completedCount++;
    if (isInsuranceRefunded) completedCount++;

    return {
      isEntered,
      isRemainingPaid,
      isInsurancePaid,
      isCheckedOut,
      isInsuranceRefunded,
      completedCount,
    };
  };
  const completedBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'completed').length,
    [bookings]
  );

  const handleCheckoutReminder = (bookingId: string) => {
    const target = bookings.find((x) => x.id === bookingId);
    if (target && denyMarketerAction(target)) return;
    const { whatsappUrl } = sendCheckoutReminder(bookingId);
    if (whatsappUrl) {
      openExternalUrlSafely(whatsappUrl);
    }
    showToast('تم فتح واتساب مع نص تذكير الخروج للعميل بنجاح');
  };

  const handlePaymentReminder = (bookingId: string) => {
    const { whatsappUrl } = sendPaymentCompletionRequest(bookingId);
    if (whatsappUrl) {
      openExternalUrlSafely(whatsappUrl);
    }
    showToast('تم فتح واتساب مع نص تذكير الدفع للعميل');
  };

  const openPaymentModal = (b: Booking) => {
    setPaymentModalBooking(b);
    setPaymentReceiptFile(null);
    setPaymentFileError(null);
  };

  const handleReceiptFileChange = async (file?: File) => {
    setPaymentFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setPaymentReceiptFile(prepared);
    } catch (err: any) {
      setPaymentFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitPaymentCompletion = () => {
    if (!paymentModalBooking || !paymentReceiptFile) return;
    completeBookingPayment(paymentModalBooking.id, paymentReceiptFile.name, paymentReceiptFile.dataUrl);
    setPaymentModalBooking(null);
    setPaymentReceiptFile(null);
    showToast('تم حفظ الإيصال وتسجيل إكمال الدفع بنجاح');
  };

  const confirmInsuranceHandover = () => {
    if (insuranceConfirmBooking) {
      returnInsuranceDeposit(insuranceConfirmBooking.id);
      setInsuranceConfirmBooking(null);
      showToast('تم تسجيل تسليم التأمين للعميل بنجاح');
    }
  };

  const openArrivalModal = (bk: Booking) => {
    setArrivalModalBooking(bk);
    setArrivalPayMethod('receipt');
    setArrivalReceiptFile(null);
    setArrivalFileError(null);
    setArrivalNotes('');
  };

  const handleArrivalReceiptChange = async (file?: File) => {
    setArrivalFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setArrivalReceiptFile(prepared);
    } catch (err: any) {
      setArrivalFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitArrivalConfirmation = () => {
    if (!arrivalModalBooking) return;
    if (arrivalPayMethod === 'receipt' && arrivalModalBooking.remainingAmount > 0 && !arrivalReceiptFile) {
      setArrivalFileError('يرجى إرفاق صورة إيصال السداد البنكي للمتابعة.');
      return;
    }
    recordCustomerArrival({
      bookingId: arrivalModalBooking.id,
      paymentMethod: arrivalPayMethod,
      receiptName: arrivalReceiptFile?.name,
      receiptDataUrl: arrivalReceiptFile?.dataUrl,
      notes: arrivalNotes,
    });
    const targetBooking = arrivalModalBooking;
    setArrivalModalBooking(null);
    showToast(`تم تأكيد وصول العميل (${targetBooking.customerName}) وإرسال إشعار فوري للحارس والإدارة بنجاح ✓`);
  };

  const handleGuardArrivalClick = (bk: Booking) => {
    confirmAttendanceByGuard(bk.id);
    showToast(`تم [تأكيد الحضور] للعميل (${bk.customerName}) وإرسال إشعار فوري لمسوق الحجز والإدارة بنجاح ✓`);
  };

  const handleGuardConfirmAttendance = (bk: Booking) => {
    confirmAttendanceByGuard(bk.id);
    showToast(`تم [تأكيد الحضور] للعميل (${bk.customerName}) وإرسال إشعار فوري لمسوق الحجز والإدارة بنجاح ✓`);
  };

  const handleSendPaymentCompletionWhatsApp = (bk: Booking) => {
    const res = sendPaymentCompletionRequest(bk.id);
    if (res.whatsappUrl) {
      openExternalUrlSafely(res.whatsappUrl);
    }
    showToast(`تم فتح واتساب بقالب [إكمال المتبقي والتأمين] للعميل (${bk.customerName}) بنجاح ✓`);
  };

  const handleGuardConfirmCashInsurance = (bk: Booking) => {
    confirmCashInsuranceByGuard(bk.id);
    showToast(`تم [تأكيد استلام التأمين كاش] بمبلغ (${bk.insuranceAmount} ر.س) للعميل (${bk.customerName}) وتوثيقه بالنظام ✓`);
  };

  const handleMarketerSendCheckoutReminder = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    openCheckoutReminderModal(bk);
  };

  const handleGuardApproveCleanlinessAndExit = (bk: Booking) => {
    approveCleanlinessAndExit({
      bookingId: bk.id,
      result: 'full_refund',
    });
    showToast(`تم [تأكيد النظافة والخروج] للعميل (${bk.customerName}) وإغلاق دورة الحجز بنجاح ✓`);
  };

  const openMarketerPaymentModal = (bk: Booking, defaultTab: 'welcome' | 'payment' = 'payment') => {
    setMarketerPaymentModalBooking(bk);
    setMarketerPaymentTab(defaultTab);
    setMarketerPayMethod('receipt');
    setMarketerReceiptFile(null);
    setMarketerFileError(null);
    setMarketerWelcomeCustomText(
      `أهلاً وسهلاً بك أخي الكريم ${bk.customerName} في ${bk.propertyName} 🌿 يسعدنا ويشرفنا استقبالكم اليوم، ونتمنى لكم أوقاتاً ممتعة وسعيدة. لأي استفسار أو خدمة طوال إقامتكم نحن والحارس (${guard?.name || 'الحارس'}) بخدمتكم دائماً.`
    );
  };

  const handleMarketerReceiptChange = async (file?: File) => {
    setMarketerFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setMarketerReceiptFile(prepared);
    } catch (err: any) {
      setMarketerFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitMarketerPayment = () => {
    if (!marketerPaymentModalBooking) return;
    const bk = marketerPaymentModalBooking;

    if (marketerPayMethod === 'receipt') {
      if (!marketerReceiptFile && bk.remainingAmount > 0) {
        setMarketerFileError('يرجى إرفاق صورة إيصال السداد البنكي للمتابعة.');
        return;
      }
      completeBookingPayment(bk.id, marketerReceiptFile?.name || 'إيصال سداد', marketerReceiptFile?.dataUrl);
      setMarketerPaymentModalBooking(null);
      showToast(`تم حفظ الإيصال وتأكيد إكمال الدفع للعميل (${bk.customerName}) بنجاح ✓`);
    } else {
      // تسليم المبلغ كاش: يرسل إشعار للحارس للذهاب لاستلام المبلغ وسعر المبلغ المتبقي
      notifyGuardForCashPayment({ bookingId: bk.id });
      setMarketerPaymentModalBooking(null);
      showToast(`تم إرسال إشعار عاجل للحارس (${guard?.name || 'الحارس'}) بالتوجه لاستلام المبلغ المتبقي (${bk.remainingAmount} ر.س) كاش ✓`);
    }
  };

  const sendWelcomeMessageWhatsApp = (bk: Booking, customMsg?: string) => {
    const text =
      customMsg ||
      `أهلاً وسهلاً بك أخي الكريم ${bk.customerName} في ${bk.propertyName} 🌿 يسعدنا ويشرفنا استقبالكم اليوم، ونتمنى لكم أوقاتاً ممتعة وسعيدة. لأي استفسار أو خدمة طوال إقامتكم نحن والحارس (${guard?.name || 'الحارس'}) بخدمتكم دائماً.`;
    openExternalUrlSafely(buildCustomerWhatsappUrl(bk.customerPhone, text));
    showToast('تم فتح محادثة واتساب لإرسال رسالة الترحيب للعميل');
  };

  const copyTextToClipboard = (text: string, onSuccess: () => void) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        onSuccess();
        showToast('تم نسخ النص بنجاح للمراسلة عبر الواتساب والتطبيق ✓');
      }).catch(() => {
        fallbackCopy(text, onSuccess);
      });
    } else {
      fallbackCopy(text, onSuccess);
    }
  };

  const fallbackCopy = (text: string, onSuccess: () => void) => {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      onSuccess();
      showToast('تم نسخ النص بنجاح للمراسلة عبر الواتساب والتطبيق ✓');
    } catch {
      showToast('تعذر النسخ التلقائي، يرجى التحديد والنسخ يدوياً');
    }
  };

  // الأيقونة الأولى: تذكير الحجز
  const openWelcomeReminderModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    const prop = properties.find((p) => p.id === bk.propertyId);
    const bankInfo = resolveBankInfo(prop, bk.sectionId, properties);
    const checkInTime = prop?.checkInTimeText || 'الساعة ٥ م';
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    const defaultText = `أهلاً وسهلاً بك أخي الكريم ${bk.customerName} في (${bk.propertyName}) 🌿
يسعدنا ويشرفنا استقبالكم اليوم، ونود تذكيركم بتفاصيل موعد الدخول وتجهيز المكان:

• موعد الدخول: ${checkInTime}
• المبلغ المتبقي للإقامة: ${bk.remainingAmount} ر.س
• مبلغ التأمين المسترد: ${bk.insuranceAmount} ر.س (على نفس الحساب)

🏦 بيانات الحساب البنكي المعتمد للتحويل:
• اسم البنك: ${bankInfo.bankName || prop?.bankName || 'مصرف الراجحي'}
• المستفيد: ${bankInfo.accountHolder || prop?.accountHolder || '—'}
• رقم الآيبان (IBAN):
${bankInfo.iban || prop?.iban || 'لم تُدخل الإدارة الآيبان بعد'}

نتمنى لكم إقامة سعيدة وممتعة! لأي استفسار نحن والحارس (${propGuard?.name || 'الحارس'}) بخدمتكم دائماً ✨`;

    setWelcomeReminderBooking(bk);
    setWelcomeReminderCustomText(defaultText);
    setCopiedWelcome(false);
  };

  const buildPaymentReminderMessage = (bk: Booking, templateText?: string) => {
    const prop = properties.find((p) => p.id === bk.propertyId) || properties[0];
    const bankInfo = resolveBankInfo(prop, bk.sectionId, properties);
    const totalRequired = (bk.remainingAmount || 0) + (bk.insurancePaymentMethod ? 0 : bk.insuranceAmount);
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || effectiveGuard;
    const guardName = prop?.assignedGuardName || propGuard?.name || 'حارس الشاليه';
    const rawTpl = templateText || messageTemplates.paymentCompletion || INITIAL_TEMPLATES.paymentCompletion;
    return fillTemplate(rawTpl, {
      customerName: bk.customerName,
      propertyName: bk.propertyName || prop?.name,
      bookingNumber: bk.bookingNumber || bk.id,
      remainingAmount: bk.remainingAmount,
      insuranceAmount: bk.insuranceAmount,
      totalRequired,
      bankName: bankInfo.bankName || prop?.bankName || 'مصرف الراجحي',
      accountHolder: bankInfo.accountHolder || prop?.accountHolder || '—',
      iban: bankInfo.iban || prop?.iban || 'لم تُدخل الإدارة الآيبان بعد',
      guardName,
      checkInDate: bk.checkInDate,
      checkOutDate: bk.checkOutDate,
      checkInTime: prop?.checkInTimeText,
      checkOutTime: prop?.checkOutTimeText,
      nightsCount: bk.nightsCount,
      totalPrice: bk.totalPrice,
      depositAmount: bk.depositPaid,
      customerPhone: bk.customerPhone,
      businessPhone: '0550000000',
    });
  };

  const buildCheckoutReminderMessage = (bk: Booking, templateText?: string) => {
    const prop = properties.find((p) => p.id === bk.propertyId) || properties[0];
    const rawTpl = templateText || messageTemplates.checkoutReminder || INITIAL_TEMPLATES.checkoutReminder;
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || effectiveGuard;
    const guardName = prop?.assignedGuardName || propGuard?.name || 'الحارس';
    return fillTemplate(rawTpl, {
      customerName: bk.customerName,
      propertyName: bk.propertyName || prop?.name,
      bookingNumber: bk.bookingNumber || bk.id,
      checkOutTime: prop?.checkOutTimeText || 'الساعة 2 م',
      insuranceAmount: bk.insuranceAmount || prop?.insuranceAmount || 500,
      guardName,
      customerPhone: bk.customerPhone,
      checkInDate: bk.checkInDate,
      checkOutDate: bk.checkOutDate,
      remainingAmount: bk.remainingAmount,
      businessPhone: '0550000000',
    });
  };

  // تذكير الدفع: رسالة من المسوق إلى العميل تفيد بإكمال المتبقي والتأمين
  const openPaymentReminderModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    const rawTpl = messageTemplates.paymentCompletion || INITIAL_TEMPLATES.paymentCompletion;
    const text = buildPaymentReminderMessage(bk, rawTpl);

    setPaymentReminderBooking(bk);
    setPaymentReminderText(text);
    setTempPaymentTemplate(rawTpl);
    setShowPaymentTemplateEditor(false);
    setCopiedPaymentReminder(false);
  };

  // تذكير الخروج: رسالة من المسوقة إلى العميل
  const openCheckoutReminderModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    const rawTpl = messageTemplates.checkoutReminder || INITIAL_TEMPLATES.checkoutReminder;
    const text = buildCheckoutReminderMessage(bk, rawTpl);

    setReminderModalBooking(bk);
    setCustomReminderMsg(text);
    setTempCheckoutTemplate(rawTpl);
    setShowCheckoutTemplateEditor(false);
    setCopiedCheckoutReminder(false);
  };

  // الأيقونة الثانية: المتبقي
  const openRemainingPaymentModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    setRemainingPaymentBooking(bk);
    setRemainingPaymentTab('receipt');
    setRemainingPaymentReceiptFile(null);
    setRemainingPaymentFileError(null);
    setRemainingPaymentNotes('');
    setCopiedRemainingCash(false);
  };

  const handleRemainingReceiptFileChange = async (file?: File) => {
    setRemainingPaymentFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setRemainingPaymentReceiptFile(prepared);
    } catch (err: any) {
      setRemainingPaymentFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitRemainingReceiptToAdmin = () => {
    if (!remainingPaymentBooking) return;
    if (!remainingPaymentReceiptFile?.dataUrl) {
      setRemainingPaymentFileError('يرجى اختيار وإرفاق صورة إيصال السداد البنكي للمتابعة.');
      return;
    }
    uploadRemainingPaymentReceipt({
      bookingId: remainingPaymentBooking.id,
      receiptName: remainingPaymentReceiptFile.name,
      receiptDataUrl: remainingPaymentReceiptFile.dataUrl,
      notes: remainingPaymentNotes,
    });
    setRemainingPaymentBooking(null);
    showToast('تم رفع صورة الإيصال وإرسالها فوراً إلى «تنبيهات الإدارة» لحفظها ومراجعتها بنجاح ✓');
  };

  const submitRemainingCashToGuard = () => {
    if (!remainingPaymentBooking) return;
    notifyGuardForCashPayment({
      bookingId: remainingPaymentBooking.id,
      notes: remainingPaymentNotes,
    });
    setRemainingPaymentBooking(null);
    showToast(`تم إرسال إشعار فوري للوحة الحارس لاستلام المتبقي (${remainingPaymentBooking.remainingAmount} ر.س) كاش بنجاح ✓`);
  };

  const getRemainingCashGuardText = (bk: Booking) => {
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    return `السلام عليكم يا ${propGuard?.name || 'الحارس'}، بخصوص حجز اليوم في ${bk.propertyName} للعميل ${bk.customerName} (جوال: ${bk.customerPhone}): يرجى التوجه واستلام المبلغ المتبقي كاش وقدره (${bk.remainingAmount} ر.س) وتأكيده بالنظام.${remainingPaymentNotes ? ` ملاحظات: ${remainingPaymentNotes}` : ''}`;
  };

  // الأيقونة الثالثة: التأمين
  const openInsuranceActionModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    setInsuranceActionBooking(bk);
    setInsuranceActionTab('receipt');
    setInsuranceActionReceiptFile(null);
    setInsuranceActionFileError(null);
    setInsuranceActionCashAmount(bk.insuranceAmount);
    setInsuranceActionNotes('');
    setCopiedInsuranceCash(false);
  };

  const handleInsuranceActionReceiptChange = async (file?: File) => {
    setInsuranceActionFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setInsuranceActionReceiptFile(prepared);
    } catch (err: any) {
      setInsuranceActionFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitInsuranceReceiptToAdmin = () => {
    if (!insuranceActionBooking) return;
    if (!insuranceActionReceiptFile?.dataUrl) {
      setInsuranceActionFileError('يرجى اختيار وإرفاق صورة إيصال التأمين البنكي للمتابعة.');
      return;
    }
    uploadDigitalInsuranceReceipt({
      bookingId: insuranceActionBooking.id,
      receiptName: insuranceActionReceiptFile.name,
      receiptDataUrl: insuranceActionReceiptFile.dataUrl,
      notes: insuranceActionNotes,
    });
    setInsuranceActionBooking(null);
    showToast('تم رفع صورة إيصال التأمين البنكي وإرسالها فوراً إلى «تنبيهات الإدارة» لحفظها ومراجعتها بنجاح ✓');
  };

  const submitInsuranceCashToGuard = () => {
    if (!insuranceActionBooking) return;
    const amount = insuranceActionCashAmount || insuranceActionBooking.insuranceAmount;
    notifyGuardForCashInsurance({
      bookingId: insuranceActionBooking.id,
      insuranceAmount: amount,
      notes: insuranceActionNotes,
    });
    setInsuranceActionBooking(null);
    showToast(`تم إرسال إشعار فوري للوحة الحارس لاستلام مبلغ التأمين (${amount} ر.س) كاش بنجاح ✓`);
  };

  const getInsuranceCashGuardText = (bk: Booking) => {
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    const amount = insuranceActionCashAmount || bk.insuranceAmount;
    return `السلام عليكم يا ${propGuard?.name || 'الحارس'}، بخصوص حجز اليوم في ${bk.propertyName} للعميل ${bk.customerName} (جوال: ${bk.customerPhone}): يرجى التوجه واستلام مبلغ التأمين كاش وقدره (${amount} ر.س) وتأكيده بالنظام.${insuranceActionNotes ? ` ملاحظات: ${insuranceActionNotes}` : ''}`;
  };

  // مؤشر حالة الوصول: أداة سريعة
  const handleToggleArrival = (bk: Booking) => {
    const res = toggleGuestArrivalStatus(bk.id);
    if (res.isArrived) {
      showToast(`تم تأكيد وصول العميل (${bk.customerName}) وإرسال إشعار تلقائي فوري للحارس والإدارة بنجاح ✓`);
    } else {
      showToast(`تم إعادة حالة النزيل (${bk.customerName}) إلى (انتظار الوصول) بنجاح`);
    }
  };

  // استرداد المحول (تأمين الحجز المسترد)
  const openInsuranceRefundModal = (bk: Booking) => {
    if (denyMarketerAction(bk)) return;
    setRefundModalBooking(bk);
    setRefundMethod(bk.insurancePaymentMethod === 'cash' || bk.insuranceReceivedCash ? 'cash' : 'bank');
    setRefundBankImageFile(
      bk.customerBankReceiptUrl
        ? { name: bk.customerBankReceiptName || 'صورة الحساب المحفوظة', dataUrl: bk.customerBankReceiptUrl }
        : null
    );
    setRefundCustomerIban(bk.customerIban || '');
    setRefundNotes('');
    setRefundBankImageError(null);
    setCopiedGuardCashRefund(false);
  };

  const handleRefundBankImageChange = async (file?: File) => {
    setRefundBankImageError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setRefundBankImageFile(prepared);
    } catch (err: any) {
      setRefundBankImageError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitRefundBankToAdmin = () => {
    if (!refundModalBooking) return;
    if (!refundBankImageFile && !refundCustomerIban.trim()) {
      setRefundBankImageError('يرجى رفع صورة الحساب البنكي / الآيبان أو كتابة رقم الآيبان للمتابعة.');
      return;
    }
    requestInsuranceRefundViaBank({
      bookingId: refundModalBooking.id,
      bankReceiptName: refundBankImageFile?.name,
      bankReceiptDataUrl: refundBankImageFile?.dataUrl,
      customerIban: refundCustomerIban.trim(),
      notes: refundNotes,
    });
    setRefundModalBooking(null);
    showToast('تم حفظ صورة الحساب وإرسال تنبيه فوري للإدارة لمراجعة التحويل بنجاح ✓');
  };

  const submitRefundCashToGuard = () => {
    if (!refundModalBooking) return;
    requestInsuranceRefundViaGuardCash({
      bookingId: refundModalBooking.id,
      notes: refundNotes,
    });
    setRefundModalBooking(null);
    showToast('تم إرسال توجيه فوري للوحة الحارس لتسليم التأمين كاش للنزيل بنجاح ✓');
  };

  const getGuardCashRefundText = (bk: Booking) => {
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    const deduction = bk.insuranceDeductionAmount || 0;
    const refundAmount = Math.max(0, bk.insuranceAmount - deduction);
    return `السلام عليكم يا ${propGuard?.name || 'الحارس'}، بخصوص مغادرة اليوم في ${bk.propertyName} للعميل ${bk.customerName} (جوال: ${bk.customerPhone}): يرجى تسليم مبلغ التأمين كاش للنزيل وقدره (${refundAmount} ر.س) عند الخروج.${refundNotes ? ` ملاحظات: ${refundNotes}` : ''}`;
  };

  // إنهاء الحجز مع خيار رفع إيصال التأمين
  const openFinishBookingModal = (bk: Booking) => {
    setFinishBookingModal(bk);
    setFinishPercent(resolveBookingCommissionType(bk) === 'full' ? 7 : 5);
    setFinishNotes('');
  };

  const handleGuardReceiptChange = async (file?: File) => {
    setGuardReceiptError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setGuardReceiptFile(prepared);
    } catch (err: any) {
      setGuardReceiptError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitFinishBooking = () => {
    if (!finishBookingModal) return;
    const currentIsFull = resolveBookingCommissionType(finishBookingModal) === 'full';
    if (hasAdminDashboardActions && currentIsFull !== (finishPercent === 7)) {
      toggleAdminCommissionApproval(finishBookingModal.id);
    }
    finishBookingAndReturnInsurance({
      bookingId: finishBookingModal.id,
      notes: finishNotes,
    });
    setFinishBookingModal(null);
    showToast(`تم إنهاء الحجز #${finishBookingModal.bookingNumber} بنجاح وإرسال إشعار فوري للمسوقة والإدارة ✓`);
  };

  const openInsuranceModal = (bk: Booking) => {
    setInsuranceModalBooking(bk);
    setInsurancePayMethod('receipt');
    setInsuranceReceiptFile(null);
    setInsuranceFileError(null);
    setInsuranceNotes('');
  };

  const handleInsuranceReceiptChange = async (file?: File) => {
    setInsuranceFileError(null);
    if (!file) return;
    try {
      const prepared = await prepareReceiptFileForAppStorage(file);
      setInsuranceReceiptFile(prepared);
    } catch (err: any) {
      setInsuranceFileError(err?.message || 'تعذر تجهيز ملف الإيصال للحفظ.');
    }
  };

  const submitInsuranceConfirmation = () => {
    if (!insuranceModalBooking) return;
    if (insurancePayMethod === 'receipt' && !insuranceReceiptFile) {
      setInsuranceFileError('يجب إرفاق ملف إيصال التأمين البنكي للمتابعة!');
      return;
    }
    recordInsuranceReceived({
      bookingId: insuranceModalBooking.id,
      paymentMethod: insurancePayMethod,
      receiptName: insuranceReceiptFile?.name,
      receiptDataUrl: insuranceReceiptFile?.dataUrl,
      notes: insuranceNotes,
    });
    const targetBooking = insuranceModalBooking;
    setInsuranceModalBooking(null);
    showToast(`تم تأكيد استلام التأمين (${targetBooking.insuranceAmount} ر.س) وإرسال إشعار فوري للحارس والإدارة بنجاح ✓`);
  };

  const getWhatsAppCustomerUrl = (phone: string, name: string, prop: string, propertyId?: string) => {
    const inTimeLabel = (propertyId ? properties.find((p) => p.id === propertyId)?.checkInTimeText : '') || 'الساعة ٥ م';
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) clean = '966' + clean.substring(1);
    else if (!clean.startsWith('966')) clean = '966' + clean;
    const text = `أهلاً بك أخي الكريم ${name}، يسعدنا استقبالكم اليوم في ${prop} (${inTimeLabel}). ونتمنى لكم إقامة ممتعة وسعيدة. لأي استفسار أو مساعدة نحن بخدمتكم دائماً.`;
    return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
  };

  const getWhatsAppGuardUrl = (bk: Booking) => {
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    let clean = (propGuard?.phone || '').replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) clean = '966' + clean.substring(1);
    else if (clean && !clean.startsWith('966')) clean = '966' + clean;
    const text = `السلام عليكم ${propGuard?.name || 'حارس الاستراحة'}، بخصوص حجز اليوم في ${bk.propertyName} للعميل ${bk.customerName} (جوال: ${bk.customerPhone}). حبيت أتابع معك موعد وصول النزيل وتجهيز الاستراحة واستلام التأمين (${bk.insuranceAmount} ريال).`;
    return clean ? `https://wa.me/${clean}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const getWhatsAppAdminUrl = (bk: Booking) => {
    const text = `السلام عليكم إدارة AMASA RESORT، استفسار ومتابعة بخصوص حجز اليوم رقم ${bk.bookingNumber} في ${bk.propertyName} للعميل ${bk.customerName}. المتبقي للتحصيل: ${bk.remainingAmount} ر.س والتأمين: ${bk.insuranceAmount} ر.س.`;
    return `https://wa.me/966500000001?text=${encodeURIComponent(text)}`;
  };

  const openGuardInspectionModal = (bk: Booking) => {
    setGuardInspectionBooking(bk);
    setGuardInspectionResult('full_refund');
    setGuardDeductionAmount(0);
    setGuardDamageDesc('');
    setGuardDamagePhotos([]);
    setGuardInspectionError(null);
    setGuardReceiptFile(
      bk.insuranceRefundReceiptUrl
        ? { name: bk.insuranceRefundReceiptName || 'إيصال التأمين المسترد', dataUrl: bk.insuranceRefundReceiptUrl }
        : null
    );
    setGuardReceiptError(null);
  };

  const handleDamagePhotoUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setGuardInspectionError(null);
    Array.from(files).forEach((file) => {
      if (file.size > 4 * 1024 * 1024) {
        setGuardInspectionError('تجاوزت بعض الصور الحد الأقصى المسموح (4 ميجابايت).');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          setGuardDamagePhotos((prev) => [...prev, { name: file.name, dataUrl: String(reader.result) }]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeDamagePhoto = (index: number) => {
    setGuardDamagePhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const submitGuardDepartureInspection = () => {
    if (!guardInspectionBooking) return;
    const bk = guardInspectionBooking;

    if (guardInspectionResult === 'deduction') {
      if (!guardDeductionAmount || guardDeductionAmount <= 0) {
        setGuardInspectionError('يرجى تحديد مبلغ الخصم بالريال السعودي.');
        return;
      }
      if (guardDeductionAmount > bk.insuranceAmount) {
        setGuardInspectionError(`مبلغ الخصم لا يمكن أن يتجاوز إجمالي مبلغ التأمين (${bk.insuranceAmount} ر.س).`);
        return;
      }
      if (!guardDamageDesc.trim()) {
        setGuardInspectionError('يرجى كتابة وصف موجز للعبث أو الأضرار المرصودة بالاستراحة.');
        return;
      }
      if (!guardDamagePhotos || guardDamagePhotos.length === 0) {
        setGuardInspectionError('يرجى إرفاق صور الأضرار قبل تأكيد الخصم.');
        return;
      }
    }

    guardReturnInsurance({
      bookingId: bk.id,
      result: guardInspectionResult,
      deductionAmount: guardInspectionResult === 'deduction' ? guardDeductionAmount : 0,
      damageDescription: guardInspectionResult === 'deduction' ? guardDamageDesc : undefined,
      damagePhotos: guardInspectionResult === 'deduction' ? guardDamagePhotos : undefined,
      receiptName: guardReceiptFile?.name,
      receiptDataUrl: guardReceiptFile?.dataUrl,
    });

    setGuardInspectionBooking(null);
    showToast(
      guardInspectionResult === 'full_refund'
        ? `تمت إعادة التأمين (${bk.insuranceAmount} ر.س) كاملاً وإشعار المسوق والإدارة والمشرف ✓`
        : `تمت إعادة التأمين بعد خصم (${guardDeductionAmount} ر.س) مع صور الأضرار وإشعار المسوق والإدارة والمشرف ✓`
    );
  };

  const openMarketerReminderModal = (bk: Booking) => {
    const prop = properties.find((p) => p.id === bk.propertyId);
    const checkOutTime = prop?.checkOutTimeText || 'الساعة ٢ م';
    const defaultText = `السلام عليكم ورحمة الله وبركاته، أخي الكريم ${bk.customerName} 🌿 نود تذكيركم بموعد تسجيل الخروج اليوم من (${bk.propertyName}) في تمام ${checkOutTime}، وتسليم المفتاح للحارس (${guard?.name || 'الحارس'}) لمعاينة الاستراحة واسترداد مبلغ التأمين (${bk.insuranceAmount} ر.س). شاكرين لكم وممتنين لاختياركم لنا.`;
    setReminderModalBooking(bk);
    setCustomReminderMsg(defaultText);
  };

  const sendMarketerReminder = (bk: Booking, customText?: string) => {
    if (denyMarketerAction(bk)) return;
    const res = sendCheckoutReminder(bk.id);
    const url = customText
      ? buildCustomerWhatsappUrl(bk.customerPhone || '0550000000', customText)
      : res.whatsappUrl;
    openExternalUrlSafely(url);
    setReminderModalBooking(null);
    showToast(`تم إرسال تذكير الخروج للنزيل (${bk.customerName}) عبر واتساب المسوقة بنجاح ✓`);
  };

  const getWhatsAppDirectUrl = (phone: string, name: string, prop: string, type: 'arrival' | 'departure', propertyId?: string) => {
    // مواعيد الدخول والخروج تختلف من عقار لآخر: تُقرأ من العقار نفسه
    const propRecord = propertyId ? properties.find((p) => p.id === propertyId) : undefined;
    const inTimeLabel = propRecord?.checkInTimeText || 'الساعة ٥ م';
    const outTimeLabel = propRecord?.checkOutTimeText || 'الساعة ٢ م';
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) clean = '966' + clean.substring(1);
    else if (!clean.startsWith('966')) clean = '966' + clean;

    const text =
      type === 'arrival'
        ? `أهلاً بك أخي الكريم ${name}، يسعدنا استقبالكم اليوم في ${prop} (${inTimeLabel}). ونتمنى لكم إقامة ممتعة وسعيدة. لأي استفسار نحن بخدمتكم دائماً.`
        : `أهلاً بك أخي الكريم ${name}، نأمل أن تكونوا قضيتم أوقاتاً ممتعة في ${prop}. نود تذكيركم بموعد المغادرة (${outTimeLabel})، وسيتم تسليم مبلغ التأمين عند الخروج. شكراً لكم.`;

    return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
  };

  // تنفيذ إجراء الحارس/الإدارة (يُستخدم من نافذة التأكيد ومن السحب المباشر في لوحة المتابعة)
  const performGuardAction = (kind: NonNullable<typeof guardConfirm>['kind'], bk: Booking) => {
    if (kind === 'arrive') {
      confirmAttendanceByGuard(bk.id);
      showToast(`تم [تأكيد الحضور] للعميل (${bk.customerName}) وإرسال إشعار فوري لمسوق الحجز والإدارة بنجاح ✓`);
    } else if (kind === 'insrecv') {
      confirmCashInsuranceByGuard(bk.id);
      showToast(`تم [تأكيد استلام التأمين كاش] بمبلغ (${bk.insuranceAmount} ر.س) وتوثيقه رسمياً في النظام ✓`);
    } else if (kind === 'exit') {
      guardConfirmExit(bk.id);
      showToast(`تم تأكيد خروج العميل (${bk.customerName}) وإشعار المسوق والإدارة والمشرف ✓`);
    } else if (kind === 'remrecv') {
      confirmCashRemainingByGuard(bk.id);
      showToast(`تم تأكيد استلام المتبقي كاش (${bk.remainingAmount} ر.س) وإشعار المسوق والإدارة والمشرف ✓`);
    } else {
      returnInsuranceDeposit(bk.id);
      showToast('تم إرسال تنبيه إعادة التأمين كاش للعميل بنجاح ✓');
    }
  };

  const otherTracking =
    activeFilter === 'all'
      ? searchFilteredTracking.filter((b) => b.checkInDate !== todayStr && b.checkOutDate !== todayStr)
      : searchFilteredTracking;

  /** بطاقة دخول اليوم: مسار التتبع + وصول ← المتبقي ← التأمين ← الإيصالات */
  /** يغلّف زر مرحلة: قفل التسلسل + تحديد المنفّذ المسموح */
  const gate =
    (opts: { locked?: boolean; lockMsg?: string; allow: 'guard' | 'marketer' | 'override'; waitMsg: string; booking?: Booking }, fn: () => void) =>
    () => {
      if (opts.locked && !canOverride) {
        showToast(opts.lockMsg || 'أكمل المرحلة السابقة أولاً');
        return;
      }
      const allowed =
        canOverride ||
        (opts.allow === 'guard'
          ? isGuard
          : opts.allow === 'marketer'
          ? isRestrictedMarketer && (!opts.booking || isMineAsMarketer(opts.booking))
          : false);
      if (!allowed) {
        showToast(opts.waitMsg);
        return;
      }
      fn();
    };

  /** صف الإجراءات (وصول / المتبقي / التأمين / إيصالات) — يُعرض أسفل المسار في تبويب «دخول اليوم» */
  const renderArrivalSteps = (bk: Booking) => {
    const stages = getBookingStages(bk);
    const isPaidInFull = bk.remainingAmount <= 0;
    const insPendingCash = Boolean(bk.insurancePendingCashCollection && !bk.insuranceReceivedCash && !bk.cashInsuranceConfirmedByGuard);
    const isInsurancePaid = !insPendingCash && Boolean(bk.insuranceReceivedCash || bk.insurancePaymentMethod || stages.isInsurancePaid);
    const remPendingCash = Boolean(bk.remainingPendingCashCollection && bk.remainingAmount > 0);
    const arrived = Boolean(bk.guestArrived || bk.arrivalConfirmedAt);
    const allReceiptsCount = receiptsOf(bk, ['deposit', 'remaining', 'insurance']).length;

    return (
        <ActSteps
          items={[
            {
              key: 'arr',
              label: 'وصول',
              value: arrived ? bk.guestArrivedAt || bk.arrivalConfirmedAt || 'تم ✓' : isGuard || canOverride ? 'تأكيد' : 'بانتظار الحارس',
              icon: arrived ? CheckCircle2 : Clock,
              tone: 'jade',
              done: arrived,
              onClick: gate({ allow: 'guard', waitMsg: 'تأكيد الوصول من مهام الحارس' }, () => {
                if (arrived) showToast('تم تأكيد الوصول ✓');
                else setGuardConfirm({ kind: 'arrive', booking: bk });
              }),
              title: 'تأكيد وصول النزيل (الحارس)',
            },
            {
              key: 'pay-rem',
              label: 'تذكير الدفع',
              value: isPaidInFull ? 'مسدد ✓' : 'للعميل',
              icon: Bell,
              tone: 'sand',
              done: isPaidInFull,
              onClick: gate({ allow: 'marketer', booking: bk, waitMsg: 'تذكير الدفع من مسوق الحجز أو الإدارة' }, () => {
                if (isPaidInFull) return showToast('تم سداد المتبقي ✓');
                openPaymentReminderModal(bk);
              }),
              title: 'رسالة من المسوق إلى العميل لإكمال سداد المتبقي',
            },
            {
              key: 'bal',
              label: 'المتبقي',
              value: isPaidInFull ? 'مسدد ✓' : remPendingCash ? 'بانتظار الحارس' : fmtN(bk.remainingAmount),
              icon: DollarSign,
              tone: 'sand',
              done: isPaidInFull,
              onClick: () => {
                if (!arrived && !canOverride) return showToast('أكمل مرحلة الوصول أولاً');
                if (isPaidInFull) return showToast('تم سداد المتبقي ✓');
                if (remPendingCash) {
                  if (isGuard || canOverride) return setGuardConfirm({ kind: 'remrecv', booking: bk });
                  return showToast('بانتظار تأكيد الحارس لاستلام المتبقي كاش');
                }
                if (isGuard) return showToast('بانتظار المسوق: تذكير العميل أو رفع الإيصال أو إرسال كاش للحارس');
                openRemainingPaymentModal(bk);
              },
              title: 'المتبقي: تذكير العميل / إيصال تحويل / كاش للحارس',
            },
            {
              key: 'ins',
              label: 'التأمين',
              value: isInsurancePaid ? 'مستلم ✓' : insPendingCash ? 'بانتظار الحارس' : fmtN(bk.insuranceAmount),
              icon: ShieldCheck,
              tone: 'line',
              done: isInsurancePaid,
              onClick: () => {
                if (!isPaidInFull && !canOverride) return showToast('أكمل سداد المتبقي أولاً');
                if (isInsurancePaid) return showToast('تم استلام التأمين ✓');
                if (insPendingCash) {
                  if (isGuard || canOverride) return setGuardConfirm({ kind: 'insrecv', booking: bk });
                  return showToast('بانتظار تأكيد الحارس لاستلام التأمين كاش');
                }
                if (isGuard) return showToast('بانتظار المسوق: رفع إيصال التأمين أو إرسال كاش للحارس');
                openInsuranceActionModal(bk);
              },
              title: 'التأمين: إيصال تحويل / كاش للحارس',
            },
            {
              key: 'rc',
              label: 'الإيصالات',
              value: `${allReceiptsCount}/3`,
              icon: Wallet,
              tone: 'violet',
              done: allReceiptsCount > 0,
              onClick: () => {
                if (!canActAsBookingMarketer(bk)) return showToast('الإيصالات لمسوق الحجز والإدارة والمشرف فقط');
                openReceiptGroup(bk, ['deposit', 'remaining', 'insurance'], 'الإيصالات (العربون والمتبقي والتأمين)');
              },
              title: 'إيصال العربون وإيصال دفع المتبقي وإيصال التأمين (للعرض: مسوق الحجز والإدارة والمشرف)',
            },
          ]}
        />
    );
  };

  /** «التواصل والتفاصيل» (شريط منسدل) — يُعرض أسفل أزرار الإجراءات في تبويب «دخول اليوم» */
  const renderArrivalContact = (bk: Booking) => {
    const key = bk.id ? `arr-${bk.id}` : `arr-${bk.bookingNumber}`;
    const isExpanded = Boolean(expandedBookingIds[key]);
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;

    return (
        <Acc
          icon={<Phone size={20} strokeWidth={1.8} />}
          title="التواصل والتفاصيل"
          open={isExpanded}
          onToggle={() => toggleBookingExpanded(key)}
        >
          <Infos cols={2}>
            <Info ltr label="تاريخ الدخول" value={bk.checkInDate} />
            <Info ltr label="تاريخ الخروج" value={bk.checkOutDate} />
          </Infos>
          <ContactList
            customerName={bk.customerName}
            customerTel={`tel:${bk.customerPhone}`}
            customerWa={getWhatsAppCustomerUrl(bk.customerPhone, bk.customerName, bk.propertyName, bk.propertyId)}
            guardName={propGuard?.name || 'الحارس'}
            guardTel={propGuard?.phone ? `tel:${propGuard.phone}` : ''}
            guardWa={getWhatsAppGuardUrl(bk)}
            adminTel="tel:0500000001"
            adminWa={getWhatsAppAdminUrl(bk)}
          />
          <Act tone="soft" icon={MessageCircle} label="تذكير الحجز" onClick={() => openWelcomeReminderModal(bk)} />
          <Act
            tone="ink"
            icon={Eye}
            label="عرض تفاصيل الحجز"
            onClick={() => {
              setDetailsTitle('تفاصيل الحجز الكاملة');
              setSelectedBookingForDetails(bk);
            }}
          />
        </Acc>
    );
  };

  const renderArrivalCard = (bk: Booking, key: string) => {
    const stages = getBookingStages(bk);
    const isExpanded = Boolean(expandedBookingIds[key]);
    const propGuard = guardsList?.find((g) => g.assignedPropertyId === bk.propertyId) || guard;
    const isHamran = bk.propertyId === 'hamran' || bk.propertyName.includes('حمران');
    const isPaidInFull = bk.remainingAmount <= 0;
    const insPendingCash = Boolean(bk.insurancePendingCashCollection && !bk.insuranceReceivedCash && !bk.cashInsuranceConfirmedByGuard);
    const isInsurancePaid = !insPendingCash && Boolean(bk.insuranceReceivedCash || bk.insurancePaymentMethod || stages.isInsurancePaid);
    const remPendingCash = Boolean(bk.remainingPendingCashCollection && bk.remainingAmount > 0);
    const arrived = Boolean(bk.guestArrived || bk.arrivalConfirmedAt);
    const hasBreakfast = !(bk.withoutBreakfast || (!bk.breakfastOption && !bk.breakfastPrice));
    const hasCoord = Boolean(bk.coordinatorName || bk.coordinatorService);
    const bkProp = properties.find((p) => p.id === bk.propertyId);
    const unitOffersServices = Boolean(
      bkProp?.hasBreakfast ||
        bkProp?.hasCoordinatorServices ||
        (bkProp?.sections || []).some((s) => s.hasBreakfast || s.hasCoordinatorServices)
    );
    const showServices = isHamran || hasBreakfast || hasCoord || unitOffersServices;
    const payCount = receiptsOf(bk, ['deposit', 'remaining']).length;
    const insCount = receiptsOf(bk, ['insurance']).length;

    return (
      <div key={key} className="kt-bk">
        <BkTop bk={bk} todayStr={todayStr} hideServices={showServices} />
        {showServices && (
          <ServicesStrip
            hasBreakfast={hasBreakfast}
            breakfastText={`${bk.breakfastOption || 'فطور شامي فاخر'}${bk.breakfastPrice ? ` · ${fmtN(bk.breakfastPrice)} ر.س` : ''}`}
            hasCoordinator={hasCoord}
            coordinatorText={`${bk.coordinatorName || 'المنسقة'}${bk.coordinatorService ? ` · ${bk.coordinatorService}` : ''}`}
          />
        )}
        <StageTrack bk={bk} todayStr={todayStr} stages={stages} />
      </div>
    );
  };

  /** صف إجراءات الخروج + «التواصل والتسوية» — يُعرض أسفل المسار في تبويب «خروج اليوم» */
  const renderDepartureActions = (bk: Booking) => {
                const feeBreakdown = getBookingAdminFeeBreakdown(bk, properties, specialAdminFeeBoxes);
                const adminFee = feeBreakdown.totalAdminFee;
                const bookingType = resolveBookingCommissionType(bk);
                const effectiveComm = getBookingCommissionAmount(bk);
                const effectivePercent = normalizeCommissionRatePercent(
                  bk.commissionRatePercent,
                  bookingType === 'full' ? 7 : 5
                );
                const isApproved7 = bookingType === 'full' || effectivePercent === 7 || Boolean(bk.adminApprovedFullBooking);
                const netRevenue = bk.propertyNetPayout ?? Math.max(0, (bk.totalPrice || 0) - effectiveComm - adminFee);
    const depKey = bk.id ? `dep-${bk.id}` : `dep-${bk.bookingNumber}`;
                const isExpanded = Boolean(expandedBookingIds[depKey]);
                const exitDone = Boolean(bk.cleanlinessApproved || bk.checkedOut);
                const exitTime = bk.checkedOutAt || bk.cleanlinessApprovedAt || '';
                const hasBreakfast = Boolean(bk.breakfastOption);
                const hasCoord = Boolean(bk.coordinatorName);
                const refundLabel = bk.insuranceReturned
                  ? 'تم الاسترداد ✓'
                  : bk.insuranceRefundRequested
                  ? 'طلب الاسترداد'
                  : 'استرداد المحول';
                const refundTone = bk.insuranceReturned ? 'jadeS' : bk.insuranceRefundRequested ? 'sand' : 'soft';
                const reminderAct = (
                  <Act
                    tone={bk.checkoutReminderSent ? 'jadeS' : 'jade'}
                    icon={MessageCircle}
                    label={bk.checkoutReminderSent ? 'تم التذكير ✓' : 'تذكير بالخروج'}
                    onClick={() => handleMarketerSendCheckoutReminder(bk)}
                  />
                );

                const depStages = getBookingStages(bk);
                const insRecvCount = receiptsOf(bk, ['insurance', 'insurance_refund']).length;
                const remDone = Boolean(bk.checkoutReminderSent);
                const refundDone = Boolean(bk.insuranceReturned);
                const receiptSent = Boolean(bk.refundReceiptSentAt);
                const depSteps: React.ComponentProps<typeof ActSteps>['items'] = [
                  {
                    key: 'rem',
                    label: 'تذكير',
                    value: remDone ? 'تم ✓' : 'الخروج',
                    icon: MessageCircle,
                    tone: 'violet',
                    done: remDone,
                    onClick: gate({ allow: 'marketer', booking: bk, waitMsg: 'تذكير الخروج من مهام المسوق' }, () => handleMarketerSendCheckoutReminder(bk)),
                    title: 'تذكير العميل بالخروج (المسوق)',
                  },
                  {
                    key: 'exit',
                    label: 'تم الخروج',
                    value: exitDone ? exitTime || '✓' : isGuard || canOverride ? 'تأكيد' : 'بانتظار الحارس',
                    icon: CheckCircle2,
                    tone: 'jade',
                    done: exitDone,
                    onClick: gate({ locked: !remDone, lockMsg: 'أرسل تذكير الخروج للعميل أولاً', allow: 'guard', waitMsg: 'بانتظار تأكيد الحارس للخروج' }, () => {
                      if (exitDone) showToast('تم تأكيد الخروج ✓');
                      else setGuardConfirm({ kind: 'exit', booking: bk });
                    }),
                    title: 'تأكيد خروج النزيل (الحارس)',
                  },
                  {
                    key: 'ref',
                    label: 'إعادة',
                    value: refundDone ? 'التأمين ✓' : 'التأمين',
                    icon: RotateCcw,
                    tone: 'violet',
                    done: refundDone,
                    onClick: gate({ locked: !exitDone, lockMsg: 'أكّد خروج النزيل أولاً', allow: 'guard', waitMsg: 'بانتظار الحارس لإعادة التأمين' }, () => {
                      if (refundDone) showToast('تمت إعادة التأمين ✓');
                      else openGuardInspectionModal(bk);
                    }),
                    title: `إعادة التأمين (${fmtN(bk.insuranceAmount)} ر.س) مع تصوير الأضرار إن وجدت (الحارس)`,
                  },
                  {
                    key: 'rc-ins',
                    label: 'الإيصال',
                    value: receiptSent ? 'أُرسل ✓' : 'للعميل',
                    icon: Receipt,
                    tone: 'violet',
                    done: receiptSent,
                    onClick: gate({ locked: !refundDone, lockMsg: 'تتم إعادة التأمين أولاً', allow: 'marketer', booking: bk, waitMsg: 'الإيصال من المسوق أو الإدارة أو المشرف' }, () => {
                      const returned = Math.max(0, bk.insuranceAmount - (bk.insuranceDeductionAmount || 0));
                      const text = `السلام عليكم ${bk.customerName} 🌿 تم استرداد مبلغ التأمين (${returned} ر.س) عن حجزكم في ${bk.propertyName}${bk.insuranceDeductionAmount ? ` بعد خصم ${bk.insuranceDeductionAmount} ر.س للأضرار` : ''}. شكراً لاختياركم لنا.`;
                      openExternalUrlSafely(buildCustomerWhatsappUrl(bk.customerPhone, text));
                      sendRefundReceiptToCustomer({ bookingId: bk.id });
                      showToast('تم إرسال إيصال إعادة التأمين للعميل ✓');
                    }),
                    title: 'إرسال إيصال إعادة التأمين للعميل',
                  },
                  {
                    key: 'fin',
                    label: 'إنهاء',
                    value: bk.status === 'completed' ? 'منتهي ✓' : 'الحجز',
                    icon: CheckCircle2,
                    tone: 'line',
                    done: bk.status === 'completed',
                    onClick: gate({ locked: !receiptSent, lockMsg: 'أرسل إيصال الاسترداد للعميل أولاً', allow: 'override', waitMsg: 'الإنهاء من الإدارة أو المشرف' }, () => {
                      if (bk.status === 'completed') showToast('الحجز منتهي ✓');
                      else openFinishBookingModal(bk);
                    }),
                    title: 'إنهاء الحجز واعتماد النسبة (الإدارة/المشرف)',
                  },
                ];

    return (
      <>
                    <ActSteps items={depSteps} accent="ruby" />

                    <Acc
                      icon={<MessageCircle size={20} strokeWidth={1.8} />}
                      title="التواصل والتسوية"
                      open={isExpanded}
                      onToggle={() => toggleBookingExpanded(depKey)}
                    >
                      <Infos cols={2}>
                        <Info ltr label="تاريخ الدخول" value={bk.checkInDate} />
                        <Info ltr label="تاريخ الخروج" value={bk.checkOutDate} />
                      </Infos>
                      {bk.insuranceDeductionAmount && bk.insuranceDeductionAmount > 0 ? (
                        <div className="kt-warn p-3.5 space-y-2.5">
                          <div className="kt-bk-h">
                            <Tile icon={AlertTriangle} tone="sand" size={36} />
                            <span className="kt-row-t">
                              <span className="kt-row-n">تقرير الحارس: أضرار</span>
                              <span className="kt-row-s">خصم من التأمين</span>
                            </span>
                            <Tag tone="garn">{fmtN(bk.insuranceDeductionAmount)} ر.س</Tag>
                          </div>
                          {bk.damageDescription ? <p className="kt-note">{bk.damageDescription}</p> : null}
                          {bk.damagePhotos && bk.damagePhotos.length > 0 ? (
                            <div className="kt-photos">
                              {bk.damagePhotos.map((photo, pIdx) => (
                                <a key={pIdx} href={photo.dataUrl} target="_blank" rel="noopener noreferrer" className="kt-photo">
                                  <img src={photo.dataUrl} alt={photo.name} />
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      <ContactList
                        customerName={bk.customerName}
                        customerTel={`tel:${bk.customerPhone}`}
                        customerWa={getWhatsAppCustomerUrl(bk.customerPhone, bk.customerName, bk.propertyName, bk.propertyId)}
                        guardName={guard?.name || 'الحارس'}
                        guardTel={guard?.phone ? `tel:${guard.phone}` : ''}
                        guardWa={getWhatsAppGuardUrl(bk)}
                        adminTel="tel:0500000001"
                        adminWa={getWhatsAppAdminUrl(bk)}
                      />
                      <Act
                        tone="ink"
                        icon={Eye}
                        label="تفاصيل الحجز والتسوية"
                        onClick={() => {
                          setDetailsTitle('تفاصيل الحجز الكاملة والتسوية');
                          setSelectedBookingForDetails(bk);
                        }}
                      />
                      {isRestrictedMarketer ? (
                        <Infos cols={2}>
                          <Info label="سعر الليلة" value={`${fmtN(bk.nightlyPrice || (bk.nightsCount > 0 ? Math.round(bk.totalPrice / bk.nightsCount) : bk.totalPrice))} ر.س`} />
                          <Info hi label={`العمولة ${effectivePercent}%`} value={`${fmtN(effectiveComm)} ر.س`} />
                        </Infos>
                      ) : (
                        <Infos cols={2}>
                          <Info label="الإجمالي" value={`${fmtN(bk.totalPrice)} ر.س`} />
                          <Info label="الرسوم" value={`${fmtN(adminFee)} ر.س`} />
                          <Info label="الصافي" value={`${fmtN(netRevenue)} ر.س`} />
                          <Info hi label={`العمولة ${effectivePercent}%`} value={`${fmtN(effectiveComm)} ر.س`} />
                        </Infos>
                      )}
                      {hasAdminDashboardActions && (
                        <Row
                          title={isApproved7 ? 'معتمد 7% ✓' : 'نسبة العمولة 5%'}
                          sub="اعتماد 7% كحجز كامل"
                          end={
                            <Act
                              small
                              tone={isApproved7 ? 'jadeS' : 'soft'}
                              label={isApproved7 ? 'إلغاء 7%' : 'اعتماد 7%'}
                              onClick={() => toggleAdminCommissionApproval(bk.id)}
                            />
                          }
                        />
                      )}
                    </Acc>
      </>
    );
  };

  /** بطاقة مختصرة لباقي الحجوزات: مسار التتبع فقط + عرض التفاصيل */
  const renderCompactCard = (bk: Booking, key: string) => (
    <div key={key} className="kt-bk">
      <BkTop bk={bk} todayStr={todayStr} />
      <StageTrack bk={bk} todayStr={todayStr} stages={getBookingStages(bk)} />
      <Act
        tone="ink"
        icon={Eye}
        label="عرض تفاصيل الحجز"
        onClick={() => {
          setDetailsTitle('تفاصيل الحجز الكاملة');
          setSelectedBookingForDetails(bk);
        }}
      />
    </div>
  );

  // ── حجوزات المسوق: مؤكدة / بانتظار العربون ──
  const myConfirmedBookings = useMemo(() => {
    if (!isRestrictedMarketer) return [] as Booking[];
    return bookings
      .filter(
        (b) =>
          b.status !== 'cancelled' &&
          b.status !== 'waiting_deposit' &&
          !b.checkedOut &&
          b.checkOutDate >= todayStr &&
          isMineAsMarketer(b)
      )
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings, isRestrictedMarketer, todayStr, myMarketerIds, myMarketerName]);

  const myWaitingHolds = useMemo(() => {
    if (!isRestrictedMarketer) return [];
    const groups = new Map<
      string,
      {
        propertyId: string;
        sectionId?: string;
        hasWholeKey?: boolean;
        phone: string;
        name: string;
        amount: number;
        expiresAt: number;
        commissionRatePercent?: number;
        bookingType?: Booking['bookingType'];
        dates: Set<string>;
        booking?: Booking;
      }
    >();
    Object.entries(dateOverrides).forEach(([key, ov]) => {
      if (ov.status !== 'waiting_deposit' || !ov.waitingDepositExpiresAt || ov.waitingDepositExpiresAt <= nowTimestamp) return;
      const mineHold =
        (!!ov.waitingMarketerId && myMarketerIds.has(ov.waitingMarketerId.trim())) ||
        (!!myMarketerName && ov.waitingMarketerName?.trim() === myMarketerName);
      if (!mineHold) return;
      const date = key.slice(-10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const rest = key.slice(0, -11);
      const prop =
        properties.find((p) => rest === p.id) ||
        properties.find((p) => rest.startsWith(`${p.id}_`));
      if (!prop) return;
      const sectionId = rest.length > prop.id.length ? rest.slice(prop.id.length + 1) : undefined;
      const gk = `${prop.id}|${ov.waitingCustomerPhone || ''}|${ov.waitingDepositExpiresAt}`;
      const g = groups.get(gk) || {
        propertyId: prop.id,
        sectionId,
        hasWholeKey: !sectionId,
        phone: ov.waitingCustomerPhone || '',
        name: ov.waitingCustomerName || 'عميل',
        amount: ov.waitingDepositAmount || 0,
        expiresAt: ov.waitingDepositExpiresAt,
        commissionRatePercent: ov.waitingCommissionRate,
        bookingType: ov.waitingBookingType,
        dates: new Set<string>(),
      };
      if (!sectionId) g.hasWholeKey = true;
      if (sectionId && !g.sectionId) g.sectionId = sectionId;
      if (ov.waitingCommissionRate && !g.commissionRatePercent) g.commissionRatePercent = ov.waitingCommissionRate;
      if (ov.waitingBookingType && !g.bookingType) g.bookingType = ov.waitingBookingType;
      g.dates.add(date);
      groups.set(gk, g);
    });

    // تضمين أي سجل حجز بحالة waiting_deposit يخص المسوق
    bookings.forEach((b) => {
      if (b.status !== 'waiting_deposit' || b.checkOutDate < todayStr || !isMineAsMarketer(b)) return;
      const gk = `bk|${b.id}`;
      const nightsDates: string[] = [];
      const cur = new Date(`${b.checkInDate}T00:00:00Z`);
      const end = new Date(`${b.checkOutDate}T00:00:00Z`);
      while (cur < end && nightsDates.length < 31) {
        nightsDates.push(cur.toISOString().split('T')[0]);
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      if (nightsDates.length === 0 && b.checkInDate) nightsDates.push(b.checkInDate);
      groups.set(gk, {
        propertyId: b.propertyId,
        sectionId: b.sectionId,
        phone: b.customerPhone,
        name: b.customerName,
        amount: b.depositPaid || 0,
        expiresAt: nowTimestamp + 900 * 1000,
        commissionRatePercent: b.commissionRatePercent,
        bookingType: b.bookingType,
        dates: new Set(nightsDates),
        booking: b,
      });
    });

    return [...groups.values()]
      .filter((g) => g.dates.size > 0)
      .map((g) => ({
        ...g,
        sectionId: g.hasWholeKey ? 'all' : g.sectionId,
        dates: [...g.dates].sort(),
      }))
      .sort((a, b) => a.dates[0].localeCompare(b.dates[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateOverrides, bookings, nowTimestamp, todayStr, properties, isRestrictedMarketer, myMarketerIds, myMarketerName]);

  const prevWaitingCountRef = useRef(myWaitingHolds.length);
  const prevConfirmedCountRef = useRef(myConfirmedBookings.length);
  useEffect(() => {
    if (myWaitingHolds.length > prevWaitingCountRef.current) {
      setMyBookingsView('waiting');
    } else if (myConfirmedBookings.length > prevConfirmedCountRef.current) {
      setMyBookingsView('confirmed');
    }
    prevWaitingCountRef.current = myWaitingHolds.length;
    prevConfirmedCountRef.current = myConfirmedBookings.length;
  }, [myWaitingHolds.length, myConfirmedBookings.length]);

  const effectiveMyBookingsView: 'confirmed' | 'waiting' =
    myBookingsView === 'waiting' && myWaitingHolds.length === 0 && myConfirmedBookings.length > 0
      ? 'confirmed'
      : myBookingsView === 'confirmed' && myConfirmedBookings.length === 0 && myWaitingHolds.length > 0
      ? 'waiting'
      : myBookingsView;

  return (
    <div className="pb-24 sm:pb-28 w-full max-w-[1920px] mx-auto px-2.5 sm:px-6 lg:px-8 pt-3 sm:pt-4 space-y-3.5 sm:space-y-5">
      {/* إشعار عائم موحّد */}
      {toastMessage && (
        <div className="kt-toast" role="status" aria-live="polite">
          <div className="is-ok">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      <FollowUpBoard
        role={isAdmin ? 'admin' : isGuard ? 'guard' : 'marketer'}
        todayStr={todayStr}
        arrivals={visibleArrivals.filter((b) => b.status !== 'cancelled')}
        departures={visibleDepartures.filter((b) => b.status !== 'cancelled')}
        inStay={boardInStay}
        getStages={getBookingStages}
        onGuardAction={(kind, bk) => setGuardConfirm({ kind, booking: bk })}
        onGuardConfirm={(kind, bk) => performGuardAction(kind, bk)}
        sendAlert={sendQuickAlert}
        notify={showToast}
        renderArrivalActions={(bk) => (
          <>
            {renderArrivalSteps(bk)}
            {renderArrivalContact(bk)}
          </>
        )}
        renderDepartureActions={renderDepartureActions}
        matches={matchesSearch}
        tabRequest={boardTabRequest}
        onBreakfastInfo={setBreakfastInfoBooking}
        onCoordinatorInfo={setCoordinatorInfoBooking}
        searchSlot={<SearchBox value={searchTerm} onChange={setSearchTerm} placeholder="ابحث بالاسم أو الجوال أو رقم الحجز" />}
      />

      {/* أزرار الإجراءات العلوية — حجوزاتي القادمة، انتظار العربون، قوالب اللوحة (للإدارة فقط)، تحديث */}
      <Acts cols={isAdmin ? 4 : 3}>
        <Act
          stack
          tone="jade"
          icon={CalendarDays}
          label={`حجوزاتي القادمة (${upcomingBookingsDashboard.length})`}
          title="عرض الحجوزات المؤكدة القادمة"
          onClick={() => setUpcomingDashModalOpen(true)}
        />
        <Act
          stack
          tone="sand"
          icon={Clock}
          label={`انتظار العربون (${totalWaitingDashboard})`}
          title="طلبات العربون المعلّقة وتحت انتظار الدفع"
          onClick={() => setWaitingDashModalOpen(true)}
        />
        {isAdmin && (
          <Act
            stack
            tone="gold"
            icon={FileText}
            label="قوالب اللوحة"
            title="إدارة قوالب رسائل لوحة التحكم (إكمال المتبقي وتذكير الخروج) - للإدارة فقط"
            onClick={() => {
              setDashTemplatesModalOpen(true);
              setDashTemplateTab('payment');
              setTempDashPaymentTpl(messageTemplates.paymentCompletion || INITIAL_TEMPLATES.paymentCompletion);
              setTempDashCheckoutTpl(messageTemplates.checkoutReminder || INITIAL_TEMPLATES.checkoutReminder);
            }}
          />
        )}
        <Act
          stack
          tone="line"
          icon={RotateCcw}
          label="تحديث"
          onClick={async () => {
            await refreshFromServer();
            showToast('تم تحديث البيانات الحية بنجاح');
          }}
        />
      </Acts>

      {/* بطاقات الإحصاء — 4 بلاطات متساوية تعمل كمرشّحات */}
      <Stats cols={2} compact>
        <KpiTile
          label="دخول اليوم"
          value={visibleArrivals.length}
          hint="حركة اليوم"
          icon={LogIn}
          tone="saph"
          on={false}
          onClick={() => openBoardTab('in')}
        />
        <KpiTile
          label="خروج اليوم"
          value={visibleDepartures.length}
          hint="حركة اليوم"
          icon={LogOut}
          tone="garn"
          on={false}
          onClick={() => openBoardTab('out')}
        />
        <KpiTile
          label="كل الحجوزات"
          value={roleFilteredBookings.filter((b) => b.status !== 'cancelled').length}
          hint="نشطة الآن"
          icon={Clock}
          tone="sand"
          on={activeFilter === 'all'}
          onClick={() => setActiveFilter('all')}
        />
        <KpiTile
          label="تتبع الحجز"
          value={trackingBookings.length}
          hint="نزيل اليوم"
          icon={Settings}
          tone="jade"
          on={activeFilter === 'tracking'}
          onClick={() => setActiveFilter('tracking')}
        />
      </Stats>

      {/* ═══ حجوزاتي: تتفعّل وتظهر فوراً للمسوق عند طلب العربون أو تأكيد الحجز ═══ */}
      {isRestrictedMarketer && (
        <section className="lux-card p-4 space-y-3">
          <Head
            title="حجوزاتي"
            icon={Calendar}
            tone="jade"
            count={myConfirmedBookings.length + myWaitingHolds.length}
            action={
              myConfirmedBookings.length + myWaitingHolds.length > 0 ? (
                <Act
                  small
                  tone="soft"
                  icon={Eye}
                  label="عرض الكل"
                  onClick={() => {
                    setMyBookingsView(effectiveMyBookingsView);
                    setMyBookingsOpen(true);
                  }}
                />
              ) : undefined
            }
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMyBookingsView('waiting')}
              className={`min-h-[44px] rounded-2xl border p-3 text-right active:scale-[0.98] transition ${
                effectiveMyBookingsView === 'waiting' && myWaitingHolds.length > 0
                  ? 'border-amber-500 bg-amber-100/80 ring-2 ring-amber-400/40'
                  : 'border-amber-300/60 bg-amber-50'
              }`}
            >
              <div className="text-xs font-bold text-amber-900 truncate">طلبات العربون المعلّقة</div>
              <div className="text-2xl font-black text-amber-950 mt-1">{myWaitingHolds.length}</div>
            </button>
            <button
              type="button"
              onClick={() => setMyBookingsView('confirmed')}
              className={`min-h-[44px] rounded-2xl border p-3 text-right active:scale-[0.98] transition ${
                effectiveMyBookingsView === 'confirmed' && myConfirmedBookings.length > 0
                  ? 'border-emerald-500 bg-emerald-100/80 ring-2 ring-emerald-400/40'
                  : 'border-emerald-300/60 bg-emerald-50'
              }`}
            >
              <div className="text-xs font-bold text-emerald-900 truncate">الحجوزات المؤكدة القادمة</div>
              <div className="text-2xl font-black text-emerald-950 mt-1">{myConfirmedBookings.length}</div>
            </button>
          </div>

          {effectiveMyBookingsView === 'waiting' && myWaitingHolds.length > 0 && (
            <div className="kt-grid2 pt-1">
              {myWaitingHolds.map((h, idx) => {
                const prop = properties.find((p) => p.id === h.propertyId);
                const sec = prop?.sections?.find((x) => x.id === h.sectionId);
                const left = Math.max(0, Math.floor((h.expiresAt - nowTimestamp) / 1000));
                const mm = String(Math.floor(left / 60)).padStart(2, '0');
                const ss = String(left % 60).padStart(2, '0');
                const lastNight = new Date(`${h.dates[h.dates.length - 1]}T00:00:00Z`);
                lastNight.setUTCDate(lastNight.getUTCDate() + 1);
                return (
                  <div key={`inline-mw-${idx}`} className="kt-bk">
                    <div className="kt-bk-h">
                      <span className="kt-row-t">
                        <span className="kt-row-n">{h.name}</span>
                        <span className="kt-row-s">
                          <bdi dir="ltr">{h.phone}</bdi>
                        </span>
                      </span>
                      <Tag tone="sand">
                        {h.booking ? 'بانتظار العربون' : <bdi dir="ltr">{mm}:{ss}</bdi>}
                      </Tag>
                    </div>
                    <Infos cols={2}>
                      <Info label="العقار" value={sec ? `${prop?.name} (${sec.name})` : prop?.name || '—'} />
                      <Info ltr label="العربون المطلوب" value={`${fmtN(h.amount)} ر.س`} />
                      <Info ltr label="الدخول" value={h.dates[0]} />
                      <Info ltr label="الخروج" value={lastNight.toISOString().split('T')[0]} />
                    </Infos>
                    <Act
                      small
                      tone="ink"
                      label="فتح لتأكيد الحجز"
                      onClick={() => {
                        openDepositHoldInCalendar({
                          propertyId: h.propertyId,
                          sectionId: h.sectionId,
                          dates: h.dates,
                          customerName: h.name,
                          customerPhone: h.phone,
                          depositAmount: h.amount,
                          commissionRatePercent: h.commissionRatePercent,
                          bookingType: h.bookingType,
                        });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {effectiveMyBookingsView === 'confirmed' && myConfirmedBookings.length > 0 && (
            <div className="kt-grid2 pt-1">
              {myConfirmedBookings.map((bk, idx) => (
                <div key={`inline-mc-${bk.id || idx}`} className="kt-bk">
                  <div className="kt-bk-h">
                    <span className="kt-row-t">
                      <span className="kt-row-n">{bk.customerName}</span>
                      <span className="kt-row-s">
                        <bdi dir="ltr">{bk.customerPhone}</bdi>
                      </span>
                    </span>
                    <Tag tone="jade">مؤكد</Tag>
                  </div>
                  <Infos cols={2}>
                    <Info label="العقار" value={bk.sectionName ? `${bk.propertyName} (${bk.sectionName})` : bk.propertyName} />
                    <Info ltr label="الإجمالي / العربون" value={`${fmtN(bk.totalPrice)} / ${fmtN(bk.depositPaid)}`} />
                    <Info ltr label="الدخول" value={bk.checkInDate} />
                    <Info ltr label="الخروج" value={bk.checkOutDate} />
                  </Infos>
                  <BkServiceTags bk={bk} />
                  <Acts cols={2}>
                    <Act
                      small
                      tone="ink"
                      icon={FileText}
                      label="العقد"
                      onClick={() => setPrintableContractBooking(bk)}
                    />
                    <Act
                      small
                      tone="soft"
                      icon={Eye}
                      label="التفاصيل"
                      onClick={() => {
                        setDetailsTitle('تفاصيل الحجز الكاملة');
                        setSelectedBookingForDetails(bk);
                      }}
                    />
                  </Acts>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {isRestrictedMarketer && myBookingsOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
          onClick={() => setMyBookingsOpen(false)}
        >
          <div
            className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#f7f3ee] p-4 space-y-3.5 shadow-2xl"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <Head title="متابعة حجوزاتي" icon={Calendar} tone="jade" count={myConfirmedBookings.length + myWaitingHolds.length} />
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setMyBookingsOpen(false)}
                className="shrink-0 w-9 h-9 rounded-full bg-white border border-black/10 text-lg font-bold"
              >
                ×
              </button>
            </div>
          <Seg
            compact
            label="نوع الحجوزات"
            value={myBookingsView}
            onChange={setMyBookingsView}
            items={[
              { id: 'confirmed' as const, label: 'مؤكدة', badge: myConfirmedBookings.length },
              { id: 'waiting' as const, label: 'بانتظار العربون', badge: myWaitingHolds.length },
            ]}
          />

          {myBookingsView === 'confirmed' ? (
            myConfirmedBookings.length === 0 ? (
              <EmptyBox icon={Calendar} text="لا توجد حجوزات مؤكدة قادمة" />
            ) : (
              <div className="kt-grid2">
                {myConfirmedBookings.map((bk, idx) => (
                  <div key={`mc-${bk.id || idx}`} className="kt-bk">
                    <div className="kt-bk-h">
                      <span className="kt-row-t">
                        <span className="kt-row-n">{bk.customerName}</span>
                        <span className="kt-row-s">
                          <bdi dir="ltr">{bk.customerPhone}</bdi>
                        </span>
                      </span>
                      <Act small tone="ink" icon={Eye} label="العقد" onClick={() => { setMyBookingsOpen(false); setPrintableContractBooking(bk); }} />
                    </div>
                    <Infos cols={2}>
                      <Info label="العقار" value={bk.sectionName ? `${bk.propertyName} (${bk.sectionName})` : bk.propertyName} />
                      <Info ltr label="الإجمالي / العربون" value={`${fmtN(bk.totalPrice)} / ${fmtN(bk.depositPaid)}`} />
                      <Info ltr label="الدخول" value={bk.checkInDate} />
                      <Info ltr label="الخروج" value={bk.checkOutDate} />
                    </Infos>
                    <BkServiceTags bk={bk} />
                  </div>
                ))}
              </div>
            )
          ) : myWaitingHolds.length === 0 ? (
            <EmptyBox icon={Clock} text="لا توجد طلبات عربون معلّقة" />
          ) : (
            <div className="kt-grid2">
              {myWaitingHolds.map((h, idx) => {
                const prop = properties.find((p) => p.id === h.propertyId);
                const sec = prop?.sections?.find((x) => x.id === h.sectionId);
                const left = Math.max(0, Math.floor((h.expiresAt - nowTimestamp) / 1000));
                const mm = String(Math.floor(left / 60)).padStart(2, '0');
                const ss = String(left % 60).padStart(2, '0');
                const lastNight = new Date(`${h.dates[h.dates.length - 1]}T00:00:00Z`);
                lastNight.setUTCDate(lastNight.getUTCDate() + 1);
                return (
                  <div key={`mw-${idx}`} className="kt-bk">
                    <div className="kt-bk-h">
                      <span className="kt-row-t">
                        <span className="kt-row-n">{h.name}</span>
                        <span className="kt-row-s">
                          <bdi dir="ltr">{h.phone}</bdi>
                        </span>
                      </span>
                      <Tag tone="amy">
                        <bdi dir="ltr">{mm}:{ss}</bdi>
                      </Tag>
                    </div>
                    <Infos cols={2}>
                      <Info label="العقار" value={sec ? `${prop?.name} (${sec.name})` : prop?.name || '—'} />
                      <Info ltr label="العربون المطلوب" value={`${fmtN(h.amount)} ر.س`} />
                      <Info ltr label="الدخول" value={h.dates[0]} />
                      <Info ltr label="الخروج" value={lastNight.toISOString().split('T')[0]} />
                    </Infos>
                    <Act
                      small
                      tone="soft"
                      label="فتح في التقويم لتأكيد الحجز"
                      onClick={() => {
                        setMyBookingsOpen(false);
                        openDepositHoldInCalendar({
                          propertyId: h.propertyId,
                          sectionId: h.sectionId,
                          dates: h.dates,
                          customerName: h.name,
                          customerPhone: h.phone,
                          depositAmount: h.amount,
                          commissionRatePercent: h.commissionRatePercent,
                          bookingType: h.bookingType,
                        });
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
            <p className="text-[11px] text-slate-500 text-center">
              الحجوزات المنتهية تجدها في صفحة «الأمور المالية».
            </p>
          </div>
        </div>
      )}

      {/* ═══ كل الحجوزات النشطة ═══ */}
      {(!isGuard || canViewBookings || hasAllBookingsAccess) && activeFilter === 'all' && (
        <section className="lux-card p-4 space-y-3.5">
          <Head title="الحجوزات النشطة" icon={Users} count={searchFilteredActive.length} />

          {searchFilteredActive.length === 0 ? (
            <EmptyBox icon={Users} text="لا توجد حجوزات نشطة" />
          ) : (
            <div className="kt-grid2">
              {searchFilteredActive.map((bk, idx) => (
                <div key={`${bk.id || 'act'}-${idx}`} className="kt-bk">
                  <div className="kt-bk-h">
                    <span className="kt-row-t">
                      <span className="kt-row-n">{bk.customerName}</span>
                      <span className="kt-row-s">
                        <bdi dir="ltr">{bk.customerPhone}</bdi>
                      </span>
                    </span>
                    <LinkBtn
                      href={getWhatsAppDirectUrl(bk.customerPhone, bk.customerName, bk.propertyName, 'arrival', bk.propertyId)}
                      label="واتساب العميل"
                      icon={MessageCircle}
                      jade
                      external
                    />
                    <Act
                      small
                      tone="ink"
                      icon={Eye}
                      label="عرض"
                      onClick={() => {
                        setDetailsTitle('تفاصيل الحجز الكاملة');
                        setSelectedBookingForDetails(bk);
                      }}
                    />
                  </div>
                  <Infos cols={2}>
                    <Info label="العقار" value={bk.propertyName} />
                    <Info ltr label="الإجمالي / العربون" value={`${fmtN(bk.totalPrice)} / ${fmtN(bk.depositPaid)}`} />
                    <Info ltr label="الدخول" value={bk.checkInDate} />
                    <Info ltr label="الخروج" value={bk.checkOutDate} />
                  </Infos>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ═══ تتبع الحجز ومسار المراحل الخمس ═══ */}
      {(activeFilter === 'tracking' || activeFilter === 'all') && (
        <section className="lux-card p-4 space-y-3.5">
          <Head title="باقي الحجوزات" icon={Settings} tone="jade" count={otherTracking.length} />

          <Seg
            compact
            label="تصفية التتبع"
            value={trackingSubFilter}
            onChange={setTrackingSubFilter}
            items={[
              {
                id: 'all' as const,
                label: 'الكل',
                badge: roleFilteredBookings.filter((b) => b.status !== 'cancelled').length,
              },
              {
                id: 'todayDepartures' as const,
                label: 'يخرج اليوم',
                badge: roleFilteredBookings.filter((b) => b.status !== 'cancelled' && b.checkOutDate === todayStr).length,
              },
            ]}
          />

          {otherTracking.length === 0 ? (
            <EmptyBox icon={Calendar} text="لا توجد حجوزات مطابقة" />
          ) : (
            <div className="space-y-3">
              {otherTracking.map((bk, idx) => renderCompactCard(bk, bk.id ? `trk-${bk.id}` : `trk-${idx}`))}
            </div>
          )}
        </section>
      )}

      {/* ═══ المتاح اليوم ═══ */}
      {(!isGuard || canViewBookings || hasAllBookingsAccess) && (
        <section className="lux-card p-4 space-y-3.5">
          <Head
            title="المتاح اليوم"
            icon={Calendar}
            tone="jade"
            count={availableTodayProperties.length}
            action={
              <Act
                small
                tone="soft"
                label={showAvailableProps ? 'إخفاء' : 'عرض'}
                onClick={() => setShowAvailableProps(!showAvailableProps)}
              />
            }
          />

          {showAvailableProps &&
            (availableTodayProperties.length === 0 ? (
              <EmptyBox icon={Home} text="لا توجد استراحات متاحة اليوم" />
            ) : (
              <div className="space-y-2.5 animate-in fade-in duration-150">
                {availableTodayProperties.map((prop) => (
                  <div key={prop.id} className="kt-bk">
                    <div className="kt-bk-h">
                      <Tile icon={Home} tone="jade" size={40} />
                      <span className="kt-row-t">
                        <span className="kt-row-n">{prop.name}</span>
                        <span className="kt-row-s">{prop.location}</span>
                      </span>
                    </div>
                    <div className="kt-g2">
                      <Info label="سعر الليلة" value={`${fmtN(prop.basePriceWeekday)} ر.س`} />
                      <Act
                        tone="ink"
                        label="حجز الآن"
                        onClick={() => {
                          setSelectedPropertyId(prop.id);
                          setActiveTab('calendar');
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ))}
        </section>
      )}

      {/* ═══════════ النوافذ المنبثقة — نمط موحّد (ترويسة داكنة + أزرار متساوية) ═══════════ */}

      {/* تأكيد إجراء الحارس */}
      {guardConfirm && (
        <Sheet
          title="تأكيد الإرسال"
          icon={AlertTriangle}
          tone={
            guardConfirm.kind === 'arrive'
              ? 'saph'
              : guardConfirm.kind === 'insrecv' || guardConfirm.kind === 'remrecv'
              ? 'sand'
              : guardConfirm.kind === 'exit'
              ? 'garn'
              : 'jade'
          }
          onClose={() => setGuardConfirm(null)}
          footer={
            <Acts cols={2}>
              <Act
                tone="jade"
                icon={CheckCircle2}
                label={
                  guardConfirm.kind === 'arrive'
                    ? 'تأكيد الحضور'
                    : guardConfirm.kind === 'remrecv'
                    ? 'استلام المتبقي'
                    : guardConfirm.kind === 'insrecv'
                    ? 'استلام التأمين'
                    : guardConfirm.kind === 'exit'
                    ? 'تأكيد الخروج'
                    : 'تأكيد الإرسال'
                }
                onClick={() => {
                  performGuardAction(guardConfirm.kind, guardConfirm.booking);
                  setGuardConfirm(null);
                }}
              />
              <Act tone="line" icon={X} label="إلغاء" onClick={() => setGuardConfirm(null)} />
            </Acts>
          }
        >
          <BkHead bk={guardConfirm.booking} />
          <Infos cols={2}>
            <Info
              label="الجوال"
              ltr
              wide={!(guardConfirm.kind === 'insrecv' || guardConfirm.kind === 'insret' || guardConfirm.kind === 'remrecv')}
              value={guardConfirm.booking.customerPhone}
            />
            {guardConfirm.kind === 'remrecv' && (
              <Info hi label="المتبقي" value={`${fmtN(guardConfirm.booking.remainingAmount)} ر.س`} />
            )}
            {(guardConfirm.kind === 'insrecv' || guardConfirm.kind === 'insret') && (
              <Info hi label="التأمين" value={`${fmtN(guardConfirm.booking.insuranceAmount)} ر.س`} />
            )}
          </Infos>
        </Sheet>
      )}

      {/* تأكيد إلغاء/حذف الحجز (للإدارة) */}
      {bookingAdminAction && isAdmin && (
        <Sheet
          title={bookingAdminAction.mode === 'delete' ? 'حذف الحجز نهائياً' : 'إلغاء الحجز'}
          icon={bookingAdminAction.mode === 'delete' ? Trash2 : AlertTriangle}
          tone="garn"
          onClose={() => setBookingAdminAction(null)}
          footer={
            <Acts cols={2}>
              <Act
                tone="ink"
                className="kt-danger"
                icon={bookingAdminAction.mode === 'delete' ? Trash2 : AlertTriangle}
                label={bookingAdminAction.mode === 'delete' ? 'نعم، احذف نهائياً' : 'نعم، ألغِ الحجز'}
                onClick={() => {
                  const { mode, booking } = bookingAdminAction;
                  if (mode === 'delete') deleteBooking(booking.id);
                  else cancelBooking(booking.id);
                  setToastMessage(mode === 'delete' ? 'تم حذف الحجز' : 'تم إلغاء الحجز');
                  setBookingAdminAction(null);
                }}
              />
              <Act tone="line" icon={X} label="تراجع" onClick={() => setBookingAdminAction(null)} />
            </Acts>
          }
        >
          <BkHead bk={bookingAdminAction.booking} />
          <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.7 }}>
            {bookingAdminAction.mode === 'delete'
              ? 'سيُحذف الحجز نهائياً من التطبيق ولا يمكن التراجع عن ذلك، وتُحرَّر تواريخه في التقويم. للاحتفاظ بسجله استخدم «إلغاء الحجز» بدلاً من الحذف.'
              : 'سيتحول الحجز إلى «ملغي» ويبقى في السجل، وتُحرَّر تواريخه في التقويم.'}
          </p>
        </Sheet>
      )}

      {/* تفاصيل الحجز */}
      {selectedBookingForDetails &&
        (() => {
          const b = selectedBookingForDetails;
          const rcpts = getBookingReceiptsList(b);
          const rcptsGone = Boolean(b.receiptsDeletedAfterCommissionPaid || b.commissionStatus === 'paid');
          const owes = b.remainingAmount > 0;
          return (
            <Sheet
              title={detailsTitle.includes('التسوية') ? 'تفاصيل الحجز والتسوية' : 'تفاصيل الحجز'}
              icon={Eye}
              tone="amy"
              onClose={() => setSelectedBookingForDetails(null)}
              footer={
                <div style={{ display: 'grid', gap: 8 }}>
                {isAdmin && (
                  <Acts cols={2}>
                    <Act
                      stack
                      tone="ink"
                      className="kt-danger"
                      icon={AlertTriangle}
                      label="إلغاء الحجز"
                      disabled={b.status === 'cancelled'}
                      onClick={() => {
                        setSelectedBookingForDetails(null);
                        setBookingAdminAction({ mode: 'cancel', booking: b });
                      }}
                    />
                    <Act
                      stack
                      tone="ink"
                      className="kt-danger"
                      icon={Trash2}
                      label="حذف الحجز"
                      onClick={() => {
                        setSelectedBookingForDetails(null);
                        setBookingAdminAction({ mode: 'delete', booking: b });
                      }}
                    />
                  </Acts>
                )}
                <Acts cols={isGuard ? 2 : 3}>
                  {!isGuard && (
                    <Act
                      stack
                      tone="ink"
                      icon={FileText}
                      label="العقد PDF"
                      onClick={() => {
                        setSelectedBookingForDetails(null);
                        setPrintableContractBooking(b);
                      }}
                    />
                  )}
                  <Act
                    stack
                    tone={owes ? 'jade' : 'jadeS'}
                    icon={MessageCircle}
                    label={owes ? 'تذكير الدفع' : 'مدفوع ✓'}
                    disabled={!owes}
                    onClick={() => {
                      openPaymentReminderModal(b);
                      setSelectedBookingForDetails(null);
                    }}
                  />
                  <Act stack tone="line" icon={X} label="إغلاق" onClick={() => setSelectedBookingForDetails(null)} />
                </Acts>
                </div>
              }
            >
              <BkHead bk={b} />
              <Infos cols={2}>
                <Info label="الجوال" ltr value={b.customerPhone} />
                <Info label="المدة" value={nightsText(b.nightsCount)} />
                <Info label="الدخول" ltr value={b.checkInDate} />
                <Info label="الخروج" ltr value={b.checkOutDate} />
                <Info label="الإجمالي" value={`${fmtN(b.totalPrice)} ر.س`} />
                <Info label="العربون" value={`${fmtN(b.depositPaid)} ر.س`} />
                <Info hi={!owes} label="المتبقي" value={owes ? `${fmtN(b.remainingAmount)} ر.س` : 'مسدد ✓'} />
                <Info
                  hi={Boolean(b.insuranceReturned)}
                  label={b.insuranceReturned ? 'التأمين (مسلَّم)' : 'التأمين (معلق)'}
                  value={`${fmtN(b.insuranceAmount)} ر.س`}
                />
                <Info label="المسوق" value={b.marketerName || 'حجز مباشر'} />
                <Info label="العمولة" value={b.marketerName ? `${fmtN(b.marketerCommission)} ر.س` : '—'} />
              </Infos>

              <div className="kt-sub">
                <Head
                  title="الإيصالات البنكية"
                  icon={Receipt}
                  tone="amy"
                  count={rcpts.length}
                  action={
                    <Act small tone="soft" icon={Eye} label="استعراض" onClick={() => setReceiptsModalBooking(b)} />
                  }
                />
                {rcptsGone ? (
                  <div className="kt-ok">
                    <span className="text-[13.5px] font-bold" style={{ color: '#0e5a49' }}>
                      ✓ حُذفت الإيصالات تلقائياً بعد تحويل العمولة
                    </span>
                  </div>
                ) : rcpts.length === 0 ? (
                  <p className="kt-note">لا توجد إيصالات بنكية مرفقة لهذا الحجز</p>
                ) : (
                  rcpts.map((item) => (
                    <Row
                      key={item.id}
                      icon={Receipt}
                      tone="amy"
                      title={item.label}
                      sub={item.fileName}
                      end={
                        <span className="flex gap-1.5">
                          <IconBtn icon={Eye} label="استعراض" onClick={() => setReceiptsModalBooking(b)} />
                          <IconBtn
                            icon={Download}
                            label="تحميل"
                            onClick={() =>
                              downloadReceiptFile(item.dataUrl, `${b.bookingNumber}-${item.label}-${item.fileName}`)
                            }
                          />
                        </span>
                      }
                    />
                  ))
                )}
              </div>
            </Sheet>
          );
        })()}

      {printableContractBooking && !isGuard && (
        <PrintableContractModal
          booking={printableContractBooking}
          property={properties.find((p) => p.id === printableContractBooking.propertyId)}
          onClose={() => setPrintableContractBooking(null)}
        />
      )}

      {/* عارض الإيصالات + مركز الإيصالات البنكية */}
      <BookingReceiptsModal
        booking={receiptsModalBooking || viewReceiptBooking}
        onClose={() => {
          setReceiptsModalBooking(null);
          setViewReceiptBooking(null);
        }}
      />
      <BankReceiptsHubModal isOpen={receiptsHubOpen} onClose={() => setReceiptsHubOpen(false)} />

      {upcomingDashModalOpen && (
        <Sheet
          title="حجوزاتي القادمة المؤكدة"
          icon={CalendarDays}
          tone="jade"
          onClose={() => setUpcomingDashModalOpen(false)}
        >
          {upcomingBookingsDashboard.length === 0 ? (
            <div className="kt-bk items-center text-center py-6">
              <CalendarDays className="w-7 h-7 text-emerald-600" aria-hidden="true" />
              <p className="kt-row-n" style={{ whiteSpace: 'normal' }}>
                لا توجد حجوزات قادمة مؤكدة حالياً (الحجوزات المنتهية تظهر في الأمور المالية والمحفظة أدناه)
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingBookingsDashboard.map((b) => (
                <div key={b.id} className="kt-bk">
                  <div className="kt-bk-h">
                    <Tag tone="amy" mono>{b.bookingNumber}</Tag>
                    <span className="kt-row-n">{b.customerName}</span>
                    <Tag tone="jade">مؤكد قادم</Tag>
                  </div>
                  <Infos cols={2}>
                    <Info label="العقار" value={b.propertyName} />
                    <Info ltr label="التاريخ" value={`${b.checkInDate} إلى ${b.checkOutDate}`} />
                    <Info label="الإجمالي" value={`${Number(b.totalPrice || 0).toLocaleString()} ر.س`} />
                    <Info label="العربون" value={`${Number(b.depositPaid || 0).toLocaleString()} ر.س`} />
                  </Infos>
                  <Acts cols={isGuard ? 1 : 2}>
                    <Act tone="ink" icon={FileText} label="التفاصيل" onClick={() => { setUpcomingDashModalOpen(false); setSelectedBookingForDetails(b); }} />
                    {!isGuard && <Act tone="soft" icon={Eye} label="العقد" onClick={() => { setUpcomingDashModalOpen(false); setPrintableContractBooking(b); }} />}
                  </Acts>
                </div>
              ))}
            </div>
          )}
        </Sheet>
      )}

      {waitingDashModalOpen && (
        <Sheet
          title="الحجوزات بانتظار دفع العربون"
          icon={Clock}
          tone="sand"
          onClose={() => setWaitingDashModalOpen(false)}
        >
          {totalWaitingDashboard === 0 ? (
            <div className="kt-bk items-center text-center py-6">
              <Clock className="w-7 h-7 text-amber-600" aria-hidden="true" />
              <p className="kt-row-n" style={{ whiteSpace: 'normal' }}>
                لا توجد طلبات عربون معلّقة حالياً
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {waitingDepositHoldsDashboard.map((h, idx) => {
                const prop = properties.find((p) => p.id === h.propertyId);
                const left = Math.max(0, Math.floor((h.expiresAt - nowTimestamp) / 1000));
                const mm = String(Math.floor(left / 60)).padStart(2, '0');
                const ss = String(left % 60).padStart(2, '0');
                const goToHold = () => {
                  setWaitingDashModalOpen(false);
                  openDepositHoldInCalendar({
                    propertyId: h.propertyId,
                    sectionId: h.sectionId,
                    dates: h.dates,
                    customerName: h.name,
                    customerPhone: h.phone,
                    depositAmount: h.amount,
                  });
                };
                return (
                  <div key={`w-hold-${idx}`} className="kt-bk">
                    <div className="kt-bk-h">
                      <button
                        type="button"
                        onClick={goToHold}
                        title="الانتقال إلى اليوم والعقار المحدد في التقويم"
                        className="kt-row-t text-right rounded-xl border border-amber-300/90 bg-amber-50/90 hover:bg-amber-100 active:scale-[0.98] px-3 py-1.5 transition cursor-pointer shadow-xs"
                      >
                        <span className="kt-row-n text-amber-950 flex items-center gap-1.5">
                          <span>{h.name}</span>
                          <ChevronLeft className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        </span>
                        {h.phone && (
                          <span className="kt-row-s text-amber-900/80"><bdi dir="ltr">{h.phone}</bdi></span>
                        )}
                      </button>
                      <Tag tone="sand">
                        <bdi dir="ltr">مهلة {mm}:{ss}</bdi>
                      </Tag>
                    </div>
                    <Infos cols={2}>
                      <Info label="العقار" value={prop?.name || h.propertyId} />
                      <Info ltr label="العربون المطلوب" value={`${Number(h.amount || 0).toLocaleString()} ر.س`} />
                      <Info ltr label="التاريخ" value={h.dates.join(', ')} />
                    </Infos>
                    <Act
                      small
                      tone="ink"
                      label="فتح في التقويم لتأكيد الحجز"
                      onClick={goToHold}
                    />
                  </div>
                );
              })}
              {waitingDepositBookingsDashboard.map((b) => {
                const nightsDates: string[] = [];
                const cur = new Date(`${b.checkInDate}T00:00:00Z`);
                const end = new Date(`${b.checkOutDate}T00:00:00Z`);
                while (cur < end && nightsDates.length < 31) {
                  nightsDates.push(cur.toISOString().split('T')[0]);
                  cur.setUTCDate(cur.getUTCDate() + 1);
                }
                if (nightsDates.length === 0 && b.checkInDate) nightsDates.push(b.checkInDate);
                const goToBookingHold = () => {
                  setWaitingDashModalOpen(false);
                  openDepositHoldInCalendar({
                    propertyId: b.propertyId,
                    sectionId: b.sectionId,
                    dates: nightsDates,
                    customerName: b.customerName,
                    customerPhone: b.customerPhone,
                    depositAmount: Number(b.depositPaid || 0),
                    commissionRatePercent: b.commissionRatePercent,
                    bookingType: b.bookingType,
                  });
                };
                return (
                  <div key={`w-bk-${b.id}`} className="kt-bk">
                    <div className="kt-bk-h">
                      <Tag tone="amy" mono>{b.bookingNumber}</Tag>
                      <button
                        type="button"
                        onClick={goToBookingHold}
                        title="الانتقال إلى اليوم والعقار المحدد في التقويم"
                        className="kt-row-t text-right rounded-xl border border-amber-300/90 bg-amber-50/90 hover:bg-amber-100 active:scale-[0.98] px-3 py-1.5 transition cursor-pointer shadow-xs"
                      >
                        <span className="kt-row-n text-amber-950 flex items-center gap-1.5">
                          <span>{b.customerName}</span>
                          <ChevronLeft className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        </span>
                        {b.customerPhone && (
                          <span className="kt-row-s text-amber-900/80"><bdi dir="ltr">{b.customerPhone}</bdi></span>
                        )}
                      </button>
                      <Tag tone="sand">بانتظار العربون</Tag>
                    </div>
                    <Infos cols={2}>
                      <Info label="العقار" value={b.propertyName} />
                      <Info ltr label="التاريخ" value={`${b.checkInDate} إلى ${b.checkOutDate}`} />
                      <Info ltr label="المبلغ" value={`${Number(b.totalPrice || 0).toLocaleString()} ر.س`} />
                    </Infos>
                    <Act
                      small
                      tone="ink"
                      label="فتح في التقويم"
                      onClick={goToBookingHold}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </Sheet>
      )}

      {/* معاينة الحارس عند الخروج: إعادة التأمين كاملاً أو خصم أضرار */}
      {guardInspectionBooking && (
        <Sheet
          title="معاينة الخروج"
          icon={ShieldCheck}
          tone="garn"
          onClose={() => setGuardInspectionBooking(null)}
          footer={
            <Acts cols={2}>
              <Act
                tone={guardInspectionResult === 'deduction' ? 'garnet' : 'jade'}
                icon={CheckCircle2}
                label={guardInspectionResult === 'deduction' ? 'تأكيد الخصم' : 'تأكيد الخروج'}
                onClick={submitGuardDepartureInspection}
              />
              <Act tone="line" icon={X} label="إلغاء" onClick={() => setGuardInspectionBooking(null)} />
            </Acts>
          }
        >
          <BkHead bk={guardInspectionBooking} />
          <Infos cols={2}>
            <Info label="المسوق" value={guardInspectionBooking.marketerName || 'حجز مباشر'} />
            <Info hi label="التأمين المودع" value={`${fmtN(guardInspectionBooking.insuranceAmount)} ر.س`} />
          </Infos>

          <Seg
            label="نتيجة المعاينة"
            value={guardInspectionResult}
            onChange={(v) => {
              setGuardInspectionResult(v);
              setGuardInspectionError(null);
            }}
            items={[
              { id: 'full_refund' as const, label: 'إعادة كاملة', icon: ShieldCheck },
              { id: 'deduction' as const, label: 'خصم أضرار', icon: AlertTriangle },
            ]}
          />

          <FilePick
            name={guardReceiptFile?.name}
            placeholder="رفع إيصال التأمين المسترد"
            onPick={handleGuardReceiptChange}
            onClear={() => setGuardReceiptFile(null)}
            error={guardReceiptError}
          />
          <p className="kt-note">الإيصال اختياري للكاش، ومطلوب للتحويل البنكي.</p>

          {guardInspectionResult === 'deduction' && (
            <div className="kt-warn p-3.5 flex flex-col gap-3">
              <Field label="المبلغ المخصوم (ر.س) *" hint={`الحد ${fmtN(guardInspectionBooking.insuranceAmount)}`}>
                <input
                  type="number"
                  min={1}
                  max={guardInspectionBooking.insuranceAmount}
                  className="kt-input kt-num"
                  value={guardDeductionAmount || ''}
                  onChange={(e) => setGuardDeductionAmount(Number(e.target.value))}
                  placeholder="0"
                />
              </Field>
              <p className="kt-note">
                المسترد للعميل:{' '}
                {fmtN(Math.max(0, guardInspectionBooking.insuranceAmount - (guardDeductionAmount || 0)))} ر.س
              </p>
              <Field label="وصف الأضرار *">
                <textarea
                  rows={3}
                  className="kt-input kt-ta"
                  value={guardDamageDesc}
                  onChange={(e) => setGuardDamageDesc(e.target.value)}
                  placeholder="مثال: كسر طاولة، اتساخ شديد في المسبح"
                />
              </Field>
              <label className="kt-file">
                <Camera size={20} strokeWidth={1.8} aria-hidden="true" />
                <span>إرفاق صور الأضرار</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleDamagePhotoUpload(e.target.files)}
                />
              </label>
              {guardDamagePhotos.length > 0 && (
                <div className="kt-photos">
                  {guardDamagePhotos.map((photo, idx) => (
                    <div key={idx} className="kt-photo">
                      <img src={photo.dataUrl} alt={photo.name} />
                      <button
                        type="button"
                        className="kt-photo-x"
                        aria-label="حذف الصورة"
                        onClick={() => removeDamagePhoto(idx)}
                      >
                        <Trash2 size={18} strokeWidth={1.8} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {guardInspectionError && (
            <p className="kt-err" role="alert">
              {guardInspectionError}
            </p>
          )}
        </Sheet>
      )}

      {/* 1) تذكير الحجز والترحيب بالعميل */}
      {welcomeReminderBooking && (
        <Sheet
          wide
          title="تذكير الحجز"
          icon={MessageCircle}
          tone="amy"
          onClose={() => setWelcomeReminderBooking(null)}
          footer={
            <Acts cols={3}>
              <Act
                stack
                tone="jade"
                icon={MessageCircle}
                label="إرسال واتساب"
                onClick={() => {
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(welcomeReminderBooking.customerPhone, welcomeReminderCustomText)
                  );
                  showToast('تم فتح واتساب لإرسال رسالة الترحيب للعميل بنجاح ✓');
                  setWelcomeReminderBooking(null);
                }}
              />
              <Act
                stack
                tone="soft"
                icon={copiedWelcome ? Check : Copy}
                label={copiedWelcome ? 'تم النسخ ✓' : 'نسخ النص'}
                onClick={() => {
                  copyTextToClipboard(welcomeReminderCustomText, () => {
                    setCopiedWelcome(true);
                    setTimeout(() => setCopiedWelcome(false), 2500);
                  });
                }}
              />
              <Act stack tone="line" icon={X} label="إلغاء" onClick={() => setWelcomeReminderBooking(null)} />
            </Acts>
          }
        >
          <Infos cols={2}>
            <Info label="العميل" value={welcomeReminderBooking.customerName} />
            <Info label="العقار" value={welcomeReminderBooking.propertyName} />
            <Info label="المتبقي" value={`${fmtN(welcomeReminderBooking.remainingAmount)} ر.س`} />
            <Info label="التأمين" value={`${fmtN(welcomeReminderBooking.insuranceAmount)} ر.س`} />
          </Infos>
          <Field label="نص رسالة الترحيب والتذكير">
            <textarea
              rows={8}
              className="kt-input kt-ta"
              value={welcomeReminderCustomText}
              onChange={(e) => setWelcomeReminderCustomText(e.target.value)}
            />
          </Field>
        </Sheet>
      )}

      {/* تذكير الدفع: رسالة المسوق إلى العميل لإكمال المتبقي */}
      {paymentReminderBooking && (
        <Sheet
          wide
          title="تذكير الدفع"
          icon={Bell}
          tone="sand"
          onClose={() => setPaymentReminderBooking(null)}
          headerAction={
            isAdmin ? (
              <button
                type="button"
                onClick={() => setShowPaymentTemplateEditor((prev) => !prev)}
                className={`h-[38px] px-3.5 rounded-[12px] flex items-center gap-1.5 font-bold text-xs transition-all shadow-xs cursor-pointer shrink-0 ${
                  showPaymentTemplateEditor
                    ? 'bg-amber-400 text-stone-900 border border-amber-300'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 hover:text-white'
                }`}
                title="تعديل وتخصيص قالب رسالة تذكير الدفع وإكمال المتبقي والتأمين (خاص بالإدارة)"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>قالب تذكير الدفع</span>
              </button>
            ) : null
          }
          footer={
            <Acts cols={3}>
              <Act
                stack
                tone="jade"
                icon={MessageCircle}
                label="إرسال واتساب"
                disabled={!paymentReminderText.trim()}
                onClick={() => {
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(paymentReminderBooking.customerPhone, paymentReminderText)
                  );
                  showToast('تم فتح واتساب لإرسال تذكير الدفع للعميل ✓');
                  setPaymentReminderBooking(null);
                }}
              />
              <Act
                stack
                tone="soft"
                icon={copiedPaymentReminder ? Check : Copy}
                label={copiedPaymentReminder ? 'تم النسخ ✓' : 'نسخ النص'}
                onClick={() => {
                  copyTextToClipboard(paymentReminderText, () => {
                    setCopiedPaymentReminder(true);
                    setTimeout(() => setCopiedPaymentReminder(false), 2500);
                  });
                }}
              />
              <Act stack tone="line" icon={X} label="إلغاء" onClick={() => setPaymentReminderBooking(null)} />
            </Acts>
          }
        >
          {/* محرر القالب للإدارة فقط عند الضغط على زر الترويسة */}
          {showPaymentTemplateEditor && isAdmin && (
            <div className="p-3.5 bg-gradient-to-b from-amber-50 to-orange-50/40 border border-amber-300/80 rounded-2xl shadow-xs space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-800 flex items-center justify-center">
                    <Edit3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-amber-950">قالب تذكير الدفع وإكمال المتبقي والتأمين</h5>
                    <p className="text-[10.5px] text-amber-700">تعديل الصيغة المعتمدة لرسائل الدفع (خاص بالإدارة فقط)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentTemplateEditor(false)}
                  className="text-xs text-amber-800 hover:text-amber-950 font-bold px-2 py-1 rounded-md hover:bg-amber-200/50 transition-colors"
                >
                  إغلاق المحرر ✕
                </button>
              </div>

              <div>
                <span className="text-[11px] font-bold text-stone-700 block mb-1.5">
                  المتغيرات المتاحة (انقر لإدراج المتغير في القالب):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_TEMPLATE_TAGS.map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => {
                        setTempPaymentTemplate((prev) => prev + ' ' + t.tag);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-amber-100/60 text-stone-700 border border-amber-200 rounded-lg transition-colors shadow-2xs"
                      title={`إدراج ${t.label}`}
                    >
                      {t.tag}
                    </button>
                  ))}
                </div>
              </div>

              <Field label="نص القالب المعتمد">
                <textarea
                  rows={6}
                  className="kt-input kt-ta text-xs leading-relaxed font-mono"
                  value={tempPaymentTemplate}
                  onChange={(e) => setTempPaymentTemplate(e.target.value)}
                  placeholder="اكتب قالب تذكير الدفع هنا..."
                />
              </Field>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
                <button
                  type="button"
                  onClick={() => {
                    const def = INITIAL_TEMPLATES.paymentCompletion;
                    setTempPaymentTemplate(def);
                    showToast('تمت استعادة القالب الافتراضي');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg transition-colors hover:bg-stone-50"
                >
                  استعادة الافتراضي
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMessageTemplates({ paymentCompletion: tempPaymentTemplate });
                    const newMsg = buildPaymentReminderMessage(paymentReminderBooking, tempPaymentTemplate);
                    setPaymentReminderText(newMsg);
                    showToast('تم حفظ قالب تذكير الدفع وتحديث الرسالة للحجز الحالي ✓');
                    setShowPaymentTemplateEditor(false);
                  }}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>حفظ القالب وتطبيقه ✓</span>
                </button>
              </div>
            </div>
          )}

          <Infos cols={2}>
            <Info label="العميل" value={paymentReminderBooking.customerName} />
            <Info label="العقار" value={paymentReminderBooking.propertyName} />
            <Info hi label="المتبقي" value={`${fmtN(paymentReminderBooking.remainingAmount)} ر.س`} />
            <Info label="جوال العميل" value={paymentReminderBooking.customerPhone} />
          </Infos>
          <Field label="نص رسالة تذكير الدفع (من المسوق إلى العميل)">
            <textarea
              rows={9}
              className="kt-input kt-ta"
              value={paymentReminderText}
              onChange={(e) => setPaymentReminderText(e.target.value)}
            />
          </Field>
        </Sheet>
      )}

      {/* تذكير بالخروج: رسالة من المسوقة إلى النزيل */}
      {reminderModalBooking && (
        <Sheet
          wide
          title="تذكير بالخروج"
          icon={Clock}
          tone="sand"
          onClose={() => setReminderModalBooking(null)}
          headerAction={
            isAdmin ? (
              <button
                type="button"
                onClick={() => setShowCheckoutTemplateEditor((prev) => !prev)}
                className={`h-[38px] px-3.5 rounded-[12px] flex items-center gap-1.5 font-bold text-xs transition-all shadow-xs cursor-pointer shrink-0 ${
                  showCheckoutTemplateEditor
                    ? 'bg-amber-400 text-stone-900 border border-amber-300'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30 hover:text-white'
                }`}
                title="تعديل وتخصيص قالب رسالة تذكير الخروج (خاص بالإدارة)"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>قالب تذكير الخروج</span>
              </button>
            ) : null
          }
          footer={
            <Acts cols={3}>
              <Act
                stack
                tone="jade"
                icon={MessageCircle}
                label="إرسال واتساب"
                disabled={!customReminderMsg.trim()}
                onClick={() => {
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(reminderModalBooking.customerPhone, customReminderMsg)
                  );
                  sendCheckoutReminder(reminderModalBooking.id);
                  showToast('تم فتح واتساب وتأكيد إرسال تذكير الخروج للنزيل ✓');
                  setReminderModalBooking(null);
                }}
              />
              <Act
                stack
                tone="soft"
                icon={copiedCheckoutReminder ? Check : Copy}
                label={copiedCheckoutReminder ? 'تم النسخ ✓' : 'نسخ النص'}
                onClick={() => {
                  copyTextToClipboard(customReminderMsg, () => {
                    setCopiedCheckoutReminder(true);
                    setTimeout(() => setCopiedCheckoutReminder(false), 2500);
                  });
                }}
              />
              <Act stack tone="line" icon={X} label="إلغاء" onClick={() => setReminderModalBooking(null)} />
            </Acts>
          }
        >
          {showCheckoutTemplateEditor && isAdmin && (
            <div className="p-3.5 bg-gradient-to-b from-amber-50 to-orange-50/40 border border-amber-300/80 rounded-2xl shadow-xs space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-800 flex items-center justify-center">
                    <Edit3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-amber-950">قالب صيغة تذكير الخروج</h5>
                    <p className="text-[10.5px] text-amber-700">تعديل الصيغة المعتمدة لرسائل تذكير الخروج (خاص بالإدارة فقط)</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCheckoutTemplateEditor(false)}
                  className="text-xs text-amber-800 hover:text-amber-950 font-bold px-2 py-1 rounded-md hover:bg-amber-200/50 transition-colors"
                >
                  إغلاق المحرر ✕
                </button>
              </div>

              <div>
                <span className="text-[11px] font-bold text-stone-700 block mb-1.5">
                  المتغيرات المتاحة (انقر لإدراج المتغير في القالب):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CHECKOUT_TEMPLATE_TAGS.map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => {
                        setTempCheckoutTemplate((prev) => prev + ' ' + t.tag);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-amber-100/60 text-stone-700 border border-amber-200 rounded-lg transition-colors shadow-2xs"
                      title={`إدراج ${t.label}`}
                    >
                      {t.tag}
                    </button>
                  ))}
                </div>
              </div>

              <Field label="نص القالب المعتمد">
                <textarea
                  rows={6}
                  className="kt-input kt-ta text-xs leading-relaxed font-mono"
                  value={tempCheckoutTemplate}
                  onChange={(e) => setTempCheckoutTemplate(e.target.value)}
                  placeholder="اكتب قالب تذكير الخروج هنا..."
                />
              </Field>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/80">
                <button
                  type="button"
                  onClick={() => {
                    const def = INITIAL_TEMPLATES.checkoutReminder;
                    setTempCheckoutTemplate(def);
                    showToast('تمت استعادة القالب الافتراضي');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 bg-white border border-stone-200 rounded-lg transition-colors hover:bg-stone-50"
                >
                  استعادة الافتراضي
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMessageTemplates({ checkoutReminder: tempCheckoutTemplate });
                    const newMsg = buildCheckoutReminderMessage(reminderModalBooking, tempCheckoutTemplate);
                    setCustomReminderMsg(newMsg);
                    showToast('تم حفظ قالب تذكير الخروج وتحديث الرسالة للحجز الحالي ✓');
                    setShowCheckoutTemplateEditor(false);
                  }}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>حفظ القالب وتطبيقه ✓</span>
                </button>
              </div>
            </div>
          )}

          <Infos cols={2}>
            <Info label="العميل" value={reminderModalBooking.customerName} />
            <Info label="العقار" value={reminderModalBooking.propertyName} />
            <Info label="موعد الخروج" value={properties.find((p) => p.id === reminderModalBooking.propertyId)?.checkOutTimeText || '2:00 م'} />
            <Info label="مبلغ التأمين" value={`${fmtN(reminderModalBooking.insuranceAmount)} ر.س`} />
          </Infos>
          <Field label="نص رسالة تذكير الخروج (من المسوقة إلى العميل)">
            <textarea
              rows={8}
              className="kt-input kt-ta"
              value={customReminderMsg}
              onChange={(e) => setCustomReminderMsg(e.target.value)}
            />
          </Field>
        </Sheet>
      )}

      {/* نافذة قوالب لوحة التحكم المخصصة للإدارة فقط */}
      {dashTemplatesModalOpen && isAdmin && (
        <Sheet
          wide
          title="قوالب رسائل لوحة التحكم (خاص بالإدارة)"
          icon={FileText}
          tone="sand"
          onClose={() => setDashTemplatesModalOpen(false)}
          footer={
            <Acts cols={2}>
              <Act
                stack
                tone="jade"
                icon={Check}
                label="حفظ التعديلات واعتماد القوالب"
                onClick={() => {
                  updateMessageTemplates({
                    paymentCompletion: tempDashPaymentTpl,
                    checkoutReminder: tempDashCheckoutTpl,
                  });
                  showToast('تم حفظ قوالب لوحة التحكم بنجاح ✓');
                  setDashTemplatesModalOpen(false);
                }}
              />
              <Act stack tone="line" icon={X} label="إغلاق" onClick={() => setDashTemplatesModalOpen(false)} />
            </Acts>
          }
        >
          <Seg
            label="اختر القالب للتعديل"
            value={dashTemplateTab}
            onChange={(val) => setDashTemplateTab(val as 'payment' | 'checkout')}
            items={[
              { id: 'payment', label: 'قالب تذكير الدفع والمتبقي' },
              { id: 'checkout', label: 'قالب تذكير الخروج' },
            ]}
          />

          {dashTemplateTab === 'payment' ? (
            <div className="space-y-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <p className="text-xs text-amber-900 leading-relaxed font-medium">
                  يُستخدم هذا القالب كصيغة رسمية لإشعار العميل بسداد المبلغ المتبقي ومبلغ التأمين وتزويده ببيانات الحساب البنكي المعتمد.
                </p>
              </div>

              <div>
                <span className="text-[11px] font-bold text-stone-700 block mb-1.5">
                  المتغيرات المتاحة (انقر لإدراج المتغير في القالب):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_TEMPLATE_TAGS.map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => {
                        setTempDashPaymentTpl((prev) => prev + ' ' + t.tag);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-amber-100/60 text-stone-700 border border-amber-200 rounded-lg transition-colors shadow-2xs"
                      title={`إدراج ${t.label}`}
                    >
                      {t.tag}
                    </button>
                  ))}
                </div>
              </div>

              <Field label="نص قالب تذكير الدفع وإكمال المتبقي">
                <textarea
                  rows={8}
                  className="kt-input kt-ta text-xs font-mono leading-relaxed"
                  value={tempDashPaymentTpl}
                  onChange={(e) => setTempDashPaymentTpl(e.target.value)}
                />
              </Field>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setTempDashPaymentTpl(INITIAL_TEMPLATES.paymentCompletion);
                    showToast('تمت استعادة القالب الافتراضي لتذكير الدفع');
                  }}
                  className="text-xs text-stone-600 hover:text-stone-900 underline font-semibold"
                >
                  استعادة النص الافتراضي لهذا القالب
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <p className="text-xs text-amber-900 leading-relaxed font-medium">
                  يُستخدم هذا القالب لتذكير العميل بموعد تسجيل الخروج في يوم المغادرة وتنبيهه لعدم التأخر حفاظاً على مبلغ التأمين.
                </p>
              </div>

              <div>
                <span className="text-[11px] font-bold text-stone-700 block mb-1.5">
                  المتغيرات المتاحة (انقر لإدراج المتغير في القالب):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CHECKOUT_TEMPLATE_TAGS.map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => {
                        setTempDashCheckoutTpl((prev) => prev + ' ' + t.tag);
                      }}
                      className="px-2 py-1 text-[11px] font-semibold bg-white hover:bg-amber-100/60 text-stone-700 border border-amber-200 rounded-lg transition-colors shadow-2xs"
                      title={`إدراج ${t.label}`}
                    >
                      {t.tag}
                    </button>
                  ))}
                </div>
              </div>

              <Field label="نص قالب تذكير الخروج">
                <textarea
                  rows={8}
                  className="kt-input kt-ta text-xs font-mono leading-relaxed"
                  value={tempDashCheckoutTpl}
                  onChange={(e) => setTempDashCheckoutTpl(e.target.value)}
                />
              </Field>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setTempDashCheckoutTpl(INITIAL_TEMPLATES.checkoutReminder);
                    showToast('تمت استعادة القالب الافتراضي لتذكير الخروج');
                  }}
                  className="text-xs text-stone-600 hover:text-stone-900 underline font-semibold"
                >
                  استعادة النص الافتراضي لهذا القالب
                </button>
              </div>
            </div>
          )}
        </Sheet>
      )}

      {/* 2) سداد وتحصيل المتبقي */}
      {remainingPaymentBooking && (
        <Sheet
          title={`سداد المتبقي ${fmtN(remainingPaymentBooking.remainingAmount)}`}
          icon={DollarSign}
          tone="sand"
          onClose={() => setRemainingPaymentBooking(null)}
          footer={
            remainingPaymentTab === 'receipt' ? (
              <Acts cols={2}>
                <Act tone="ink" icon={CheckCircle2} label="إرسال للإدارة" onClick={submitRemainingReceiptToAdmin} />
                <Act tone="line" icon={X} label="إلغاء" onClick={() => setRemainingPaymentBooking(null)} />
              </Acts>
            ) : (
              <GuardCashActs
                sendLabel="إرسال للحارس"
                onSend={submitRemainingCashToGuard}
                copied={copiedRemainingCash}
                onCopy={() => {
                  copyTextToClipboard(getRemainingCashGuardText(remainingPaymentBooking), () => {
                    setCopiedRemainingCash(true);
                    setTimeout(() => setCopiedRemainingCash(false), 2500);
                  });
                }}
                onWhatsapp={() => {
                  const propGuard =
                    guardsList?.find((g) => g.assignedPropertyId === remainingPaymentBooking.propertyId) || guard;
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(
                      propGuard?.phone || '',
                      getRemainingCashGuardText(remainingPaymentBooking)
                    )
                  );
                }}
              />
            )
          }
        >
          <BkHead bk={remainingPaymentBooking} />
          <Infos cols={2}>
            <Info hi label="المطلوب" value={`${fmtN(remainingPaymentBooking.remainingAmount)} ر.س`} />
            <Info label="الجوال" ltr value={remainingPaymentBooking.customerPhone} />
          </Infos>
          <Seg
            label="طريقة السداد"
            value={remainingPaymentTab}
            onChange={setRemainingPaymentTab}
            items={[
              { id: 'receipt' as const, label: 'إيصال بنكي', icon: UploadCloud },
              { id: 'cash' as const, label: 'كاش للحارس', icon: Wallet },
            ]}
          />
          {remainingPaymentTab === 'receipt' ? (
            <>
              <FilePick
                name={remainingPaymentReceiptFile?.name}
                placeholder="رفع إيصال السداد *"
                onPick={handleRemainingReceiptFileChange}
                onClear={() => setRemainingPaymentReceiptFile(null)}
                error={remainingPaymentFileError}
              />
              <TextField
                label="ملاحظات (اختياري)"
                value={remainingPaymentNotes}
                onChange={setRemainingPaymentNotes}
                placeholder="مثال: تحويل من بنك الراجحي"
              />
            </>
          ) : (
            <>
              <MsgBox label="نص إشعار الحارس" text={getRemainingCashGuardText(remainingPaymentBooking)} />
              <TextField
                label="ملاحظة للحارس (اختياري)"
                value={remainingPaymentNotes}
                onChange={setRemainingPaymentNotes}
                placeholder="مثال: استلم المبلغ عند الوصول"
              />
            </>
          )}
        </Sheet>
      )}

      {/* 3) التأمين: إيصال بنكي للإدارة أو كاش للحارس */}
      {insuranceActionBooking && (
        <Sheet
          title={`التأمين ${fmtN(insuranceActionBooking.insuranceAmount)} ر.س`}
          icon={ShieldCheck}
          tone="saph"
          onClose={() => setInsuranceActionBooking(null)}
          footer={
            insuranceActionTab === 'receipt' ? (
              <Acts cols={2}>
                <Act tone="ink" icon={CheckCircle2} label="إرسال للإدارة" onClick={submitInsuranceReceiptToAdmin} />
                <Act tone="line" icon={X} label="إلغاء" onClick={() => setInsuranceActionBooking(null)} />
              </Acts>
            ) : (
              <GuardCashActs
                sendLabel="إرسال للحارس"
                onSend={submitInsuranceCashToGuard}
                copied={copiedInsuranceCash}
                onCopy={() => {
                  copyTextToClipboard(getInsuranceCashGuardText(insuranceActionBooking), () => {
                    setCopiedInsuranceCash(true);
                    setTimeout(() => setCopiedInsuranceCash(false), 2500);
                  });
                }}
                onWhatsapp={() => {
                  const propGuard =
                    guardsList?.find((g) => g.assignedPropertyId === insuranceActionBooking.propertyId) || guard;
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(
                      propGuard?.phone || '',
                      getInsuranceCashGuardText(insuranceActionBooking)
                    )
                  );
                }}
              />
            )
          }
        >
          <BkHead bk={insuranceActionBooking} />
          <Infos cols={2}>
            <Info hi label="المستحق" value={`${fmtN(insuranceActionBooking.insuranceAmount)} ر.س`} />
            <Info label="الجوال" ltr value={insuranceActionBooking.customerPhone} />
          </Infos>
          <Seg
            label="طريقة التأمين"
            value={insuranceActionTab}
            onChange={setInsuranceActionTab}
            items={[
              { id: 'receipt' as const, label: 'إيصال بنكي', icon: UploadCloud },
              { id: 'cash' as const, label: 'كاش للحارس', icon: Wallet },
            ]}
          />
          {insuranceActionTab === 'receipt' ? (
            <>
              <FilePick
                name={insuranceActionReceiptFile?.name}
                placeholder="رفع إيصال التأمين *"
                onPick={handleInsuranceActionReceiptChange}
                onClear={() => setInsuranceActionReceiptFile(null)}
                error={insuranceActionFileError}
              />
              <TextField
                label="ملاحظات (اختياري)"
                value={insuranceActionNotes}
                onChange={setInsuranceActionNotes}
                placeholder="مثال: حوالة من حساب العميل"
              />
            </>
          ) : (
            <>
              <Field label="مبلغ التأمين كاش (ر.س)">
                <input
                  type="number"
                  min={0}
                  className="kt-input kt-num"
                  value={insuranceActionCashAmount || ''}
                  onChange={(e) => setInsuranceActionCashAmount(Number(e.target.value))}
                  placeholder="0"
                />
              </Field>
              <MsgBox label="نص إشعار الحارس" text={getInsuranceCashGuardText(insuranceActionBooking)} />
              <TextField
                label="ملاحظة للحارس (اختياري)"
                value={insuranceActionNotes}
                onChange={setInsuranceActionNotes}
                placeholder="مثال: سلّم العميل سند قبض عند البوابة"
              />
            </>
          )}
        </Sheet>
      )}

      {/* 4) استرداد التأمين المحوَّل */}
      {refundModalBooking && (
        <Sheet
          title="استرداد التأمين"
          icon={RotateCcw}
          tone="amy"
          onClose={() => setRefundModalBooking(null)}
          footer={
            refundMethod === 'bank' ? (
              <Acts cols={2}>
                <Act tone="ink" icon={CheckCircle2} label="إرسال للإدارة" onClick={submitRefundBankToAdmin} />
                <Act tone="line" icon={X} label="إلغاء" onClick={() => setRefundModalBooking(null)} />
              </Acts>
            ) : (
              <GuardCashActs
                sendLabel="إرسال للحارس"
                onSend={submitRefundCashToGuard}
                copied={copiedGuardCashRefund}
                onCopy={() => {
                  copyTextToClipboard(getGuardCashRefundText(refundModalBooking), () => {
                    setCopiedGuardCashRefund(true);
                    setTimeout(() => setCopiedGuardCashRefund(false), 2500);
                  });
                }}
                onWhatsapp={() => {
                  const propGuard =
                    guardsList?.find((g) => g.assignedPropertyId === refundModalBooking.propertyId) || guard;
                  openExternalUrlSafely(
                    buildCustomerWhatsappUrl(propGuard?.phone || '', getGuardCashRefundText(refundModalBooking))
                  );
                }}
              />
            )
          }
        >
          <BkHead bk={refundModalBooking} />
          <Infos cols={3}>
            <Info label="التأمين" value={`${fmtN(refundModalBooking.insuranceAmount)} ر.س`} />
            <Info label="الخصم" value={`${fmtN(refundModalBooking.insuranceDeductionAmount)} ر.س`} />
            <Info
              hi
              label="الصافي"
              value={`${fmtN(
                Math.max(0, refundModalBooking.insuranceAmount - (refundModalBooking.insuranceDeductionAmount || 0))
              )} ر.س`}
            />
          </Infos>
          <Infos cols={1}>
            <Info
              label="استلام التأمين الأصلي"
              value={
                refundModalBooking.insurancePaymentMethod === 'cash' || refundModalBooking.insuranceReceivedCash
                  ? 'كاش عند الدخول'
                  : 'تحويل بنكي'
              }
            />
          </Infos>
          <Seg
            label="طريقة الاسترداد"
            value={refundMethod}
            onChange={setRefundMethod}
            items={[
              { id: 'bank' as const, label: 'تحويل بنكي', icon: UploadCloud },
              { id: 'cash' as const, label: 'كاش من الحارس', icon: Wallet },
            ]}
          />
          {refundMethod === 'bank' ? (
            <>
              <FilePick
                name={refundBankImageFile?.name}
                placeholder="رفع صورة الحساب أو الآيبان *"
                onPick={handleRefundBankImageChange}
                onClear={() => setRefundBankImageFile(null)}
                error={refundBankImageError}
              />
              <TextField
                ltr
                label="الآيبان أو اسم البنك"
                hint="اختياري"
                value={refundCustomerIban}
                onChange={setRefundCustomerIban}
                placeholder="SA0000000000000000000000"
              />
              <TextField
                label="ملاحظات للإدارة (اختياري)"
                value={refundNotes}
                onChange={setRefundNotes}
                placeholder="مثال: حوّل التأمين للحساب المرفق"
              />
            </>
          ) : (
            <>
              <MsgBox label="نص التوجيه للحارس" text={getGuardCashRefundText(refundModalBooking)} />
              <TextField
                label="ملاحظة للحارس (اختياري)"
                value={refundNotes}
                onChange={setRefundNotes}
                placeholder="مثال: سلّم المبلغ بعد استلام المفتاح"
              />
            </>
          )}
        </Sheet>
      )}

      {/* 5) إنهاء الحجز وتوثيق التأمين */}
      {breakfastInfoBooking && (() => {
        const bk = breakfastInfoBooking;
        const prop = properties.find((p) => p.id === bk.propertyId);
        const nights = Math.max(1, bk.nightsCount || 1);
        return (
          <Sheet
            title="الفطور"
            icon={Coffee}
            tone="sand"
            onClose={() => setBreakfastInfoBooking(null)}
            footer={
              <Acts cols={1}>
                <Act tone="line" icon={X} label="إغلاق" onClick={() => setBreakfastInfoBooking(null)} />
              </Acts>
            }
          >
            <BkHead bk={bk} />
            <Infos cols={2}>
              <Info label="نوع الفطور" value={bk.breakfastOption || 'فطور'} />
              <Info
                hi
                label="سعر الفطور"
                value={bk.breakfastPrice ? `${fmtN(bk.breakfastPrice)} ر.س${nights > 1 ? ` · ${nights} ليالٍ` : ''}` : 'غير محدد'}
              />
              <Info wide label="وقت الفطور" value={prop?.breakfastTimeText || 'لم يُحدَّد بعد — يُكتب في ضبط الأسعار ← وجبة الإفطار'} />
              {!!bk.breakfastDiscount && <Info label="الخصم" value={`${fmtN(bk.breakfastDiscount)} ر.س`} />}
            </Infos>
            {prop?.breakfastNote && <p className="kt-note">{prop.breakfastNote}</p>}
          </Sheet>
        );
      })()}

      {coordinatorInfoBooking && (() => {
        const bk = coordinatorInfoBooking;
        const list = bk.coordinatorServicesList || [];
        return (
          <Sheet
            title="خدمة المنسقة"
            icon={Users}
            tone="amy"
            onClose={() => setCoordinatorInfoBooking(null)}
            footer={
              <Acts cols={1}>
                <Act tone="line" icon={X} label="إغلاق" onClick={() => setCoordinatorInfoBooking(null)} />
              </Acts>
            }
          >
            <BkHead bk={bk} />
            <Infos cols={2}>
              <Info label="المنسقة" value={bk.coordinatorName || 'غير محددة'} />
              <Info hi label="سعر الخدمة" value={bk.coordinatorPrice ? `${fmtN(bk.coordinatorPrice)} ر.س` : 'غير محدد'} />
              <Info wide label="اسم الخدمة" value={bk.coordinatorService || 'لم تُحدَّد خدمة'} />
              {bk.coordinatorPhone && <Info wide ltr label="جوال المنسقة" value={bk.coordinatorPhone} />}
            </Infos>
            {list.length > 1 &&
              list.map((s) => (
                <Row key={s.id} icon={Users} title={s.title} sub={`${s.coordinatorName} · ${fmtN(s.price)} ر.س`} />
              ))}
          </Sheet>
        );
      })()}

      {finishBookingModal && (
        <Sheet
          title="إنهاء الحجز"
          icon={CheckCircle2}
          tone="jade"
          onClose={() => setFinishBookingModal(null)}
          footer={
            <Acts cols={2}>
              <Act tone="jade" icon={CheckCircle2} label="تأكيد الإنهاء" onClick={submitFinishBooking} />
              <Act tone="line" icon={X} label="إلغاء" onClick={() => setFinishBookingModal(null)} />
            </Acts>
          }
        >
          <BkHead bk={finishBookingModal} />
          <Infos cols={2}>
            <Info label="المسوق" value={finishBookingModal.marketerName || 'حجز مباشر'} />
            <Info
              hi
              label="التأمين المسترد"
              value={`${fmtN(
                Math.max(0, finishBookingModal.insuranceAmount - (finishBookingModal.insuranceDeductionAmount || 0))
              )} ر.س`}
            />
          </Infos>
          {hasAdminDashboardActions && (
            <>
              <Seg
                label="نوع الحجز والعمولة"
                value={finishPercent === 7 ? 'p7' : 'p5'}
                onChange={(v: 'p5' | 'p7') => setFinishPercent(v === 'p7' ? 7 : 5)}
                items={[
                  { id: 'p5' as const, label: 'حجز جزئي 5%', icon: CheckCircle2 },
                  { id: 'p7' as const, label: 'حجز كلي 7%', icon: CheckCircle2 },
                ]}
              />
              <p className="kt-note">
                {BOOKING_COMMISSION_SERVICE_RULES[finishPercent === 7 ? 'full' : 'partial'].description}
              </p>
            </>
          )}
          <TextField
            label="ملاحظات الإنهاء (اختياري)"
            value={finishNotes}
            onChange={setFinishNotes}
            placeholder="مثال: خرج العميل وسُلّم التأمين كاملاً"
          />
        </Sheet>
      )}

      {/* نسخ إيصالات البنك (دفع / تأمين) */}
      {receiptGroup && (
        <Sheet
          wide
          title={receiptGroup.title}
          icon={Receipt}
          tone="amy"
          onClose={() => setReceiptGroup(null)}
          footer={
            <Acts cols={1}>
              <Act tone="line" icon={X} label="إغلاق" onClick={() => setReceiptGroup(null)} />
            </Acts>
          }
        >
          {receiptGroup.items.map((item) => (
            <div key={item.id} className="space-y-2">
              <Row title={item.label} sub={item.fileName} />
              {item.dataUrl.startsWith('data:application/pdf') || /\.pdf(\?|#|$)/i.test(item.dataUrl) ? (
                <iframe title={item.label} src={item.dataUrl} style={{ width: '100%', height: '50vh', border: 0 }} />
              ) : (
                <img
                  src={item.dataUrl}
                  alt={item.label}
                  style={{ width: '100%', maxHeight: '55vh', objectFit: 'contain', borderRadius: 12 }}
                />
              )}
              <Act
                tone="jade"
                icon={Download}
                label="تحميل النسخة"
                onClick={() => downloadReceiptFile(item.dataUrl, item.fileName)}
              />
            </div>
          ))}
        </Sheet>
      )}
    </div>
  );
};
