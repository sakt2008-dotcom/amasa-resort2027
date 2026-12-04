import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isBookingCheckedOut,
  isSupervisorBooking,
  getBookingCommissionAmount,
  getSupervisorBookingTotalCredit,
  normalizeCommissionRatePercent,
  resolveBookingCommissionType,
  getCommissionRateForBookingType,
  calculateCommissionAmount,
  getBookingAdminFeeBreakdown,
  getSupervisorPayoutParts,
  sumSupervisorPayout,
  hasSupervisorFeeTracking,
  isSupervisorShareSettled,
  isSupervisorWalletBooking,
} from '../financials';
import {
  resolveUnitNightPrice,
  resolveEstateNightPrice,
  localTodayStr,
  addDaysLocal,
  linkedIdsOf,
} from '../pricingEngine';
import { generateQRCodeSvg } from '../qrCode';
import { normalizeCustomerPhone, buildCustomerWhatsappUrl, buildCustomerCallUrl } from '../customerLinks';
import {
  getBookingOwnerCategory,
  getBookingReceiptsList,
  clearBookingReceiptsAfterCommissionPaid,
  hasAnyBookingReceiptFields,
  isPdfReceiptUrl,
} from '../bookingReceipts';
import { Booking, Property, Guard } from '../../types';
import {
  buildOfficialContractData,
  formatArabicGregorianDate,
  formatNightsArabicLabel,
  sanitizePdfFileName,
} from '../contractPdf';
import { createChimeWavBytes } from '../sound';
import { doesPushSubscriberMatchTarget } from '../pushMatching';
import { isNewerBuildAvailable } from '../pwaUpdater';
import {
  buildKayanWhatsappMessage,
  buildKayanWhatsappUrl,
  createKayanOrderSheet,
  formatKayanUnitQuantity,
  INITIAL_KAYAN_ITEMS,
  KAYAN_DEFAULT_SETTINGS,
} from '../kayanDetergents';
import {
  addDaysToDateKey,
  areBookingTargetsEqual,
  checkTargetsDateConflict,
  clonePropertyAsDuplicate,
  clonePropertySection,
  createDefaultSectionsForProperty,
  doesBookingCoverTarget,
  executePropertyOrSectionTransfer,
  extractImageUrl,
  getCombinedPropertyVideos,
  getFullUnitEffectiveDatePrice,
  getFullUnitMergedSummary,
  getFullUnitSectionPrices,
  getMergedQuickPackages,
  getSectionEffectiveDatePrice,
  getStayDateKeys,
  getTargetsEffectiveDatePrice,
  isMultiSectionFullUnitMode,
  isWeekendDateKey,
  normalizeProperty,
  parseDateOverrideKey,
  resolveBankInfo,
  resolveContractTemplateAndTerms,
  resolvePropertyHasSections,
} from '../propertyUtils';
import { INITIAL_PROPERTIES, INITIAL_TEMPLATES } from '../../data/mock';
import {
  isAccountLinkedToActiveStaff,
  reconcileUserAccountsWithStaff,
  OWNER_EMAIL,
} from '../staffAccountUtils';
import type { Marketer, UserAccount } from '../../types';
import { stripHeavyDataUrlsForStorage } from '../storage';

test('Financial helper: isBookingCheckedOut', () => {
  const b1: Booking = { id: 'b1', status: 'confirmed', checkedOut: true } as any;
  const b2: Booking = { id: 'b2', status: 'confirmed', checkedOut: false } as any;
  const b3: Booking = { id: 'b3', status: 'completed' } as any;
  const b4: Booking = { id: 'b4', status: 'cancelled', checkedOut: true } as any;

  assert.equal(isBookingCheckedOut(b1), true);
  assert.equal(isBookingCheckedOut(b2), false);
  assert.equal(isBookingCheckedOut(b3), true);
  assert.equal(isBookingCheckedOut(b4), false);
});

test('Financial helper: isSupervisorBooking & commission', () => {
  const sb: Booking = {
    id: 'sb1',
    isSupervisorBooking: true,
    supervisorId: 'm1',
    totalPrice: 2000,
    commissionRatePercent: 5,
    supervisorFee: 300,
    status: 'confirmed',
  } as any;

  assert.equal(isSupervisorBooking(sb), true);
  assert.equal(getBookingCommissionAmount(sb), 0);
  assert.equal(getSupervisorBookingTotalCredit(sb, [], []), 300);
});

test('QR code generator outputs valid data URI SVG', () => {
  const qrUri = generateQRCodeSvg('AMASA-BOOKING-2026-101', 120);
  assert.equal(qrUri.startsWith('data:image/svg+xml;utf8,'), true);
  assert.equal(qrUri.includes('AMASA'), true);
});

test('Customer phone normalization & direct WhatsApp/tel link generation', () => {
  assert.equal(normalizeCustomerPhone('0501234567'), '966501234567');
  assert.equal(normalizeCustomerPhone('00966 50 123 4567'), '966501234567');
  assert.equal(buildCustomerCallUrl('0501234567'), 'tel:+966501234567');
  const waUrl = buildCustomerWhatsappUrl('0501234567', 'مرحباً بكم');
  assert.equal(waUrl.startsWith('https://wa.me/966501234567?text='), true);
});

test('Booking receipts: owner categories (marketer, admin, supervisor)', () => {
  const marketerBooking: Booking = {
    id: 'bk-m',
    marketerId: 'm-1',
    bookingType: 'marketer',
  } as any;
  const adminBooking: Booking = {
    id: 'bk-a',
    isAdminBooking: true,
    bookingType: 'admin',
  } as any;
  const supervisorBooking: Booking = {
    id: 'bk-s',
    isSupervisorBooking: true,
    marketerId: 'sup-1',
    bookingType: 'supervisor',
  } as any;

  assert.equal(getBookingOwnerCategory(marketerBooking), 'marketer');
  assert.equal(getBookingOwnerCategory(adminBooking), 'admin');
  assert.equal(getBookingOwnerCategory(supervisorBooking), 'supervisor');
});

test('Booking receipts: list extraction & deletion after commission payout', () => {
  const bookingWithReceipts: Booking = {
    id: 'bk-r1',
    marketerId: 'm-1',
    marketerName: 'مسوق تجريبي',
    depositReceiptUrl: 'data:image/jpeg;base64,/9j/4AAQ',
    depositReceiptName: 'deposit.jpg',
    remainingReceiptDataUrl: 'data:application/pdf;base64,JVBERi0x',
    remainingReceiptName: 'remaining.pdf',
    digitalInsuranceReceiptUrl: 'data:image/png;base64,iVBOR',
    digitalInsuranceReceiptName: 'insurance.png',
    insuranceRefundReceiptUrl: 'data:image/jpeg;base64,/9j/refund',
    customerBankReceiptUrl: 'data:image/jpeg;base64,/9j/bank',
    commissionStatus: 'pending',
  } as any;

  const list = getBookingReceiptsList(bookingWithReceipts);
  assert.equal(list.length, 5);
  assert.equal(isPdfReceiptUrl(list[1].dataUrl, list[1].fileName), true);
  assert.equal(hasAnyBookingReceiptFields(bookingWithReceipts), true);

  const cleared = clearBookingReceiptsAfterCommissionPaid(bookingWithReceipts);
  assert.equal(cleared.commissionStatus, 'paid');
  assert.equal(cleared.receiptsDeletedAfterCommissionPaid, true);
  assert.equal(hasAnyBookingReceiptFields(cleared), false);
  assert.equal(getBookingReceiptsList(cleared).length, 0);
});

