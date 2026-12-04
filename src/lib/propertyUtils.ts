import { Booking, BookingTargetUnit, DateOverride, EstatePartRef, MergedQuickPackage, Property, PropertySection } from '../types';

export const DEFAULT_PROPERTY_COVER_IMAGE =
  'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80';

export const DEFAULT_PROPERTY_SECONDARY_IMAGE =
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80';

export const DEFAULT_PROPERTY_FEATURES: string[] = [];

export const DEFAULT_PROPERTY_CONTRACT_TERMS: string[] = [
  'يلتزم المستأجر بالمحافظة على كافة مرافق الشاليه ومحتوياته وتسليمه في موعد الخروج المحدد.',
  'يُعاد مبلغ التأمين المسترد كاملاً عند المغادرة بعد معاينة الحارس وسلامة كافة المرافق والتجهيزات.',
  'يتحمل المستأجر تكاليف أي أضرار تلحق بالاستراحة أو مرافقها.',
  'العربون المدفوع غير قابل للاسترداد في حال إلغاء الحجز من طرف المستأجر.',
];

export function extractImageUrl(item: unknown): string {
  if (typeof item === 'string') return item.trim();
  if (item && typeof item === 'object') {
    const candidate =
      (item as { url?: unknown; src?: unknown; href?: unknown }).url ??
      (item as { src?: unknown }).src ??
      (item as { href?: unknown }).href;
    if (typeof candidate === 'string') return candidate.trim();
  }
  return '';
}

export function normalizeImagesList(items: unknown, fallbackImages?: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  if (Array.isArray(items)) {
    for (const entry of items) {
      const url = extractImageUrl(entry);
      if (url && !seen.has(url)) {
        seen.add(url);
        result.push(url);
      }
    }
  }
  if (result.length === 0 && Array.isArray(fallbackImages)) {
    for (const entry of fallbackImages) {
      const url = extractImageUrl(entry);
      if (url && !seen.has(url)) {
        seen.add(url);
        result.push(url);
      }
    }
  }
  return result;
}

export function normalizePropertySection(
  raw: Partial<PropertySection> & { id?: string; name?: string },
  parentFallback?: Partial<Property>,
  idx = 0
): PropertySection {
  const weekday = Number(raw.priceWeekday ?? parentFallback?.basePriceWeekday ?? 800) || 800;
  const weekend =
    Number(raw.priceWeekend ?? parentFallback?.basePriceWeekend ?? Math.round(weekday * 1.25)) || 1000;
  const cleanCover =
    extractImageUrl(raw.coverImage) ||
    extractImageUrl(parentFallback?.coverImage) ||
    '';
  const cleanImages = normalizeImagesList(raw.images, cleanCover ? [cleanCover] : []);
  const cleanFeatures = Array.isArray(raw.features)
    ? raw.features.map((f) => String(f ?? '').trim()).filter(Boolean)
    : [];
  const cleanVideoUrls = Array.isArray(raw.videoUrls)
    ? raw.videoUrls.map((u) => extractImageUrl(u)).filter(Boolean)
    : undefined;
  const cleanVideoItems = Array.isArray(raw.videoItems)
    ? raw.videoItems
        .map((v, vIdx) => ({
          title: String(v?.title || `فيديو ${vIdx + 1}`).trim(),
          url: extractImageUrl(v?.url ?? v),
        }))
        .filter((v) => Boolean(v.url))
    : undefined;
  const cleanTerms = Array.isArray(raw.contractTerms)
    ? raw.contractTerms.map((t) => String(t ?? '').trim()).filter(Boolean)
    : undefined;

  return {
    id: String(raw.id || `sec-${idx + 1}`),
    name: String(raw.name || `القسم ${idx + 1}`).trim(),
    title: String(raw.title || raw.name || `القسم ${idx + 1}`).trim(),
    subtitle: String(raw.subtitle ?? '').trim(),
    priceWeekday: weekday,
    priceWeekend: weekend,
    ...(raw.capacity !== undefined ? { capacity: Number(raw.capacity) || 0 } : {}),
    ...(raw.bedrooms !== undefined ? { bedrooms: Number(raw.bedrooms) || 0 } : {}),
    ...(raw.bathrooms !== undefined ? { bathrooms: Number(raw.bathrooms) || 0 } : {}),
    ...(raw.areaM2 !== undefined ? { areaM2: Number(raw.areaM2) || 0 } : {}),
    ...(raw.poolType !== undefined ? { poolType: String(raw.poolType) } : {}),
    features: cleanFeatures,
    images: cleanImages,
    coverImage: cleanCover,
    videoUrls: cleanVideoUrls,
    videoItems: cleanVideoItems,
    isAvailable: raw.isAvailable !== false,
    hasBreakfast: raw.hasBreakfast,
    hasCoordinatorServices: raw.hasCoordinatorServices,
    contractTemplate: raw.contractTemplate,
    contractTerms: cleanTerms,
    ...(raw.iban !== undefined ? { iban: String(raw.iban).trim() } : {}),
    ...(raw.bankName !== undefined ? { bankName: String(raw.bankName).trim() } : {}),
    ...(raw.accountHolder !== undefined ? { accountHolder: String(raw.accountHolder).trim() } : {}),
    ...(raw.bankQrImage ? { bankQrImage: String(raw.bankQrImage) } : {}),
  };
}

export function normalizeProperty(
  raw: Partial<Property> & { id?: string; name?: string },
  fallback?: Partial<Property>
): Property {
  const safeId = String(raw?.id || fallback?.id || `prop-${Date.now()}`);
  const safeName = String(raw?.name || fallback?.name || 'وحدة عقارية').trim();
  const baseSections = Array.isArray(raw?.sections)
    ? raw.sections.map((s, idx) => normalizePropertySection(s || {}, raw, idx))
    : Array.isArray(fallback?.sections)
    ? fallback.sections.map((s, idx) => normalizePropertySection(s || {}, raw, idx))
    : undefined;

  const hasSections =
    raw?.hasSections !== undefined
      ? Boolean(raw.hasSections)
      : fallback?.hasSections !== undefined
      ? Boolean(fallback.hasSections)
      : Boolean(baseSections && baseSections.length > 0);

  const shouldSumSections = Boolean(hasSections && baseSections && baseSections.length >= 2);
  const sumWeekday = shouldSumSections
    ? baseSections!.reduce((acc, s) => acc + (Number(s.priceWeekday) || 0), 0)
    : 0;
  const sumWeekend = shouldSumSections
    ? baseSections!.reduce((acc, s) => acc + (Number(s.priceWeekend) || 0), 0)
    : 0;

  const rawWeekday = Number(raw?.basePriceWeekday ?? fallback?.basePriceWeekday ?? 1000) || 1000;
  const rawWeekend =
    Number(raw?.basePriceWeekend ?? fallback?.basePriceWeekend ?? Math.round(rawWeekday * 1.35)) || 1350;
  const basePriceWeekday = sumWeekday > 0 ? sumWeekday : rawWeekday;
  const basePriceWeekend = sumWeekend > 0 ? sumWeekend : rawWeekend;

  const rawSeasonal = (raw?.seasonalPricing || {}) as Partial<Property['seasonalPricing']>;
  const fbSeasonal = (fallback?.seasonalPricing || {}) as Partial<Property['seasonalPricing']>;
  const seasonalPricing = {
    weekday: Number(rawSeasonal.weekday ?? fbSeasonal.weekday ?? basePriceWeekday) || basePriceWeekday,
    weekend: Number(rawSeasonal.weekend ?? fbSeasonal.weekend ?? basePriceWeekend) || basePriceWeekend,
    summer: Number(rawSeasonal.summer ?? fbSeasonal.summer ?? Math.round(basePriceWeekday * 1.1)) || basePriceWeekday,
    eid: Number(rawSeasonal.eid ?? fbSeasonal.eid ?? Math.round(basePriceWeekend * 1.5)) || basePriceWeekend,
    vacation: Number(rawSeasonal.vacation ?? fbSeasonal.vacation ?? Math.round(basePriceWeekday * 1.25)) || basePriceWeekday,
  };
  if (sumWeekday > 0) seasonalPricing.weekday = sumWeekday;
  if (sumWeekend > 0) seasonalPricing.weekend = sumWeekend;

  const rawFees = (raw?.administrativeFees || {}) as Partial<Property['administrativeFees']>;
  const fbFees = (fallback?.administrativeFees || {}) as Partial<Property['administrativeFees']>;
  const administrativeFees = {
    weekday: Number(rawFees.weekday ?? fbFees.weekday ?? 100) || 0,
    weekend: Number(rawFees.weekend ?? fbFees.weekend ?? 150) || 0,
    summer: Number(rawFees.summer ?? fbFees.summer ?? 100) || 0,
    eid: Number(rawFees.eid ?? fbFees.eid ?? 200) || 0,
    vacation: Number(rawFees.vacation ?? fbFees.vacation ?? 150) || 0,
    ...(Array.isArray(rawFees.customFees) ? { customFees: rawFees.customFees } : {}),
  };

  const rawCoords = (raw?.coordinates || {}) as Partial<Property['coordinates']>;
  const fbCoords = (fallback?.coordinates || {}) as Partial<Property['coordinates']>;
  const lat = Number(rawCoords.lat ?? fbCoords.lat ?? 24.7136);
  const lng = Number(rawCoords.lng ?? fbCoords.lng ?? 46.6753);
  const coordinates = {
    lat: Number.isFinite(lat) ? lat : 24.7136,
    lng: Number.isFinite(lng) ? lng : 46.6753,
  };

  const cleanCover =
    extractImageUrl(raw?.coverImage) ||
    extractImageUrl(fallback?.coverImage) ||
    '';

  const cleanImages = normalizeImagesList(raw?.images, [
    ...(cleanCover ? [cleanCover] : []),
    ...(Array.isArray(fallback?.images) ? fallback!.images : []),
  ]);

  const cleanFeatures =
    Array.isArray(raw?.features) && raw.features.length > 0
      ? raw.features.map((f) => String(f ?? '').trim()).filter(Boolean)
      : Array.isArray(fallback?.features) && fallback.features.length > 0
      ? fallback.features.map((f) => String(f ?? '').trim()).filter(Boolean)
      : [];

  const cleanContractTerms = Array.isArray(raw?.contractTerms)
    ? raw.contractTerms.map((t) => String(t ?? '').trim()).filter(Boolean)
    : Array.isArray(fallback?.contractTerms)
    ? fallback.contractTerms.map((t) => String(t ?? '').trim()).filter(Boolean)
    : [...DEFAULT_PROPERTY_CONTRACT_TERMS];

  const cleanVideoUrls = Array.isArray(raw?.videoUrls)
    ? raw.videoUrls.map((u) => extractImageUrl(u)).filter(Boolean)
    : Array.isArray(fallback?.videoUrls)
    ? fallback.videoUrls.map((u) => extractImageUrl(u)).filter(Boolean)
    : [];

  const cleanVideoItems = Array.isArray(raw?.videoItems)
    ? raw.videoItems
        .map((v, idx) => ({
          title: String(v?.title || `فيديو ${idx + 1}`).trim(),
          url: extractImageUrl(v?.url ?? v),
        }))
        .filter((v) => Boolean(v.url))
    : fallback?.videoItems;

  return {
    ...(fallback as Property),
    ...(raw as Property),
    id: safeId,
    name: safeName,
    code: String(raw?.code || fallback?.code || '#10000'),
    propertyType: raw?.propertyType || fallback?.propertyType || 'property',
    subUnitsCount:
      Number(raw?.subUnitsCount ?? (baseSections?.length || fallback?.subUnitsCount || 1)) || 1,
    subtitle: String(raw?.subtitle ?? fallback?.subtitle ?? ''),
    location: String(raw?.location ?? fallback?.location ?? 'الرياض'),
    coordinates,
    isPublished: raw?.isPublished !== undefined ? Boolean(raw.isPublished) : (fallback?.isPublished ?? true),
    basePriceWeekday,
    basePriceWeekend,
    seasonalPricing,
    administrativeFees,
    hasSections,
    hasBreakfast: raw?.hasBreakfast ?? fallback?.hasBreakfast ?? false,
    hasCoordinatorServices: raw?.hasCoordinatorServices ?? fallback?.hasCoordinatorServices ?? false,
    sections: baseSections && baseSections.length > 0 ? baseSections : undefined,
    coverImage: cleanCover,
    images: cleanImages,
    videoUrls: cleanVideoUrls,
    ...(cleanVideoItems ? { videoItems: cleanVideoItems } : {}),
    features: cleanFeatures,
    contractTerms: cleanContractTerms,
    iban: String(raw?.iban ?? fallback?.iban ?? '').trim(),
    bankName: String(raw?.bankName ?? fallback?.bankName ?? 'مصرف الراجحي').trim(),
    accountHolder: String(raw?.accountHolder ?? fallback?.accountHolder ?? '').trim(),
    ...((raw?.bankQrImage ?? fallback?.bankQrImage) ? { bankQrImage: String(raw?.bankQrImage ?? fallback?.bankQrImage) } : {}),
    defaultDeposit: Number(raw?.defaultDeposit ?? fallback?.defaultDeposit ?? 300) || 300,
    insuranceAmount: Number(raw?.insuranceAmount ?? fallback?.insuranceAmount ?? 500) || 500,
    checkInTimeText: String(raw?.checkInTimeText ?? fallback?.checkInTimeText ?? 'الساعة ٥ م'),
    checkOutTimeText: String(raw?.checkOutTimeText ?? fallback?.checkOutTimeText ?? 'الساعة ٢ م'),
    defaultBreakfastPrice:
      Number(raw?.defaultBreakfastPrice ?? fallback?.defaultBreakfastPrice ?? 150) || 150,
  };
}

