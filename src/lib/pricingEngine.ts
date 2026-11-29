import { Property, CustomPricingPeriod, EstatePartRef, PropertySection } from '../types';
import { isWeekendDateKey } from './propertyUtils';

/**
 * السعودية التوقيت المحلي (UTC+3)
 */
export function getKsaDateNow(): Date {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 3 * 3600000);
}

export function localTodayStr(): string {
  const d = getKsaDateNow();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysLocal(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d + days));
  const resY = dateObj.getUTCFullYear();
  const resM = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const resD = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${resY}-${resM}-${resD}`;
}

export function linkedIdsOf(p: Property): string[] {
  const t = p.mergedConfig?.mergeType;
  if (t === 'linked_properties' || (!t && p.mergedPropertyIds?.length)) {
    return p.mergedConfig?.linkedPropertyIds || p.mergedPropertyIds || [];
  }
  return [];
}

export type PriceOverrides = Record<string, { price?: number } | undefined>;

/**
 * محرك التسعير الموحد لمنتجع أمَاسا بالترتيب المعتمد:
 * 1) تعديل اليوم في التقويم dateOverrides
 * 2) مواسم التسعير المخصصة customPricingPeriods
 * 3) سعر الويكند (الخميس والجمعة) أو وسط الأسبوع
 * 4) تجميع أجزاء العقار المدمج
 */
export function resolveUnitNightPrice(
  unit: Property,
  dateKey: string,
  overrides: PriceOverrides = {},
  customPeriods: CustomPricingPeriod[] = []
): number {
  const wk = isWeekendDateKey(dateKey);

  // 1) تعديل اليوم في التقويم dateOverrides (وحدة أو أقسام)
  const secs = unit.sections || [];
  if (secs.length >= 2) {
    let sectionSum = 0;
    let hasAnySecOverride = false;
    for (const sec of secs) {
      const ovKey = `${unit.id}_${sec.id}_${dateKey}`;
      const ov = overrides[ovKey]?.price;
      if (ov !== undefined && ov !== null && !isNaN(Number(ov))) {
        sectionSum += Number(ov);
        hasAnySecOverride = true;
      } else {
        const seasonalPrice = getCustomPeriodPriceForSection(sec, dateKey, customPeriods, wk);
        sectionSum += seasonalPrice;
      }
    }
    if (hasAnySecOverride) {
      return sectionSum;
    }
  }

  const unitOvKey = `${unit.id}_${dateKey}`;
  const unitOv = overrides[unitOvKey]?.price;
  if (unitOv !== undefined && unitOv !== null && !isNaN(Number(unitOv))) {
    return Number(unitOv);
  }

  // 2) مواسم التسعير المخصصة customPricingPeriods
  const customPeriodPrice = getCustomPeriodPriceForUnit(unit, dateKey, customPeriods, wk);
  if (customPeriodPrice !== null) {
    return customPeriodPrice;
  }

  // 3) سعر الويكند (الخميس والجمعة) أو وسط الأسبوع
  return wk ? unit.basePriceWeekend : unit.basePriceWeekday;
}

function getCustomPeriodPriceForUnit(
  unit: Property,
  dateKey: string,
  customPeriods: CustomPricingPeriod[],
  isWeekend: boolean
): number | null {
  if (!Array.isArray(customPeriods) || customPeriods.length === 0) return null;
  const matched = customPeriods.find((p) => dateKey >= p.startDate && dateKey <= p.endDate);
  if (!matched) return null;

  if (isWeekend) {
    return matched.basePriceWeekend ?? unit.basePriceWeekend;
  }
  return matched.basePriceWeekday ?? unit.basePriceWeekday;
}

function getCustomPeriodPriceForSection(
  sec: PropertySection,
  dateKey: string,
  customPeriods: CustomPricingPeriod[],
  isWeekend: boolean
): number {
  if (!Array.isArray(customPeriods) || customPeriods.length === 0) {
    return isWeekend ? sec.priceWeekend : sec.priceWeekday;
  }
  const matched = customPeriods.find((p) => dateKey >= p.startDate && dateKey <= p.endDate);
  if (!matched) {
    return isWeekend ? sec.priceWeekend : sec.priceWeekday;
  }
  return isWeekend ? sec.priceWeekend : sec.priceWeekday;
}

/**
 * 4) سعر العقار المدمج = مجموع أسعار وحداته حياً
 */
export function resolveEstateNightPrice(
  estate: Property,
  allProperties: Property[],
  overrides: PriceOverrides = {},
  customPeriods: CustomPricingPeriod[] = [],
  dateKey: string
): number {
  const linkedIds = linkedIdsOf(estate);
  if (linkedIds.length === 0) {
    return resolveUnitNightPrice(estate, dateKey, overrides, customPeriods);
  }
  return linkedIds.reduce((sum: number, id: string) => {
    const u = allProperties.find((x) => x.id === id);
    return sum + (u ? resolveUnitNightPrice(u, dateKey, overrides, customPeriods) : 0);
  }, 0);
}

export function resolvePartNightPrice(
  part: EstatePartRef,
  allProperties: Property[],
  overrides: PriceOverrides = {},
  customPeriods: CustomPricingPeriod[] = [],
  dateKey: string
): number {
  const u = allProperties.find((x) => x.id === part.propertyId);
  if (!u) return 0;
  const wk = isWeekendDateKey(dateKey);
  if (part.sectionId !== 'all') {
    const sec = (u.sections || []).find((s) => s.id === part.sectionId);
    if (!sec) return 0;
    const ovKey = `${u.id}_${sec.id}_${dateKey}`;
    const ov = overrides[ovKey]?.price;
    if (ov !== undefined && ov !== null && !isNaN(Number(ov))) return Number(ov);
    return wk ? sec.priceWeekend : sec.priceWeekday;
  }
  return resolveUnitNightPrice(u, dateKey, overrides, customPeriods);
}

export function resolvePartsNightPrice(
  parts: EstatePartRef[],
  allProperties: Property[],
  overrides: PriceOverrides = {},
  customPeriods: CustomPricingPeriod[] = [],
  dateKey: string
): number {
  return parts.reduce((sum, p) => sum + resolvePartNightPrice(p, allProperties, overrides, customPeriods, dateKey), 0);
}