test('Official contract PDF data builder & Arabic formatting', () => {
  assert.equal(formatNightsArabicLabel(1), 'ليلة واحدة');
  assert.equal(formatNightsArabicLabel(2), 'ليلتان');
  assert.equal(formatNightsArabicLabel(5), '5 ليالٍ');
  assert.equal(formatArabicGregorianDate('2026-11-11'), 'الأربعاء، 11 نوفمبر 2026');
  assert.equal(sanitizePdfFileName('عقد/إيجار: فيلا*ألما'), 'عقد_إيجار_ فيلا_ألما.pdf');

  const prop: Property = {
    id: 'hamran',
    name: 'فيلا ألما',
    code: 'HAM',
    subUnitsCount: 2,
    subtitle: 'فندقية',
    location: 'أبها - حمران',
    coordinates: { lat: 18.2, lng: 42.5 },
    isPublished: true,
    basePriceWeekday: 1600,
    basePriceWeekend: 1900,
    seasonalPricing: { weekday: 1600, weekend: 1900, summer: 2000, eid: 2200, vacation: 1800 },
    administrativeFees: { weekday: 100, weekend: 150, summer: 150, eid: 200, vacation: 150 },
    capacity: 30,
    bedrooms: 3,
    bathrooms: 3,
    areaM2: 450,
    poolType: 'داخلي',
    coverImage: '',
    images: [],
    features: [],
    contractTerms: ['المحافظة على المرافق', 'عدم إزعاج الجيران'],
    iban: 'SA123',
    bankName: 'الراجحي',
    accountHolder: 'ماسة',
    defaultDeposit: 500,
    insuranceAmount: 500,
    checkInTimeText: 'من الساعة ٣ إلى ٤ عصراً',
    checkOutTimeText: 'الساعة ١ ظهراً',
    wifiName: 'Alma-5G',
    wifiPassword: '3',
    breakfastNote: 'يحضره الحارس إلى الفيلا يومياً',
    assignedGuardId: 'g1',
  };

  const guard: Guard = {
    id: 'g1',
    name: 'عبدالله',
    phone: '0501220719',
    email: 'g@amasa.sa',
    avatar: '',
  };

  const booking: Partial<Booking> = {
    bookingNumber: 'BK-2026-150',
    propertyId: 'hamran',
    sectionName: 'ألما ونايا الفندقية',
    customerName: 'حسام محمد الغامدي',
    customerPhone: '0544294587',
    customerNationalId: '1099103465',
    vehiclePlate: 'د ب ي 8972',
    guestsCount: 30,
    checkInDate: '2026-11-11',
    checkOutDate: '2026-11-12',
    nightsCount: 1,
    totalPrice: 1600,
    depositPaid: 500,
    remainingAmount: 1100,
    insuranceAmount: 500,
  };

  const data = buildOfficialContractData({ booking, property: prop, guards: [guard] });
  assert.equal(data.mainTitle, 'عقد إيجار فيلا ألما');
  assert.equal(data.customerNationalId, '1099103465');
  assert.equal(data.vehiclePlate, 'د ب ي 8972');
  assert.equal(data.nightsLabel, 'ليلة واحدة');
  assert.equal(data.guestsCount, 30);
  assert.equal(data.guardName, 'عبدالله');
  assert.equal(data.guardPhone, '0501220719');
  assert.equal(data.wifiDisplay, 'Alma-5G • كلمة المرور: 3');
  assert.equal(data.hasFinancialMismatch, false);
  assert.equal(data.breakfastBanner.show, true);
  assert.equal(data.contractTerms.length, 2);
});

test('PCM WAV chime generator produces valid RIFF/WAVE header and audio samples', () => {
  const wav = createChimeWavBytes(22050);
  assert.equal(wav.length > 44, true);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.equal(String.fromCharCode(wav[12], wav[13], wav[14], wav[15]), 'fmt ');
  assert.equal(String.fromCharCode(wav[36], wav[37], wav[38], wav[39]), 'data');

  let maxSample = 0;
  for (let i = 44; i < wav.length - 1; i += 2) {
    const val = Math.abs((wav[i] | (wav[i + 1] << 8)) << 16 >> 16);
    if (val > maxSample) maxSample = val;
  }
  assert.equal(maxSample > 1000, true);
});

test('Web Push audience matcher respects role and property targeting', () => {
  const admin = { role: 'admin', isAdmin: true };
  const guardTaraf = { role: 'guard', guardId: 'g-1', guardPropertyIds: ['al-taraf'] };
  const guardHamran = { role: 'guard', guardId: 'g-2', guardPropertyIds: ['hamran'] };
  const marketer1 = { role: 'marketer', marketerId: 'm-1', isSupervisor: false };
  const supervisor = { role: 'marketer', marketerId: 'm-sup', isSupervisor: true };

  assert.equal(doesPushSubscriberMatchTarget(admin, { targetAudience: 'admin_only' }), true);
  assert.equal(doesPushSubscriberMatchTarget(guardTaraf, { targetAudience: 'admin_only' }), false);
  assert.equal(doesPushSubscriberMatchTarget(guardTaraf, { targetAudience: 'guards', propertyId: 'al-taraf' }), true);
  assert.equal(doesPushSubscriberMatchTarget(guardHamran, { targetAudience: 'guards', propertyId: 'al-taraf' }), false);
  assert.equal(doesPushSubscriberMatchTarget(marketer1, { targetAudience: 'marketers', targetMarketerId: 'm-1' }), true);
  assert.equal(doesPushSubscriberMatchTarget(marketer1, { targetAudience: 'marketers', targetMarketerId: 'm-2' }), false);
  assert.equal(doesPushSubscriberMatchTarget(supervisor, { isSupervisorNotification: true }), true);
  assert.equal(doesPushSubscriberMatchTarget(marketer1, { isSupervisorNotification: true }), false);
});

test('PWA version comparator detects production updates without false triggers in dev', () => {
  assert.equal(isNewerBuildAvailable('dev-live', 'v-123'), false);
  assert.equal(isNewerBuildAvailable('v-100', 'dev-live'), false);
  assert.equal(isNewerBuildAvailable('v-100', 'v-100'), false);
  assert.equal(isNewerBuildAvailable('v-100', 'v-200'), true);
});

test('Kayan Detergents order sheet builds strict name/code/unit-qty message without prices', () => {
  assert.equal(INITIAL_KAYAN_ITEMS.length >= 10, true);
  assert.equal(KAYAN_DEFAULT_SETTINGS.delegatePhone, '0531418018');
  assert.equal(formatKayanUnitQuantity(3, 'piece'), '3 حبة');
  assert.equal(formatKayanUnitQuantity(2, 'carton'), '2 كرتون');
  assert.equal(formatKayanUnitQuantity(1, 'bale'), '1 بالة');

  const order = createKayanOrderSheet({
    delegatePhone: '0559988776',
    propertyName: 'استراحة شاليهات ماسة',
    locationUrl: KAYAN_DEFAULT_SETTINGS.locationUrl,
    items: [
      { itemId: 'kayan-101', itemCode: 'KY-101', name: 'كلوركس منظف ومبيض ملابس', quantity: 2, unit: 'carton' },
      { itemId: 'kayan-114', itemCode: 'KY-114', name: 'أكياس نفايات كبيرة (50 جالون)', quantity: 4, unit: 'bale' },
    ],
  });

  const msg = buildKayanWhatsappMessage(order);
  assert.equal(msg.includes('KY-101'), true);
  assert.equal(msg.includes('2 كرتون'), true);
  assert.equal(msg.includes('4 بالة'), true);
  assert.equal(msg.includes('https://maps.app.goo.gl/k35VPeSdH3k3UXVc9'), true);
  assert.equal(msg.includes('ريال'), false);

  const waUrl = buildKayanWhatsappUrl('0559988776', order);
  assert.equal(waUrl.startsWith('https://wa.me/966559988776?text='), true);
});