export function normalizePropertiesList(
  list: unknown,
  seedDefaults: Property[] = []
): Property[] {
  if (!Array.isArray(list)) return [];
  const seedMap = new Map(seedDefaults.map((p) => [p.id, p]));
  return list
    .filter((item): item is Partial<Property> => Boolean(item && typeof item === 'object'))
    .map((item) => normalizeProperty(item, item.id ? seedMap.get(item.id) : undefined));
}

export function createSafeFallbackProperty(): Property {
  return normalizeProperty({
    id: 'fallback-property',
    name: 'عقار غير محدد',
    code: '#00000',
    isPublished: false,
  });
}

export function parseLocalDateKey(dateKey?: string): Date {
  if (!dateKey || typeof dateKey !== 'string') return new Date(NaN);
  const clean = dateKey.trim().split('T')[0];
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return new Date(NaN);
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

export function formatLocalDateKey(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayDateKey(timestamp?: number): string {
  return formatLocalDateKey(new Date(timestamp ?? Date.now()));
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const base = parseLocalDateKey(dateKey);
  if (Number.isNaN(base.getTime())) return dateKey;
  base.setDate(base.getDate() + days);
  return formatLocalDateKey(base);
}

export function getStayDateKeys(checkInDate: string, nightsOrCheckOut?: number | string): string[] {
  const start = parseLocalDateKey(checkInDate);
  if (Number.isNaN(start.getTime())) return [];
  if (typeof nightsOrCheckOut === 'string') {
    const end = parseLocalDateKey(nightsOrCheckOut);
    if (Number.isNaN(end.getTime()) || end <= start) {
      return [formatLocalDateKey(start)];
    }
    const keys: string[] = [];
    const curr = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    let guard = 0;
    while (curr < end && guard < 366) {
      keys.push(formatLocalDateKey(curr));
      curr.setDate(curr.getDate() + 1);
      guard += 1;
    }
    return keys.length > 0 ? keys : [formatLocalDateKey(start)];
  }
  const nights = Math.max(1, Math.round(Number(nightsOrCheckOut) || 1));
  const keys: string[] = [];
  for (let i = 0; i < nights; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    keys.push(formatLocalDateKey(d));
  }
  return keys;
}

export function parseDateOverrideKey(key: string): {
  propertyId: string;
  sectionId?: string;
  dateKey: string;
} {
  const lastUnderscore = key.lastIndexOf('_');
  if (lastUnderscore <= 0) {
    return { propertyId: key, dateKey: '' };
  }
  const dateKey = key.slice(lastUnderscore + 1);
  const prefix = key.slice(0, lastUnderscore);
  const firstUnderscore = prefix.indexOf('_');
  if (firstUnderscore > 0) {
    return {
      propertyId: prefix.slice(0, firstUnderscore),
      sectionId: prefix.slice(firstUnderscore + 1),
      dateKey,
    };
  }
  return { propertyId: prefix, dateKey };
}

export function formatBookedTargetsLabel(targets?: BookingTargetUnit[]): string {
  if (!targets || targets.length === 0) return '';
  return targets
    .map((t) => (t.sectionName ? `${t.propertyName} (${t.sectionName})` : t.propertyName))
    .join(' + ');
}

export function resolveMergedLinkedIds(prop?: Property | null): string[] {
  if (!prop) return [];
  return Array.from(
    new Set([
      ...(prop.mergedConfig?.linkedPropertyIds || []),
      ...(prop.mergedPropertyIds || []),
    ])
  ).filter((id) => Boolean(id) && id !== prop.id);
}

export function resolvePropertySelectableUnits(
  prop: Property | undefined | null,
  allProperties: Property[]
): Property[] {
  if (!prop) return [];
  const childUnits = allProperties.filter((p) => p.parentPropertyId === prop.id && p.id !== prop.id);
  const linkedIds = resolveMergedLinkedIds(prop);
  const linkedUnits = allProperties.filter((p) => linkedIds.includes(p.id) && p.id !== prop.id);
  const seen = new Set<string>();
  const combined: Property[] = [];
  [...childUnits, ...linkedUnits].forEach((u) => {
    if (!seen.has(u.id)) {
      seen.add(u.id);
      combined.push(u);
    }
  });
  return combined;
}

function getDirectOwnedUnitIds(prop: Property, allProperties: Property[]): string[] {
  const ownUnits = resolvePropertySelectableUnits(prop, allProperties);
  return ownUnits.map((u) => u.id);
}

export function doesBookingCoverTarget(
  booking: Booking,
  targetPropertyId: string,
  targetSectionId: string | undefined,
  allProperties: Property[]
): boolean {
  const normalizedTargetSec = targetSectionId && targetSectionId !== 'all' ? targetSectionId : undefined;
  const targetProp = allProperties.find((p) => p.id === targetPropertyId);
  const targetOwnedIds = targetProp ? getDirectOwnedUnitIds(targetProp, allProperties) : [];

  // 1. Booking with explicit multi-unit/section targets
  if (booking.bookedTargets && booking.bookedTargets.length > 0) {
    return booking.bookedTargets.some((t) => {
      const tSec = t.sectionId && t.sectionId !== 'all' ? t.sectionId : undefined;

      // Exact unit match
      if (t.propertyId === targetPropertyId) {
        if (!normalizedTargetSec) {
          if (targetPropertyId === 'al-taraf') {
            return !tSec || tSec === 'section-1';
          }
          return true;
        }
        return !tSec || tSec === normalizedTargetSec;
      }

      // If target is a parent/merged property, any booked constituent unit blocks the full parent/merged property
      if (!normalizedTargetSec && targetOwnedIds.includes(t.propertyId)) {
        return true;
      }

      // If target is a sub-unit inside a parent/merged target inside bookedTargets (as a whole unit)
      const bookedTargetProp = allProperties.find((p) => p.id === t.propertyId);
      if (bookedTargetProp && !tSec) {
        const bookedOwnedIds = getDirectOwnedUnitIds(bookedTargetProp, allProperties);
        if (bookedOwnedIds.includes(targetPropertyId)) {
          return true;
        }
      }

      return false;
    });
  }

  // 1b. Booking with explicit estateParts (split linked estate booking)
  if (booking.estateParts && booking.estateParts.length > 0) {
    return estateBookingBlocksUnit(booking, targetPropertyId, normalizedTargetSec || null);
  }

  // 2. Standard direct booking on targetPropertyId
  if (booking.propertyId === targetPropertyId) {
    const bSec = booking.sectionId && booking.sectionId !== 'all' ? booking.sectionId : undefined;
    const isMergedOrHamran =
      targetPropertyId === 'hamran' ||
      (targetProp?.isMergedProperty && targetProp.mergedConfig?.mergeType === 'internal_units');

    if (isMergedOrHamran) {
      if (!normalizedTargetSec) return true;
      return !bSec || bSec === normalizedTargetSec;
    }

    if (targetPropertyId === 'al-taraf') {
      if (!normalizedTargetSec) {
        return !bSec || bSec === 'section-1';
      }
      if (normalizedTargetSec === 'section-1') {
        return !bSec || bSec === 'section-1';
      }
      return !bSec || bSec === normalizedTargetSec;
    }

    if (!normalizedTargetSec) return true;
    return !bSec || bSec === normalizedTargetSec;
  }

  // 3. Target is a parent or merged property -> check if booking is on one of its owned units
  if (!normalizedTargetSec && targetOwnedIds.includes(booking.propertyId)) {
    return true;
  }

  // 4. Booking is directly on a full parent/merged property (without bookedTargets subset) -> blocks all owned units
  const bookedProp = allProperties.find((p) => p.id === booking.propertyId);
  if (bookedProp && (!booking.sectionId || booking.sectionId === 'all')) {
    const bookedOwnedIds = getDirectOwnedUnitIds(bookedProp, allProperties);
    if (bookedOwnedIds.includes(targetPropertyId)) {
      return true;
    }
  }

  return false;
}

export interface ContractVariableMeta {
  tag: string;
  label: string;
  sample: string;
}

export const CONTRACT_TEMPLATE_VARIABLES: ContractVariableMeta[] = [
  { tag: '{اسم_العميل}', label: 'اسم العميل', sample: 'خالد العتيبي' },
  { tag: '{رقم_الجوال}', label: 'رقم جوال العميل', sample: '0555123456' },
  { tag: '{رقم_الحجز}', label: 'رقم الحجز', sample: 'BK-2026-105' },
  { tag: '{اسم_العقار}', label: 'اسم العقار / الوحدة', sample: 'الترف' },
  { tag: '{اسم_القسم}', label: 'اسم القسم (إن وجد)', sample: 'القسم الأول' },
  { tag: '{تاريخ_الدخول}', label: 'تاريخ الدخول', sample: 'الخميس 15 أكتوبر 2026 م' },
  { tag: '{وقت_الدخول}', label: 'وقت الدخول', sample: 'الساعة 4:00 عصراً' },
  { tag: '{تاريخ_الخروج}', label: 'تاريخ الخروج', sample: 'الجمعة 16 أكتوبر 2026 م' },
  { tag: '{وقت_الخروج}', label: 'وقت الخروج', sample: 'الساعة 2:00 ظهراً' },
  { tag: '{عدد_الليالي}', label: 'عدد الليالي', sample: '1' },
  { tag: '{المبلغ_الإجمالي}', label: 'المبلغ الإجمالي', sample: '1200' },
  { tag: '{مبلغ_العربون}', label: 'العربون المدفوع', sample: '300' },
  { tag: '{المبلغ_المتبقي}', label: 'المبلغ المتبقي', sample: '900' },
  { tag: '{مبلغ_التأمين}', label: 'مبلغ التأمين', sample: '500' },
  { tag: '{شروط_العقد}', label: 'بنود الشروط والأحكام', sample: '1. يلتزم المستأجر بتسليم الاستراحة في الموعد المحدد.\n2. يُعاد مبلغ التأمين كاملاً عند التسليم.' },
  { tag: '{رقم_الإدارة}', label: 'واتساب الإدارة', sample: '0599525515' },
];

export function buildDefaultUnitContractTemplate(params: {
  unitLabel: string;
  sectionLabel?: string;
}): string {
  const headerName = params.sectionLabel
    ? `${params.unitLabel} - ${params.sectionLabel}`
    : params.unitLabel;

  return `عقد إيجار (${headerName}) 🏕️
رقم الحجز: {رقم_الحجز}
اسم العميل: {اسم_العميل}
رقم الجوال: {رقم_الجوال}
${params.sectionLabel ? 'القسم المحجوز: {اسم_القسم}\n' : ''}يوم الدخول: {تاريخ_الدخول} ({وقت_الدخول})
يوم الخروج: {تاريخ_الخروج} ({وقت_الخروج})
عدد الليالي: {عدد_الليالي}
المبلغ المتفق عليه: {المبلغ_الإجمالي} ريال
العربون المدفوع: {مبلغ_العربون} ريال
المتبقي عند الدخول: {المبلغ_المتبقي} ريال
التأمين المسترد: {مبلغ_التأمين} ريال

📌 الشروط والأحكام:
{شروط_العقد}

📱 واتساب إدارة شاليهات ماسة الرسمي: {رقم_الإدارة}`;
}

export function findMatchedSection(
  property?: Property,
  sectionId?: string,
  sectionName?: string
): PropertySection | undefined {
  if (!property?.sections || property.sections.length === 0) return undefined;
  if (sectionId && sectionId !== 'all') {
    const byId = property.sections.find((s) => s.id === sectionId);
    if (byId) return byId;
  }
  if (sectionName && sectionName.trim() && sectionName.trim() !== 'كامل العقار' && sectionName.trim() !== 'كامل الاستراحة') {
    const clean = sectionName.trim();
    const byName = property.sections.find(
      (s) => s.name.trim() === clean || s.title?.trim() === clean
    );
    if (byName) return byName;
  }
  return undefined;
}

/** الشروط الافتراضية عند عدم تخصيص شروط للعقار أو القسم */
export const DEFAULT_CONTRACT_TERMS: string[] = [
  'يلتزم المستأجر بالمحافظة على كافة مرافق الشاليه ومحتوياته وتسليمه في موعد الخروج المحدد.',
  'يُعاد مبلغ التأمين المسترد كاملاً عند المغادرة بعد معاينة الحارس وسلامة كافة المرافق والتجهيزات.',
  'العربون المدفوع غير قابل للاسترداد في حال إلغاء الحجز من طرف المستأجر.',
];

const normalizeTermText = (t: string) => String(t ?? '').replace(/\s+/g, ' ').trim();

/** شروط المجموعة: شروطها + شروط كل وحدة (والأقسام المختارة)، والشرط المتشابه يُسجَّل مرة واحدة فقط */
export function mergeGroupTerms(property?: Property, allProperties?: Property[]): string[] | null {
  if (!property?.isMergedProperty || !allProperties || allProperties.length === 0) return null;
  const ids =
    property.mergedPropertyIds && property.mergedPropertyIds.length > 0
      ? property.mergedPropertyIds
      : property.mergedConfig?.linkedPropertyIds || [];
  const units = ids
    .map((id) => allProperties.find((p) => p.id === id))
    .filter((p): p is Property => Boolean(p));
  if (units.length === 0) return null;
  const selections = property.mergedConfig?.sectionSelections || {};
  const lists: string[][] = [property.contractTerms || []];
  for (const u of units) {
    lists.push(u.contractTerms || []);
    const picked = selections[u.id];
    for (const s of u.sections || []) {
      if (!picked || picked.length === 0 || picked.includes(s.id)) lists.push(s.contractTerms || []);
    }
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const t = normalizeTermText(raw);
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
  return out.length > 0 ? out : null;
}

export function resolveContractTemplateAndTerms(params: {
  property?: Property;
  sectionId?: string;
  sectionName?: string;
  globalFallbackTemplate?: string;
  /** كل العقارات: تُستخدم لدمج شروط وحدات المجموعة عند حجز المجموعة كاملة */
  allProperties?: Property[];
}): {
  template: string;
  terms: string[];
  source: 'section' | 'property' | 'global';
  matchedSection?: PropertySection;
} {
  const { property, sectionId, sectionName, globalFallbackTemplate = '', allProperties } = params;
  const matchedSection = findMatchedSection(property, sectionId, sectionName);

  const defaultTerms = DEFAULT_CONTRACT_TERMS;

  const baseTerms =
    matchedSection?.contractTerms && matchedSection.contractTerms.length > 0
      ? matchedSection.contractTerms
      : property?.contractTerms && property.contractTerms.length > 0
      ? property.contractTerms
      : defaultTerms;

  const isFullGroupBooking = (!sectionId || sectionId === 'all') && !sectionName;
  const terms = (isFullGroupBooking ? mergeGroupTerms(property, allProperties) : null) ?? baseTerms;

  if (matchedSection?.contractTemplate && matchedSection.contractTemplate.trim()) {
    return {
      template: matchedSection.contractTemplate,
      terms,
      source: 'section',
      matchedSection,
    };
  }

  if (property?.contractTemplate && property.contractTemplate.trim()) {
    return {
      template: property.contractTemplate,
      terms,
      source: 'property',
      matchedSection,
    };
  }

  return {
    template: globalFallbackTemplate,
    terms,
    source: 'global',
    matchedSection,
  };
}

export function resolvePropertyHasSections(prop: Partial<Property>): boolean {
  if (prop.hasSections !== undefined) {
    return Boolean(prop.hasSections);
  }
  return Boolean(prop.sections && prop.sections.length > 0);
}

export function createDefaultSectionsForProperty(
  prop: Property,
  now: number = Date.now()
): PropertySection[] {
  return [
    {
      id: `sec-${now}-1`,
      name: 'القسم الأول',
      title: 'القسم الأول',
      subtitle: '',
      priceWeekday: Math.round((prop.basePriceWeekday || 1000) * 0.6),
      priceWeekend: Math.round((prop.basePriceWeekend || 1400) * 0.6),
      features: [],
      images: [...(prop.images || [])],
      coverImage: prop.coverImage,
      isAvailable: true,
      hasBreakfast: prop.hasBreakfast ?? false,
      hasCoordinatorServices: prop.hasCoordinatorServices ?? false,
    },
    {
      id: `sec-${now}-2`,
      name: 'القسم الثاني',
      title: 'القسم الثاني',
      subtitle: '',
      priceWeekday: Math.round((prop.basePriceWeekday || 1000) * 0.5),
      priceWeekend: Math.round((prop.basePriceWeekend || 1400) * 0.5),
      features: [],
      images: [...(prop.images || [])],
      coverImage: prop.coverImage,
      isAvailable: true,
      hasBreakfast: prop.hasBreakfast ?? false,
      hasCoordinatorServices: prop.hasCoordinatorServices ?? false,
    },
  ];
}

export function clonePropertySection(
  prop: Property,
  sec: PropertySection,
  now: number = Date.now()
): PropertySection {
  const newSecId = `sec-${now}-${Math.floor(100 + Math.random() * 900)}`;
  const newSecName = `${sec.name} (نسخة)`;
  return {
    ...sec,
    id: newSecId,
    name: newSecName,
    title: sec.title ? `${sec.title} (نسخة)` : newSecName,
    features: [...(sec.features || [])],
    images: [...(sec.images || [])],
    videoUrls: sec.videoUrls ? [...sec.videoUrls] : undefined,
    videoItems: sec.videoItems ? sec.videoItems.map((v) => ({ ...v })) : undefined,
    hasBreakfast: sec.hasBreakfast ?? prop.hasBreakfast ?? false,
    hasCoordinatorServices: sec.hasCoordinatorServices ?? prop.hasCoordinatorServices ?? false,
    contractTemplate: sec.contractTemplate,
    contractTerms: sec.contractTerms ? [...sec.contractTerms] : undefined,
  };
}

export function clonePropertyAsDuplicate(
  orig: Property,
  now: number = Date.now()
): Property {
  const randomCodeNum = Math.floor(10000 + Math.random() * 90000);
  const newId = `prop-${now}`;
  const newName = `${orig.name} (نسخة)`;
  const newCode = `#${randomCodeNum}`;

  const duplicatedSections = orig.sections?.map((sec, idx) => ({
    ...sec,
    id: `sec-${now}-${idx + 1}`,
    name: sec.name,
    title: sec.title,
    features: [...(sec.features || [])],
    images: [...(sec.images || [])],
    videoUrls: sec.videoUrls ? [...sec.videoUrls] : undefined,
    videoItems: sec.videoItems ? sec.videoItems.map((v) => ({ ...v })) : undefined,
    hasBreakfast: sec.hasBreakfast ?? orig.hasBreakfast ?? false,
    hasCoordinatorServices: sec.hasCoordinatorServices ?? orig.hasCoordinatorServices ?? false,
    contractTemplate: sec.contractTemplate,
    contractTerms: sec.contractTerms ? [...sec.contractTerms] : undefined,
  }));

  return {
    ...orig,
    id: newId,
    name: newName,
    code: newCode,
    isPublished: false,
    hasSections: resolvePropertyHasSections(orig),
    hasBreakfast: orig.hasBreakfast ?? false,
    hasCoordinatorServices: orig.hasCoordinatorServices ?? false,
    sections: duplicatedSections,
    subUnitsCount:
      duplicatedSections && duplicatedSections.length > 0
        ? duplicatedSections.length
        : orig.subUnitsCount || 1,
    images: [...(orig.images || [])],
    features: [...(orig.features || [])],
    contractTerms: [...(orig.contractTerms || [])],
    contractTemplate: orig.contractTemplate,
    videoUrls: orig.videoUrls ? [...orig.videoUrls] : undefined,
    videoItems: orig.videoItems ? orig.videoItems.map((v) => ({ ...v })) : undefined,
    customPricingPeriods: orig.customPricingPeriods
      ? orig.customPricingPeriods.map((c) => ({ ...c }))
      : undefined,
    specialAdminFeeBoxes: orig.specialAdminFeeBoxes
      ? orig.specialAdminFeeBoxes.map((s, idx) => ({
          ...s,
          id: `box-${now}-${idx + 1}`,
        }))
      : undefined,
  };
}

export type TransferMode =
  | 'section_to_property' // نقل قسم من عقار إلى عقار آخر كقسم
  | 'section_to_standalone' // فصل قسم إلى وحدة / عقار مستقل جديد
  | 'unit_to_property_section' // نقل وحدة/عقار إلى داخل عقار آخر كقسم (أو دمج أقسامه)
  | 'unit_to_unit'; // نقل مواصفات وأسعار وقالب عقد وحدة/قسم إلى وحدة/قسم آخر

export interface TransferUnitOrSectionParams {
  mode: TransferMode;
  sourcePropertyId: string;
  sourceSectionId?: string;
  targetPropertyId?: string;
  targetSectionId?: string;
  newName?: string;
  keepOriginal?: boolean; // الإبقاء على الأصل (نسخ ونقل) أم إزالته من المصدر
  moveAllSourceSections?: boolean; // في حالة نقل عقار يحتوي أقسام إلى عقار آخر: نقل أقسامه أم دمجه كقسم واحد
  transferBookings?: boolean; // تحديث الحجوزات المرتبطة لتنتقل للوجهة الجديدة
  now?: number;
}

export interface TransferUnitOrSectionResult {
  success: boolean;
  message: string;
  properties: Property[];
  bookings: Booking[];
  createdOrTargetPropertyId?: string;
  createdOrTargetSectionId?: string;
  removedSourcePropertyId?: string;
  movedBookingsCount: number;
}

export function executePropertyOrSectionTransfer(
  properties: Property[],
  bookings: Booking[],
  params: TransferUnitOrSectionParams
): TransferUnitOrSectionResult {
  const now = params.now ?? Date.now();
  const keepOriginal = Boolean(params.keepOriginal);
  const transferBookings = Boolean(params.transferBookings);

  const sourceProp = properties.find((p) => p.id === params.sourcePropertyId);
  if (!sourceProp) {
    return {
      success: false,
      message: 'الوحدة أو العقار المصدر غير موجود.',
      properties,
      bookings,
      movedBookingsCount: 0,
    };
  }

  const mergeUniqueVideoUrls = (base: string[] = [], extra: string[] = []): string[] => {
    const seen = new Set<string>();
    const merged: string[] = [];
    [...base, ...extra].forEach((u) => {
      const clean = (u || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        merged.push(clean);
      }
    });
    return merged;
  };

  const mergeUniqueVideoItems = (
    base: { title: string; url: string }[] = [],
    extra: { title: string; url: string }[] = []
  ): { title: string; url: string }[] => {
    const seen = new Set<string>();
    const merged: { title: string; url: string }[] = [];
    [...base, ...extra].forEach((item) => {
      const clean = (item?.url || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        merged.push({ title: item.title, url: clean });
      }
    });
    return merged;
  };

  let nextProperties: Property[] = properties.map((p): Property => ({
    ...p,
    coordinates: p.coordinates ? { ...p.coordinates } : { lat: 24.7136, lng: 46.6753 },
    seasonalPricing: p.seasonalPricing ? { ...p.seasonalPricing } : p.seasonalPricing,
    administrativeFees: p.administrativeFees
      ? {
          ...p.administrativeFees,
          customFees: p.administrativeFees.customFees?.map((cf) => ({ ...cf })),
        }
      : p.administrativeFees,
    breakfastPricing: p.breakfastPricing ? { ...p.breakfastPricing } : undefined,
    customPricingPeriods: p.customPricingPeriods?.map((c) => ({ ...c })),
    specialAdminFeeBoxes: p.specialAdminFeeBoxes?.map((b) => ({ ...b })),
    videoUrls: p.videoUrls ? [...p.videoUrls] : undefined,
    videoItems: p.videoItems ? p.videoItems.map((v) => ({ ...v })) : undefined,
    sections: p.sections
      ? p.sections.map(
          (s): PropertySection => ({
            ...s,
            features: [...(s.features || [])],
            images: [...(s.images || [])],
            videoUrls: s.videoUrls ? [...s.videoUrls] : undefined,
            videoItems: s.videoItems ? s.videoItems.map((v) => ({ ...v })) : undefined,
            contractTerms: s.contractTerms ? [...s.contractTerms] : undefined,
          })
        )
      : undefined,
    features: [...(p.features || [])],
    images: [...(p.images || [])],
    contractTerms: [...(p.contractTerms || [])],
  }));

  let nextBookings = [...bookings];
  let movedBookingsCount = 0;

  // 1) نقل قسم إلى عقار آخر كقسم
  if (params.mode === 'section_to_property') {
    if (!params.sourceSectionId) {
      return { success: false, message: 'يرجى تحديد القسم المراد نقله.', properties, bookings, movedBookingsCount: 0 };
    }
    if (!params.targetPropertyId || params.targetPropertyId === params.sourcePropertyId) {
      return { success: false, message: 'يرجى اختيار عقار وجهة مختلف عن العقار الحالي.', properties, bookings, movedBookingsCount: 0 };
    }

    const src = nextProperties.find((p) => p.id === params.sourcePropertyId)!;
    const tgt = nextProperties.find((p) => p.id === params.targetPropertyId);
    if (!tgt) {
      return { success: false, message: 'العقار المستهدف غير موجود.', properties, bookings, movedBookingsCount: 0 };
    }

    const srcSec = src.sections?.find((s) => s.id === params.sourceSectionId);
    if (!srcSec) {
      return { success: false, message: 'القسم المراد نقله غير موجود.', properties, bookings, movedBookingsCount: 0 };
    }

    const targetSecId = keepOriginal ? `sec-${now}-${Math.floor(100 + Math.random() * 900)}` : srcSec.id;
    const finalSecName = params.newName?.trim() || srcSec.name;
    const secImages = srcSec.images && srcSec.images.length > 0 ? [...srcSec.images] : [...(src.images || [])];
    const secVideoUrls =
      srcSec.videoUrls && srcSec.videoUrls.length > 0
        ? [...srcSec.videoUrls]
        : src.videoUrls
        ? [...src.videoUrls]
        : undefined;
    const secVideoItems =
      srcSec.videoItems && srcSec.videoItems.length > 0
        ? srcSec.videoItems.map((v) => ({ ...v }))
        : src.videoItems
        ? src.videoItems.map((v) => ({ ...v }))
        : undefined;

    const transferredSec: PropertySection = {
      ...srcSec,
      id: targetSecId,
      name: finalSecName,
      title: srcSec.title || finalSecName,
      features: [...(srcSec.features || [])],
      images: secImages,
      coverImage: srcSec.coverImage || src.coverImage,
      videoUrls: secVideoUrls,
      videoItems: secVideoItems,
      contractTerms: srcSec.contractTerms ? [...srcSec.contractTerms] : [...(src.contractTerms || [])],
      contractTemplate: srcSec.contractTemplate || src.contractTemplate,
      hasBreakfast: srcSec.hasBreakfast ?? src.hasBreakfast ?? false,
      hasCoordinatorServices: srcSec.hasCoordinatorServices ?? src.hasCoordinatorServices ?? false,
    };

    const existingTargetSections = tgt.sections ? [...tgt.sections] : [];
    const targetSections = [...existingTargetSections, transferredSec];

    nextProperties = nextProperties.map((p) => {
      if (p.id === tgt.id) {
        return {
          ...p,
          hasSections: true,
          sections: targetSections,
          subUnitsCount: targetSections.length,
          videoUrls: mergeUniqueVideoUrls(p.videoUrls, secVideoUrls),
          videoItems: mergeUniqueVideoItems(p.videoItems, secVideoItems),
        };
      }
      if (p.id === src.id && !keepOriginal) {
        const remaining = (p.sections || []).filter((s) => s.id !== srcSec.id);
        return {
          ...p,
          sections: remaining.length > 0 ? remaining : undefined,
          hasSections: remaining.length > 0,
          subUnitsCount: Math.max(1, remaining.length),
        };
      }
      return p;
    });

    if (transferBookings) {
      nextBookings = nextBookings.map((b) => {
        if (b.propertyId === src.id && (b.sectionId === srcSec.id || b.sectionName === srcSec.name)) {
          movedBookingsCount += 1;
          return {
            ...b,
            propertyId: tgt.id,
            propertyName: tgt.name,
            sectionId: targetSecId,
            sectionName: finalSecName,
          };
        }
        return b;
      });
    }

    return {
      success: true,
      message: keepOriginal
        ? `تم نسخ ونقل القسم (${finalSecName}) إلى عقار (${tgt.name}) مع الإبقاء على الأصل.`
        : `تم نقل القسم (${finalSecName}) من (${src.name}) إلى (${tgt.name}) بنجاح.`,
      properties: nextProperties,
      bookings: nextBookings,
      createdOrTargetPropertyId: tgt.id,
      createdOrTargetSectionId: targetSecId,
      movedBookingsCount,
    };
  }

  // 2) فصل قسم إلى عقار / وحدة مستقلة جديدة
  if (params.mode === 'section_to_standalone') {
    if (!params.sourceSectionId) {
      return { success: false, message: 'يرجى تحديد القسم المراد تحويله لوحدة مستقلة.', properties, bookings, movedBookingsCount: 0 };
    }
    const src = nextProperties.find((p) => p.id === params.sourcePropertyId)!;
    const srcSec = src.sections?.find((s) => s.id === params.sourceSectionId);
    if (!srcSec) {
      return { success: false, message: 'القسم المطلوب غير موجود.', properties, bookings, movedBookingsCount: 0 };
    }

    const newPropId = `prop-${now}`;
    const newPropName = params.newName?.trim() || `${src.name} - ${srcSec.name}`;
    const randomCodeNum = Math.floor(10000 + Math.random() * 90000);

    const standaloneVideoUrls =
      srcSec.videoUrls && srcSec.videoUrls.length > 0
        ? [...srcSec.videoUrls]
        : src.videoUrls
        ? [...src.videoUrls]
        : undefined;
    const standaloneVideoItems =
      srcSec.videoItems && srcSec.videoItems.length > 0
        ? srcSec.videoItems.map((v) => ({ ...v }))
        : src.videoItems
        ? src.videoItems.map((v) => ({ ...v }))
        : undefined;

    const standaloneProp: Property = {
      ...src,
      id: newPropId,
      name: newPropName,
      code: `#${randomCodeNum}`,
      propertyType: 'unit',
      parentPropertyId: undefined,
      subtitle: srcSec.subtitle || srcSec.title || src.subtitle,
      subUnitsCount: 1,
      hasSections: false,
      sections: undefined,
      basePriceWeekday: srcSec.priceWeekday || src.basePriceWeekday,
      basePriceWeekend: srcSec.priceWeekend || src.basePriceWeekend,
      seasonalPricing: {
        ...src.seasonalPricing,
        weekday: srcSec.priceWeekday || src.seasonalPricing.weekday,
        weekend: srcSec.priceWeekend || src.seasonalPricing.weekend,
      },
      coverImage: srcSec.coverImage || src.coverImage,
      images: srcSec.images && srcSec.images.length > 0 ? [...srcSec.images] : [...(src.images || [])],
      videoUrls: standaloneVideoUrls,
      videoItems: standaloneVideoItems,
      features: [],
      hasBreakfast: srcSec.hasBreakfast ?? src.hasBreakfast ?? false,
      hasCoordinatorServices: srcSec.hasCoordinatorServices ?? src.hasCoordinatorServices ?? false,
      contractTemplate: srcSec.contractTemplate || src.contractTemplate,
      contractTerms:
        srcSec.contractTerms && srcSec.contractTerms.length > 0
          ? [...srcSec.contractTerms]
          : [...(src.contractTerms || [])],
      ...(srcSec.bankName !== undefined ? { bankName: srcSec.bankName } : {}),
      ...(srcSec.accountHolder !== undefined ? { accountHolder: srcSec.accountHolder } : {}),
      ...(srcSec.iban !== undefined ? { iban: srcSec.iban } : {}),
      ...(srcSec.bankQrImage !== undefined ? { bankQrImage: srcSec.bankQrImage } : {}),
      isMergedProperty: false,
      mergedConfig: undefined,
      mergedPropertyIds: undefined,
    };

    nextProperties = nextProperties.map((p) => {
      if (p.id === src.id && !keepOriginal) {
        const remaining = (p.sections || []).filter((s) => s.id !== srcSec.id);
        return {
          ...p,
          sections: remaining.length > 0 ? remaining : undefined,
          hasSections: remaining.length > 0,
          subUnitsCount: Math.max(1, remaining.length),
        };
      }
      return p;
    });
    nextProperties.push(standaloneProp);

    if (transferBookings) {
      nextBookings = nextBookings.map((b) => {
        if (b.propertyId === src.id && (b.sectionId === srcSec.id || b.sectionName === srcSec.name)) {
          movedBookingsCount += 1;
          return {
            ...b,
            propertyId: newPropId,
            propertyName: newPropName,
            sectionId: undefined,
            sectionName: undefined,
          };
        }
        return b;
      });
    }

    return {
      success: true,
      message: keepOriginal
        ? `تم إنشاء وحدة مستقلة جديدة (${newPropName}) من القسم مع الإبقاء على القسم في (${src.name}).`
        : `تم فصل ونقل القسم (${srcSec.name}) ليصبح وحدة مستقلة باسم (${newPropName}) بنجاح.`,
      properties: nextProperties,
      bookings: nextBookings,
      createdOrTargetPropertyId: newPropId,
      movedBookingsCount,
    };
  }

  // 3) نقل وحدة/عقار كامل إلى داخل عقار آخر (كقسم أو دمج أقسامه)
  if (params.mode === 'unit_to_property_section') {
    if (!params.targetPropertyId || params.targetPropertyId === params.sourcePropertyId) {
      return { success: false, message: 'يرجى اختيار عقار وجهة مختلف عن العقار المصدر.', properties, bookings, movedBookingsCount: 0 };
    }
    const src = nextProperties.find((p) => p.id === params.sourcePropertyId)!;
    const tgt = nextProperties.find((p) => p.id === params.targetPropertyId);
    if (!tgt) {
      return { success: false, message: 'العقار المستهدف غير موجود.', properties, bookings, movedBookingsCount: 0 };
    }
    if (!keepOriginal && nextProperties.length <= 1) {
      return { success: false, message: 'لا يمكن إزالة العقار الوحيد في النظام، يرجى تفعيل خيار الإبقاء على الأصل.', properties, bookings, movedBookingsCount: 0 };
    }

    const srcHasSections = resolvePropertyHasSections(src) && src.sections && src.sections.length > 0;
    const existingTargetSections = tgt.sections ? [...tgt.sections] : [];
    let addedSections: PropertySection[] = [];

    if (srcHasSections && params.moveAllSourceSections) {
      addedSections = src.sections!.map((s, idx) => ({
        ...s,
        id: `sec-${now}-${idx + 1}`,
        name: s.name,
        title: s.title || s.name,
        features: [...(s.features || [])],
        images: s.images && s.images.length > 0 ? [...s.images] : [...(src.images || [])],
        coverImage: s.coverImage || src.coverImage,
        videoUrls:
          s.videoUrls && s.videoUrls.length > 0
            ? [...s.videoUrls]
            : src.videoUrls
            ? [...src.videoUrls]
            : undefined,
        videoItems:
          s.videoItems && s.videoItems.length > 0
            ? s.videoItems.map((v) => ({ ...v }))
            : src.videoItems
            ? src.videoItems.map((v) => ({ ...v }))
            : undefined,
        contractTerms: s.contractTerms && s.contractTerms.length > 0 ? [...s.contractTerms] : [...(src.contractTerms || [])],
        contractTemplate: s.contractTemplate || src.contractTemplate,
        hasBreakfast: s.hasBreakfast ?? src.hasBreakfast ?? false,
        hasCoordinatorServices: s.hasCoordinatorServices ?? src.hasCoordinatorServices ?? false,
      }));
    } else {
      const sectionName = params.newName?.trim() || src.name;
      const singleSecId = `sec-${now}-1`;
      addedSections = [
        {
          id: singleSecId,
          name: sectionName,
          title: src.subtitle || sectionName,
          subtitle: src.subtitle || `قسم ${sectionName}`,
          priceWeekday: src.basePriceWeekday,
          priceWeekend: src.basePriceWeekend,
          capacity: src.capacity,
          bedrooms: src.bedrooms,
          bathrooms: src.bathrooms,
          areaM2: src.areaM2,
          poolType: src.poolType,
          features: [...(src.features || [])],
          images: [...(src.images || [])],
          coverImage: src.coverImage,
          videoUrls: src.videoUrls ? [...src.videoUrls] : undefined,
          videoItems: src.videoItems ? src.videoItems.map((v) => ({ ...v })) : undefined,
          isAvailable: src.isPublished,
          hasBreakfast: src.hasBreakfast ?? false,
          hasCoordinatorServices: src.hasCoordinatorServices ?? false,
          contractTemplate: src.contractTemplate,
          contractTerms: [...(src.contractTerms || [])],
          ...(src.bankName ? { bankName: src.bankName } : {}),
          ...(src.accountHolder ? { accountHolder: src.accountHolder } : {}),
          ...(src.iban ? { iban: src.iban } : {}),
          ...(src.bankQrImage ? { bankQrImage: src.bankQrImage } : {}),
        },
      ];
    }

    const updatedTargetSections = [...existingTargetSections, ...addedSections];
    const extraVideoUrls = [
      ...(src.videoUrls || []),
      ...addedSections.flatMap((s) => s.videoUrls || []),
    ];
    const extraVideoItems = [
      ...(src.videoItems || []),
      ...addedSections.flatMap((s) => s.videoItems || []),
    ];

    nextProperties = nextProperties
      .filter((p) => keepOriginal || p.id !== src.id)
      .map((p) => {
        if (p.id === tgt.id) {
          return {
            ...p,
            hasSections: true,
            sections: updatedTargetSections,
            subUnitsCount: updatedTargetSections.length,
            videoUrls: mergeUniqueVideoUrls(p.videoUrls, extraVideoUrls),
            videoItems: mergeUniqueVideoItems(p.videoItems, extraVideoItems),
          };
        }
        if (!keepOriginal && p.parentPropertyId === src.id) {
          return { ...p, parentPropertyId: tgt.id };
        }
        return p;
      });

    if (transferBookings) {
      const fallbackSection = addedSections[0];
      nextBookings = nextBookings.map((b) => {
        if (b.propertyId === src.id) {
          movedBookingsCount += 1;
          const matchingTransferredSec =
            srcHasSections && params.moveAllSourceSections
              ? addedSections.find((as) => as.name === b.sectionName) || fallbackSection
              : fallbackSection;
          return {
            ...b,
            propertyId: tgt.id,
            propertyName: tgt.name,
            sectionId: matchingTransferredSec.id,
            sectionName: matchingTransferredSec.name,
          };
        }
        return b;
      });
    }

    return {
      success: true,
      message: keepOriginal
        ? `تم نسخ ونقل (${src.name}) كقسم داخل (${tgt.name}) مع الإبقاء على الوحدة الأصلية.`
        : `تم نقل (${src.name}) إلى داخل (${tgt.name}) كقسم مستقل بنجاح.`,
      properties: nextProperties,
      bookings: nextBookings,
      createdOrTargetPropertyId: tgt.id,
      createdOrTargetSectionId: addedSections[0]?.id,
      removedSourcePropertyId: keepOriginal ? undefined : src.id,
      movedBookingsCount,
    };
  }

  // 4) نقل من وحدة إلى وحدة أو قسم إلى قسم محدد (تحديث/استبدال بيانات ومواصفات وقالب العقد)
  if (params.mode === 'unit_to_unit') {
    if (!params.targetPropertyId) {
      return { success: false, message: 'يرجى تحديد الوحدة المستهدفة.', properties, bookings, movedBookingsCount: 0 };
    }
    if (
      params.targetPropertyId === params.sourcePropertyId &&
      (!params.targetSectionId || params.targetSectionId === params.sourceSectionId)
    ) {
      return { success: false, message: 'يرجى اختيار وحدة أو قسم مستهدف مختلف عن المصدر.', properties, bookings, movedBookingsCount: 0 };
    }

    const src = nextProperties.find((p) => p.id === params.sourcePropertyId)!;
    const tgt = nextProperties.find((p) => p.id === params.targetPropertyId);
    if (!tgt) {
      return { success: false, message: 'الوحدة المستهدفة غير موجودة.', properties, bookings, movedBookingsCount: 0 };
    }

    const srcSec = params.sourceSectionId ? src.sections?.find((s) => s.id === params.sourceSectionId) : undefined;
    const payload = {
      name: params.newName?.trim() || (srcSec ? srcSec.name : src.name),
      subtitle: srcSec ? srcSec.subtitle : src.subtitle,
      priceWeekday: srcSec ? srcSec.priceWeekday : src.basePriceWeekday,
      priceWeekend: srcSec ? srcSec.priceWeekend : src.basePriceWeekend,
      capacity: srcSec ? srcSec.capacity : src.capacity,
      bedrooms: srcSec ? srcSec.bedrooms : src.bedrooms,
      bathrooms: srcSec ? srcSec.bathrooms : src.bathrooms,
      areaM2: srcSec ? srcSec.areaM2 : src.areaM2,
      poolType: srcSec ? srcSec.poolType : src.poolType,
      features: srcSec ? [...(srcSec.features || [])] : [...(src.features || [])],
      images: srcSec && srcSec.images?.length ? [...srcSec.images] : [...src.images],
      coverImage: srcSec ? srcSec.coverImage || src.coverImage : src.coverImage,
      videoUrls: srcSec?.videoUrls?.length
        ? [...srcSec.videoUrls]
        : src.videoUrls
        ? [...src.videoUrls]
        : undefined,
      videoItems: srcSec?.videoItems?.length
        ? srcSec.videoItems.map((v) => ({ ...v }))
        : src.videoItems
        ? src.videoItems.map((v) => ({ ...v }))
        : undefined,
      hasBreakfast: srcSec ? (srcSec.hasBreakfast ?? src.hasBreakfast ?? false) : (src.hasBreakfast ?? false),
      hasCoordinatorServices: srcSec ? (srcSec.hasCoordinatorServices ?? src.hasCoordinatorServices ?? false) : (src.hasCoordinatorServices ?? false),
      breakfastPricing: src.breakfastPricing ? { ...src.breakfastPricing } : undefined,
      defaultBreakfastPrice: src.defaultBreakfastPrice,
      contractTemplate: srcSec ? (srcSec.contractTemplate || src.contractTemplate) : src.contractTemplate,
      contractTerms:
        srcSec?.contractTerms && srcSec.contractTerms.length > 0
          ? [...srcSec.contractTerms]
          : [...(src.contractTerms || [])],
    };

    const removeSourceProp = !keepOriginal && !srcSec && src.id !== tgt.id && nextProperties.length > 1;
    const removeSourceSec = !keepOriginal && Boolean(srcSec) && src.id !== tgt.id;

    nextProperties = nextProperties
      .filter((p) => !(removeSourceProp && p.id === src.id))
      .map((p) => {
        if (p.id === src.id && removeSourceSec && srcSec) {
          const remaining = (p.sections || []).filter((s) => s.id !== srcSec.id);
          return {
            ...p,
            sections: remaining.length > 0 ? remaining : undefined,
            hasSections: remaining.length > 0,
            subUnitsCount: Math.max(1, remaining.length),
          };
        }
        if (p.id === tgt.id) {
          if (params.targetSectionId && p.sections?.some((s) => s.id === params.targetSectionId)) {
            const updatedSecs = p.sections.map((s) =>
              s.id === params.targetSectionId
                ? {
                    ...s,
                    name: params.newName?.trim() || s.name,
                    subtitle: payload.subtitle,
                    priceWeekday: payload.priceWeekday,
                    priceWeekend: payload.priceWeekend,
                    capacity: payload.capacity,
                    bedrooms: payload.bedrooms,
                    bathrooms: payload.bathrooms,
                    areaM2: payload.areaM2,
                    poolType: payload.poolType,
                    features: payload.features,
                    images: payload.images,
                    coverImage: payload.coverImage,
                    videoUrls: payload.videoUrls,
                    videoItems: payload.videoItems,
                    hasBreakfast: payload.hasBreakfast,
                    hasCoordinatorServices: payload.hasCoordinatorServices,
                    contractTemplate: payload.contractTemplate,
                    contractTerms: payload.contractTerms,
                  }
                : s
            );
            return {
              ...p,
              sections: updatedSecs,
              videoUrls: mergeUniqueVideoUrls(p.videoUrls, payload.videoUrls),
              videoItems: mergeUniqueVideoItems(p.videoItems, payload.videoItems),
            };
          }

          return {
            ...p,
            name: params.newName?.trim() || p.name,
            subtitle: payload.subtitle,
            basePriceWeekday: payload.priceWeekday,
            basePriceWeekend: payload.priceWeekend,
            capacity: payload.capacity,
            bedrooms: payload.bedrooms,
            bathrooms: payload.bathrooms,
            areaM2: payload.areaM2,
            poolType: payload.poolType,
            features: payload.features,
            images: payload.images,
            coverImage: payload.coverImage,
            videoUrls: payload.videoUrls,
            videoItems: payload.videoItems,
            hasBreakfast: payload.hasBreakfast,
            hasCoordinatorServices: payload.hasCoordinatorServices,
            breakfastPricing: payload.breakfastPricing ?? p.breakfastPricing,
            defaultBreakfastPrice: payload.defaultBreakfastPrice ?? p.defaultBreakfastPrice,
            contractTemplate: payload.contractTemplate,
            contractTerms: payload.contractTerms,
          };
        }
        if (removeSourceProp && p.parentPropertyId === src.id) {
          return { ...p, parentPropertyId: tgt.id };
        }
        return p;
      });

    if (transferBookings) {
      nextBookings = nextBookings.map((b) => {
        const matchesSource = srcSec
          ? b.propertyId === src.id && (b.sectionId === srcSec.id || b.sectionName === srcSec.name)
          : b.propertyId === src.id;
        if (!matchesSource) return b;
        movedBookingsCount += 1;
        const targetSecObj = params.targetSectionId
          ? nextProperties.find((p) => p.id === tgt.id)?.sections?.find((s) => s.id === params.targetSectionId)
          : undefined;
        return {
          ...b,
          propertyId: tgt.id,
          propertyName: params.newName?.trim() || tgt.name,
          sectionId: targetSecObj ? targetSecObj.id : undefined,
          sectionName: targetSecObj ? targetSecObj.name : undefined,
        };
      });
    }

    return {
      success: true,
      message: `تم نقل وتحديث البيانات والمواصفات وقالب العقد إلى (${params.targetSectionId ? 'القسم المستهدف' : tgt.name}) بنجاح.`,
      properties: nextProperties,
      bookings: nextBookings,
      createdOrTargetPropertyId: tgt.id,
      createdOrTargetSectionId: params.targetSectionId,
      removedSourcePropertyId: removeSourceProp ? src.id : undefined,
      movedBookingsCount,
    };
  }

  return {
    success: false,
    message: 'نوع عملية النقل غير مدعوم.',
    properties,
    bookings,
    movedBookingsCount: 0,
  };
}

export interface MergedPropertyVideoItem {
  title: string;
  url: string;
  sourceLabel?: string;
  sectionId?: string;
}

export interface MergedSectionsSummary {
  isMergedFromSections: boolean;
  sectionNames: string[];
  sectionsLabel: string;
  combinedDescription: string;
  sectionDescriptions: {
    id: string;
    name: string;
    title?: string;
    subtitle: string;
    capacity: number;
    bedrooms: number;
    bathrooms: number;
    areaM2: number;
    poolType?: string;
    priceWeekday: number;
    priceWeekend: number;
    features: string[];
  }[];
  totalCapacity: number;
  totalBedrooms: number;
  totalBathrooms: number;
  totalAreaM2: number;
  combinedPoolType: string;
  combinedFeatures: string[];
  priceWeekday: number;
  priceWeekend: number;
}

export function shouldMergePropertySections(prop?: Partial<Property> | null): boolean {
  if (!prop) return false;
  return Boolean(resolvePropertyHasSections(prop) && prop.sections && prop.sections.length >= 2);
}

export function getFullUnitSectionPrices(
  prop: Partial<Property>,
  allProperties: Property[] = []
): { weekday: number; weekend: number } {
  const linkedIds = resolveMergedLinkedIds(prop as Property);
  if (linkedIds.length > 0 && allProperties.length > 0) {
    let weekdaySum = 0;
    let weekendSum = 0;
    linkedIds.forEach((id) => {
      const linkedProp = allProperties.find((p) => p.id === id);
      if (linkedProp) {
        const lpPrices = getFullUnitSectionPrices(linkedProp, allProperties);
        weekdaySum += lpPrices.weekday;
        weekendSum += lpPrices.weekend;
      }
    });
    return {
      weekday: weekdaySum > 0 ? weekdaySum : Number(prop.basePriceWeekday) || 0,
      weekend: weekendSum > 0 ? weekendSum : Number(prop.basePriceWeekend) || 0,
    };
  }
  if (shouldMergePropertySections(prop) && prop.sections) {
    const weekdaySum = prop.sections.reduce((acc, s) => acc + (Number(s.priceWeekday) || 0), 0);
    const weekendSum = prop.sections.reduce((acc, s) => acc + (Number(s.priceWeekend) || 0), 0);
    return {
      weekday: weekdaySum > 0 ? weekdaySum : Number(prop.basePriceWeekday) || 0,
      weekend: weekendSum > 0 ? weekendSum : Number(prop.basePriceWeekend) || 0,
    };
  }
  return {
    weekday: Number(prop.basePriceWeekday) || 0,
    weekend: Number(prop.basePriceWeekend) || 0,
  };
}

export function getFullUnitMergedSummary(prop?: Partial<Property> | null): MergedSectionsSummary {
  const safeProp: Property = prop ? normalizeProperty(prop) : createSafeFallbackProperty();
  const prices = getFullUnitSectionPrices(safeProp);

  if (shouldMergePropertySections(safeProp) && safeProp.sections) {
    const secs = safeProp.sections;
    const sectionNames = secs.map((s) => s.name).filter(Boolean);
    const sectionsLabel = sectionNames.join(' + ');

    const sectionDescriptions = secs.map((s) => ({
      id: s.id,
      name: s.name,
      title: s.title,
      subtitle: (s.subtitle || '').trim(),
      capacity: Number(s.capacity) || 0,
      bedrooms: Number(s.bedrooms) || 0,
      bathrooms: Number(s.bathrooms) || 0,
      areaM2: Number(s.areaM2) || 0,
      poolType: s.poolType,
      priceWeekday: Number(s.priceWeekday) || 0,
      priceWeekend: Number(s.priceWeekend) || 0,
      features: Array.isArray(s.features) ? s.features : [],
    }));

    const combinedDescription =
      sectionDescriptions
        .map((s) => {
          const heading = s.title && s.title !== s.name ? `${s.name} (${s.title})` : s.name;
          return s.subtitle ? `• ${heading}: ${s.subtitle}` : `• ${heading}`;
        })
        .join('\n') || safeProp.subtitle;

    const totalCapacity = sectionDescriptions.reduce((acc, s) => acc + s.capacity, 0) || (safeProp.capacity || 0);
    const totalBedrooms = sectionDescriptions.reduce((acc, s) => acc + s.bedrooms, 0) || (safeProp.bedrooms || 0);
    const totalBathrooms = sectionDescriptions.reduce((acc, s) => acc + s.bathrooms, 0) || (safeProp.bathrooms || 0);
    const totalAreaM2 = sectionDescriptions.reduce((acc, s) => acc + s.areaM2, 0) || (safeProp.areaM2 || 0);

    const poolParts = Array.from(
      new Set(sectionDescriptions.map((s) => (s.poolType || '').trim()).filter(Boolean))
    );
    const combinedPoolType = poolParts.length > 0 ? poolParts.join(' + ') : (safeProp.poolType || '');

    const featuresSet = new Set<string>();
    const combinedFeatures: string[] = [];
    [...sectionDescriptions.flatMap((s) => s.features), ...(safeProp.features || [])].forEach((feat) => {
      const clean = String(feat || '').trim();
      if (clean && !featuresSet.has(clean)) {
        featuresSet.add(clean);
        combinedFeatures.push(clean);
      }
    });

    return {
      isMergedFromSections: true,
      sectionNames,
      sectionsLabel,
      combinedDescription,
      sectionDescriptions,
      totalCapacity,
      totalBedrooms,
      totalBathrooms,
      totalAreaM2,
      combinedPoolType,
      combinedFeatures,
      priceWeekday: prices.weekday,
      priceWeekend: prices.weekend,
    };
  }

  return {
    isMergedFromSections: false,
    sectionNames: [],
    sectionsLabel: safeProp.name,
    combinedDescription: safeProp.subtitle,
    sectionDescriptions: [],
    totalCapacity: safeProp.capacity || 0,
    totalBedrooms: safeProp.bedrooms || 0,
    totalBathrooms: safeProp.bathrooms || 0,
    totalAreaM2: safeProp.areaM2 || 0,
    combinedPoolType: safeProp.poolType || '',
    combinedFeatures: [...(safeProp.features || [])],
    priceWeekday: prices.weekday,
    priceWeekend: prices.weekend,
  };
}

export function getCombinedPropertyVideos(
  prop?: Partial<Property> | null,
  activeSection?: PropertySection | null
): MergedPropertyVideoItem[] {
  if (!prop) return [];
  const seen = new Set<string>();
  const list: MergedPropertyVideoItem[] = [];

  const pushMedia = (
    label: string,
    items?: { title: string; url: string }[],
    urls?: string[],
    sectionId?: string
  ) => {
    (items || []).forEach((item, idx) => {
      const cleanUrl = extractImageUrl(item?.url ?? item);
      if (cleanUrl && !seen.has(cleanUrl)) {
        seen.add(cleanUrl);
        list.push({
          title: item?.title || `فيديو ${label} ${idx + 1}`,
          url: cleanUrl,
          sourceLabel: label,
          sectionId,
        });
      }
    });
    (urls || []).forEach((rawUrl, idx) => {
      const cleanUrl = extractImageUrl(rawUrl);
      if (cleanUrl && !seen.has(cleanUrl)) {
        seen.add(cleanUrl);
        list.push({
          title: `فيديو ${label} #${idx + 1}`,
          url: cleanUrl,
          sourceLabel: label,
          sectionId,
        });
      }
    });
  };

  if (activeSection) {
    pushMedia(activeSection.name, activeSection.videoItems, activeSection.videoUrls, activeSection.id);
  } else if (resolvePropertyHasSections(prop) && prop.sections && prop.sections.length > 0) {
    prop.sections.forEach((sec) => {
      pushMedia(sec.name, sec.videoItems, sec.videoUrls, sec.id);
    });
  }

  pushMedia(prop.name || 'العقار', prop.videoItems, prop.videoUrls, undefined);
  return list;
}

export function getCombinedPropertyImages(
  prop?: Partial<Property> | null,
  activeSection?: PropertySection | null
): string[] {
  if (!prop) return [];
  const seen = new Set<string>();
  const imgs: string[] = [];
  const pushImgs = (arr?: unknown[]) => {
    (arr || []).forEach((item) => {
      const clean = extractImageUrl(item);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        imgs.push(clean);
      }
    });
  };

  if (activeSection) {
    pushImgs(activeSection.images as unknown[]);
  } else if (resolvePropertyHasSections(prop) && prop.sections && prop.sections.length > 0) {
    prop.sections.forEach((sec) => {
      pushImgs(sec.images as unknown[]);
    });
  }
  pushImgs(prop.images as unknown[]);
  const cover = extractImageUrl(prop.coverImage);
  if (imgs.length === 0 && cover) {
    imgs.push(cover);
  }
  return imgs;
}

export function isWeekendDateKey(dateKey: string): boolean {
  const d = parseLocalDateKey(dateKey);
  if (Number.isNaN(d.getTime())) return false;
  const day = d.getDay();
  return day === 4 || day === 5;
}

export function isMultiSectionFullUnitMode(
  prop?: Partial<Property> | null,
  activeSection?: PropertySection | null,
  selectedTargetsCount = 0
): boolean {
  return selectedTargetsCount === 0 && !activeSection && shouldMergePropertySections(prop);
}

export function getSectionEffectiveDatePrice(
  prop: Pick<Property, 'id'>,
  section: PropertySection,
  dateKey: string,
  dateOverrides: Record<string, DateOverride>
): number {
  const secOverride = dateOverrides[`${prop.id}_${section.id}_${dateKey}`];
  if (secOverride?.price !== undefined) {
    return Math.max(0, Number(secOverride.price) || 0);
  }
  const isWk = isWeekendDateKey(dateKey);
  return Math.max(0, Number(isWk ? section.priceWeekend : section.priceWeekday) || 0);
}

export function getFullUnitEffectiveDatePrice(
  prop: Property,
  dateKey: string,
  dateOverrides: Record<string, DateOverride>,
  allProperties: Property[] = []
): {
  total: number;
  weekdayBaseSum: number;
  weekendBaseSum: number;
  sectionPrices: { id: string; name: string; price: number }[];
} {
  const linkedIds = resolveMergedLinkedIds(prop);
  if (linkedIds.length > 0 && allProperties.length > 0) {
    let totalSum = 0;
    let weekdaySum = 0;
    let weekendSum = 0;
    const sectionPrices: { id: string; name: string; price: number }[] = [];
    linkedIds.forEach((id) => {
      const linkedProp = allProperties.find((p) => p.id === id);
      if (linkedProp) {
        const lpEffective = getFullUnitEffectiveDatePrice(linkedProp, dateKey, dateOverrides, allProperties);
        totalSum += lpEffective.total;
        weekdaySum += lpEffective.weekdayBaseSum;
        weekendSum += lpEffective.weekendBaseSum;
        if (lpEffective.sectionPrices.length > 0) {
          sectionPrices.push(...lpEffective.sectionPrices);
        } else {
          sectionPrices.push({
            id: linkedProp.id,
            name: linkedProp.name,
            price: lpEffective.total,
          });
        }
      }
    });
    const basePrices = getFullUnitSectionPrices(prop, allProperties);
    const propOverride = dateOverrides[`${prop.id}_${dateKey}`];
    const finalTotal =
      propOverride?.price !== undefined
        ? Math.max(0, Number(propOverride.price) || 0)
        : totalSum > 0
        ? totalSum
        : Math.max(0, Number(isWeekendDateKey(dateKey) ? prop.basePriceWeekend : prop.basePriceWeekday) || 0);

    return {
      total: finalTotal,
      weekdayBaseSum: weekdaySum > 0 ? weekdaySum : basePrices.weekday,
      weekendBaseSum: weekendSum > 0 ? weekendSum : basePrices.weekend,
      sectionPrices,
    };
  }

  const basePrices = getFullUnitSectionPrices(prop, allProperties);
  if (shouldMergePropertySections(prop) && prop.sections) {
    const sectionPrices = prop.sections.map((sec) => ({
      id: sec.id,
      name: sec.name,
      price: getSectionEffectiveDatePrice(prop, sec, dateKey, dateOverrides),
    }));
    const total = sectionPrices.reduce((sum, item) => sum + item.price, 0);
    return {
      total,
      weekdayBaseSum: basePrices.weekday,
      weekendBaseSum: basePrices.weekend,
      sectionPrices,
    };
  }

  const propOverride = dateOverrides[`${prop.id}_${dateKey}`];
  const isWk = isWeekendDateKey(dateKey);
  const fallback = isWk
    ? prop.seasonalPricing?.weekend || basePrices.weekend || prop.basePriceWeekend
    : prop.seasonalPricing?.weekday || basePrices.weekday || prop.basePriceWeekday;
  const total =
    propOverride?.price !== undefined
      ? Math.max(0, Number(propOverride.price) || 0)
      : Math.max(0, Number(fallback) || 0);

  return {
    total,
    weekdayBaseSum: basePrices.weekday,
    weekendBaseSum: basePrices.weekend,
    sectionPrices: [],
  };
}

export function areBookingTargetsEqual(
  a: BookingTargetUnit[] = [],
  b: BookingTargetUnit[] = []
): boolean {
  if (a.length !== b.length) return false;
  const toKey = (t: BookingTargetUnit) => `${t.propertyId}::${t.sectionId && t.sectionId !== 'all' ? t.sectionId : ''}`;
  const setA = new Set(a.map(toKey));
  if (setA.size !== b.length) return false;
  return b.every((t) => setA.has(toKey(t)));
}

export function getMergedQuickPackages(
  prop: Property | undefined | null,
  allProperties: Property[] = []
): MergedQuickPackage[] {
  if (!prop) return [];
  const selectableUnits = resolvePropertySelectableUnits(prop, allProperties);
  const packages: MergedQuickPackage[] = [];

  // Admin-configured custom quick packages (if any) come first or get merged uniquely
  const customPackages = prop.mergedConfig?.quickPackages || [];

  if (selectableUnits.length === 0) {
    return customPackages;
  }

  // Always include the "Full Merged Property" option first
  const fullNamesLabel = selectableUnits.map((u) => u.name).join(' + ');
  packages.push({
    id: `pkg-full-${prop.id}`,
    label: `كامل ${prop.name}`,
    description: fullNamesLabel,
    targets: [],
    isFullPackage: true,
  });

  // For each constituent unit that has sections (e.g., الترف -> القسم الأول، القسم الثاني),
  // generate quick combinations combining ALL other constituent units + each individual section!
  const sectionedUnits = selectableUnits.filter((u) => u.sections && u.sections.length >= 2);
  if (sectionedUnits.length > 0 && selectableUnits.length >= 2) {
    sectionedUnits.forEach((secUnit) => {
      const otherWholeUnits = selectableUnits.filter((u) => u.id !== secUnit.id);
      (secUnit.sections || []).forEach((sec) => {
        const targets: BookingTargetUnit[] = [
          ...otherWholeUnits.map((ou) => ({
            propertyId: ou.id,
            propertyName: ou.name,
          })),
          {
            propertyId: secUnit.id,
            propertyName: secUnit.name,
            sectionId: sec.id,
            sectionName: sec.name,
          },
        ];
        const comboLabel = [
          ...otherWholeUnits.map((ou) => ou.name),
          `${sec.name} (${secUnit.name})`,
        ].join(' + ');

        packages.push({
          id: `pkg-${secUnit.id}-${sec.id}`,
          label: comboLabel,
          description: `${prop.name}: ${comboLabel}`,
          targets,
          isFullPackage: false,
        });
      });
    });
  }

  // Append any custom configured packages without duplicating target sets
  customPackages.forEach((cp) => {
    if (!packages.some((existing) => areBookingTargetsEqual(existing.targets, cp.targets))) {
      packages.push(cp);
    }
  });

  return packages;
}

export function getTargetsEffectiveDatePrice(
  targets: BookingTargetUnit[],
  dateKey: string,
  dateOverrides: Record<string, DateOverride>,
  allProperties: Property[] = [],
  fallbackProp?: Property
): {
  total: number;
  breakdown: { key: string; label: string; price: number }[];
} {
  const isWk = isWeekendDateKey(dateKey);
  const breakdown: { key: string; label: string; price: number }[] = [];

  for (const target of targets) {
    const unitProp = allProperties.find((p) => p.id === target.propertyId) || fallbackProp;
    if (!unitProp) continue;

    let price = 0;
    if (target.sectionId && target.sectionId !== 'all') {
      const sec = unitProp.sections?.find((s) => s.id === target.sectionId);
      if (sec) {
        price = getSectionEffectiveDatePrice(unitProp, sec, dateKey, dateOverrides);
      } else {
        const secOv = dateOverrides[`${target.propertyId}_${target.sectionId}_${dateKey}`];
        price = secOv?.price !== undefined
          ? Math.max(0, Number(secOv.price) || 0)
          : Math.max(0, Number(isWk ? unitProp.basePriceWeekend : unitProp.basePriceWeekday) || 0);
      }
    } else if (shouldMergePropertySections(unitProp) || resolveMergedLinkedIds(unitProp).length > 0) {
      price = getFullUnitEffectiveDatePrice(unitProp, dateKey, dateOverrides, allProperties).total;
    } else {
      const ov = dateOverrides[`${target.propertyId}_${dateKey}`];
      price = ov?.price !== undefined
        ? Math.max(0, Number(ov.price) || 0)
        : Math.max(0, Number(isWk ? unitProp.basePriceWeekend : unitProp.basePriceWeekday) || 0);
    }

    const label = target.sectionName ? `${target.propertyName} (${target.sectionName})` : target.propertyName;
    breakdown.push({
      key: `${target.propertyId}_${target.sectionId || 'all'}`,
      label,
      price,
    });
  }

  return {
    total: breakdown.reduce((sum, item) => sum + item.price, 0),
    breakdown,
  };
}

export function checkTargetsDateConflict(
  targets: BookingTargetUnit[],
  dateKey: string,
  bookings: Booking[],
  allProperties: Property[] = []
): {
  isBooked: boolean;
  booking?: Booking;
  bookedPropertyName: string;
  reasonText: string;
} {
  for (const t of targets) {
    const matchedBooking = bookings.find((b) => {
      if (b.status === 'cancelled' || (b.isSpecialBooking && !b.isSupervisorBooking)) return false;
      if (!(dateKey >= b.checkInDate && dateKey < b.checkOutDate)) return false;
      return doesBookingCoverTarget(b, t.propertyId, t.sectionId, allProperties);
    });
    if (matchedBooking) {
      const targetLabel = t.sectionName ? `${t.propertyName} (${t.sectionName})` : t.propertyName;
      return {
        isBooked: true,
        booking: matchedBooking,
        bookedPropertyName: targetLabel,
        reasonText: `محجوز في "${targetLabel}"`,
      };
    }
  }
  return {
    isBooked: false,
    booking: undefined,
    bookedPropertyName: '',
    reasonText: '',
  };
}

export type PropertyKind = 'estate' | 'unit';

export function getPropertyKind(p: {
  isMergedProperty?: boolean;
  mergedConfig?: { mergeType?: string; linkedPropertyIds?: string[] };
  mergedPropertyIds?: string[];
}): PropertyKind {
  const t = p.mergedConfig?.mergeType;
  if (p.isMergedProperty && t === 'internal_units') return 'estate';
  if (t === 'linked_properties' || (!t && p.mergedPropertyIds?.length)) return 'estate';
  return 'unit';
}

export function getChildCount(p: {
  sections?: unknown[];
  mergedConfig?: { mergeType?: string; linkedPropertyIds?: string[] };
  mergedPropertyIds?: string[];
}): number {
  const t = p.mergedConfig?.mergeType;
  if (t === 'linked_properties' || (!t && p.mergedPropertyIds?.length)) {
    return (p.mergedConfig?.linkedPropertyIds || p.mergedPropertyIds || []).length;
  }
  return p.sections?.length || 0;
}

export function getHierarchyLabels(kind: PropertyKind) {
  return kind === 'estate'
    ? { self: 'عقار', child: 'وحدة', childPlural: 'وحدات', childAdd: 'إضافة وحدة جديدة', whole: 'كامل العقار' }
    : { self: 'وحدة', child: 'قسم', childPlural: 'أقسام', childAdd: 'إضافة قسم جديد', whole: 'كامل الوحدة' };
}

export function describeChildrenCount(kind: PropertyKind, count: number): string {
  if (kind === 'estate') {
    if (count <= 0) return 'بدون وحدات';
    if (count === 1) return 'وحدة واحدة';
    if (count === 2) return 'وحدتان';
    return `${count} وحدات`;
  }
  if (count <= 1) return 'قسم واحد';
  if (count === 2) return 'قسمان';
  return `${count} أقسام`;
}

export function getWholeSectionIds(
  p?: { id?: string; sections?: { id: string }[] } | null,
  fallbackPropertyId?: string
): string[] {
  const ids = (p?.sections || []).map((s) => s.id);
  if (ids.length >= 2) return ids;
  const pid = p?.id || fallbackPropertyId;
  if (pid === 'hamran') return ['hamran-alma', 'hamran-naya'];
  if (pid === 'al-taraf') return ['section-1', 'section-2'];
  return [];
}

export interface EstateOption {
  key: string;
  propertyId: string;
  sectionId: string;
  label: string;
  weekday: number;
  weekend: number;
}

const linkedIdsOf = (p?: Property | null): string[] => {
  if (!p) return [];
  const t = p.mergedConfig?.mergeType;
  if (t === 'linked_properties' || (!t && p.mergedPropertyIds?.length)) {
    return p.mergedConfig?.linkedPropertyIds || p.mergedPropertyIds || [];
  }
  return [];
};

export function findEstateParent(selected: Property | undefined | null, all: Property[]): Property | null {
  if (!selected) return null;
  if (linkedIdsOf(selected).length > 0) return selected;
  return all.find((p) => p.id !== selected.id && linkedIdsOf(p).includes(selected.id)) || null;
}

export function getEstateOptions(parent: Property, all: Property[]): EstateOption[] {
  const opts: EstateOption[] = [];
  linkedIdsOf(parent).forEach((id) => {
    const u = all.find((x) => x.id === id);
    if (!u) return;
    const secs = u.sections || [];
    if (secs.length >= 2) {
      secs.forEach((sec) =>
        opts.push({
          key: `${u.id}:${sec.id}`,
          propertyId: u.id,
          sectionId: sec.id,
          label: `${u.name} — ${sec.name}`,
          weekday: sec.priceWeekday,
          weekend: sec.priceWeekend,
        })
      );
      opts.push({
        key: `${u.id}:all`,
        propertyId: u.id,
        sectionId: 'all',
        label: `${u.name} كامل (كل الأقسام معاً)`,
        weekday: secs.reduce((a, x) => a + (Number(x.priceWeekday) || 0), 0),
        weekend: secs.reduce((a, x) => a + (Number(x.priceWeekend) || 0), 0),
      });
    } else {
      opts.push({
        key: `${u.id}:all`,
        propertyId: u.id,
        sectionId: 'all',
        label: u.name,
        weekday: u.basePriceWeekday,
        weekend: u.basePriceWeekend,
      });
    }
  });
  return opts;
}

export const isLinkedEstate = (p?: Property | null): boolean => linkedIdsOf(p).length > 0;

export function getUnitNightPrice(
  unit: Property,
  dateKey: string,
  overrides: Record<string, { price?: number } | undefined>
): number {
  const wk = isWeekendDateKey(dateKey);
  const secs = unit.sections || [];
  if (secs.length >= 2) {
    return secs.reduce(
      (sum, sec) => sum + (overrides[`${unit.id}_${sec.id}_${dateKey}`]?.price ?? (wk ? sec.priceWeekend : sec.priceWeekday) ?? 0),
      0
    );
  }
  return overrides[`${unit.id}_${dateKey}`]?.price ?? (wk ? unit.basePriceWeekend : unit.basePriceWeekday);
}

export function getEstateNightPrice(
  estate: Property,
  all: Property[],
  overrides: Record<string, { price?: number } | undefined>,
  dateKey: string
): number {
  return linkedIdsOf(estate).reduce((sum, id) => {
    const u = all.find((x) => x.id === id);
    return sum + (u ? getUnitNightPrice(u, dateKey, overrides) : 0);
  }, 0);
}

export type { EstatePartRef };
type PriceOverrides = Record<string, { price?: number } | undefined>;

export function getEstateParts(estate: Property, all: Property[]): EstatePartRef[] {
  const parts: EstatePartRef[] = [];
  linkedIdsOf(estate).forEach((id) => {
    const u = all.find((x) => x.id === id);
    if (!u) return;
    const secs = u.sections || [];
    if (secs.length >= 2) {
      secs.forEach((sec) => parts.push({ propertyId: u.id, sectionId: sec.id, label: `${u.name} — ${sec.name}` }));
    } else {
      parts.push({ propertyId: u.id, sectionId: 'all', label: u.name });
    }
  });
  return parts;
}

export const partKey = (p: { propertyId: string; sectionId: string }) => `${p.propertyId}:${p.sectionId}`;

export function describeEstateParts(selected: EstatePartRef[], estate: Property, all: Property[]): string {
  const bits: string[] = [];
  linkedIdsOf(estate).forEach((id) => {
    const u = all.find((x) => x.id === id);
    if (!u) return;
    const chosen = selected.filter((p) => p.propertyId === u.id);
    if (chosen.length === 0) return;
    const secs = u.sections || [];
    if (secs.length >= 2) {
      if (chosen.length === secs.length) bits.push(`${u.name} كامل`);
      else {
        const names = chosen.map((c) => secs.find((s) => s.id === c.sectionId)?.name || c.sectionId);
        bits.push(`${u.name} (${names.join(' + ')})`);
      }
    } else {
      bits.push(u.name);
    }
  });
  return bits.join(' + ');
}

export function getPartNightPrice(part: EstatePartRef, all: Property[], overrides: PriceOverrides, dateKey: string): number {
  const u = all.find((x) => x.id === part.propertyId);
  if (!u) return 0;
  const wk = isWeekendDateKey(dateKey);
  if (part.sectionId !== 'all') {
    const sec = (u.sections || []).find((s) => s.id === part.sectionId);
    if (!sec) return 0;
    return overrides[`${u.id}_${sec.id}_${dateKey}`]?.price ?? (wk ? sec.priceWeekend : sec.priceWeekday) ?? 0;
  }
  return overrides[`${u.id}_${dateKey}`]?.price ?? (wk ? u.basePriceWeekend : u.basePriceWeekday);
}

export function getPartsNightPrice(parts: EstatePartRef[], all: Property[], overrides: PriceOverrides, dateKey: string): number {
  return parts.reduce((sum, p) => sum + getPartNightPrice(p, all, overrides, dateKey), 0);
}

/** الرسوم الإدارية لليلة واحدة لجزء من عقار مدمج (تخصيص اليوم ثم رسوم الوحدة الافتراضية) */
export function getPartAdminFee(part: EstatePartRef, all: Property[], overrides: PriceOverrides, dateKey: string): number {
  const u = all.find((x) => x.id === part.propertyId);
  if (!u) return 0;
  const ovs = overrides as Record<string, { adminFee?: number } | undefined>;
  const ov = (part.sectionId !== 'all' ? ovs[`${u.id}_${part.sectionId}_${dateKey}`] : undefined) || ovs[`${u.id}_${dateKey}`];
  if (ov?.adminFee !== undefined) return Math.max(0, Number(ov.adminFee) || 0);
  return isWeekendDateKey(dateKey) ? (u.administrativeFees?.weekend ?? 150) : (u.administrativeFees?.weekday ?? 100);
}

/** مجموع الرسوم الإدارية لليلة واحدة لكل الوحدات المختارة في حجز المجموعة (رسوم كل وحدة تُحتسب مرة واحدة) */
export function getPartsAdminFee(parts: EstatePartRef[], all: Property[], overrides: PriceOverrides, dateKey: string): number {
  const seen = new Set<string>();
  let sum = 0;
  parts.forEach((p) => {
    if (seen.has(p.propertyId)) return;
    seen.add(p.propertyId);
    sum += getPartAdminFee(p, all, overrides, dateKey);
  });
  return sum;
}

export function bookingOccupiesPart(
  b: { propertyId: string; sectionId?: string; estateParts?: EstatePartRef[]; bookedTargets?: BookingTargetUnit[] },
  part: EstatePartRef,
  estate: Property
): boolean {
  if (b.propertyId === part.propertyId) {
    if (part.sectionId === 'all') return true;
    return !b.sectionId || b.sectionId === 'all' || b.sectionId === part.sectionId;
  }
  if (b.bookedTargets && b.bookedTargets.length > 0) {
    return b.bookedTargets.some((t) => {
      if (t.propertyId !== part.propertyId) return false;
      if (part.sectionId === 'all' || !t.sectionId || t.sectionId === 'all') return true;
      return t.sectionId === part.sectionId;
    });
  }
  if (b.propertyId === estate.id) {
    if (!b.estateParts || b.estateParts.length === 0) return true;
    return b.estateParts.some((p) => p.propertyId === part.propertyId && p.sectionId === part.sectionId);
  }
  return false;
}

export function estateBookingBlocksUnit(
  b: { estateParts?: EstatePartRef[]; bookedTargets?: BookingTargetUnit[] },
  unitId: string,
  sectionId: string | null
): boolean {
  if (b.estateParts && b.estateParts.length > 0) {
    return b.estateParts.some(
      (p) => p.propertyId === unitId && (sectionId === null || sectionId === 'all' || p.sectionId === 'all' || p.sectionId === sectionId)
    );
  }
  if (b.bookedTargets && b.bookedTargets.length > 0) {
    return b.bookedTargets.some(
      (t) => t.propertyId === unitId && (sectionId === null || sectionId === 'all' || !t.sectionId || t.sectionId === 'all' || t.sectionId === sectionId)
    );
  }
  return true;
}

export function estateOverrideKeys(estate: Property, parts: EstatePartRef[] | undefined, dateKey: string, all: Property[]): string[] {
  const keys = [`${estate.id}_${dateKey}`];
  if (!parts || parts.length === 0) {
    linkedIdsOf(estate).forEach((id) => keys.push(`${id}_${dateKey}`));
    return keys;
  }
  parts.forEach((p) => keys.push(p.sectionId === 'all' ? `${p.propertyId}_${dateKey}` : `${p.propertyId}_${p.sectionId}_${dateKey}`));
  linkedIdsOf(estate).forEach((id) => {
    const secs = all.find((x) => x.id === id)?.sections || [];
    if (secs.length >= 2 && secs.every((s) => parts.some((p) => p.propertyId === id && p.sectionId === s.id))) keys.push(`${id}_${dateKey}`);
  });
  return Array.from(new Set(keys));
}





export interface BankInfo {
  bankName: string;
  accountHolder: string;
  iban: string;
  qrImage: string;
  /** من أين أُخذت البيانات */
  source: 'section' | 'property' | 'linked' | 'none';
}

/**
 * الحساب البنكي الفعلي لوحدة: لكل وحدة آيبانها الخاص الذي تدخله الإدارة (حتى لو تكرر).
 * قسم داخل وحدة يستخدم حساب الوحدة. عقار مدمج بلا آيبان يستعير أول وحدة مرتبطة بآيبان.
 */
export function resolveBankInfo(
  prop: Property | undefined | null,
  sectionId?: string,
  all: Property[] = []
): BankInfo {
  const empty: BankInfo = { bankName: '', accountHolder: '', iban: '', qrImage: '', source: 'none' };
  if (!prop) return empty;

  const sec = sectionId ? prop.sections?.find((s) => s.id === sectionId) : undefined;
  if (sec?.iban && sec.iban.trim()) {
    return {
      bankName: (sec.bankName || prop.bankName || '').trim(),
      accountHolder: (sec.accountHolder || prop.accountHolder || '').trim(),
      iban: sec.iban.trim(),
      qrImage: sec.bankQrImage || '',
      source: 'section',
    };
  }
  if (prop.iban && prop.iban.trim()) {
    return {
      bankName: (prop.bankName || '').trim(),
      accountHolder: (prop.accountHolder || '').trim(),
      iban: prop.iban.trim(),
      qrImage: prop.bankQrImage || '',
      source: 'property',
    };
  }
  const linkedIds = prop.mergedConfig?.linkedPropertyIds || prop.mergedPropertyIds || [];
  for (const id of linkedIds) {
    const u = all.find((p) => p.id === id);
    if (u?.iban && u.iban.trim()) {
      return {
        bankName: (u.bankName || '').trim(),
        accountHolder: (u.accountHolder || '').trim(),
        iban: u.iban.trim(),
        qrImage: u.bankQrImage || '',
        source: 'linked',
      };
    }
  }
  return empty;
}

/** وحدات (أو عقارات) بلا آيبان مُدخل: وحدة مستقلة/عقار، ووحدات داخل عقار بآيبان خاص */
export function listUnitsMissingIban(all: Property[]): string[] {
  const out: string[] = [];
  all.forEach((p) => {
    const isInternalEstate = p.isMergedProperty && p.mergedConfig?.mergeType === 'internal_units';
    if (isInternalEstate) {
      (p.sections || []).forEach((s) => {
        if (!(s.iban && s.iban.trim())) out.push(`${p.name} · ${s.name}`);
      });
    } else if (!(p.iban && p.iban.trim()) && resolveBankInfo(p, undefined, all).source === 'none') {
      out.push(p.name);
    }
  });
  return out;
}