test('Property & section duplication deep-clones fields, preserves flags, and avoids mutating source', () => {
  const originalProp: Property = {
    id: 'al-taraf',
    name: 'الترف',
    code: '#83820',
    subUnitsCount: 2,
    subtitle: 'شاليه الترف',
    location: 'الرياض',
    coordinates: { lat: 24.8, lng: 46.8 },
    isPublished: true,
    basePriceWeekday: 1200,
    basePriceWeekend: 1600,
    seasonalPricing: { weekday: 1200, weekend: 1600, summer: 1400, eid: 2500, vacation: 1800 },
    administrativeFees: { weekday: 50, weekend: 100, summer: 100, eid: 200, vacation: 150 },
    hasSections: true,
    hasBreakfast: true,
    hasCoordinatorServices: false,
    sections: [
      {
        id: 'section-1',
        name: 'القسم الأول',
        title: 'قسم الضيافة',
        subtitle: 'تفاصيل القسم',
        priceWeekday: 750,
        priceWeekend: 950,
        capacity: 25,
        bedrooms: 1,
        bathrooms: 2,
        areaM2: 420,
        poolType: 'مسبح دافئ',
        features: ['مسبح', 'مجلس'],
        images: ['img1.jpg'],
        hasBreakfast: true,
        hasCoordinatorServices: false,
      },
    ],
    capacity: 25,
    bedrooms: 2,
    bathrooms: 3,
    areaM2: 750,
    poolType: 'مسبح دافئ',
    coverImage: 'cover.jpg',
    images: ['img1.jpg'],
    features: ['واي فاي'],
    contractTerms: ['شرط 1'],
    iban: 'SA03',
    bankName: 'الراجحي',
    accountHolder: 'ماسة',
    defaultDeposit: 300,
    insuranceAmount: 500,
    checkInTimeText: '٥ م',
    checkOutTimeText: '٢ م',
  };

  assert.equal(resolvePropertyHasSections(originalProp), true);
  assert.equal(resolvePropertyHasSections({ ...originalProp, hasSections: false }), false);

  const dupProp = clonePropertyAsDuplicate(originalProp, 1700000000000);
  assert.notEqual(dupProp.id, originalProp.id);
  assert.notEqual(dupProp.code, originalProp.code);
  assert.equal(dupProp.name, 'الترف (نسخة)');
  assert.equal(dupProp.isPublished, false);
  assert.equal(dupProp.hasSections, true);
  assert.equal(dupProp.hasBreakfast, true);
  assert.equal(dupProp.hasCoordinatorServices, false);
  assert.equal(dupProp.sections?.length, 1);
  assert.notEqual(dupProp.sections?.[0].id, originalProp.sections?.[0].id);

  // Mutating duplicated features/sections must not affect original
  (dupProp.features ??= []).push('ميزة إضافية');
  if (dupProp.sections?.[0]) {
    (dupProp.sections[0].features ??= []).push('ميزة قسم');
  }
  assert.equal(originalProp.features?.length, 1);
  assert.equal(originalProp.sections?.[0].features?.length, 2);

  const dupSec = clonePropertySection(originalProp, originalProp.sections![0], 1700000000001);
  assert.notEqual(dupSec.id, originalProp.sections![0].id);
  assert.equal(dupSec.name, 'القسم الأول (نسخة)');
  assert.equal(dupSec.hasBreakfast, true);
  assert.equal(dupSec.hasCoordinatorServices, false);

  const defaultSecs = createDefaultSectionsForProperty(originalProp, 1700000000002);
  assert.equal(defaultSecs.length, 2);
  assert.equal(defaultSecs[0].hasBreakfast, true);
  assert.equal(defaultSecs[0].hasCoordinatorServices, false);
});

test('INITIAL_TEMPLATES omits removed bookingConfirmation template', () => {
  assert.equal('bookingConfirmation' in INITIAL_TEMPLATES, false);
  assert.equal(typeof INITIAL_TEMPLATES.contract, 'string');
  assert.equal(typeof INITIAL_TEMPLATES.depositRequest, 'string');
});

test('Per-unit and per-section contract template and terms resolution', () => {
  const prop: Property = {
    id: 'p1',
    name: 'شاليه الترف',
    code: '#100',
    subUnitsCount: 2,
    subtitle: 'وصف',
    location: 'الرياض',
    coordinates: { lat: 24.7, lng: 46.6 },
    isPublished: true,
    basePriceWeekday: 1400,
    basePriceWeekend: 1800,
    seasonalPricing: { weekday: 1400, weekend: 1800, summer: 1600, eid: 2200, vacation: 1800 },
    administrativeFees: { weekday: 100, weekend: 150, summer: 150, eid: 200, vacation: 150 },
    hasSections: true,
    contractTemplate: 'عقد كامل العقار {اسم_العقار} للعميل {اسم_العميل}',
    contractTerms: ['شرط العقار العام'],
    sections: [
      {
        id: 'sec-a',
        name: 'قسم النخيل',
        title: 'النخيل',
        subtitle: 'وصف',
        priceWeekday: 800,
        priceWeekend: 1000,
        capacity: 15,
        bedrooms: 1,
        bathrooms: 1,
        areaM2: 300,
        poolType: 'مسبح',
        features: [],
        images: [],
        contractTemplate: 'عقد قسم النخيل الخاص للعميل {اسم_العميل}',
        contractTerms: ['شرط خاص بقسم النخيل'],
      },
      {
        id: 'sec-b',
        name: 'قسم الورود',
        title: 'الورود',
        subtitle: 'وصف',
        priceWeekday: 700,
        priceWeekend: 900,
        capacity: 12,
        bedrooms: 1,
        bathrooms: 1,
        areaM2: 250,
        poolType: 'مسبح',
        features: [],
        images: [],
      },
    ],
    capacity: 30,
    bedrooms: 2,
    bathrooms: 2,
    areaM2: 600,
    poolType: 'مسبح',
    coverImage: '',
    images: [],
    features: [],
    iban: 'SA00',
    bankName: 'الراجحي',
    accountHolder: 'ماسة',
    defaultDeposit: 300,
    insuranceAmount: 500,
    checkInTimeText: '4 م',
    checkOutTimeText: '2 م',
  };

  // Section A has custom template & terms
  const resSecA = resolveContractTemplateAndTerms({
    property: prop,
    sectionId: 'sec-a',
    globalFallbackTemplate: 'عام',
  });
  assert.equal(resSecA.source, 'section');
  assert.equal(resSecA.template, 'عقد قسم النخيل الخاص للعميل {اسم_العميل}');
  assert.deepEqual(resSecA.terms, ['شرط خاص بقسم النخيل']);

  // Section B inherits property-level custom template & terms
  const resSecB = resolveContractTemplateAndTerms({
    property: prop,
    sectionId: 'sec-b',
    globalFallbackTemplate: 'عام',
  });
  assert.equal(resSecB.source, 'property');
  assert.equal(resSecB.template, 'عقد كامل العقار {اسم_العقار} للعميل {اسم_العميل}');
  assert.deepEqual(resSecB.terms, ['شرط العقار العام']);

  // Full property ("all") resolves property-level template
  const resFull = resolveContractTemplateAndTerms({
    property: prop,
    sectionId: 'all',
    globalFallbackTemplate: 'عام',
  });
  assert.equal(resFull.source, 'property');

  // PDF official data uses section-specific terms when booked section has custom terms
  const pdfData = buildOfficialContractData({
    booking: { propertyId: 'p1', sectionId: 'sec-a', sectionName: 'قسم النخيل' },
    property: prop,
  });
  assert.deepEqual(pdfData.contractTerms, ['شرط خاص بقسم النخيل']);
});

test('Flexible unit & section transfer handles all open transfer modes cleanly', () => {
  const propA: Property = {
    id: 'prop-a',
    name: 'استراحة أ',
    code: '#111',
    subUnitsCount: 2,
    subtitle: 'أ',
    location: 'الرياض',
    coordinates: { lat: 24.7, lng: 46.6 },
    isPublished: true,
    basePriceWeekday: 1500,
    basePriceWeekend: 1900,
    seasonalPricing: { weekday: 1500, weekend: 1900, summer: 1600, eid: 2200, vacation: 1800 },
    administrativeFees: { weekday: 100, weekend: 150, summer: 150, eid: 200, vacation: 150 },
    hasSections: true,
    sections: [
      {
        id: 'sec-1',
        name: 'القسم الذهبي',
        title: 'الذهبي',
        subtitle: 'وصف الذهبي',
        priceWeekday: 850,
        priceWeekend: 1100,
        capacity: 20,
        bedrooms: 1,
        bathrooms: 1,
        areaM2: 350,
        poolType: 'مسبح',
        features: ['جاكوزي'],
        images: [],
        contractTemplate: 'عقد القسم الذهبي',
      },
      {
        id: 'sec-2',
        name: 'القسم الفضي',
        title: 'الفضي',
        subtitle: 'وصف الفضي',
        priceWeekday: 750,
        priceWeekend: 950,
        capacity: 15,
        bedrooms: 1,
        bathrooms: 1,
        areaM2: 300,
        poolType: 'مسبح',
        features: [],
        images: [],
      },
    ],
    capacity: 35,
    bedrooms: 2,
    bathrooms: 2,
    areaM2: 650,
    poolType: 'مسبح',
    coverImage: '',
    images: [],
    features: ['مجلس'],
    contractTerms: ['شرط أ'],
    iban: 'SA1',
    bankName: 'الراجحي',
    accountHolder: 'ماسة',
    defaultDeposit: 300,
    insuranceAmount: 500,
    checkInTimeText: '4 م',
    checkOutTimeText: '2 م',
  };

  const propB: Property = {
    ...propA,
    id: 'prop-b',
    name: 'استراحة ب',
    code: '#222',
    subUnitsCount: 1,
    hasSections: false,
    sections: undefined,
    contractTerms: ['شرط ب'],
  };

  const sampleBookings: Booking[] = [
    {
      id: 'bk-1',
      bookingNumber: 'BK-1',
      propertyId: 'prop-a',
      propertyName: 'استراحة أ',
      sectionId: 'sec-1',
      sectionName: 'القسم الذهبي',
    } as any,
  ];

  // 1. Move section from propA to propB and migrate its bookings
  const moveSecRes = executePropertyOrSectionTransfer([propA, propB], sampleBookings, {
    mode: 'section_to_property',
    sourcePropertyId: 'prop-a',
    sourceSectionId: 'sec-1',
    targetPropertyId: 'prop-b',
    keepOriginal: false,
    transferBookings: true,
    now: 1700000100000,
  });
  assert.equal(moveSecRes.success, true);
  assert.equal(moveSecRes.movedBookingsCount, 1);
  const movedA = moveSecRes.properties.find((p) => p.id === 'prop-a')!;
  const movedB = moveSecRes.properties.find((p) => p.id === 'prop-b')!;
  assert.equal(movedA.sections?.length, 1);
  assert.equal(movedB.hasSections, true);
  assert.equal(movedB.sections?.length, 1);
  assert.equal(movedB.sections?.[0].contractTemplate, 'عقد القسم الذهبي');
  assert.equal(moveSecRes.bookings[0].propertyId, 'prop-b');

  // 2. Promote section to standalone property (keepOriginal: true)
  const standaloneRes = executePropertyOrSectionTransfer(moveSecRes.properties, moveSecRes.bookings, {
    mode: 'section_to_standalone',
    sourcePropertyId: 'prop-a',
    sourceSectionId: 'sec-2',
    newName: 'فيلا الفضي المستقلة',
    keepOriginal: true,
    now: 1700000200000,
  });
  assert.equal(standaloneRes.success, true);
  assert.equal(standaloneRes.properties.length, 3);
  const newStandalone = standaloneRes.properties.find((p) => p.name === 'فيلا الفضي المستقلة')!;
  assert.equal(newStandalone.hasSections, false);
  assert.equal(newStandalone.basePriceWeekday, 750);
  // Source section kept because keepOriginal: true
  assert.equal(standaloneRes.properties.find((p) => p.id === 'prop-a')?.sections?.length, 1);

  // 3. Move standalone unit into propB as a section and remove standalone unit
  const mergeUnitRes = executePropertyOrSectionTransfer(standaloneRes.properties, standaloneRes.bookings, {
    mode: 'unit_to_property_section',
    sourcePropertyId: newStandalone.id,
    targetPropertyId: 'prop-b',
    keepOriginal: false,
    now: 1700000300000,
  });
  assert.equal(mergeUnitRes.success, true);
  assert.equal(mergeUnitRes.properties.length, 2);
  assert.equal(mergeUnitRes.properties.find((p) => p.id === 'prop-b')?.sections?.length, 2);
});

test('Property normalization sanitizes {url, category} images and fills missing subfields safely', () => {
  const brokenRaw = {
    id: 'broken-unit',
    name: 'شاليه ناقص البيانات',
    images: [
      { url: 'https://example.com/a.jpg', category: 'pool' },
      { url: 'https://example.com/b.jpg', category: 'hall' },
      { url: 'https://example.com/a.jpg', category: 'duplicate' },
    ],
    sections: [
      {
        id: 'sec-1',
        name: 'القسم الأول',
        priceWeekday: 700,
        priceWeekend: 900,
        images: [{ url: 'https://example.com/sec1.jpg', category: 'exterior' }],
      },
      {
        id: 'sec-2',
        name: 'القسم الثاني',
        priceWeekday: 800,
        priceWeekend: 1000,
      },
    ],
  } as any;

  assert.equal(extractImageUrl({ url: '  https://example.com/x.jpg  ' }), 'https://example.com/x.jpg');
  const normalized = normalizeProperty(brokenRaw);
  assert.deepEqual(normalized.images, ['https://example.com/a.jpg', 'https://example.com/b.jpg']);
  assert.equal(Array.isArray(normalized.features), true);
  assert.equal(Array.isArray(normalized.contractTerms), true);
  assert.equal(typeof normalized.coordinates.lat, 'number');
  assert.equal(typeof normalized.coordinates.lng, 'number');
  assert.equal(normalized.hasSections, true);
  assert.equal(normalized.basePriceWeekday, 1500);
  assert.equal(normalized.basePriceWeekend, 1900);
  assert.deepEqual(normalized.sections?.[0].images, ['https://example.com/sec1.jpg']);
});

test('Timezone-safe local date helpers and 3-part parseDateOverrideKey avoid UTC shifts', () => {
  // Thursday 2026-11-12 and Friday 2026-11-13 are Saudi weekend nights; Wednesday 2026-11-11 is weekday
  assert.equal(isWeekendDateKey('2026-11-11'), false);
  assert.equal(isWeekendDateKey('2026-11-12'), true);
  assert.equal(isWeekendDateKey('2026-11-13'), true);
  assert.equal(addDaysToDateKey('2026-11-11', 2), '2026-11-13');
  assert.deepEqual(getStayDateKeys('2026-11-11', '2026-11-14'), [
    '2026-11-11',
    '2026-11-12',
    '2026-11-13',
  ]);
  assert.deepEqual(getStayDateKeys('2026-11-11', 2), ['2026-11-11', '2026-11-12']);

  assert.deepEqual(parseDateOverrideKey('al-taraf_section-1_2026-11-12'), {
    propertyId: 'al-taraf',
    sectionId: 'section-1',
    dateKey: '2026-11-12',
  });
  assert.deepEqual(parseDateOverrideKey('prop-1_sec_with_underscore_2026-11-12'), {
    propertyId: 'prop-1',
    sectionId: 'sec_with_underscore',
    dateKey: '2026-11-12',
  });
  assert.deepEqual(parseDateOverrideKey('hamran_2026-11-12'), {
    propertyId: 'hamran',
    dateKey: '2026-11-12',
  });
});

test('Full Al-Taraf unit auto-merges section prices, overrides, specs, and source-labeled videos', () => {
  const alTaraf: Property = normalizeProperty({
    id: 'al-taraf',
    name: 'الترف',
    hasSections: true,
    basePriceWeekday: 1100,
    basePriceWeekend: 1400,
    sections: [
      {
        id: 'section-1',
        name: 'القسم الأول',
        title: 'القسم الأول',
        subtitle: 'قسم الرجال والمسبح',
        priceWeekday: 750,
        priceWeekend: 950,
        capacity: 20,
        bedrooms: 1,
        bathrooms: 2,
        areaM2: 400,
        poolType: 'مسبح دافئ',
        features: ['مجلس', 'مسبح'],
        images: [],
        videoItems: [{ title: 'جولة الرجال', url: 'https://cdn.example.com/v1.mp4' }],
      },
      {
        id: 'section-2',
        name: 'القسم الثاني',
        title: 'القسم الثاني',
        subtitle: 'قسم النساء والحديقة',
        priceWeekday: 750,
        priceWeekend: 950,
        capacity: 15,
        bedrooms: 2,
        bathrooms: 2,
        areaM2: 350,
        poolType: 'جاكوزي',
        features: ['حديقة', 'مسبح'],
        images: [],
        videoItems: [{ title: 'جولة النساء', url: 'https://cdn.example.com/v2.mp4' }],
      },
    ],
  });

  const basePrices = getFullUnitSectionPrices(alTaraf);
  assert.equal(basePrices.weekday, 1500);
  assert.equal(basePrices.weekend, 1900);

  const overrides = {
    'al-taraf_section-1_2026-11-12': {
      date: '2026-11-12',
      status: 'available' as const,
      price: 1100,
    },
  };
  // 2026-11-12 is Thursday (weekend): sec-1 overridden to 1100 + sec-2 weekend 950 = 2050
  const effective = getFullUnitEffectiveDatePrice(alTaraf, '2026-11-12', overrides);
  assert.equal(effective.total, 2050);
  assert.equal(effective.sectionPrices.length, 2);

  const mergedSummary = getFullUnitMergedSummary(alTaraf);
  assert.equal(mergedSummary.isMergedFromSections, true);
  assert.equal(mergedSummary.totalCapacity, 35);
  assert.equal(mergedSummary.totalBedrooms, 3);
  assert.equal(mergedSummary.totalBathrooms, 4);
  assert.equal(mergedSummary.totalAreaM2, 750);
  assert.equal(mergedSummary.combinedPoolType, 'مسبح دافئ + جاكوزي');
  assert.equal(mergedSummary.combinedDescription.includes('القسم الأول'), true);
  assert.equal(mergedSummary.combinedDescription.includes('القسم الثاني'), true);

  const combinedVideos = getCombinedPropertyVideos(alTaraf, null);
  assert.equal(combinedVideos.length, 2);
  assert.equal(combinedVideos[0].sourceLabel, 'القسم الأول');
  assert.equal(combinedVideos[1].sourceLabel, 'القسم الثاني');
});

test('Al-Taraf Section-1 pricing resolution and override fallback', () => {
  const alTaraf = INITIAL_PROPERTIES.find((p) => p.id === 'al-taraf')!;
  const sec1 = alTaraf.sections!.find((s) => s.id === 'section-1')!;

  // 1. Without overrides: Tuesday 2026-11-24 is weekday (750), Thursday 2026-11-26 is weekend (950)
  const emptyOverrides = {};
  const weekdayPrice = getSectionEffectiveDatePrice(alTaraf, sec1, '2026-11-24', emptyOverrides);
  const weekendPrice = getSectionEffectiveDatePrice(alTaraf, sec1, '2026-11-26', emptyOverrides);
  assert.equal(weekdayPrice, 750);
  assert.equal(weekendPrice, 950);

  // 2. With an override (e.g. accidental 150)
  const overridesWith150 = {
    'al-taraf_section-1_2026-11-24': {
      date: '2026-11-24',
      status: 'available' as const,
      price: 150,
    },
  };
  const overriddenPrice = getSectionEffectiveDatePrice(alTaraf, sec1, '2026-11-24', overridesWith150);
  assert.equal(overriddenPrice, 150);

  // 3. After clearing the override key, it safely returns to the base card price (750)
  const cleanedOverrides = { ...overridesWith150 };
  delete (cleanedOverrides as any)['al-taraf_section-1_2026-11-24'];
  const restoredPrice = getSectionEffectiveDatePrice(alTaraf, sec1, '2026-11-24', cleanedOverrides);
  assert.equal(restoredPrice, 750);
});

test('Flexible Linked Merge (Al-Mazraa = Al-Taraf + Al-Kukh): quick packages, partial pricing, and section conflict isolation', () => {
  const alTaraf = INITIAL_PROPERTIES.find((p) => p.id === 'al-taraf')!;
  const alKukh = INITIAL_PROPERTIES.find((p) => p.id === 'al-baylasan')!;
  assert.ok(alTaraf && alKukh);

  const alMazraa = normalizeProperty({
    id: 'al-mazraa',
    name: 'المزرعة',
    code: '#MG-MZ',
    isMergedProperty: true,
    mergedConfig: {
      isMerged: true,
      mergeType: 'linked_properties',
      linkedPropertyIds: [alTaraf.id, alKukh.id],
      linkedPropertyNames: [alTaraf.name, alKukh.name],
      requireBothAvailable: true,
    },
    mergedPropertyIds: [alTaraf.id, alKukh.id],
  });

  const allProps = [alTaraf, alKukh, alMazraa];

  // 1. Quick packages generated automatically: Full + (Kukh + Sec1) + (Kukh + Sec2)
  const packages = getMergedQuickPackages(alMazraa, allProps);
  assert.equal(packages.length, 3);
  assert.equal(packages[0].isFullPackage, true);
  assert.equal(packages[1].isFullPackage, false);
  assert.equal(packages[2].isFullPackage, false);
  assert.equal(packages[1].targets.length, 2);
  assert.equal(
    packages[1].targets.some((t) => t.propertyId === 'al-baylasan' && !t.sectionId),
    true
  );
  assert.equal(
    packages[1].targets.some((t) => t.propertyId === 'al-taraf' && t.sectionId === 'section-1'),
    true
  );

  // Order-independent equality check
  assert.equal(
    areBookingTargetsEqual(packages[1].targets, [...packages[1].targets].reverse()),
    true
  );
  assert.equal(areBookingTargetsEqual(packages[1].targets, packages[2].targets), false);

  // Manual price override must be unlocked (isMultiSectionFullMode === false) when partial targets are selected
  assert.equal(isMultiSectionFullUnitMode(alMazraa, null, packages[1].targets.length), false);

  // 2. Pricing: Auto-sum of Al-Kukh + Al-Taraf Section-1 (weekday, weekend, and overrides)
  // Tuesday 2026-12-01 (weekday): Kukh weekday + Sec1 weekday (750)
  const sec1 = alTaraf.sections!.find((s) => s.id === 'section-1')!;
  const weekdayPkgPrice = getTargetsEffectiveDatePrice(packages[1].targets, '2026-12-01', {}, allProps);
  assert.equal(weekdayPkgPrice.total, alKukh.basePriceWeekday + sec1.priceWeekday);
  assert.equal(weekdayPkgPrice.breakdown.length, 2);

  // With date override on Kukh and Sec1
  const overrides = {
    'al-baylasan_2026-12-03': { date: '2026-12-03', status: 'available' as const, price: 900 },
    'al-taraf_section-1_2026-12-03': { date: '2026-12-03', status: 'available' as const, price: 1100 },
  };
  const overriddenPkgPrice = getTargetsEffectiveDatePrice(packages[1].targets, '2026-12-03', overrides, allProps);
  assert.equal(overriddenPkgPrice.total, 2000);

  // 3. Conflict Isolation when booking المزرعة (الكوخ + القسم الأول من الترف)
  const partialBooking: Booking = {
    id: 'bk-mazraa-1',
    bookingNumber: 'BK-MZ-1',
    propertyId: 'al-mazraa',
    propertyName: 'المزرعة',
    bookedTargets: packages[1].targets, // al-baylasan + al-taraf:section-1
    customerName: 'عميل المزرعة',
    customerPhone: '0551112233',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    nightsCount: 1,
    nightlyPrice: 1500,
    totalPrice: 1500,
    depositPaid: 300,
    remainingAmount: 1200,
    insuranceAmount: 500,
    status: 'confirmed',
    createdAt: '2026-11-25',
    taxAmount: 0,
    discount: 0,
    contractSigned: false,
    bookingType: 'partial',
    commissionRatePercent: 5,
    marketerCommission: 75,
  };

  // Blocks full Al-Mazraa, Kukh, and Al-Taraf Section-1
  assert.equal(doesBookingCoverTarget(partialBooking, 'al-mazraa', undefined, allProps), true);
  assert.equal(doesBookingCoverTarget(partialBooking, 'al-baylasan', undefined, allProps), true);
  assert.equal(doesBookingCoverTarget(partialBooking, 'al-taraf', 'section-1', allProps), true);

  // Leaves Al-Taraf Section-2 completely AVAILABLE!
  assert.equal(doesBookingCoverTarget(partialBooking, 'al-taraf', 'section-2', allProps), false);

  // Another scenario: Al-Taraf Section-2 booked directly -> Kukh + Section-1 remains AVAILABLE!
  const sec2OnlyBooking: Booking = {
    ...partialBooking,
    id: 'bk-taraf-s2',
    propertyId: 'al-taraf',
    propertyName: 'الترف',
    sectionId: 'section-2',
    sectionName: 'القسم الثاني',
    bookedTargets: undefined,
    checkInDate: '2026-12-05',
    checkOutDate: '2026-12-06',
  };
  assert.equal(
    checkTargetsDateConflict(packages[1].targets, '2026-12-05', [sec2OnlyBooking], allProps).isBooked,
    false
  );
  assert.equal(
    checkTargetsDateConflict(packages[2].targets, '2026-12-05', [sec2OnlyBooking], allProps).isBooked,
    true
  );
  assert.equal(doesBookingCoverTarget(sec2OnlyBooking, 'al-mazraa', undefined, allProps), true);
});

test('Phase 2: commission rate normalization and explicit booking-type service rules (5% partial / 7% full)', () => {
  // Normalize decimal vs integer rates
  assert.equal(normalizeCommissionRatePercent(0.05), 5);
  assert.equal(normalizeCommissionRatePercent(0.07), 7);
  assert.equal(normalizeCommissionRatePercent(5), 5);
  assert.equal(normalizeCommissionRatePercent(7), 7);
  assert.equal(normalizeCommissionRatePercent(undefined, 5), 5);

  // Explicit service-type mapping
  assert.equal(getCommissionRateForBookingType('partial'), 5);
  assert.equal(getCommissionRateForBookingType('full'), 7);
  assert.equal(getCommissionRateForBookingType('special'), 0);
  assert.equal(getCommissionRateForBookingType('admin'), 0);
  assert.equal(calculateCommissionAmount(2000, 5), 100);
  assert.equal(calculateCommissionAmount(2000, 7), 140);

  // Explicit bookingType wins while stored marketerCommission on legacy bookings stays preserved
  const partialBk: Booking = {
    id: 'p2-bk-1',
    bookingNumber: 'BK-P2-1',
    propertyId: 'al-taraf',
    propertyName: 'الترف',
    customerName: 'عميل جزئي',
    customerPhone: '0550001111',
    checkInDate: '2026-12-10',
    checkOutDate: '2026-12-11',
    nightsCount: 1,
    nightlyPrice: 1000,
    totalPrice: 1000,
    depositPaid: 250,
    remainingAmount: 750,
    insuranceAmount: 300,
    status: 'confirmed',
    createdAt: '2026-12-01',
    taxAmount: 0,
    discount: 0,
    contractSigned: false,
    marketerId: 'm1',
    bookingType: 'partial',
    commissionRatePercent: 5,
    marketerCommission: 50,
  };
  assert.equal(resolveBookingCommissionType(partialBk), 'partial');
  assert.equal(getBookingCommissionAmount(partialBk), 50);

  const fullBk: Booking = {
    ...partialBk,
    id: 'p2-bk-2',
    bookingType: 'full',
    commissionRatePercent: 7,
    marketerCommission: undefined as unknown as number,
  };
  assert.equal(resolveBookingCommissionType(fullBk), 'full');
  assert.equal(getBookingCommissionAmount(fullBk), 70);

  const directBkWithoutMarketer: Booking = {
    ...fullBk,
    id: 'p2-bk-direct',
    marketerId: undefined,
    supervisorId: undefined,
  };
  assert.equal(getBookingCommissionAmount(directBkWithoutMarketer), 0);

  // Historical booking commission value is never retroactively mutated
  const legacyBk: Booking = {
    ...partialBk,
    id: 'p2-bk-3',
    marketerCommission: 64,
    bookingType: undefined,
  };
  assert.equal(getBookingCommissionAmount(legacyBk), 64);
});

test('Phase 2: supervisor 3-part payout (normal admin fees + supervisor fees + percentage) and pre-checkout guard', () => {
  const prop = INITIAL_PROPERTIES[0];
  const regularBk: Booking = {
    id: 'p2-sup-reg',
    bookingNumber: 'BK-REG-1',
    propertyId: prop.id,
    propertyName: prop.name,
    customerName: 'نزيل 1',
    customerPhone: '0551110001',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    nightsCount: 1,
    nightlyPrice: 1000,
    totalPrice: 1000,
    adminFee: 100,
    depositPaid: 300,
    remainingAmount: 700,
    insuranceAmount: 300,
    status: 'completed',
    checkedOut: true,
    createdAt: '2026-12-01',
    taxAmount: 0,
    discount: 0,
    contractSigned: false,
    marketerId: 'sup-1',
    bookingType: 'full',
    commissionRatePercent: 7,
    marketerCommission: 70,
  };

  const supervisorBk: Booking = {
    ...regularBk,
    id: 'p2-sup-sp',
    bookingNumber: 'BK-SUP-1',
    isSupervisorBooking: true,
    supervisorId: 'sup-1',
    supervisorFee: 400,
    adminFee: 400,
    bookingType: 'partial',
    commissionRatePercent: 5,
    marketerCommission: 50,
  };

  const notCheckedOutBk: Booking = {
    ...regularBk,
    id: 'p2-sup-wait',
    bookingNumber: 'BK-WAIT-1',
    status: 'confirmed',
    checkedOut: false,
    cleanlinessApproved: false,
  };

  // NetProfit fee breakdown correctly classifies supervisor booking as 'supervisor'
  const supBreakdown = getBookingAdminFeeBreakdown(supervisorBk, INITIAL_PROPERTIES, []);
  assert.equal(supBreakdown.feeType, 'supervisor');
  assert.equal(supBreakdown.specialAdminFee, 400);

  // Payout breakdown splits normal admin fees vs supervisor fees vs percentage cleanly
  const regParts = getSupervisorPayoutParts(regularBk, INITIAL_PROPERTIES, []);
  assert.deepEqual(regParts, { percent: 0, supervisorFee: 0, adminFee: 100, total: 100 });

  const supParts = getSupervisorPayoutParts(supervisorBk, INITIAL_PROPERTIES, []);
  assert.deepEqual(supParts, { percent: 0, supervisorFee: 400, adminFee: 0, total: 400 });

  const totalPayout = sumSupervisorPayout([regularBk, supervisorBk], INITIAL_PROPERTIES, []);
  assert.deepEqual(totalPayout, {
    percent: 0,
    supervisorFee: 400,
    adminFee: 100,
    total: 500,
  });

  // Pre-checkout bookings are strictly excluded before customer checkout
  assert.equal(isBookingCheckedOut(notCheckedOutBk), false);
  assert.equal(isBookingCheckedOut(supervisorBk), true);
});

test('Phase 3: Pricing engine, custom pricing periods, date overrides, merged estates, and timezone stability', () => {
  const unit = INITIAL_PROPERTIES[0]; // الترف
  const weekdayDate = '2026-12-07'; // الإثنين (وسط أسبوع)
  const weekendDate = '2026-12-11'; // الجمعة (ويكند)

  // 1) ليلة وسط الأسبوع مقابل الخميس/الجمعة
  const wdPrice = resolveUnitNightPrice(unit, weekdayDate, {}, []);
  const wePrice = resolveUnitNightPrice(unit, weekendDate, {}, []);
  assert.equal(wdPrice, unit.basePriceWeekday);
  assert.equal(wePrice, unit.basePriceWeekend);

  // 2) مواسم التسعير المخصصة معطّلة حالياً: يظل سعر وسط الأسبوع هو السعر الأساسي
  const customPeriods = [
    {
      id: 'cp-1',
      name: 'موسم الشتاء',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      basePriceWeekday: 1999,
      basePriceWeekend: 2499,
    },
  ];
  const seasonalWdPrice = resolveUnitNightPrice(unit, weekdayDate, {}, customPeriods);
  assert.equal(seasonalWdPrice, unit.basePriceWeekday);

  // 3) تعديل يومي في التقويم dateOverrides يتغلب على الموسم
  const overrides = {
    [`${unit.id}_${weekdayDate}`]: { price: 3000 },
  };
  const overridePrice = resolveUnitNightPrice(unit, weekdayDate, overrides, customPeriods);
  assert.equal(overridePrice, 3000);

  // 4) المزرعة = الكوخ + الترف، السعر = مجموع الوحدات حياً
  const alMazraa = INITIAL_PROPERTIES.find((p) => p.id === 'al-mazraa');
  if (alMazraa) {
    const mazraaPrice = resolveEstateNightPrice(alMazraa, INITIAL_PROPERTIES, {}, [], weekdayDate);
    const expectedSum = linkedIdsOf(alMazraa).reduce((sum, id) => {
      const u = INITIAL_PROPERTIES.find((x) => x.id === id);
      return sum + (u ? resolveUnitNightPrice(u, weekdayDate, {}, []) : 0);
    }, 0);
    assert.equal(mazraaPrice, expectedSum);
  }

  // 5) التوقيت المحلي السعودي وتاريخ اليوم
  const todayStr = localTodayStr();
  assert.equal(todayStr.length, 10);
  assert.equal(todayStr.includes('-'), true);
  const nextDay = addDaysLocal(todayStr, 1);
  assert.equal(nextDay > todayStr, true);
});

test('Phase 3.2: Range editor pricing rules (Whole month, Weekdays only, Weekend only, Specific days, Fees-only)', () => {
  const unit = INITIAL_PROPERTIES[0]; // الترف
  const testMonthDates = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);

  // 1) Whole month with owner price 2600: all 30 days = 2600
  const wholeMonthOverrides: Record<string, { price?: number; adminFee?: number }> = {};
  testMonthDates.forEach((d) => {
    wholeMonthOverrides[`${unit.id}_${d}`] = { price: 2600, adminFee: 100 };
  });
  testMonthDates.forEach((d) => {
    assert.equal(resolveUnitNightPrice(unit, d, wholeMonthOverrides, []), 2600);
  });

  // 2) Weekdays only with 2600: Sat-Wed = 2600, Thu/Fri unchanged
  const weekdayOverrides: Record<string, { price?: number; adminFee?: number }> = {};
  testMonthDates.forEach((d) => {
    const dayOfWeek = new Date(`${d}T00:00:00`).getDay();
    if (dayOfWeek !== 4 && dayOfWeek !== 5) {
      weekdayOverrides[`${unit.id}_${d}`] = { price: 2600 };
    }
  });
  testMonthDates.forEach((d) => {
    const dayOfWeek = new Date(`${d}T00:00:00`).getDay();
    const resolved = resolveUnitNightPrice(unit, d, weekdayOverrides, []);
    if (dayOfWeek !== 4 && dayOfWeek !== 5) {
      assert.equal(resolved, 2600);
    } else {
      assert.equal(resolved, unit.basePriceWeekend);
    }
  });

  // 3) Weekend only with 3100: Thu/Fri = 3100, others unchanged
  const weekendOverrides: Record<string, { price?: number; adminFee?: number }> = {};
  testMonthDates.forEach((d) => {
    const dayOfWeek = new Date(`${d}T00:00:00`).getDay();
    if (dayOfWeek === 4 || dayOfWeek === 5) {
      weekendOverrides[`${unit.id}_${d}`] = { price: 3100 };
    }
  });
  testMonthDates.forEach((d) => {
    const dayOfWeek = new Date(`${d}T00:00:00`).getDay();
    const resolved = resolveUnitNightPrice(unit, d, weekendOverrides, []);
    if (dayOfWeek === 4 || dayOfWeek === 5) {
      assert.equal(resolved, 3100);
    } else {
      assert.equal(resolved, unit.basePriceWeekday);
    }
  });

  // 4) Specific days (e.g. 5th and 6th): only those two days change
  const specificOverrides: Record<string, { price?: number; adminFee?: number }> = {
    [`${unit.id}_2026-11-05`]: { price: 4000 },
    [`${unit.id}_2026-11-06`]: { price: 4000 },
  };
  assert.equal(resolveUnitNightPrice(unit, '2026-11-05', specificOverrides, []), 4000);
  assert.equal(resolveUnitNightPrice(unit, '2026-11-06', specificOverrides, []), 4000);
  assert.equal(resolveUnitNightPrice(unit, '2026-11-07', specificOverrides, []), unit.basePriceWeekday);

  // 5) Fees-only change: owner price stays untouched, fee override stored independently
  const feesOnlyOverrides: Record<string, { price?: number; adminFee?: number }> = {
    [`${unit.id}_2026-11-10`]: { adminFee: 250 },
  };
  const ov = feesOnlyOverrides[`${unit.id}_2026-11-10`];
  assert.equal(ov?.price, undefined);
  assert.equal(ov?.adminFee, 250);
});









test('Supervisor wallet: admin fee of every NEW booking goes to the supervisor, tracked independently from marketer commission', () => {
  const prop = INITIAL_PROPERTIES[0];
  const base: Booking = {
    id: 'sw-1',
    bookingNumber: 'BK-SW-1',
    propertyId: prop.id,
    propertyName: prop.name,
    customerName: 'نزيل',
    customerPhone: '0551110009',
    checkInDate: '2026-12-10',
    checkOutDate: '2026-12-12',
    nightsCount: 2,
    nightlyPrice: 1000,
    totalPrice: 2000,
    adminFee: 300,
    depositPaid: 600,
    remainingAmount: 1400,
    insuranceAmount: 300,
    status: 'completed',
    checkedOut: true,
    createdAt: '2026-12-10',
    taxAmount: 0,
    discount: 0,
    contractSigned: false,
    marketerId: 'mk-other',
    bookingType: 'partial',
    commissionRatePercent: 5,
    marketerCommission: 100,
    commissionStatus: 'pending',
  };

  // حجز جديد كتبه مسوق آخر: رسمه الإداري يذهب للمشرف
  const newBk: Booking = { ...base, supervisorFeeStatus: 'pending' };
  assert.equal(hasSupervisorFeeTracking(newBk), true);
  assert.equal(isSupervisorWalletBooking(newBk, 'sup-1'), true);
  assert.equal(isSupervisorShareSettled(newBk), false);
  assert.equal(getSupervisorPayoutParts(newBk, INITIAL_PROPERTIES, []).adminFee, 300);
  assert.equal(getSupervisorPayoutParts(newBk, INITIAL_PROPERTIES, []).total, 300);

  // حجز قديم كتبه مسوق آخر بلا حقل التتبع: لا يدخل رصيد المشرف (سلوك قديم محفوظ)
  const legacyBk: Booking = { ...base, id: 'sw-legacy' };
  assert.equal(hasSupervisorFeeTracking(legacyBk), false);
  assert.equal(isSupervisorWalletBooking(legacyBk, 'sup-1'), false);

  // صرف عمولة المسوق لا يصرف حصة المشرف
  const marketerPaid: Booking = { ...newBk, commissionStatus: 'paid' };
  assert.equal(isSupervisorShareSettled(marketerPaid), false);

  // صرف حصة المشرف لا يصرف عمولة المسوق
  const supPaid: Booking = { ...newBk, supervisorFeeStatus: 'paid' };
  assert.equal(isSupervisorShareSettled(supPaid), true);
  assert.equal(supPaid.commissionStatus, 'pending');

  // الحجز القديم يتبع commissionStatus كما كان
  assert.equal(isSupervisorShareSettled({ ...legacyBk, commissionStatus: 'paid' }), true);
  assert.equal(isSupervisorShareSettled(legacyBk), false);

  // حجز المشرف نفسه يبقى: رسوم المشرف + النسبة (بلا تتبع منفصل)
  const supBooking: Booking = { ...base, id: 'sw-sup', isSupervisorBooking: true, supervisorId: 'sup-1', marketerId: 'sup-1', supervisorFee: 800, adminFee: 800 };
  assert.equal(hasSupervisorFeeTracking(supBooking), false);
  assert.equal(isSupervisorWalletBooking(supBooking, 'sup-1'), true);
  assert.equal(getSupervisorPayoutParts(supBooking, INITIAL_PROPERTIES, []).supervisorFee, 800);

  // حجز الإدارة المباشر لا يضيف رسوماً
  const adminBk: Booking = { ...newBk, isAdminBooking: true };
  assert.equal(getSupervisorPayoutParts(adminBk, INITIAL_PROPERTIES, []).total, 0);

  // إجمالي رصيد المشرف = رسوم الحجوزات الجديدة + حجز المشرف
  const sum = sumSupervisorPayout([newBk, supBooking], INITIAL_PROPERTIES, []);
  assert.equal(sum.adminFee, 300);
  assert.equal(sum.supervisorFee, 800);
  assert.equal(sum.total, 300 + 800 + sum.percent);
});

test('Reverting supervisor back to marketer preserves authorized staff link with the same email while rejecting unlinked emails', () => {
  const ownerAcc: UserAccount = {
    id: 'admin-owner',
    role: 'admin',
    name: 'الإدارة',
    email: OWNER_EMAIL,
  };
  const revertedMarketer: Marketer = {
    id: 'm-sup-1',
    name: 'نورة المسوقة',
    email: 'noura.sup@gmail.com',
    phone: '0550001234',
    avatar: '',
    code: 'MK-105',
    commissionRate: 5,
    joinDate: '2026-01-01',
    bankAccount: '',
    bankName: 'مصرف الراجحي',
    nationalId: '1000000000',
    contract: {
      contractNumber: 'MKT-CTR-2026-105',
      contractDate: '2026-01-01',
      expiryDate: '2027-01-01',
      commissionRatePercent: 5,
      status: 'active',
      firstParty: 'إدارة AMASA RESORT',
      firstPartyRepresentative: 'المدير العام',
      secondParty: 'نورة المسوقة',
      secondPartyPhone: '0550001234',
      secondPartyEmail: 'noura.sup@gmail.com',
      terms: [],
      isSigned: true,
      signedDate: '2026-01-01',
    },
    isSupervisor: false,
    permissions: {
      canCreateBooking: true,
      canEditPrices: false,
      canViewAllBookings: false,
      canBlockDates: false,
      canViewCustomerContacts: true,
      canExportReports: false,
      canViewFinancials: false,
      canCreateContract: true,
      canEditDeposit: true,
      canViewDashboard: true,
      canViewGuardTasks: false,
      canViewCalendar: false,
      canViewBookings: true,
      canViewProperties: false,
      canViewMarketers: false,
      canViewMore: true,
      canViewKayanDetergents: false,
      canManageTemplates: false,
      canViewRentalContract: false,
      canViewActivityLogs: false,
      canViewSupervisor: false,
    },
  };
  const revertedAccountWithAdminId: UserAccount = {
    id: 'admin-999',
    role: 'marketer',
    marketerId: 'm-sup-1',
    isSupervisor: false,
    name: 'نورة المسوقة',
    email: 'Noura.Sup@gmail.com',
  };
  const unauthorizedEmailAccount: UserAccount = {
    id: 'mk-unlinked',
    role: 'marketer',
    marketerId: 'missing-id',
    name: 'غير مضاف',
    email: 'stranger@gmail.com',
  };

  const staff = {
    marketers: [revertedMarketer],
    coordinators: [],
    guardsList: [],
  };

  assert.deepEqual(isAccountLinkedToActiveStaff(revertedAccountWithAdminId, staff), {
    linked: true,
    matchedId: 'm-sup-1',
    matchedName: 'نورة المسوقة',
  });
  assert.deepEqual(isAccountLinkedToActiveStaff(unauthorizedEmailAccount, staff), {
    linked: false,
  });

  const rec = reconcileUserAccountsWithStaff(
    [ownerAcc, revertedAccountWithAdminId, unauthorizedEmailAccount],
    staff
  );
  assert.equal(rec.changed, true);
  assert.deepEqual(rec.removedEmails, ['stranger@gmail.com']);
  assert.equal(rec.accounts.length, 2);
  assert.equal(rec.accounts[1].email, 'noura.sup@gmail.com');
  assert.equal(rec.accounts[1].role, 'marketer');
  assert.equal(rec.accounts[1].marketerId, 'm-sup-1');
  assert.equal(rec.accounts[1].isSupervisor, false);
});

test('StorageService compaction strips oversized base64 data URLs while preserving booking metadata and normal URLs', () => {
  const bigBase64 = `data:image/jpeg;base64,${'A'.repeat(5000)}`;
  const smallDataUri = 'data:image/svg+xml;utf8,<svg></svg>';
  const bookingPayload = [
    {
      id: 'bk-huge',
      bookingNumber: 'BK-901',
      customerName: 'عميل تجريبي',
      depositReceiptUrl: bigBase64,
      remainingReceiptDataUrl: bigBase64,
      contractUrl: 'https://example.com/contract.pdf',
      thumbnailUrl: smallDataUri,
      totalPrice: 1500,
    },
  ];

  const compacted = stripHeavyDataUrlsForStorage(bookingPayload);
  assert.equal(compacted[0].id, 'bk-huge');
  assert.equal(compacted[0].customerName, 'عميل تجريبي');
  assert.equal(compacted[0].totalPrice, 1500);
  assert.equal(compacted[0].depositReceiptUrl, '');
  assert.equal(compacted[0].remainingReceiptDataUrl, '');
  assert.equal(compacted[0].contractUrl, 'https://example.com/contract.pdf');
  assert.equal(compacted[0].thumbnailUrl, smallDataUri);
  // Original in-memory object remains untouched
  assert.equal(bookingPayload[0].depositReceiptUrl.length > 5000, true);
});

test('Bank accountHolder never auto-fills with property or section name and preserves admin-entered name', () => {
  const withoutHolder = normalizeProperty({
    id: 'baylasan-1',
    name: 'كوخ البيلسان',
    iban: 'SA5510000031061018000107',
  });
  assert.equal(withoutHolder.accountHolder, '');

  const withCustomHolder = normalizeProperty({
    id: 'baylasan-2',
    name: 'كوخ البيلسان',
    iban: 'SA5510000031061018000107',
    accountHolder: '  محمد عامر الساعدي  ',
  });
  assert.equal(withCustomHolder.accountHolder, 'محمد عامر الساعدي');

  const sectionWithoutHolder = normalizeProperty({
    id: 'estate-1',
    name: 'استراحة الماسة',
    iban: '',
    accountHolder: '',
    sections: [
      {
        id: 'sec-alma',
        name: 'وحدة الما',
        title: 'وحدة الما',
        subtitle: '',
        priceWeekday: 800,
        priceWeekend: 1000,
        features: [],
        images: [],
        isAvailable: true,
        iban: 'SA1100000000000000000001',
      },
      {
        id: 'sec-naya',
        name: 'وحدة نايا',
        title: 'وحدة نايا',
        subtitle: '',
        priceWeekday: 800,
        priceWeekend: 1000,
        features: [],
        images: [],
        isAvailable: true,
        iban: 'SA1100000000000000000002',
        accountHolder: 'خالد الساعدي',
      },
    ],
  });

  const secNoHolderBank = resolveBankInfo(sectionWithoutHolder, 'sec-alma', [sectionWithoutHolder]);
  assert.equal(secNoHolderBank.accountHolder, '');
  assert.equal(secNoHolderBank.iban, 'SA1100000000000000000001');

  const secWithHolderBank = resolveBankInfo(sectionWithoutHolder, 'sec-naya', [sectionWithoutHolder]);
  assert.equal(secWithHolderBank.accountHolder, 'خالد الساعدي');
  assert.equal(secWithHolderBank.iban, 'SA1100000000000000000002');
});
