import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  DollarSign,
  TrendingUp,
  Sparkles,
  Lock,
  Unlock,
  CheckCircle2,
  SlidersHorizontal,
  Link2,
  RefreshCw,
  Copy,
  Check,
  Plus,
  Layers,
  AlertTriangle,
  Receipt,
  Wallet,
  ExternalLink,
  ShieldCheck,
  Utensils,
  Edit3,
  AlertCircle,
  Trash2,
  GitMerge,
  User,
  Crown,
  Star,
  Phone,
  Calculator,
  Paperclip,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getPropertyKind, getHierarchyLabels, findEstateParent, getEstateOptions, isLinkedEstate, getEstateNightPrice, estateBookingBlocksUnit, getEstateParts, partKey, describeEstateParts, getPartsNightPrice } from '../../lib/propertyUtils';
import { PropertySelect } from '../shared/PropertySelect';
import { EstateOptionsBar } from '../shared/EstateOptionsBar';
import { EstateBookingBuilder } from '../shared/EstateBookingBuilder';
import { Head, Seg, Row, Tag, Choice, Acts, Act, Infos, Info, Stats, Stat, Rate, Field, Sheet, Switch } from '../ui/kit';
import { FilePick } from '../dashboard/DashboardCards';
import { nightsText } from '../../lib/format';
import type { Ico } from '../ui/kit';
import { Property, SeasonalPricing, AdministrativeFees, CustomFeeItem, PropertyBreakfastPricing } from '../../types';
import { prepareReceiptFileForAppStorage } from '../../lib/bookingReceipts';

export const CalendarTab: React.FC = () => {
  const {
    properties,
    selectedPropertyId,
    selectedProperty,
    setSelectedPropertyId,
    bookings,
    dateOverrides,
    setDateOverridesBulk,
    applySeasonalPricingPattern,
    togglePropertyPublished,
    setActiveTab,
    setPreselectedDateForBooking,
    setPreselectedSectionForBooking,
    nowTimestamp,
    triggerBrowserNotification,
    isAdmin,
    canViewCalendar,
    updatePropertySeasonalPricing,
    updatePropertyBreakfastPrice,
    updatePropertyBreakfastPricing,
    updatePropertyAdministrativeFees,
    updateProperty,
    updatePropertySection,
    cancelBooking,
    addBooking,
    requestDeposit,
    confirmBookingWithReceipt,
    marketers,
    currentMarketer,
    pendingBookingHoldFocus,
    setPendingBookingHoldFocus,
  } = useApp();

  const hasCalendarFullAccess = isAdmin || canViewCalendar;

  const todayStr = useMemo(() => {
    const now = new Date(nowTimestamp || Date.now());
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [nowTimestamp]);

  const [activeSectionId, setActiveSectionId] = useState<string>('all');
  const [selectMode, setSelectMode] = useState<'range' | 'multi'>('range');
  // التحديد الابتدائي (اليوم) افتراضي فقط؛ أول نقرة من المستخدم تبدأ تحديدًا جديدًا ولا تُحسب نقرة ثانية
  const [selectionTouched, setSelectionTouched] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return [`${y}-${m}-${d}`];
  });
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [month, setMonth] = useState<number>(() => new Date().getMonth()); // 0-indexed
  const [priceInput, setPriceInput] = useState<number>(3000);
  const [targetStatus, setTargetStatus] = useState<'available' | 'blocked'>('available');
  const [savedStatusSuccess, setSavedStatusSuccess] = useState(false);
  const [quickSelectionMode, setQuickSelectionMode] = useState<'custom' | 'month' | 'weekday' | 'weekend'>('custom');

  // Quick Selection Helpers
  const handleSelectFullMonth = () => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const mPadded = String(month + 1).padStart(2, '0');
      const dPadded = String(d).padStart(2, '0');
      const dStr = `${year}-${mPadded}-${dPadded}`;
      if (dStr >= todayStr) {
        list.push(dStr);
      }
    }
    setSelectMode('multi');
    setQuickSelectionMode('month');
    setSelectedDates(list);
  };

  const handleSelectWeekdays = () => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dayDate = new Date(year, month, d);
      const dayOfWeek = dayDate.getDay();
      if (dayOfWeek === 6 || dayOfWeek === 0 || dayOfWeek === 1 || dayOfWeek === 2 || dayOfWeek === 3) {
        const mPadded = String(month + 1).padStart(2, '0');
        const dPadded = String(d).padStart(2, '0');
        const dStr = `${year}-${mPadded}-${dPadded}`;
        if (dStr >= todayStr) {
          list.push(dStr);
        }
      }
    }
    setSelectMode('multi');
    setQuickSelectionMode('weekday');
    setSelectedDates(list);
  };

  const handleSelectWeekends = () => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dayDate = new Date(year, month, d);
      const dayOfWeek = dayDate.getDay();
      if (dayOfWeek === 4 || dayOfWeek === 5) {
        const mPadded = String(month + 1).padStart(2, '0');
        const dPadded = String(d).padStart(2, '0');
        const dStr = `${year}-${mPadded}-${dPadded}`;
        if (dStr >= todayStr) {
          list.push(dStr);
        }
      }
    }
    setSelectMode('multi');
    setQuickSelectionMode('weekend');
    setSelectedDates(list);
  };

  const handleSelectCustomDays = () => {
    setSelectMode('multi');
    setQuickSelectionMode('custom');
  };

  // Seasonal Pricing Editing States (إمكانية تعديل وحفظ سعر أنماط المواسم)
  const [seasonalInputs, setSeasonalInputs] = useState<SeasonalPricing>(() => ({
    weekday: selectedProperty?.seasonalPricing?.weekday || 2500,
    weekend: selectedProperty?.seasonalPricing?.weekend || 3500,
    summer: selectedProperty?.seasonalPricing?.summer || 2800,
    eid: selectedProperty?.seasonalPricing?.eid || 4500,
    vacation: selectedProperty?.seasonalPricing?.vacation || 3200,
  }));

  useEffect(() => {
    if (selectedProperty?.seasonalPricing) {
      setSeasonalInputs({
        weekday: selectedProperty.seasonalPricing.weekday,
        weekend: selectedProperty.seasonalPricing.weekend,
        summer: selectedProperty.seasonalPricing.summer,
        eid: selectedProperty.seasonalPricing.eid,
        vacation: selectedProperty.seasonalPricing.vacation,
      });
    }
  }, [selectedPropertyId, selectedProperty?.seasonalPricing]);

  // Breakfast Pricing & Availability Container per Property (عنصر إعدادات وتسعير الإفطار لكل عقار)
  const [breakfastInputs, setBreakfastInputs] = useState<PropertyBreakfastPricing>(() => {
    if (selectedProperty?.breakfastPricing) {
      return { ...selectedProperty.breakfastPricing };
    }
    const def = selectedProperty?.defaultBreakfastPrice !== undefined ? selectedProperty.defaultBreakfastPrice : 150;
    return {
      enabled: true,
      weekday: def,
      weekend: def,
      summer: def,
      eid: def + 50,
      vacation: def,
    };
  });
  const [selectedBreakfastTier, setSelectedBreakfastTier] = useState<'weekday' | 'weekend' | 'summer' | 'eid' | 'vacation'>('weekday');
  const [savedBreakfastSuccess, setSavedBreakfastSuccess] = useState(false);
  const [appliedBreakfastDatesSuccess, setAppliedBreakfastDatesSuccess] = useState(false);

  useEffect(() => {
    if (selectedProperty?.breakfastPricing) {
      setBreakfastInputs({ ...selectedProperty.breakfastPricing });
    } else {
      const def = selectedProperty?.defaultBreakfastPrice !== undefined ? selectedProperty.defaultBreakfastPrice : 150;
      setBreakfastInputs({
        enabled: true,
        weekday: def,
        weekend: def,
        summer: def,
        eid: def + 50,
        vacation: def,
      });
    }
  }, [selectedPropertyId, selectedProperty?.breakfastPricing, selectedProperty?.defaultBreakfastPrice]);

  const [breakfastTimeInput, setBreakfastTimeInput] = useState(selectedProperty?.breakfastTimeText || '');
  useEffect(() => {
    setBreakfastTimeInput(selectedProperty?.breakfastTimeText || '');
  }, [selectedPropertyId, selectedProperty?.breakfastTimeText]);
  const saveBreakfastTime = () => {
    if (!selectedProperty) return;
    const v = breakfastTimeInput.trim();
    if (v === (selectedProperty.breakfastTimeText || '')) return;
    updateProperty(selectedPropertyId, { breakfastTimeText: v || undefined });
  };

  const handleSaveBreakfastPricing = () => {
    updatePropertyBreakfastPricing(selectedPropertyId, {
      ...breakfastInputs,
      enabled: Boolean(selectedProperty?.hasBreakfast),
    });
    setSavedBreakfastSuccess(true);
    setTimeout(() => setSavedBreakfastSuccess(false), 2200);
  };

  const activeBreakfastAmount = useMemo(() => {
    return breakfastInputs[selectedBreakfastTier] ?? breakfastInputs.weekday;
  }, [breakfastInputs, selectedBreakfastTier]);

  const handleApplyBreakfastToDates = () => {
    updatePropertyBreakfastPricing(selectedPropertyId, {
      ...breakfastInputs,
      enabled: Boolean(selectedProperty?.hasBreakfast),
    });
    if (selectedDates.length === 0) return;
    const validDates = selectedDates.filter((d) => d >= todayStr && !isDateBooked(d));
    if (validDates.length === 0) return;

    setDateOverridesBulk(selectedPropertyId, validDates, {
      breakfastPrice: activeBreakfastAmount,
    });
    setAppliedBreakfastDatesSuccess(true);
    setTimeout(() => setAppliedBreakfastDatesSuccess(false), 2200);
  };

  // Administrative Fees states (الرسوم الإدارية المقتطعة من سعر الليلة لكل عقار بشكل مستقل)
  // حجز المشرف: هامش الربح (الكلي − الأساسي) يذهب لمحفظة المشرف بدون نسبة مسوق
  const [supBookingModalOpen, setSupBookingModalOpen] = useState(false);
  const [supBasePrice, setSupBasePrice] = useState<number>(0);
  const [supMargin, setSupMargin] = useState<number>(0);
  const [supOrder, setSupOrder] = useState<('base' | 'fee' | 'total')[]>(['base', 'fee']);
  const [supDraft, setSupDraft] = useState<{ k: string; v: string } | null>(null);
  const [supAssigneeId, setSupAssigneeId] = useState<string>('');
  const [supDepositReq, setSupDepositReq] = useState<{ message: string; whatsappUrl: string } | null>(null);
  const [supContractUrl, setSupContractUrl] = useState<string | null>(null);
  const [appliedAdminFeeSuccess, setAppliedAdminFeeSuccess] = useState(false);

  // Property Base (سعر الليلة الأساسي لصاحب العقار) & Administrative Fee (الرسوم الإدارية)
  // السعر الإجمالي بالتقويم = سعر الليلة الأساسي + سعر الرسوم الإدارية
  const [feeWeekdayBasePrice, setFeeWeekdayBasePrice] = useState<number>(() => {
    return selectedProperty?.basePriceWeekday || 1000;
  });
  const [feeWeekdayAdminFee, setFeeWeekdayAdminFee] = useState<number>(() => {
    return selectedProperty?.administrativeFees?.weekday ?? 100;
  });

  const [feeWeekendBasePrice, setFeeWeekendBasePrice] = useState<number>(() => {
    return selectedProperty?.basePriceWeekend || 1400;
  });
  const [feeWeekendAdminFee, setFeeWeekendAdminFee] = useState<number>(() => {
    return selectedProperty?.administrativeFees?.weekend ?? 150;
  });

  // مسودة كتابة سعر الليلة الكلي (للسماح بالكتابة الحرة ثم التصحيح عند الخروج من الخانة)
  const [totalDraft, setTotalDraft] = useState<{ k: string; v: string } | null>(null);

  // Computed total prices in calendar
  const feeWeekdayTotalPrice = feeWeekdayBasePrice + feeWeekdayAdminFee;
  const feeWeekendTotalPrice = feeWeekendBasePrice + feeWeekendAdminFee;

  // Active Tab for Pricing & Administrative Fees box ('weekday' | 'weekend')
  // لا يوجد زر تبديل: النوع يتبع الأيام المحددة تلقائياً (الخميس والجمعة = ويكند) حتى لا يتعارض السعر مع اليوم
  const isWeekendDateKey = (d: string) => {
    const wd = new Date(`${d}T00:00:00`).getDay();
    return wd === 4 || wd === 5;
  };
  const feeReferenceDate = [...selectedDates].sort()[0] || todayStr;
  const feePricingTab: 'weekday' | 'weekend' = isWeekendDateKey(feeReferenceDate) ? 'weekend' : 'weekday';
  const feeSelectionIsMixed =
    selectedDates.length > 1 && new Set(selectedDates.map((d) => isWeekendDateKey(d))).size > 1;
  const isFeeWeekday = feePricingTab === 'weekday';
  const activeBasePrice = isFeeWeekday ? feeWeekdayBasePrice : feeWeekendBasePrice;
  const activeAdminFee = isFeeWeekday ? feeWeekdayAdminFee : feeWeekendAdminFee;
  const activeTotalPrice = isFeeWeekday ? feeWeekdayTotalPrice : feeWeekendTotalPrice;

  // المعادلة العامة: السعر الأساسي + الرسوم = سعر الليلة الكلي
  // حرية الإدخال: يُدخل المستخدم أي خانتين فتُحسب الثالثة تلقائياً (آخر خانتين تم تعديلهما هما المدخلتان)
  type FeeField = 'base' | 'fee' | 'total';
  const [feeOrderWeekday, setFeeOrderWeekday] = useState<FeeField[]>(['base', 'fee']);
  const [feeOrderWeekend, setFeeOrderWeekend] = useState<FeeField[]>(['base', 'fee']);

  const computeFeeSplit = (tier: 'weekday' | 'weekend', field: FeeField, raw: number) => {
    const isWe = tier === 'weekend';
    const curBase = isWe ? feeWeekendBasePrice : feeWeekdayBasePrice;
    const curFee = isWe ? feeWeekendAdminFee : feeWeekdayAdminFee;
    const order = isWe ? feeOrderWeekend : feeOrderWeekday;
    const nextOrder: FeeField[] = order.includes(field) ? [order.find((f) => f !== field) as FeeField, field] : [order[1], field];
    const v: Record<FeeField, number> = { base: curBase, fee: curFee, total: curBase + curFee };
    let val = Math.max(0, Number.isFinite(raw) ? raw : 0);
    const derived = (['base', 'fee', 'total'] as FeeField[]).find((f) => !nextOrder.includes(f)) as FeeField;
    const other = nextOrder[0];
    // لا يُسمح بأن يتجاوز الأساسي أو الرسوم السعر الكلي، ولا أن يقل الكلي عن أي منهما
    if (derived !== 'total') {
      if (field === 'total') val = Math.max(val, v[other]);
      else val = Math.min(val, v.total);
    }
    v[field] = val;
    if (derived === 'total') v.total = v.base + v.fee;
    else if (derived === 'fee') v.fee = v.total - v.base;
    else v.base = v.total - v.fee;
    return { base: v.base, fee: v.fee, total: v.total, order: nextOrder, clamped: val !== Math.max(0, Number.isFinite(raw) ? raw : 0) };
  };

  const commitFeeField = (tier: 'weekday' | 'weekend', field: FeeField, raw: number) => {
    const res = computeFeeSplit(tier, field, raw);
    if (tier === 'weekend') {
      setFeeWeekendBasePrice(res.base);
      setFeeWeekendAdminFee(res.fee);
      setFeeOrderWeekend(res.order);
    } else {
      setFeeWeekdayBasePrice(res.base);
      setFeeWeekdayAdminFee(res.fee);
      setFeeOrderWeekday(res.order);
    }
    if (tier === feePricingTab) setPriceInput(res.total);
  };

  const feeFieldValue = (tier: 'weekday' | 'weekend', field: FeeField) => {
    if (totalDraft?.k === tier + ':' + field) return totalDraft.v;
    const b = tier === 'weekend' ? feeWeekendBasePrice : feeWeekdayBasePrice;
    const f = tier === 'weekend' ? feeWeekendAdminFee : feeWeekdayAdminFee;
    return field === 'base' ? b : field === 'fee' ? f : b + f;
  };

  const feeFieldProps = (tier: 'weekday' | 'weekend', field: FeeField) => ({
    value: feeFieldValue(tier, field),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const k = tier + ':' + field;
      setTotalDraft({ k, v: e.target.value });
      if (e.target.value === '') return;
      const v = Number(e.target.value);
      if (!Number.isNaN(v) && !computeFeeSplit(tier, field, v).clamped) commitFeeField(tier, field, v);
    },
    onBlur: () => {
      if (totalDraft?.k === tier + ':' + field) {
        const v = Number(totalDraft.v);
        if (totalDraft.v !== '' && !Number.isNaN(v)) commitFeeField(tier, field, v);
        setTotalDraft(null);
      }
    },
  });

  const handleNightPriceChange = (val: number) => commitFeeField(feePricingTab, 'total', val);
  const handleOwnerBasePriceChange = (val: number) => commitFeeField(feePricingTab, 'base', val);
  const handleAdminFeeChange = (val: number) => commitFeeField(feePricingTab, 'fee', val);

  // Admin Booking Modal State (حجز الإدارة - تعديل مباشر من الإدارة لسعر الليلة: لا يوجد رسوم إدارية ولا يوجد عمولة)
  const [adminBookingModalOpen, setAdminBookingModalOpen] = useState(false);
  const [adminCustName, setAdminCustName] = useState('');
  const [adminCustPhone, setAdminCustPhone] = useState('05');
  const [adminCustomNightPrice, setAdminCustomNightPrice] = useState<number>(() => activeBasePrice || priceInput || activeTotalPrice);
  const [adminBookingDeposit, setAdminBookingDeposit] = useState<number>(250);
  const [adminBookingNotes, setAdminBookingNotes] = useState('');
  const [adminUpdateCalendarPrice, setAdminUpdateCalendarPrice] = useState<boolean>(false);
  const [adminDepositReceiptFile, setAdminDepositReceiptFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [adminReceiptError, setAdminReceiptError] = useState<string | null>(null);
  const [adminSuccessMsg, setAdminSuccessMsg] = useState<string | null>(null);

  const handleOpenAdminBookingModal = () => {
    // حجز الإدارة: تعديل مباشر لسعر الليلة، لا يوجد رسوم إدارية (0 ر.س) ولا يوجد عمولة (0%)
    setSelectedPartKeys(null);
    setAdminCustomNightPrice(activeBasePrice || priceInput || activeTotalPrice);
    setAdminBookingDeposit(selectedProperty.defaultDeposit || 250);
    setAdminCustName('');
    setAdminCustPhone('05');
    setAdminBookingNotes('');
    setAdminUpdateCalendarPrice(false);
    setAdminDepositReceiptFile(null);
    setAdminReceiptError(null);
    setAdminSuccessMsg(null);
    setAdminBookingModalOpen(true);
  };

  const getSelectedDatesForBooking = () => {
    const valid = selectedDates.filter((d) => d >= todayStr).sort();
    if (valid.length > 0) return valid;
    return [todayStr];
  };

  const handleConfirmAdminBooking = () => {
    const datesToBook = getSelectedDatesForBooking();
    const checkIn = datesToBook[0];
    const lastD = datesToBook[datesToBook.length - 1];
    const nextD = new Date(lastD);
    nextD.setDate(nextD.getDate() + 1);
    const checkOut = nextD.toISOString().split('T')[0];
    const nights = datesToBook.length;

    if (!adminCustName.trim()) {
      setAdminReceiptError('فضلاً أدخل اسم العميل قبل تأكيد الحجز.');
      return;
    }
    {
      const ph = adminCustPhone.trim();
      if (ph === '' || ph === '05' || ph.replace(/\D/g, '').length < 9) {
        setAdminReceiptError('فضلاً أدخل رقم جوال العميل بصيغة صحيحة (مثال: 0551234567).');
        return;
      }
    }

    // حجز الإدارة: لا يوجد رسوم إدارية (0 ر.س) ولا يوجد عمولة مسوق (0%)
    const totalFees = 0;
    const baseTotal = adminCustomNightPrice * nights;
    const total = baseTotal;
    const commission = 0;
    const propertyNet = total; // كامل السعر المباشر صافي للعقار

    try {
      addBooking({
        propertyId: selectedPropertyId,
        propertyName: selectedProperty.name,
        sectionId: isEstateSelf ? undefined : activeSectionId !== 'all' ? activeSectionId : undefined,
        sectionName: isEstateSelf ? estatePartsLabel : undefined,
        ...(isEstateSelf ? { estateParts: selectedParts } : {}),
        customerName: adminCustName.trim(),
        customerPhone: adminCustPhone.trim(),
        checkInDate: checkIn,
        checkOutDate: checkOut,
        nightsCount: nights,
        nightlyPrice: adminCustomNightPrice,
        totalPrice: total,
        adminFee: 0,
        commissionRatePercent: 0,
        marketerCommission: 0,
        propertyNetPayout: propertyNet,
        depositPaid: adminBookingDeposit,
        remainingAmount: Math.max(0, total - adminBookingDeposit),
        insuranceAmount: selectedProperty.insuranceAmount || 500,
        bookingType: 'admin',
        bookingCategory: 'admin',
        isAdminBooking: true,
        customAdminNightlyPrice: adminCustomNightPrice,
        depositReceiptUrl: adminDepositReceiptFile?.dataUrl,
        depositReceiptName: adminDepositReceiptFile?.name,
        receiptFileName: adminDepositReceiptFile?.name,
        receiptDataUrl: adminDepositReceiptFile?.dataUrl,
        notes: `👑 حجز الإدارة (سعر مباشر: ${adminCustomNightPrice} ر.س/ليلة - لا رسوم إدارية 0 ر.س ولا عمولة مسوق 0%): صافي العقار ${propertyNet} ر.س كاملاً | ${adminBookingNotes.trim()}`,
        status: 'confirmed',
      });
    } catch (err: any) {
      setAdminReceiptError(err?.message || 'تعذر تأكيد حجز الإدارة');
      showBlockedAlert(err?.message || 'تعذر تأكيد حجز الإدارة');
      return;
    }

    if (adminUpdateCalendarPrice) {
      setDateOverridesBulk(
        selectedPropertyId,
        datesToBook,
        {
          price: adminCustomNightPrice,
          adminFee: 0,
        },
        activeSectionId
      );
    }

    setAdminSuccessMsg('✓ تم تأكيد حجز الإدارة بدون رسوم إدارية وبدون عمولة بنجاح!');
    setTimeout(() => {
      setAdminBookingModalOpen(false);
      setAdminSuccessMsg(null);
    }, 1800);
  };

  const supervisorList = (marketers || []).filter((m: any) => m.isSupervisor);

  const handleOpenSupervisorBookingModal = () => {
    setSelectedPartKeys(null);
    setSupBasePrice(activeBasePrice);
    setSupMargin(activeAdminFee);
    setSupOrder(['base', 'fee']);
    setSupDraft(null);
    setSupAssigneeId(!isAdmin && currentMarketer?.id ? currentMarketer.id : supervisorList[0]?.id || '');
    setAdminCustName('');
    setAdminCustPhone('05');
    setAdminBookingNotes('');
    setAdminBookingDeposit(selectedProperty.defaultDeposit || 250);
    setAdminUpdateCalendarPrice(false);
    setAdminDepositReceiptFile(null);
    setAdminReceiptError(null);
    setAdminSuccessMsg(null);
    setSupDepositReq(null);
    setSupContractUrl(null);
    setSupBookingModalOpen(true);
  };

  // إدخال حر داخل نافذة حجز المشرف: أي خانتين تُدخل فتُحسب الثالثة (الأساسي + الهامش = الكلي)
  const computeSupSplit = (field: 'base' | 'fee' | 'total', raw: number) => {
    const nextOrder: ('base' | 'fee' | 'total')[] = supOrder.includes(field)
      ? [supOrder.find((f) => f !== field) as 'base' | 'fee' | 'total', field]
      : [supOrder[1], field];
    const v = { base: supBasePrice, fee: supMargin, total: supBasePrice + supMargin };
    const clean = Math.max(0, Number.isFinite(raw) ? raw : 0);
    let val = clean;
    const derived = (['base', 'fee', 'total'] as const).find((f) => !nextOrder.includes(f)) as 'base' | 'fee' | 'total';
    const other = nextOrder[0];
    if (derived !== 'total') {
      if (field === 'total') val = Math.max(val, v[other]);
      else val = Math.min(val, v.total);
    }
    v[field] = val;
    if (derived === 'total') v.total = v.base + v.fee;
    else if (derived === 'fee') v.fee = v.total - v.base;
    else v.base = v.total - v.fee;
    return { base: v.base, fee: v.fee, order: nextOrder, clamped: val !== clean };
  };

  const commitSupField = (field: 'base' | 'fee' | 'total', raw: number) => {
    const res = computeSupSplit(field, raw);
    setSupBasePrice(res.base);
    setSupMargin(res.fee);
    setSupOrder(res.order);
  };

  const supFieldProps = (field: 'base' | 'fee' | 'total') => ({
    value: supDraft?.k === field ? supDraft.v : field === 'base' ? supBasePrice : field === 'fee' ? supMargin : supBasePrice + supMargin,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setSupDraft({ k: field, v: e.target.value });
      if (e.target.value === '') return;
      const v = Number(e.target.value);
      if (!Number.isNaN(v) && !computeSupSplit(field, v).clamped) commitSupField(field, v);
    },
    onBlur: () => {
      if (supDraft?.k === field) {
        const v = Number(supDraft.v);
        if (supDraft.v !== '' && !Number.isNaN(v)) commitSupField(field, v);
        setSupDraft(null);
      }
    },
  });

  // بيانات حجز المشرف المشتركة بين طلب العربون وتأكيد الحجز
  const buildSupervisorBookingContext = () => {
    const datesToBook = getSelectedDatesForBooking();
    const nights = datesToBook.length;
    const nightly = supBasePrice + supMargin;
    const total = nightly * nights;
    const supProfit = supMargin * nights;
    const assignee = supervisorList.find((m: any) => m.id === supAssigneeId) || (!isAdmin ? currentMarketer : null);
    const supKey = assignee?.id || currentMarketer?.id || 'admin-supervisor';
    return { datesToBook, nights, nightly, total, supProfit, assignee, supKey };
  };

  const validateSupervisorCustomer = (): boolean => {
    if (!adminCustName.trim()) {
      setAdminReceiptError('فضلاً أدخل اسم العميل.');
      return false;
    }
    const ph = adminCustPhone.trim();
    if (ph === '' || ph === '05' || ph.replace(/\D/g, '').length < 9) {
      setAdminReceiptError('فضلاً أدخل رقم جوال العميل بصيغة صحيحة (مثال: 0551234567).');
      return false;
    }
    return true;
  };

  // الخطوة 1: طلب عربون (مهلة 15 دقيقة) عبر واتساب
  const handleRequestSupervisorDeposit = () => {
    if (!validateSupervisorCustomer()) return;
    if (!(adminBookingDeposit > 0)) {
      setAdminReceiptError('فضلاً أدخل مبلغ العربون.');
      return;
    }
    const { datesToBook, nights, total, supKey } = buildSupervisorBookingContext();
    try {
      const res = requestDeposit({
        propertyId: selectedPropertyId,
        dates: datesToBook,
        customerName: adminCustName.trim(),
        customerPhone: adminCustPhone.trim(),
        depositAmount: adminBookingDeposit,
        totalPrice: total,
        nightsCount: nights,
        marketerId: supKey,
        commissionRatePercent: 0,
        bookingType: 'supervisor',
        isSupervisorBooking: true,
        sectionId: isEstateSelf ? undefined : activeSectionId !== 'all' ? activeSectionId : undefined,
        sectionName: isEstateSelf ? estatePartsLabel : undefined,
        ...(isEstateSelf ? { estateParts: selectedParts } : {}),
        baseNightlyTotal: total,
      });
      setAdminReceiptError(null);
      setSupDepositReq({ message: res.message, whatsappUrl: res.whatsappUrl });
    } catch (err: any) {
      setAdminReceiptError(err?.message || 'تعذر طلب العربون على هذه الأيام');
      showBlockedAlert(err?.message || 'تعذر طلب العربون على هذه الأيام');
    }
  };

  // الخطوة 2: تأكيد الحجز بعد إرفاق الإيصال
  const handleConfirmSupervisorBooking = () => {
    if (!validateSupervisorCustomer()) return;
    if (!adminDepositReceiptFile) {
      setAdminReceiptError('أرفق إيصال التحويل أولاً ثم أكّد الحجز.');
      return;
    }
    const { datesToBook, total, supProfit, assignee, supKey } = buildSupervisorBookingContext();
    try {
      const res = confirmBookingWithReceipt({
        propertyId: selectedPropertyId,
        dates: datesToBook,
        customerName: adminCustName.trim(),
        customerPhone: adminCustPhone.trim(),
        depositPaid: adminBookingDeposit,
        totalPrice: total,
        remainingAmount: Math.max(0, total - adminBookingDeposit),
        insuranceAmount: selectedProperty.insuranceAmount || 500,
        receiptFileName: adminDepositReceiptFile.name,
        receiptDataUrl: adminDepositReceiptFile.dataUrl,
        marketerId: supKey,
        commissionRatePercent: 0,
        bookingType: 'supervisor',
        isSupervisorBooking: true,
        supervisorId: supKey,
        supervisorName: assignee?.name || (isAdmin ? 'الإدارة / Supervisor' : currentMarketer?.name || 'Supervisor'),
        supervisorFee: supProfit,
        supervisorTotalCredit: supProfit,
        baseNightlyTotal: total,
        sectionId: isEstateSelf ? undefined : activeSectionId !== 'all' ? activeSectionId : undefined,
        sectionName: isEstateSelf ? estatePartsLabel : undefined,
        ...(isEstateSelf ? { estateParts: selectedParts } : {}),
        notes: `🛡️ حجز المشرف (بدون نسبة مسوق): هامش الربح ${supProfit} ر.س لمحفظة المشرف${adminBookingNotes.trim() ? ` | ${adminBookingNotes.trim()}` : ''}`,
      });
      setSupContractUrl(res.whatsappContractUrl || null);
    } catch (err: any) {
      setAdminReceiptError(err?.message || 'تعذر تأكيد حجز المشرف');
      showBlockedAlert(err?.message || 'تعذر تأكيد حجز المشرف');
      return;
    }

    if (adminUpdateCalendarPrice) {
      setDateOverridesBulk(selectedPropertyId, datesToBook, { price: supBasePrice + supMargin, adminFee: supMargin }, activeSectionId);
    }

    setAdminSuccessMsg('✓ تم تأكيد حجز المشرف، وهامش الربح سيُضاف لمحفظة المشرف بعد خروج العميل.');
  };

  useEffect(() => {
    if (!selectedProperty) return;
    const feeWd = selectedProperty.administrativeFees?.weekday ?? 100;
    const feeWe = selectedProperty.administrativeFees?.weekend ?? 150;

    const defaultWdTotal = selectedProperty.seasonalPricing?.weekday || selectedProperty.basePriceWeekday || 1200;
    const defaultWeTotal = selectedProperty.seasonalPricing?.weekend || selectedProperty.basePriceWeekend || 1600;

    setFeeWeekdayBasePrice(Math.max(0, defaultWdTotal - feeWd));
    setFeeWeekdayAdminFee(feeWd);

    setFeeWeekendBasePrice(Math.max(0, defaultWeTotal - feeWe));
    setFeeWeekendAdminFee(feeWe);
    // يُعاد التحميل فقط عند تغيّر الأسعار/الرسوم الافتراضية نفسها، لا عند أي تعديل آخر في العقار
  }, [
    selectedPropertyId,
    selectedProperty,
    selectedProperty?.administrativeFees?.weekday,
    selectedProperty?.administrativeFees?.weekend,
    selectedProperty?.seasonalPricing?.weekday,
    selectedProperty?.seasonalPricing?.weekend,
  ]);

  // Double-booking prevention alert state
  const [blockedAlertMessage, setBlockedAlertMessage] = useState<string | null>(null);
  const blockedAlertTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedBookingDetail, setSelectedBookingDetail] = useState<{
    dateKey: string;
    booking: (typeof bookings)[0];
    bookedPropertyName: string;
    source: 'direct' | 'linked_constituent' | 'parent_merger' | 'internal_unit';
    reasonText: string;
  } | null>(null);

  const showBlockedAlert = useCallback(
    (msg = 'اليوم محجوز ومؤكد ولا يمكن تكرار الحجز') => {
      setBlockedAlertMessage(msg);
      triggerBrowserNotification('⚠️ منع الحجز المزدوج', msg, 'system');
      if (blockedAlertTimeoutRef.current) clearTimeout(blockedAlertTimeoutRef.current);
      blockedAlertTimeoutRef.current = setTimeout(() => {
        setBlockedAlertMessage(null);
      }, 5500);
    },
    [triggerBrowserNotification]
  );

  const activeSection = useMemo(() => {
    if (!selectedProperty?.sections || selectedProperty.sections.length === 0 || activeSectionId === 'all') {
      return null;
    }
    return selectedProperty.sections.find((s) => s.id === activeSectionId) || null;
  }, [selectedProperty, activeSectionId]);

  // الوحدة/العقار الذي يضم قسمين فأكثر: يمكن حجز كل قسم منفصلاً أو الكامل (سعره = مجموع أسعار الأقسام)
  const unitSections = selectedProperty?.sections || [];
  const isMultiSection = unitSections.length >= 2;
  const isWeekendKey = (dk: string) => {
    const w = new Date(`${dk}T00:00:00`).getDay();
    return w === 4 || w === 5;
  };
  const sectionNightPrice = (sec: { id: string; priceWeekday: number; priceWeekend: number }, dk: string) =>
    dateOverrides[`${selectedPropertyId}_${sec.id}_${dk}`]?.price ??
    (isWeekendKey(dk) ? sec.priceWeekend : sec.priceWeekday);
  const isEstateSelf = isLinkedEstate(selectedProperty);
  // عقار مدمج (المزرعة): اختيار الأجزاء (الكوخ + أقسام الترف) داخل نافذتي حجز المشرف وحجز الإدارة
  const estateAllParts = useMemo(
    () => (isEstateSelf && selectedProperty ? getEstateParts(selectedProperty, properties) : []),
    [isEstateSelf, selectedProperty, properties]
  );
  const [selectedPartKeys, setSelectedPartKeys] = useState<string[] | null>(null);
  useEffect(() => {
    setSelectedPartKeys(null);
  }, [selectedPropertyId]);
  const selectedParts = useMemo(
    () => estateAllParts.filter((p) => selectedPartKeys === null || selectedPartKeys.includes(partKey(p))),
    [estateAllParts, selectedPartKeys]
  );
  const estatePartsLabel = isEstateSelf && selectedProperty ? describeEstateParts(selectedParts, selectedProperty, properties) : '';
  // عند تغيير الأجزاء المختارة يتبع السعر الافتراضي مجموع أسعار الأجزاء (يبقى قابلاً للتعديل يدوياً)
  useEffect(() => {
    if (!isEstateSelf || selectedPartKeys === null) return;
    const d = [...selectedDates].sort()[0] || todayStr;
    const p = getPartsNightPrice(selectedParts, properties, dateOverrides, d);
    if (supBookingModalOpen) setSupBasePrice(p);
    if (adminBookingModalOpen) setAdminCustomNightPrice(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPartKeys]);
  const wholeNightPrice = (dk: string) =>
    isEstateSelf && selectedProperty
      ? getEstateNightPrice(selectedProperty, properties, dateOverrides, dk)
      : unitSections.reduce((sum, sec) => sum + sectionNightPrice(sec, dk), 0);

  const getDateBookingConflict = useCallback(
    (dateKey: string) => {
      if (!selectedProperty) {
        return {
          isBooked: false,
          booking: undefined,
          bookedPropertyName: '',
          bookingSource: 'direct' as const,
          reasonText: '',
        };
      }
      const isMerged = selectedProperty.isMergedProperty || selectedProperty.mergedConfig?.isMerged;
      const mergeType = selectedProperty.mergedConfig?.mergeType;
      const linkedIds = selectedProperty.mergedConfig?.linkedPropertyIds || selectedProperty.mergedPropertyIds || [];

      // 1. Direct booking check on selected property (Supervisor & standard bookings lock calendar dates)
      const directBooking = bookings.find((b) => {
        if (b.propertyId !== selectedPropertyId || b.status === 'cancelled' || (b.isSpecialBooking && !b.isSupervisorBooking)) return false;
        if (!(dateKey >= b.checkInDate && dateKey < b.checkOutDate)) return false;

        if (isMultiSection) {
          if (!activeSection) {
            // الكامل يتطلب خلوّ كل الأقسام
            return true;
          }
          return !b.sectionId || b.sectionId === 'all' || b.sectionId === activeSection.id;
        }

        return !activeSection || !b.sectionId || b.sectionId === activeSection.id;
      });

      if (directBooking) {
        let name = selectedProperty.name;
        let source: 'direct' | 'internal_unit' = 'direct';
        let reason = `محجوز مباشرة في "${selectedProperty.name}"`;
        if (directBooking.sectionId && directBooking.sectionId !== 'all') {
          const sec = selectedProperty.sections?.find((s) => s.id === directBooking.sectionId);
          if (sec) {
            name = `${selectedProperty.name} (${sec.name})`;
            source = 'internal_unit';
            reason = `محجوز في قسم "${sec.name}"`;
          }
        }
        return {
          isBooked: true,
          booking: directBooking,
          bookedPropertyName: name,
          bookingSource: source,
          reasonText: reason,
        };
      }

      // 2. If this property is a merger of linked properties, check if ANY linked property is booked on this date!
      if (isMerged && mergeType === 'linked_properties' && linkedIds.length > 0) {
        const linkedBooking = bookings.find((b) => {
          if (b.status === 'cancelled' || (b.isSpecialBooking && !b.isSupervisorBooking)) return false;
          if (!linkedIds.includes(b.propertyId)) return false;
          return dateKey >= b.checkInDate && dateKey < b.checkOutDate;
        });
        if (linkedBooking) {
          const bookedProp = properties.find((p) => p.id === linkedBooking.propertyId);
          const name = bookedProp?.name || 'استراحة مرتبطة بالدمج';
          return {
            isBooked: true,
            booking: linkedBooking,
            bookedPropertyName: name,
            bookingSource: 'linked_constituent' as const,
            reasonText: `محجوز لدى استراحة "${name}" المشمولة في هذا الدمج`,
          };
        }
      }

      // 3. If this property is one of the linked properties inside a parent merger, check if ANY parent merger is booked!
      const parentMergers = properties.filter(
        (p) =>
          p.id !== selectedPropertyId &&
          p.isMergedProperty &&
          (p.mergedConfig?.linkedPropertyIds?.includes(selectedPropertyId) || p.mergedPropertyIds?.includes(selectedPropertyId))
      );
      if (parentMergers.length > 0) {
        const parentIds = parentMergers.map((p) => p.id);
        const parentBooking = bookings.find((b) => {
          if (b.status === 'cancelled' || (b.isSpecialBooking && !b.isSupervisorBooking)) return false;
          if (!parentIds.includes(b.propertyId)) return false;
          if (!estateBookingBlocksUnit(b, selectedPropertyId, activeSection ? activeSection.id : null)) return false;
          return dateKey >= b.checkInDate && dateKey < b.checkOutDate;
        });
        if (parentBooking) {
          const parentProp = properties.find((p) => p.id === parentBooking.propertyId);
          const name = parentProp?.name || 'العقار المدمج الرئيسي';
          return {
            isBooked: true,
            booking: parentBooking,
            bookedPropertyName: name,
            bookingSource: 'parent_merger' as const,
            reasonText: `محجوز لدى العقار المدمج "${name}" الذي يحتوي على هذه الاستراحة`,
          };
        }
      }

      return {
        isBooked: false,
        booking: undefined,
        bookedPropertyName: '',
        bookingSource: 'direct' as const,
        reasonText: '',
      };
    },
    [bookings, selectedPropertyId, selectedProperty, activeSection, properties]
  );

  const isDateBooked = useCallback(
    (dateKey: string) => {
      return getDateBookingConflict(dateKey).isBooked;
    },
    [getDateBookingConflict]
  );

  // Filter out any past or already booked dates from selectedDates automatically
  useEffect(() => {
    setSelectedDates((prev) => {
      const filtered = prev.filter((d) => d >= todayStr && !isDateBooked(d));
      return filtered.length > 0 ? filtered : [todayStr];
    });
  }, [todayStr, isDateBooked]);

  const pendingSectionRef = useRef<string | null>(null);
  const holdSectionLockPropRef = useRef<string | null>(null);
  const calendarCardRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollCalendarRef = useRef(false);

  useEffect(() => {
    if (pendingBookingHoldFocus) return;
    if (pendingSectionRef.current) {
      setActiveSectionId(pendingSectionRef.current);
      pendingSectionRef.current = null;
    } else if (holdSectionLockPropRef.current === selectedPropertyId) {
      holdSectionLockPropRef.current = null;
    } else if (selectedProperty?.sections && selectedProperty.sections.length > 0) {
      setActiveSectionId(selectedProperty.sections[0].id);
    } else {
      setActiveSectionId('all');
    }
  }, [selectedPropertyId, selectedProperty?.sections, pendingBookingHoldFocus]);

  useEffect(() => {
    if (!pendingBookingHoldFocus) return;
    if (pendingBookingHoldFocus.propertyId !== selectedPropertyId) {
      setSelectedPropertyId(pendingBookingHoldFocus.propertyId);
      return;
    }
    const targetDates = [...(pendingBookingHoldFocus.dates || [])].filter(Boolean).sort();
    const sections = selectedProperty?.sections || [];
    let resolvedSectionId = 'all';
    if (sections.length > 0) {
      const reqSec = pendingBookingHoldFocus.sectionId;
      if (reqSec && reqSec !== 'all' && sections.some((s) => s.id === reqSec)) {
        resolvedSectionId = reqSec;
      } else if (reqSec === 'all') {
        resolvedSectionId = 'all';
      } else {
        resolvedSectionId = sections[0].id;
      }
    }
    holdSectionLockPropRef.current = selectedPropertyId;
    setActiveSectionId(resolvedSectionId);
    if (targetDates.length > 0) {
      const [yStr, mStr] = targetDates[0].split('-');
      const yNum = Number(yStr);
      const mNum = Number(mStr);
      if (!Number.isNaN(yNum) && !Number.isNaN(mNum) && mNum >= 1 && mNum <= 12) {
        setYear(yNum);
        setMonth(mNum - 1);
      }
      setSelectedDates(targetDates);
    }
    shouldScrollCalendarRef.current = true;
    setPendingBookingHoldFocus(null);
  }, [pendingBookingHoldFocus, selectedPropertyId, selectedProperty?.sections, setSelectedPropertyId, setPendingBookingHoldFocus]);

  useEffect(() => {
    if (!shouldScrollCalendarRef.current) return;
    shouldScrollCalendarRef.current = false;
    window.requestAnimationFrame(() => {
      calendarCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // عقار مدمج: خيارات (وحدة / قسم / وحدة كاملة)
  const estateParent = useMemo(() => findEstateParent(selectedProperty, properties), [selectedProperty, properties]);
  const estateOptions = useMemo(() => (estateParent ? getEstateOptions(estateParent, properties) : []), [estateParent, properties]);
  const [estateCtx, setEstateCtx] = useState<string | null>(null);
  const ctxActive = !!(estateCtx && estateParent && estateParent.id === estateCtx && selectedProperty?.id !== estateParent.id);
  const pickEstateOption = (o: { propertyId: string; sectionId: string }) => {
    if (estateParent) setEstateCtx(estateParent.id);
    if (o.propertyId === selectedPropertyId) {
      setActiveSectionId(o.sectionId);
    } else {
      pendingSectionRef.current = o.sectionId;
      setSelectedPropertyId(o.propertyId);
    }
  };

  // iCal sync modal state
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [gathernIcalUrl, setGathernIcalUrl] = useState('');
  const [bookingIcalUrl, setBookingIcalUrl] = useState('');
  const [airbnbIcalUrl, setAirbnbIcalUrl] = useState('');

  const [syncStatuses, setSyncStatuses] = useState<Record<string, { gathern?: boolean; booking?: boolean; airbnb?: boolean; lastSync?: string }>>(() => {
    try {
      const saved = localStorage.getItem('property_calendar_sync_status');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleManualSync = () => {
    setSyncing(true);
    setSyncSuccessMsg(null);
    setTimeout(() => {
      setSyncing(false);
      const updated = {
        ...syncStatuses,
        [selectedPropertyId]: {
          gathern: !!gathernIcalUrl || syncStatuses[selectedPropertyId]?.gathern || true,
          booking: !!bookingIcalUrl || syncStatuses[selectedPropertyId]?.booking || true,
          airbnb: !!airbnbIcalUrl || syncStatuses[selectedPropertyId]?.airbnb || false,
          lastSync: 'الآن',
        },
      };
      setSyncStatuses(updated);
      try {
        localStorage.setItem('property_calendar_sync_status', JSON.stringify(updated));
        const urlsObj = { [selectedPropertyId]: { gathern: gathernIcalUrl, booking: bookingIcalUrl, airbnb: airbnbIcalUrl } };
        localStorage.setItem('property_calendar_sync_urls', JSON.stringify(urlsObj));
      } catch {}
      setSyncSuccessMsg('تمت مزامنة وتقييد الحجوزات مع جاذر إن وبوكينج بنجاح!');
      setTimeout(() => setSyncSuccessMsg(null), 3000);
    }, 1200);
  };

  const monthsAr = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const daysAr = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

  const prevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const daysMatrix = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const items: (null | {
      dayNum: number;
      dateKey: string;
      price: number;
      status: 'available' | 'booked' | 'blocked' | 'waiting_deposit';
      booking?: (typeof bookings)[0];
      depositRemainingSeconds: number;
      override?: (typeof dateOverrides)[string];
      isPast: boolean;
      isToday: boolean;
      bookedPropertyName?: string;
      bookingSource?: 'direct' | 'linked_constituent' | 'parent_merger' | 'internal_unit';
      bookingReasonText?: string;
    })[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      items.push(null);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const monthPadded = String(month + 1).padStart(2, '0');
      const dayPadded = String(d).padStart(2, '0');
      const dateKey = `${year}-${monthPadded}-${dayPadded}`;
      const dayDate = new Date(year, month, d);
      const isWeekend = dayDate.getDay() === 4 || dayDate.getDay() === 5; // Thursday & Friday
      const unitKey = activeSection
        ? `${selectedPropertyId}_${activeSection.id}_${dateKey}`
        : `${selectedPropertyId}_${dateKey}`;
      const override = dateOverrides[unitKey] || dateOverrides[`${selectedPropertyId}_${dateKey}`];
      const calculatedBasePrice = activeSection
        ? (isWeekend ? activeSection.priceWeekend : activeSection.priceWeekday)
        : (isWeekend ? (selectedProperty?.basePriceWeekend || 0) : (selectedProperty?.basePriceWeekday || 0));

      // القسم: سعره الخاص فقط. الكامل: مجموع أسعار الأقسام. غير ذلك: سعر الوحدة.
      const price = activeSection
        ? (dateOverrides[unitKey]?.price ?? calculatedBasePrice)
        : (isMultiSection || isEstateSelf)
        ? wholeNightPrice(dateKey)
        : (override?.price !== undefined ? override.price : calculatedBasePrice);

      // الكامل غير متاح إذا أُغلق أي قسم
      const wholeBlockedBySection =
        !activeSection &&
        isMultiSection &&
        unitSections.some((sec) => dateOverrides[`${selectedPropertyId}_${sec.id}_${dateKey}`]?.status === 'blocked');

      // Check booking conflict with full linked & constituent metadata
      const conflict = getDateBookingConflict(dateKey);
      const matchedBooking = conflict.booking;

      const isPast = dateKey < todayStr;
      const isToday = dateKey === todayStr;

      let status: 'available' | 'booked' | 'blocked' | 'waiting_deposit' = 'available';
      if (isPast) {
        // Automatically disabled & closed for all past dates
        status = 'blocked';
      } else if (!selectedProperty?.isPublished || (activeSection && activeSection.isAvailable === false)) {
        status = 'blocked';
      } else if (conflict.isBooked) {
        status = 'booked';
      } else if (override?.status === 'waiting_deposit') {
        status = 'waiting_deposit';
      } else if (override?.status === 'blocked' || wholeBlockedBySection) {
        status = 'blocked';
      }

      let depositRemainingSeconds = 0;
      if (override?.status === 'waiting_deposit' && override.waitingDepositExpiresAt) {
        depositRemainingSeconds = Math.max(0, Math.floor((override.waitingDepositExpiresAt - nowTimestamp) / 1000));
      }

      items.push({
        dayNum: d,
        dateKey,
        price,
        status,
        booking: matchedBooking,
        depositRemainingSeconds,
        override,
        isPast,
        isToday,
        bookedPropertyName: conflict.bookedPropertyName,
        bookingSource: conflict.bookingSource,
        bookingReasonText: conflict.reasonText,
      });
    }

    return items;
  }, [year, month, selectedPropertyId, selectedProperty, activeSection, bookings, dateOverrides, nowTimestamp, todayStr, properties, getDateBookingConflict]);

  const handleDateClick = (dateKey: string) => {
    // Strictly disable past dates: non-clickable and cannot be selected
    if (dateKey < todayStr) {
      return;
    }

    // Strictly prevent double-booking on confirmed/booked days UNLESS user has full Calendar access
    if (isDateBooked(dateKey) && !hasCalendarFullAccess) {
      const conflict = getDateBookingConflict(dateKey);
      const msg = conflict.bookedPropertyName
        ? `⛔ هذا التاريخ محجوز لدى "${conflict.bookedPropertyName}". وفقاً لشروط الدمج، لا يمكن الحجز إلا إذا كانت جميع الاستراحات متاحة بالكامل للعميل الجديد.`
        : 'اليوم محجوز ومؤكد ولا يمكن تكرار الحجز';
      showBlockedAlert(msg);
      if (conflict.booking) {
        setSelectedBookingDetail({
          dateKey,
          booking: conflict.booking,
          bookedPropertyName: conflict.bookedPropertyName,
          source: conflict.bookingSource,
          reasonText: conflict.reasonText,
        });
      }
      return;
    }

    setQuickSelectionMode('custom');

    if (!selectionTouched) {
      setSelectionTouched(true);
      setSelectedDates([dateKey]);
      return;
    }

    if (selectMode === 'multi') {
      if (selectedDates.includes(dateKey)) {
        if (selectedDates.length > 1) {
          setSelectedDates(selectedDates.filter((d) => d !== dateKey));
        }
      } else {
        setSelectedDates([...selectedDates, dateKey].sort());
      }
    } else {
      // Range mode
      if (selectedDates.length === 0 || selectedDates.length >= 2) {
        setSelectedDates([dateKey]);
      } else {
        const start = selectedDates[0];
        if (dateKey >= start) {
          const list: string[] = [];
          const curr = new Date(start);
          const end = new Date(dateKey);
          let foundBooked = false;
          while (curr <= end) {
            const dStr = curr.toISOString().split('T')[0];
            if (isDateBooked(dStr) && !hasCalendarFullAccess) {
              foundBooked = true;
              break;
            }
            if (dStr >= todayStr) {
              list.push(dStr);
            }
            curr.setDate(curr.getDate() + 1);
          }
          if (foundBooked && !hasCalendarFullAccess) {
            showBlockedAlert('اليوم محجوز ومؤكد ولا يمكن تكرار الحجز');
            return;
          }
          setSelectedDates(list.length > 0 ? list : [dateKey]);
        } else {
          setSelectedDates([dateKey]);
        }
      }
    }
  };

  const sortedSelected = useMemo(() => [...selectedDates].sort(), [selectedDates]);
  const cardRefDate = sortedSelected[0] || todayStr;
  const checkInDate = sortedSelected[0] || todayStr;
  const lastSelectedDate = sortedSelected[sortedSelected.length - 1] || checkInDate;

  const checkOutDate = useMemo(() => {
    const d = new Date(lastSelectedDate);
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, [lastSelectedDate]);

  const totalNights = Math.max(1, selectedDates.length);

  const estimatedTotal = useMemo(() => {
    let sum = 0;
    sortedSelected.forEach((d) => {
      if (!activeSection && (isMultiSection || isEstateSelf)) {
        sum += wholeNightPrice(d);
        return;
      }
      const unitKey = activeSection
        ? `${selectedPropertyId}_${activeSection.id}_${d}`
        : `${selectedPropertyId}_${d}`;
      const ov = activeSection ? dateOverrides[unitKey] : (dateOverrides[unitKey] || dateOverrides[`${selectedPropertyId}_${d}`]);
      if (ov?.price !== undefined) {
        sum += ov.price;
      } else {
        const isWk = isWeekendKey(d);
        sum += activeSection
          ? (isWk ? activeSection.priceWeekend : activeSection.priceWeekday)
          : (isWk ? (selectedProperty?.basePriceWeekend || 0) : (selectedProperty?.basePriceWeekday || 0));
      }
    });
    return sum;
  }, [sortedSelected, dateOverrides, selectedPropertyId, selectedProperty, activeSection, isMultiSection, isEstateSelf, properties]);

  const estimatedCommission = Math.round(estimatedTotal * 0.05);

  const handleApplyStatus = (status: 'available' | 'blocked') => {
    const validDates = selectedDates.filter((d) => d >= todayStr);
    if (validDates.length === 0) return;

    // If reopening / setting to available with full calendar access, cancel conflicting booking locks for these dates
    if (status === 'available' && hasCalendarFullAccess) {
      bookings.forEach((b) => {
        if (
          b.propertyId === selectedPropertyId &&
          b.status !== 'cancelled' &&
          (!activeSection || !b.sectionId || b.sectionId === 'all' || b.sectionId === activeSection.id)
        ) {
          const hasOverlap = validDates.some((vd) => vd >= b.checkInDate && vd < b.checkOutDate);
          if (hasOverlap) {
            cancelBooking(b.id);
          }
        }
      });
    }

    setDateOverridesBulk(selectedPropertyId, validDates, { status }, activeSectionId);
  };

  const saveStatusSelection = () => {
    const validDates = selectedDates.filter((d) => d >= todayStr);
    if (validDates.length === 0) return;
    handleApplyStatus(targetStatus);
    setSavedStatusSuccess(true);
    setTimeout(() => setSavedStatusSuccess(false), 2000);
  };

  const seasonalPrices = useMemo(() => {
    if (activeSection) {
      return {
        weekday: activeSection.priceWeekday,
        weekend: activeSection.priceWeekend,
        summer: Math.round(activeSection.priceWeekday * 1.1),
        eid: Math.round(activeSection.priceWeekend * 1.5),
        vacation: Math.round(activeSection.priceWeekday * 1.25),
      };
    }
    return {
      weekday: seasonalInputs.weekday || selectedProperty?.seasonalPricing?.weekday || 2500,
      weekend: seasonalInputs.weekend || selectedProperty?.seasonalPricing?.weekend || 3500,
      summer: seasonalInputs.summer || selectedProperty?.seasonalPricing?.summer || 2800,
      eid: seasonalInputs.eid || selectedProperty?.seasonalPricing?.eid || 4500,
      vacation: seasonalInputs.vacation || selectedProperty?.seasonalPricing?.vacation || 3200,
    };
  }, [activeSection, selectedProperty, seasonalInputs]);

  // Live Calendar Night Prices automatically retrieved from "نظام تعديل سعر الليلة" (المعروضة بالتقويم)
  const calendarWeekdayPrice = useMemo(() => {
    if (activeSection) return activeSection.priceWeekday;
    return seasonalPrices.weekday || selectedProperty?.seasonalPricing?.weekday || selectedProperty?.basePriceWeekday || 1200;
  }, [activeSection, seasonalPrices.weekday, selectedProperty]);

  const calendarWeekendPrice = useMemo(() => {
    if (activeSection) return activeSection.priceWeekend;
    return seasonalPrices.weekend || selectedProperty?.seasonalPricing?.weekend || selectedProperty?.basePriceWeekend || 1600;
  }, [activeSection, seasonalPrices.weekend, selectedProperty]);

  // Determine which season tier matches the selected calendar date
  const selectedDateSeasonTier = useMemo<'weekday' | 'weekend'>(() => {
    if (selectedDates.length === 0) return 'weekday';
    const dObj = new Date(selectedDates[0]);
    const isWk = dObj.getDay() === 4 || dObj.getDay() === 5;
    return isWk ? 'weekend' : 'weekday';
  }, [selectedDates]);

  // Read current active price from calendar table for the selected date(s)
  const selectedDatesSyncKey = sortedSelected.join(',');

  const selectedDatePrice = useMemo(() => {
    const targetDate = sortedSelected[0] || todayStr;
    const unitKey = activeSection
      ? `${selectedPropertyId}_${activeSection.id}_${targetDate}`
      : `${selectedPropertyId}_${targetDate}`;
    if (!activeSection && (isMultiSection || isEstateSelf)) return wholeNightPrice(targetDate);
    const override = activeSection ? dateOverrides[unitKey] : (dateOverrides[unitKey] || dateOverrides[`${selectedPropertyId}_${targetDate}`]);
    if (override?.price !== undefined) return override.price;
    const isWk = isWeekendKey(targetDate);
    if (activeSection) {
      return isWk ? activeSection.priceWeekend : activeSection.priceWeekday;
    }
    return isWk ? seasonalPrices.weekend : seasonalPrices.weekday;
  }, [sortedSelected, todayStr, activeSection, selectedPropertyId, selectedProperty, dateOverrides, seasonalPrices]);

  // Real-time synchronization: when a date or selection pattern is chosen, automatically load that day's price & normal admin fee
  useEffect(() => {
    const targetDate = sortedSelected[0] || todayStr;
    const unitKey = activeSection
      ? `${selectedPropertyId}_${activeSection.id}_${targetDate}`
      : `${selectedPropertyId}_${targetDate}`;
    const override = dateOverrides[unitKey] || dateOverrides[`${selectedPropertyId}_${targetDate}`];
    const dObj = new Date(targetDate);
    const isWk = dObj.getDay() === 4 || dObj.getDay() === 5;
    const targetTab: 'weekday' | 'weekend' =
      quickSelectionMode === 'weekday'
        ? 'weekday'
        : quickSelectionMode === 'weekend'
        ? 'weekend'
        : isWk
        ? 'weekend'
        : 'weekday';

    const resolvedFee =
      override?.adminFee !== undefined
        ? Math.max(0, Number(override.adminFee))
        : isWk
        ? selectedProperty?.administrativeFees?.weekend ?? 150
        : selectedProperty?.administrativeFees?.weekday ?? 100;

    const resolvedTotal =
      selectedDatePrice !== undefined && selectedDatePrice > 0
        ? selectedDatePrice
        : isWk
        ? seasonalPrices.weekend
        : seasonalPrices.weekday;

    const computedBase = Math.max(0, resolvedTotal - resolvedFee);

    setPriceInput(resolvedTotal);
    if (targetTab === 'weekday') {
      setFeeWeekdayAdminFee(resolvedFee);
      setFeeWeekdayBasePrice(computedBase);
    } else {
      setFeeWeekendAdminFee(resolvedFee);
      setFeeWeekendBasePrice(computedBase);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDatesSyncKey, selectedPropertyId, activeSectionId, quickSelectionMode]);

  const handleApplyFeesModelToCalendar = () => {
    let validDates = selectedDates.filter((d) => d >= todayStr);
    if (validDates.length === 0) {
      validDates = [todayStr];
    }

    // كل يوم يأخذ سعر نوعه: الخميس والجمعة سعر الويكند، وبقية الأيام سعر وسط الأسبوع
    const weekendDates = validDates.filter((d) => isWeekendDateKey(d));
    const weekdayDates = validDates.filter((d) => !isWeekendDateKey(d));

    const applyGroup = (dates: string[], base: number, fee: number) => {
      if (dates.length === 0) return 0;
      const targetFee = Math.max(0, Number(fee) || 0);
      const total = Math.max(0, Number(base) || 0) + targetFee;
      setDateOverridesBulk(selectedPropertyId, dates, { price: total, adminFee: targetFee }, activeSectionId);
      return total;
    };

    const wdTotal = applyGroup(weekdayDates, feeWeekdayBasePrice, feeWeekdayAdminFee);
    const weTotal = applyGroup(weekendDates, feeWeekendBasePrice, feeWeekendAdminFee);

    // Keep calendar price input synchronized
    setPriceInput(feePricingTab === 'weekend' ? weTotal || wdTotal : wdTotal || weTotal);

    // عند اختيار فترة كاملة (وسط الأسبوع / الويكند / كامل الشهر) يُحفظ السعر والرسوم كقيم افتراضية للعقار أيضًا
    const saveWd = quickSelectionMode === 'weekday' || quickSelectionMode === 'month';
    const saveWe = quickSelectionMode === 'weekend' || quickSelectionMode === 'month';
    if (saveWd || saveWe) {
      const fees = { ...selectedProperty.administrativeFees };
      const seasons = { ...selectedProperty.seasonalPricing };
      if (saveWd) {
        fees.weekday = Math.max(0, Number(feeWeekdayAdminFee) || 0);
        seasons.weekday = feeWeekdayTotalPrice;
        if (activeSection) updatePropertySection(selectedPropertyId, activeSection.id, { priceWeekday: feeWeekdayTotalPrice });
      }
      if (saveWe) {
        fees.weekend = Math.max(0, Number(feeWeekendAdminFee) || 0);
        seasons.weekend = feeWeekendTotalPrice;
        if (activeSection) updatePropertySection(selectedPropertyId, activeSection.id, { priceWeekend: feeWeekendTotalPrice });
      }
      updatePropertyAdministrativeFees(selectedPropertyId, fees);
      updatePropertySeasonalPricing(selectedPropertyId, seasons);
    }

    setAppliedAdminFeeSuccess(true);
    setTimeout(() => setAppliedAdminFeeSuccess(false), 2200);
  };

  if (!selectedProperty) {
    return (
      <div className="pb-28 max-w-3xl mx-auto px-3 sm:px-4 pt-3 space-y-4">
        <section className="lux-card p-5 text-center space-y-3">
          <p className="text-[16px] font-extrabold">لا توجد عقارات مضافة بعد</p>
          <p className="kt-note">أضف العقارات والوحدات أولاً لضبط الأسعار والتقويم.</p>
          <Act
            tone="ink"
            label={isAdmin ? 'الانتقال إلى العقار والوحدات' : 'العودة للرئيسية'}
            onClick={() => setActiveTab(isAdmin ? 'properties' : 'dashboard')}
          />
        </section>
      </div>
    );
  }

  return (
    <div className="pb-28 max-w-3xl mx-auto px-3 sm:px-4 pt-2 space-y-4">
      {/* اختيار العقار */}
      <PropertySelect
        properties={properties}
        value={ctxActive && estateCtx ? estateCtx : selectedPropertyId}
        onChange={(id) => {
          setEstateCtx(null);
          setSelectedPropertyId(id);
        }}
      />

      {/* عقار مدمج (نظام حمران للدمج بين استراحتين) */}
      {(selectedProperty.isMergedProperty || ctxActive) && estateParent && (
        <section className="lux-card p-4">
          <Row
            icon={GitMerge}
            tone="ch"
            title={`${estateParent.name} (عقار مدمج)`}
            sub={
              estateParent.mergedConfig?.mergeType === 'linked_properties'
                ? `يجمع ${estateParent.mergedConfig.linkedPropertyNames?.join(' + ') || 'وحدتين'}`
                : 'يجمع وحدتين'
            }
            end={<Tag tone="amy">مزامنة ثنائية</Tag>}
          />
        </section>
      )}

      {/* استراحة مشمولة ضمن عقار مدمج */}
      {!selectedProperty.isMergedProperty &&
        !ctxActive &&
        properties.some(
          (p) =>
            p.id !== selectedPropertyId &&
            p.isMergedProperty &&
            (p.mergedConfig?.linkedPropertyIds?.includes(selectedPropertyId) || p.mergedPropertyIds?.includes(selectedPropertyId))
        ) && (
          <section className="lux-card p-4 space-y-2.5">
            <Row
              icon={Link2}
              tone="amy"
              title="مشمولة ضمن عقار مدمج"
              sub={properties
                .filter(
                  (p) =>
                    p.id !== selectedPropertyId &&
                    p.isMergedProperty &&
                    (p.mergedConfig?.linkedPropertyIds?.includes(selectedPropertyId) ||
                      p.mergedPropertyIds?.includes(selectedPropertyId))
                )
                .map((p) => p.name)
                .join('، ')}
              end={<Tag tone="amy">ربط تلقائي</Tag>}
            />
            <p className="kt-note">أي حجز مؤكد على العقار المدمج يقفل التقويم هنا تلقائياً.</p>
          </section>
        )}

      {estateParent && (estateParent.id === selectedProperty.id || ctxActive) && (
        <EstateOptionsBar
          parent={estateParent}
          options={estateOptions}
          selectedPropertyId={selectedPropertyId}
          activeSectionId={activeSectionId}
          onPick={pickEstateOption}
        />
      )}

      {/* اختيار القسم / الوحدة (للعقارات متعددة الوحدات) */}
      {!ctxActive && selectedProperty.sections && selectedProperty.sections.length > 0 && (
        <section className="lux-card p-4 space-y-3">
          <Head
            title={getPropertyKind(selectedProperty) === 'estate' ? 'اختر الوحدة' : 'اختر القسم'}
            icon={Layers}
            count={selectedProperty.sections.length + (isMultiSection ? 1 : 0)}
          />
          <div className="kt-grid2">
            {selectedProperty.sections.map((sec) => (
              <Choice
                key={sec.id}
                title={sec.name}
                sub={`ليلة ${cardRefDate.slice(5)}: ${sectionNightPrice(sec, cardRefDate)} · أساسي ${sec.priceWeekday}/${sec.priceWeekend}`}
                tag="مستقل"
                selected={activeSectionId === sec.id}
                onClick={() => setActiveSectionId(sec.id)}
              />
            ))}
            {isMultiSection && (
              <Choice
                title={getHierarchyLabels(getPropertyKind(selectedProperty)).whole}
                sub={`ليلة ${cardRefDate.slice(5)}: ${wholeNightPrice(cardRefDate)} · مجموع الأقسام`}
                tag="شامل"
                selected={activeSectionId === 'all'}
                onClick={() => setActiveSectionId('all')}
              />
            )}
          </div>
          <p className="kt-note">{isMultiSection ? 'سعر «الكامل» = مجموع أسعار الأقسام.' : 'كل وحدة تُحجز بشكل مستقل.'}</p>
        </section>
      )}

      {/* نمط التحديد */}
      <Seg
        compact
        label="نمط التحديد"
        value={selectMode}
        onChange={setSelectMode}
        items={[
          { id: 'range', label: 'فترة متصلة' },
          { id: 'multi', label: 'ليالٍ متعددة' },
        ]}
      />

      {/* Calendar Card */}
      <div ref={calendarCardRef} className="lux-card p-4 space-y-4">
        <div className="kt-month">
          <button type="button" onClick={prevMonth} className="kt-nav lx-press" aria-label="الشهر السابق">
            <ChevronRight size={22} strokeWidth={1.8} />
          </button>
          <h3>
            {monthsAr[month]} {year}
          </h3>
          <button type="button" onClick={nextMonth} className="kt-nav lx-press" aria-label="الشهر التالي">
            <ChevronLeft size={22} strokeWidth={1.8} />
          </button>
        </div>

        {/* تنبيه الحجز المزدوج */}
        {blockedAlertMessage && (
          <div className="kt-err animate-in fade-in slide-in-from-top-1" role="alert">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span className="flex-1 min-w-0">{blockedAlertMessage}</span>
            <button type="button" onClick={() => setBlockedAlertMessage(null)} className="kt-err-x" aria-label="إغلاق التنبيه">
              ✕
            </button>
          </div>
        )}

        {/* Days Header */}
        <div className="cal-grid text-center">
          {daysAr.map((day, idx) => (
            <div key={idx} className="text-xs font-bold text-slate-500 py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="cal-grid">
          {daysMatrix.map((item, idx) => {
            const heightCls = 'cal-cell';

            if (!item) {
              return <div key={`empty-${idx}`} className={`${heightCls} rounded-2xl bg-slate-50/50`} />;
            }

            const { dayNum, dateKey, price, status, depositRemainingSeconds, isPast, isToday } = item;
            const isConfirmedBooked = status === 'booked' || !!item.booking;
            const isSelected = selectedDates.includes(dateKey);

            let colorClasses = 'bg-[#E8F8F1] border-emerald-200 text-emerald-950';
            let label = `${price}`;
            // أسماء قصيرة داخل الخانة؛ الاسم الكامل يظهر في التلميح وعند فتح تفاصيل الحجز
            const shortSec = (n?: string) => (n || '').replace(/^(قسم|وحدة|جناح)\s+/, '');

            if (isPast) {
              colorClasses = 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-55 cursor-not-allowed pointer-events-none';
              label = item.booking ? 'مؤكد' : '';
            } else if (status === 'waiting_deposit') {
              colorClasses = 'bg-amber-100 border-amber-300 text-amber-950 btn-beam-shine';
              label = `${Math.floor(depositRemainingSeconds / 60)}:${String(depositRemainingSeconds % 60).padStart(2, '0')}`;
            } else if (status === 'booked') {
              colorClasses = 'bg-[#FCE7F3] border-pink-300 text-pink-950 hover:border-pink-400';
              const isMerged = selectedProperty.isMergedProperty || selectedProperty.mergedConfig?.isMerged;
              const mergeType = selectedProperty.mergedConfig?.mergeType;

              if (item.bookedPropertyName && (item.bookingSource === 'linked_constituent' || item.bookingSource === 'parent_merger')) {
                label = 'مدمج';
              } else if (item.booking && item.booking.propertyId !== selectedPropertyId) {
                // Booked through linked property or parent merger
                label = 'مدمج';
              } else if (isMultiSection) {
                if (!activeSection) {
                  if (item.booking?.sectionId && item.booking.sectionId !== 'all') {
                    const sec = selectedProperty.sections?.find((s) => s.id === item.booking?.sectionId);
                    label = sec ? shortSec(sec.name) : 'محجوز';
                  } else {
                    label = 'كامل';
                  }
                } else if (!item.booking?.sectionId || item.booking?.sectionId === 'all') {
                  label = 'كامل';
                } else {
                  label = 'مؤكد';
                }
              } else if (isMerged && mergeType === 'linked_properties') {
                label = 'مدمج';
              } else {
                label = item.bookedPropertyName && item.bookedPropertyName !== selectedProperty.name ? 'مدمج' : 'مؤكد';
              }
            } else if (status === 'blocked') {
              colorClasses = 'bg-slate-100 border-slate-200 text-slate-400';
              label = 'مغلق';
            }

            // Elegantly styled today's date and non-black selection border
            const todayClasses = isToday
              ? 'border-2 border-purple-400 bg-purple-50/40 font-bold'
              : '';
            const selectedClasses = isSelected
              ? 'ring-3 ring-purple-600 ring-offset-2 !border-2 !border-purple-600 !bg-purple-100/80 shadow-md font-black scale-[1.02] z-20'
              : '';

            return (
              <div
                key={dateKey}
                onClick={() => {
                  if (isPast) return;
                  if (isConfirmedBooked) {
                    if (item.booking) {
                      setSelectedBookingDetail({
                        dateKey,
                        booking: item.booking,
                        bookedPropertyName: item.bookedPropertyName || selectedProperty.name,
                        source: item.bookingSource || 'direct',
                        reasonText: item.bookingReasonText || `محجوز لدى ${item.bookedPropertyName || selectedProperty.name}`,
                      });
                    }
                    if (!hasCalendarFullAccess) {
                      showBlockedAlert(
                        item.bookedPropertyName
                          ? `⛔ هذا التاريخ محجوز لدى "${item.bookedPropertyName}". وفقاً لشروط الدمج، لا يمكن الحجز إلا إذا كانت جميع الاستراحات متاحة بالكامل للعميل الجديد.`
                          : 'اليوم محجوز ومؤكد ولا يمكن تكرار الحجز'
                      );
                      return;
                    }
                  }
                  handleDateClick(dateKey);
                }}
                aria-disabled={isPast || (isConfirmedBooked && !hasCalendarFullAccess)}
                title={
                  isConfirmedBooked
                    ? item.bookedPropertyName
                      ? `محجوز لدى: ${item.bookedPropertyName} (انقر للاطلاع على تفاصيل الحجز)`
                      : hasCalendarFullAccess
                      ? 'حجز مؤكد (انقر للإدارة لإعادة فتح التقويم أو التعديل)'
                      : 'اليوم محجوز ومؤكد ولا يمكن تكرار الحجز'
                    : undefined
                }
                className={`${heightCls} border flex flex-col justify-between items-center transition-all relative select-none ${colorClasses} ${todayClasses} ${selectedClasses} ${
                  isPast
                    ? 'cursor-not-allowed pointer-events-none'
                    : isConfirmedBooked && !hasCalendarFullAccess
                    ? 'cursor-pointer'
                    : 'cursor-pointer'
                }`}
              >
                <span
                  className={`leading-none pt-0.5 ${
                    isToday
                      ? 'font-black text-purple-950 font-mono'
                      : isPast
                      ? 'font-medium text-slate-400 line-through decoration-slate-300'
                      : 'font-bold'
                  } cal-n`}
                >
                  {dayNum}
                </span>

                <div className="flex flex-col items-center w-full min-w-0 px-0.5">
                  <span
                    className={`cal-v ${
                      isPast ? 'font-bold' : 'font-mono font-extrabold'
                    } ${

                      isPast
                        ? 'text-slate-400'
                        : isToday
                        ? 'text-slate-950'
                        : status === 'waiting_deposit'
                        ? 'text-amber-800'
                        : status === 'booked'
                        ? 'text-pink-800'
                        : 'text-emerald-800'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* دليل الألوان */}
        <div className="kt-legend">
          <div>
            <i style={{ background: '#E8F8F1', borderColor: '#6EE7B7' }} />
            <span>متاح</span>
          </div>
          <div>
            <i style={{ background: '#FCE7F3', borderColor: '#F9A8D4' }} />
            <span>مؤكد</span>
          </div>
          <div>
            <i style={{ background: '#FEF3C7', borderColor: '#FCD34D' }} />
            <span>عربون</span>
          </div>
          <div>
            <i style={{ background: '#fff', borderColor: '#CBD5E1' }} />
            <span>مغلق</span>
          </div>
          <div>
            <i style={{ background: '#F3E8FF', borderColor: '#7C3AED', borderWidth: 2 }} />
            <span>محدد ({selectedDates.length})</span>
          </div>
        </div>
        <p className="kt-note text-center">الرقم داخل الخانة = سعر الليلة بالريال</p>
        <Act
          tone="line"
          label="مسح التحديد"
          title="مسح الأيام المحددة"
          disabled={selectedDates.length === 0}
          onClick={() => setSelectedDates([])}
        />
      </div>

      {/* لوحة التحكم: الأسعار / الفطور / الإغلاق */}
      <section className="lux-card p-4 space-y-4">
        <Head
          title={selectedDates.length > 0 ? `${selectedDates.length} يوم محدد` : 'تعديل أسعار الأيام'}
          icon={SlidersHorizontal}
          action={<Act small tone="garnS" label="مسح التحديد" onClick={() => setSelectedDates([])} />}
        />

        {/* فتح / إغلاق الأيام المحددة */}
        <div className="kt-sub">
          <span className="kt-sub-t">فتح / إغلاق الأيام المحددة</span>
          <Seg
            compact
            label="حالة الأيام المحددة"
            value={targetStatus}
            onChange={setTargetStatus}
            items={[
              { id: 'available', label: 'متاح' },
              { id: 'blocked', label: 'مغلق' },
            ]}
          />
          <Act tone="ink" icon={Check} label={savedStatusSuccess ? 'تم الحفظ ✓' : 'حفظ الحالة'} onClick={saveStatusSelection} />

          {/* تنبيه وزر إعادة فتح التقويم المخصص للإدارة عند تحديد يوم به حجز مؤكد */}
          {hasCalendarFullAccess && selectedDates.some(isDateBooked) && (
            <div className="kt-warn p-3.5 space-y-3 animate-in fade-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-5 h-5 text-[#D9932B] shrink-0" />
                <span className="flex-1 min-w-0 text-[14px] font-extrabold text-[#5C3A00]">في الأيام المحددة حجز مؤكد</span>
              </div>
              <Act
                tone="jade"
                icon={Check}
                label="إعادة فتح التقويم"
                title="إعادة فتح التقويم فوراً وإلغاء القفل"
                onClick={() => {
                  handleApplyStatus('available');
                  setTargetStatus('available');
                  setSavedStatusSuccess(true);
                  setTimeout(() => setSavedStatusSuccess(false), 2500);
                }}
              />
            </div>
          )}
        </div>

        {/* تعديل سعر الليلة: نطاق الأيام */}
        <div className="kt-sub">
          <Head
            title="تعديل سعر الليلة"
            icon={DollarSign}
            tone="sand"
            count={selectedDates.length > 0 ? `${selectedDates.length} ليلة` : undefined}
          />
          <div className="kt-field">
            <span className="kt-field-h">
              <span>
                نطاق الأيام — {monthsAr[month]} {year}
              </span>
            </span>
            <div className="kt-g2">
              <Choice title="أيام محددة" sub="تحديد يدوي" selected={quickSelectionMode === 'custom'} onClick={handleSelectCustomDays} />
              <Choice title="كامل الشهر" sub="كل الأيام" selected={quickSelectionMode === 'month'} onClick={handleSelectFullMonth} />
              <Choice title="وسط الأسبوع" sub="سبت – أربعاء" selected={quickSelectionMode === 'weekday'} onClick={handleSelectWeekdays} />
              <Choice title="الويكند" sub="خميس – جمعة" selected={quickSelectionMode === 'weekend'} onClick={handleSelectWeekends} />
            </div>
          </div>
        </div>

        {/* تسعير الليلة والرسوم (مع التزامن الفوري) */}
        {hasCalendarFullAccess && (
          <div className="kt-sub animate-in fade-in duration-200">
            <Head
              title="تسعير الليلة"
              icon={Receipt}
              action={
                <Tag tone="amy">{feeSelectionIsMixed ? 'مختلط' : feePricingTab === 'weekend' ? 'الويكند' : 'وسط الأسبوع'}</Tag>
              }
            />
            <p className="kt-note">
              {selectedProperty.name}
              {feeSelectionIsMixed
                ? ' — تحديد مختلط: عند التطبيق يأخذ كل يوم سعر نوعه.'
                : feePricingTab === 'weekend'
                ? ' — سعر الويكند (خميس / جمعة).'
                : ' — سعر وسط الأسبوع.'}
            </p>

            {!activeSection && (isMultiSection || isEstateSelf) ? (
              <>
                <Infos cols={2}>
                  <Info
                    label={`سعر ${getHierarchyLabels(getPropertyKind(selectedProperty)).whole}`}
                    value={isEstateSelf ? 'مجموع الوحدات' : 'مجموع الأقسام'}
                  />
                  <Info hi label="الليلة المحددة" value={`${selectedDatePrice} ر.س`} />
                </Infos>
                <p className="kt-note">لتعديل السعر اختر الوحدة أو القسم من الأعلى، ويتحدث سعر الكامل تلقائياً.</p>
              </>
            ) : (
              <>
                {/* تحديد مختلط (مثل كامل الشهر): سعر مستقل لوسط الأسبوع وآخر للويكند */}
                {feeSelectionIsMixed &&
                  (['weekday', 'weekend'] as const).map((tier) => {
                    const isWe = tier === 'weekend';
                    const tierBase = isWe ? feeWeekendBasePrice : feeWeekdayBasePrice;
                    const tierFee = isWe ? feeWeekendAdminFee : feeWeekdayAdminFee;
                    const tierTotal = tierBase + tierFee;
                    const setTierBase = isWe ? setFeeWeekendBasePrice : setFeeWeekdayBasePrice;
                    const setTierFee = isWe ? setFeeWeekendAdminFee : setFeeWeekdayAdminFee;
                    return (
                      <div key={tier} className="space-y-2">
                        <p className="kt-note" style={{ fontWeight: 700 }}>
                          {isWe ? 'الويكند (خميس / جمعة)' : 'وسط الأسبوع (سبت – أربعاء)'}
                        </p>
                        <div className="kt-f3">
<Field label="السعر الأساسي"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(tier, 'base')} className="kt-input kt-num"  /></Field>
<Field label="الرسوم"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(tier, 'fee')} className="kt-input kt-num" style={{ color: '#B8435E' }} /></Field>
<Field label="سعر الليلة الكلي"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(tier, 'total')} className="kt-input kt-num" style={{ background: '#E9F7F2', color: '#0E5A49', boxShadow: 'inset 0 0 0 1px rgba(46,158,134,.55)' }} /></Field>
</div>
<p className="kt-note text-center">السعر الأساسي + هامش الربح = سعر الليلة الكلي</p>
                      </div>
                    );
                  })}

                <div style={feeSelectionIsMixed ? { display: 'none' } : undefined}>
                <div className="kt-f3">
<Field label="السعر الأساسي"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(feePricingTab, 'base')} className="kt-input kt-num"  /></Field>
<Field label="الرسوم"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(feePricingTab, 'fee')} className="kt-input kt-num" style={{ color: '#B8435E' }} /></Field>
<Field label="سعر الليلة الكلي"><input type="number" min="0" inputMode="numeric" {...feeFieldProps(feePricingTab, 'total')} className="kt-input kt-num" style={{ background: '#E9F7F2', color: '#0E5A49', boxShadow: 'inset 0 0 0 1px rgba(46,158,134,.55)' }} /></Field>
</div>
<p className="kt-note text-center">السعر الأساسي + هامش الربح = سعر الليلة الكلي</p>

                {/* صافي العقار للحالتين (5% و 7%) */}
                <Stats cols={2}>
                  <Stat
                    label="صافي جزئي 5%"
                    value={Math.max(0, activeTotalPrice - Math.round(activeTotalPrice * 0.05) - activeAdminFee)}
                    unit="ر.س"
                    hint={`عمولة ${Math.round(activeTotalPrice * 0.05)} · رسوم ${activeAdminFee}`}
                  />
                  <Stat
                    label="صافي كلي 7%"
                    value={Math.max(0, activeTotalPrice - Math.round(activeTotalPrice * 0.07) - activeAdminFee)}
                    unit="ر.س"
                    hint={`عمولة ${Math.round(activeTotalPrice * 0.07)} · رسوم ${activeAdminFee}`}
                  />
                </Stats>
                </div>

                <Act
                  tone="gold"
                  icon={Check}
                  label={appliedAdminFeeSuccess ? 'تم التطبيق ✓' : `تطبيق على ${selectedDates.length > 0 ? selectedDates.length : 1} ليلة`}
                  title="تطبيق السعر الإجمالي والرسوم على الأيام المحددة"
                  onClick={handleApplyFeesModelToCalendar}
                />
                <p className="kt-note text-center">
                  {quickSelectionMode === 'custom'
                    ? 'الأيام المحددة يدويًا: يُطبَّق السعر والرسوم عليها فقط.'
                    : `يُحفظ أيضًا كسعر ورسوم افتراضية لـ${
                        quickSelectionMode === 'weekday' ? 'وسط الأسبوع' : quickSelectionMode === 'weekend' ? 'الويكند' : 'وسط الأسبوع والويكند'
                      }.`}
                </p>
              </>
            )}
            {/* حجز الإدارة وحجز المشرف انتقلا إلى صفحة الحجوزات (بحسب الصلاحيات) */}
          </div>
        )}

        {/* وجبة الإفطار — إدخال مبلغ الإفطار وأوقاته (يُفعَّل توفره من صفحة العقارات) */}
        <div className="kt-sub">
          <Head title="وجبة الإفطار" icon={Utensils} tone="sand" />

          {!selectedProperty.hasBreakfast && !(selectedProperty.sections || []).some((s) => s.hasBreakfast) && (
            <p className="kt-note">
              تفعيل «يوجد فطور / لا يوجد» لهذا العقار يتم من صفحة «العقارات» بجانب خدمات التنسيق، ويمكنك ضبط مبلغ الإفطار هنا في أي وقت.
            </p>
          )}

          <Infos cols={1}>
            <Info
              hi
              label="الموسم المحدد للتطبيق"
              value={`${
                { weekday: 'وسط الأسبوع', weekend: 'الويكند', vacation: 'الإجازات', eid: 'الأعياد', summer: 'الصيف' }[
                  selectedBreakfastTier
                ]
              } — ${activeBreakfastAmount} ر.س`}
            />
          </Infos>

          <Field label="وقت تقديم الفطور" hint="يُكتب هنا مرة واحدة، ويظهر في العقد وقوالب الرسائل ولوحة المتابعة">
            <input
              type="text"
              className="kt-input"
              value={breakfastTimeInput}
              onChange={(e) => setBreakfastTimeInput(e.target.value)}
              onBlur={saveBreakfastTime}
              placeholder="مثال: من 8:00 إلى 10:00 صباحاً"
            />
          </Field>

          <div className="kt-g2">
            <Rate
              label="وسط الأسبوع"
              value={breakfastInputs.weekday}
              selected={selectedBreakfastTier === 'weekday'}
              onSelect={() => setSelectedBreakfastTier('weekday')}
              onChange={(n) => setBreakfastInputs((prev) => ({ ...prev, weekday: n }))}
            />
            <Rate
              label="الويكند"
              value={breakfastInputs.weekend}
              selected={selectedBreakfastTier === 'weekend'}
              onSelect={() => setSelectedBreakfastTier('weekend')}
              onChange={(n) => setBreakfastInputs((prev) => ({ ...prev, weekend: n }))}
            />
            <Rate
              label="الإجازات"
              value={breakfastInputs.vacation}
              selected={selectedBreakfastTier === 'vacation'}
              onSelect={() => setSelectedBreakfastTier('vacation')}
              onChange={(n) => setBreakfastInputs((prev) => ({ ...prev, vacation: n }))}
            />
            <Rate
              label="الأعياد"
              value={breakfastInputs.eid}
              selected={selectedBreakfastTier === 'eid'}
              onSelect={() => setSelectedBreakfastTier('eid')}
              onChange={(n) => setBreakfastInputs((prev) => ({ ...prev, eid: n }))}
            />
            <Rate
              label="الصيف"
              value={breakfastInputs.summer}
              selected={selectedBreakfastTier === 'summer'}
              onSelect={() => setSelectedBreakfastTier('summer')}
              onChange={(n) => setBreakfastInputs((prev) => ({ ...prev, summer: n }))}
            />
          </div>

          <Acts cols={2}>
            <Act
              tone="gold"
              icon={Utensils}
              label={
                appliedBreakfastDatesSuccess
                  ? 'تم التطبيق ✓'
                  : selectedDates.length > 0
                  ? `تطبيق على ${selectedDates.length} ليلة`
                  : 'حدد أيامًا من التقويم'
              }
              title={`تطبيق سعر الإفطار المحدد (${activeBreakfastAmount} ر.س) على التواريخ المحددة بالتقويم`}
              disabled={selectedDates.length === 0}
              onClick={handleApplyBreakfastToDates}
            />
            <Act
              tone="jadeS"
              icon={Check}
              label={savedBreakfastSuccess ? 'تم الحفظ ✓' : 'حفظ مبلغ الإفطار'}
              title="حفظ مبالغ الإفطار الافتراضية للمواسم"
              onClick={handleSaveBreakfastPricing}
            />
          </Acts>
          <p className="kt-note text-center">
            {selectedDates.length > 0
              ? `قيمة الإفطار المخصومة لو أُلغي: ${activeBreakfastAmount * selectedDates.length} ر.س`
              : 'حدد تواريخ من التقويم لتطبيق سعر الإفطار عليها، أو اضغط حفظ مبلغ الإفطار لاعتماده للمواسم'}
          </p>
        </div>

        {/* إغلاق / فتح العقار كامل */}
        <Act
          tone={selectedProperty.isPublished ? 'garnS' : 'jadeS'}
          icon={selectedProperty.isPublished ? Lock : Unlock}
          label={selectedProperty.isPublished ? 'إغلاق العقار كامل' : 'فتح العقار كامل'}
          title={selectedProperty.isPublished ? 'إغلاق العقار كامل' : 'فتح العقار كامل لجميع الأيام'}
          onClick={() => togglePropertyPublished(selectedPropertyId)}
        />
      </section>

      {/* الشارت السريع */}
      <section className="lux-card p-4 space-y-4">
        <Head
          title="الشارت السريع"
          icon={TrendingUp}
          tone="jade"
          count={`${totalNights} ${totalNights === 1 ? 'ليلة' : 'ليالٍ'}`}
        />

        <Infos cols={2}>
          <Info label="تاريخ الدخول" value={checkInDate} ltr />
          <Info label="تاريخ الخروج" value={checkOutDate} ltr />
          <Info label="عدد الليالي" value={totalNights} />
          <Info label="إجمالي الفترة" value={`${estimatedTotal} ر.س`} />
          <Info wide hi label="عمولة 5%" value={`${estimatedCommission} ر.س`} />
        </Infos>

        {/* Booked Conflict Warning Banner for Marketer */}
        {(() => {
          const bookedInSelection = selectedDates.filter((d) => isDateBooked(d));
          if (bookedInSelection.length === 0) return null;
          const conflictInfos = bookedInSelection.map((d) => ({
            date: d,
            ...getDateBookingConflict(d),
          }));
          const uniqueNames = Array.from(new Set(conflictInfos.map((c) => c.bookedPropertyName).filter(Boolean)));
          const namesText = uniqueNames.join(' و ');

          return (
            <div className="kt-err kt-col">
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span className="flex-1 min-w-0 truncate">تاريخ محجوز لدى استراحة مرتبطة</span>
                <Tag tone="garn">
                  {bookedInSelection.length} {bookedInSelection.length === 1 ? 'يوم' : 'أيام'}
                </Tag>
              </div>
              <p className="text-[13.5px] font-semibold leading-relaxed">
                محجوز لدى: <b>{namesText || 'استراحة أخرى'}</b>. لا يمكن الحجز للعميل الجديد إلا إذا كانت كل الاستراحات المرتبطة متاحة.
              </p>
              <Infos cols={1}>
                {conflictInfos.map((c) => (
                  <Info key={c.date} label={c.date} ltr value={c.bookedPropertyName || 'استراحة مرتبطة'} />
                ))}
              </Infos>
            </div>
          );
        })()}

        {(() => {
          const bookedInSelection = selectedDates.filter((d) => isDateBooked(d));
          const hasBooked = bookedInSelection.length > 0;
          let blockedNames = '';
          if (hasBooked) {
            const conflictInfos = bookedInSelection.map((d) => getDateBookingConflict(d));
            const uniqueNames = Array.from(new Set(conflictInfos.map((c) => c.bookedPropertyName).filter(Boolean)));
            blockedNames = uniqueNames.join(' و ');
          }
          const isPastStart = checkInDate < todayStr;

          return (
            <div className="space-y-3">
              <Act
                tone={hasBooked ? 'garnS' : 'ink'}
                icon={Sparkles}
                label={hasBooked ? 'غير متاح للحجز' : isPastStart ? 'التاريخ فائت' : 'المتابعة للحجز'}
                disabled={isPastStart || hasBooked}
                onClick={() => {
                  if (isPastStart) return;
                  if (hasBooked) {
                    showBlockedAlert(
                      blockedNames
                        ? `⛔ هذا التاريخ محجوز لدى "${blockedNames}". لا يمكن الحجز إلا إذا كانت جميع الاستراحات متاحة بالكامل للعميل الجديد.`
                        : 'اليوم محجوز ومؤكد ولا يمكن تكرار الحجز'
                    );
                    return;
                  }
                  setPreselectedDateForBooking(checkInDate);
                  if (activeSectionId && activeSectionId !== 'all') {
                    setPreselectedSectionForBooking(activeSectionId);
                  }
                  setActiveTab('bookings');
                }}
              />
              <p className="kt-note text-center">
                {hasBooked
                  ? `محجوز لدى: ${blockedNames || 'استراحة مرتبطة'}`
                  : isPastStart
                  ? 'اختر تاريخ اليوم أو تاريخًا قادمًا.'
                  : `${activeSection ? `${activeSection.name} · ` : ''}يُطلب العربون خلال 15 دقيقة من صفحة الحجوزات.`}
              </p>
              {/* حجز الإدارة وحجز المشرف انتقلا إلى صفحة الحجوزات (بحسب الصلاحيات) */}
            </div>
          );
        })()}
      </section>

      {/* مزامنة التقويم (iCal) */}
      {syncModalOpen && (
        <Sheet
          wide
          title="ربط التقويم"
          icon={Link2}
          tone="jade"
          onClose={() => setSyncModalOpen(false)}
          footer={
            <Acts cols={2}>
              <Act
                tone="jade"
                icon={RefreshCw}
                label={syncing ? 'جارٍ المزامنة…' : 'مزامنة الآن'}
                title="حفظ ومزامنة فورية الآن"
                disabled={syncing}
                onClick={handleManualSync}
              />
              <Act tone="line" label="إغلاق" onClick={() => setSyncModalOpen(false)} />
            </Acts>
          }
        >
          <Infos cols={2}>
            <Info wide label="العقار" value={selectedProperty.name} />
          </Infos>

          {syncSuccessMsg && (
            <div className="kt-ok" role="status">
              <span className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: '#0e5a49' }}>
                <CheckCircle2 size={20} strokeWidth={1.8} className="shrink-0" />
                <span>{syncSuccessMsg}</span>
              </span>
            </div>
          )}

          {/* التصدير */}
          <div className="kt-sub">
            <p className="kt-sub-t">رابط تقويم العقار</p>
            <Field label="للتصدير (Export)" hint="مباشر ومحدّث">
              <input
                type="text"
                readOnly
                dir="ltr"
                className="kt-input"
                value={`https://amasa.app/api/calendar/ical/${selectedPropertyId}.ics?key=auth_sync_2026`}
                onFocus={(e) => e.currentTarget.select()}
              />
            </Field>
            <Act
              tone="ink"
              icon={copiedKey === 'export' ? Check : Copy}
              label={copiedKey === 'export' ? 'تم النسخ' : 'نسخ الرابط'}
              onClick={() =>
                copyToClipboard(`https://amasa.app/api/calendar/ical/${selectedPropertyId}.ics?key=auth_sync_2026`, 'export')
              }
            />
          </div>

          {/* الاستيراد */}
          <div className="kt-sub">
            <p className="kt-sub-t">استيراد من المنصات (Import)</p>
            <Field label="جاذر إن" hint={syncStatuses[selectedPropertyId]?.gathern ? 'متصل ✓' : 'غير مربوط'}>
              <input
                type="url"
                dir="ltr"
                className="kt-input"
                placeholder="https://gathern.co/calendars/.../sync.ics"
                value={gathernIcalUrl}
                onChange={(e) => setGathernIcalUrl(e.target.value)}
              />
            </Field>
            <Field label="بوكينج" hint={syncStatuses[selectedPropertyId]?.booking ? 'متصل ✓' : 'غير مربوط'}>
              <input
                type="url"
                dir="ltr"
                className="kt-input"
                placeholder="https://admin.booking.com/.../ical.html?t=..."
                value={bookingIcalUrl}
                onChange={(e) => setBookingIcalUrl(e.target.value)}
              />
            </Field>
            <Field label="منصات أخرى (Airbnb)" hint="اختياري">
              <input
                type="url"
                dir="ltr"
                className="kt-input"
                placeholder="https://www.airbnb.com/calendar/ical/...ics"
                value={airbnbIcalUrl}
                onChange={(e) => setAirbnbIcalUrl(e.target.value)}
              />
            </Field>
          </div>

          <Infos cols={2}>
            <Info label="التحديث التلقائي" value="كل 10 دقائق" />
            <Info label="آخر تحديث" value={syncStatuses[selectedPropertyId]?.lastSync || 'لم يتم بعد'} />
          </Infos>
        </Sheet>
      )}

      {/* تفاصيل حجز التاريخ المحدد (غير متاح) */}
      {selectedBookingDetail && (
        <Sheet
          title="تاريخ غير متاح"
          icon={Lock}
          tone="garn"
          onClose={() => setSelectedBookingDetail(null)}
          footer={<Act tone="ink" label="إغلاق" onClick={() => setSelectedBookingDetail(null)} />}
        >
          <Infos cols={2}>
            <Info ltr label="التاريخ" value={selectedBookingDetail.dateKey} />
            <Info hi label="محجوز لدى" value={selectedBookingDetail.bookedPropertyName} />
          </Infos>
          {selectedBookingDetail.reasonText && <p className="kt-note">{selectedBookingDetail.reasonText}</p>}

          {selectedBookingDetail.booking && (
            <div className="kt-sub">
              <p className="kt-sub-t">بيانات الحجز #{selectedBookingDetail.booking.id}</p>
              <Infos cols={2}>
                <Info label="العميل" value={selectedBookingDetail.booking.customerName} />
                <Info
                  label="الحالة"
                  value={
                    <>
                      {selectedBookingDetail.booking.status === 'confirmed' ? 'مؤكد' : selectedBookingDetail.booking.status}
                      {selectedBookingDetail.booking.isSpecialBooking ? ' · خاص 0%' : ''}
                      {selectedBookingDetail.booking.isAdminBooking ? ' · إدارة' : ''}
                    </>
                  }
                />
                <Info ltr label="الدخول" value={selectedBookingDetail.booking.checkInDate} />
                <Info ltr label="الخروج" value={selectedBookingDetail.booking.checkOutDate} />
              </Infos>
              {selectedBookingDetail.booking.propertyNetPayout !== undefined && (
                <Infos cols={3}>
                  <Info label="سعر الليلة" value={`${selectedBookingDetail.booking.nightlyPrice} ر.س`} />
                  <Info label="الرسوم" value={`${selectedBookingDetail.booking.adminFee || 0} ر.س`} />
                  <Info hi label="صافي العقار" value={`${selectedBookingDetail.booking.propertyNetPayout} ر.س`} />
                </Infos>
              )}
            </div>
          )}
        </Sheet>
      )}

      {/* حجز الإدارة: تعديل مباشر لسعر الليلة — بلا رسوم إدارية وبلا عمولة مسوق */}
      {adminBookingModalOpen && (() => {
        const datesToBook = getSelectedDatesForBooking();
        const nights = datesToBook.length;
        const baseTotal = adminCustomNightPrice * nights;
        const grandTotal = baseTotal;
        const propertyNet = grandTotal; // كامل السعر المباشر صافي للعقار

        return (
          <Sheet
            wide
            lockBackdrop
            title="حجز الإدارة"
            icon={Crown}
            tone="sand"
            onClose={() => setAdminBookingModalOpen(false)}
            footer={
              <Acts cols={2}>
                <Act
                  tone="ink"
                  icon={Crown}
                  label="تأكيد الحجز"
                  title="تأكيد حجز الإدارة وإقفال التقويم"
                  onClick={handleConfirmAdminBooking}
                />
                <Act tone="line" label="إلغاء" onClick={() => setAdminBookingModalOpen(false)} />
              </Acts>
            }
          >
            <Infos cols={2}>
              <Info label="العقار" value={selectedProperty.name} />
              <Info label="المدة" value={nightsText(nights)} />
              <Info
                wide
                ltr
                label="التاريخ"
                value={`${datesToBook[0]}${nights > 1 ? ` ← ${datesToBook[datesToBook.length - 1]}` : ''}`}
              />
            </Infos>

            {isEstateSelf && (
              <EstateBookingBuilder
                estate={selectedProperty}
                units={(selectedProperty.mergedConfig?.linkedPropertyIds || selectedProperty.mergedPropertyIds || [])
                  .map((id: string) => properties.find((x) => x.id === id))
                  .filter(Boolean) as typeof properties}
                allParts={estateAllParts}
                selectedParts={selectedParts}
                onChange={setSelectedPartKeys}
                summary={estatePartsLabel}
                priceText={`ليلة ${datesToBook[0].slice(5)}: ${getPartsNightPrice(selectedParts, properties, dateOverrides, datesToBook[0])} ر.س`}
              />
            )}

            <Field label="سعر الليلة (ر.س)" hint="تعديل مباشر">
              <input
                type="number"
                min="0"
                className="kt-input kt-num"
                value={adminCustomNightPrice}
                onChange={(e) => setAdminCustomNightPrice(Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Acts cols={4}>
              {[100, 50, -50, -100].map((delta) => (
                <Act
                  key={delta}
                  small
                  tone="soft"
                  label={delta > 0 ? `+${delta}` : `${delta}`}
                  title={`تعديل السعر ${delta > 0 ? '+' : ''}${delta}`}
                  onClick={() => setAdminCustomNightPrice((prev) => Math.max(0, prev + delta))}
                />
              ))}
            </Acts>

            <div className="kt-sub">
              <p className="kt-sub-t">ملخص الحجز</p>
              <Infos cols={2}>
                <Info label="إجمالي النزيل" value={`${grandTotal.toLocaleString('en-US')} ر.س`} />
                <Info hi label="صافي العقار" value={`${propertyNet.toLocaleString('en-US')} ر.س`} />
                <Info label="الرسوم الإدارية" value="معفى 0" />
                <Info label="عمولة المسوق" value="معفى 0%" />
              </Infos>
            </div>

            <div className="kt-fields">
              <Field label="اسم العميل" className="kt-wide">
                <input
                  type="text"
                  className="kt-input"
                  placeholder="اسم العميل"
                  value={adminCustName}
                  onChange={(e) => setAdminCustName(e.target.value)}
                />
              </Field>
              <Field label="الجوال">
                <input
                  type="tel"
                  dir="ltr"
                  className="kt-input kt-num"
                  placeholder="05xxxxxxxx"
                  value={adminCustPhone}
                  onChange={(e) => setAdminCustPhone(e.target.value)}
                />
              </Field>
              <Field label="العربون (ر.س)">
                <input
                  type="number"
                  min="0"
                  className="kt-input kt-num"
                  value={adminBookingDeposit}
                  onChange={(e) => setAdminBookingDeposit(Math.max(0, Number(e.target.value)))}
                />
              </Field>
              <Field label="سبب الحجز" hint="اختياري" className="kt-wide">
                <input
                  type="text"
                  className="kt-input"
                  placeholder="سعر تفاوضي، خصم إداري…"
                  value={adminBookingNotes}
                  onChange={(e) => setAdminBookingNotes(e.target.value)}
                />
              </Field>
            </div>

            <div className="kt-field">
              <span className="kt-field-h">
                <span>إيصال التحويل</span>
                <em>اختياري</em>
              </span>
              <FilePick
                name={adminDepositReceiptFile?.name}
                placeholder="اختيار صورة أو PDF"
                error={adminReceiptError}
                onClear={() => setAdminDepositReceiptFile(null)}
                onPick={async (file) => {
                  setAdminReceiptError(null);
                  if (!file) return;
                  try {
                    const prepared = await prepareReceiptFileForAppStorage(file);
                    setAdminDepositReceiptFile(prepared);
                  } catch (err: any) {
                    setAdminReceiptError(err?.message || 'تعذر تجهيز ملف الإيصال.');
                  }
                }}
              />
            </div>

            <Row
              title="تحديث أسعار التقويم"
              sub={`للأيام المحددة إلى ${adminCustomNightPrice} ر.س`}
              end={<Switch on={adminUpdateCalendarPrice} onChange={setAdminUpdateCalendarPrice} label="تحديث سعر هذه الأيام في جدول التقويم" />}
            />

            {adminSuccessMsg && (
              <div className="kt-ok" role="status">
                <span className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: '#0e5a49' }}>
                  <CheckCircle2 size={20} strokeWidth={1.8} className="shrink-0" />
                  <span>{adminSuccessMsg}</span>
                </span>
              </div>
            )}
          </Sheet>
        );
      })()}

      {/* حجز المشرف: هامش الربح لمحفظة المشرف بدون نسبة مسوق */}
      {supBookingModalOpen && (() => {
        const datesToBook = getSelectedDatesForBooking();
        const nights = datesToBook.length;
        const grandTotal = (supBasePrice + supMargin) * nights;
        const ownerTotal = supBasePrice * nights;
        const supProfit = supMargin * nights;

        return (
          <Sheet
            wide
            lockBackdrop
            title="حجز المشرف"
            icon={Wallet}
            tone="sand"
            onClose={() => setSupBookingModalOpen(false)}
            footer={
              <Acts cols={2}>
                <Act tone={adminDepositReceiptFile ? 'ink' : 'line'} icon={Wallet} label="تأكيد الحجز" title="تأكيد حجز المشرف بعد إرفاق الإيصال" onClick={handleConfirmSupervisorBooking} />
                <Act tone="line" label={adminSuccessMsg ? 'إغلاق' : 'إلغاء'} onClick={() => setSupBookingModalOpen(false)} />
              </Acts>
            }
          >
            <Infos cols={2}>
              <Info label="العقار" value={selectedProperty.name} />
              <Info label="المدة" value={nightsText(nights)} />
              <Info wide ltr label="التاريخ" value={`${datesToBook[0]}${nights > 1 ? ` ← ${datesToBook[datesToBook.length - 1]}` : ''}`} />
            </Infos>

            {isEstateSelf && (
              <EstateBookingBuilder
                estate={selectedProperty}
                units={(selectedProperty.mergedConfig?.linkedPropertyIds || selectedProperty.mergedPropertyIds || [])
                  .map((id: string) => properties.find((x) => x.id === id))
                  .filter(Boolean) as typeof properties}
                allParts={estateAllParts}
                selectedParts={selectedParts}
                onChange={setSelectedPartKeys}
                summary={estatePartsLabel}
                priceText={`ليلة ${datesToBook[0].slice(5)}: ${getPartsNightPrice(selectedParts, properties, dateOverrides, datesToBook[0])} ر.س`}
              />
            )}

            <Field label="المشرف (صاحب المحفظة)">
              <select className="kt-input" value={supAssigneeId} onChange={(e) => setSupAssigneeId(e.target.value)} disabled={!isAdmin && !!currentMarketer?.id}>
                {supervisorList.length === 0 && <option value="">الإدارة</option>}
                {supervisorList.map((m: any) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </Field>

            <div className="kt-f3">
              <Field label="السعر الأساسي">
                <input type="number" min="0" inputMode="numeric" className="kt-input kt-num" {...supFieldProps('base')} />
              </Field>
              <Field label="هامش الربح">
                <input type="number" min="0" inputMode="numeric" className="kt-input kt-num" style={{ color: '#B8435E' }} {...supFieldProps('fee')} />
              </Field>
              <Field label="سعر الليلة الكلي">
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  className="kt-input kt-num"
                  style={{ background: '#E9F7F2', color: '#0E5A49', boxShadow: 'inset 0 0 0 1px rgba(46,158,134,.55)' }}
                  {...supFieldProps('total')}
                />
              </Field>
            </div>
            <p className="kt-note text-center">السعر الأساسي + هامش الربح = سعر الليلة الكلي</p>

            <div className="kt-sub">
              <p className="kt-sub-t">ملخص الحجز</p>
              <Infos cols={2}>
                <Info label="إجمالي النزيل" value={`${grandTotal.toLocaleString('en-US')} ر.س`} />
                <Info hi label="صافي العقار" value={`${ownerTotal.toLocaleString('en-US')} ر.س`} />
                <Info label="ربح المشرف (محفظته)" value={`${supProfit.toLocaleString('en-US')} ر.س`} />
                <Info label="نسبة المسوق" value="بدون 0%" />
              </Infos>
            </div>

            <div className="kt-fields">
              <Field label="اسم العميل" className="kt-wide">
                <input type="text" className="kt-input" placeholder="اسم العميل" value={adminCustName} onChange={(e) => setAdminCustName(e.target.value)} />
              </Field>
              <Field label="الجوال">
                <input type="tel" dir="ltr" className="kt-input kt-num" placeholder="05xxxxxxxx" value={adminCustPhone} onChange={(e) => setAdminCustPhone(e.target.value)} />
              </Field>
              <Field label="العربون (ر.س)">
                <input type="number" min="0" className="kt-input kt-num" value={adminBookingDeposit} onChange={(e) => setAdminBookingDeposit(Math.max(0, Number(e.target.value)))} />
              </Field>
              <Field label="ملاحظات" hint="اختياري" className="kt-wide">
                <input type="text" className="kt-input" value={adminBookingNotes} onChange={(e) => setAdminBookingNotes(e.target.value)} />
              </Field>
            </div>

            <Act
              tone="soft"
              icon={Phone}
              label={supDepositReq ? 'إعادة طلب العربون' : 'طلب عربون (مهلة 15 دقيقة)'}
              title="إرسال طلب العربون للعميل عبر واتساب وتعليق الأيام"
              onClick={handleRequestSupervisorDeposit}
            />
            {supDepositReq && (
              <div className="kt-sub space-y-2">
                <p className="kt-sub-t">تم تعليق الأيام وإنشاء طلب العربون</p>
                <Act tone="soft" icon={ExternalLink} label="فتح واتساب وإرسال الطلب" onClick={() => window.open(supDepositReq.whatsappUrl, '_blank')} />
                <p className="kt-note">بعد تحويل العميل للعربون أرفق الإيصال أدناه ثم اضغط «تأكيد الحجز».</p>
              </div>
            )}

            <div className="kt-field">
              <span className="kt-field-h">
                <span>إيصال التحويل</span>
                <em>اختياري</em>
              </span>
              <FilePick
                name={adminDepositReceiptFile?.name}
                placeholder="اختيار صورة أو PDF"
                error={adminReceiptError}
                onClear={() => setAdminDepositReceiptFile(null)}
                onPick={async (file) => {
                  setAdminReceiptError(null);
                  if (!file) return;
                  try {
                    const prepared = await prepareReceiptFileForAppStorage(file);
                    setAdminDepositReceiptFile(prepared);
                  } catch (err: any) {
                    setAdminReceiptError(err?.message || 'تعذر تجهيز ملف الإيصال.');
                  }
                }}
              />
            </div>

            <Row
              title="تحديث أسعار التقويم"
              sub={`للأيام المحددة إلى ${supBasePrice + supMargin} ر.س`}
              end={<Switch on={adminUpdateCalendarPrice} onChange={setAdminUpdateCalendarPrice} label="تحديث سعر هذه الأيام في جدول التقويم" />}
            />

            {adminSuccessMsg && (
              <div className="kt-ok" role="status">
                <span className="flex items-center gap-2 text-[14px] font-extrabold" style={{ color: '#0e5a49' }}>
                  <CheckCircle2 size={20} strokeWidth={1.8} className="shrink-0" />
                  <span>{adminSuccessMsg}</span>
                </span>
              </div>
            )}
            {supContractUrl && adminSuccessMsg && (
              <Act tone="soft" icon={ExternalLink} label="إرسال العقد للعميل عبر واتساب" onClick={() => window.open(supContractUrl, '_blank')} />
            )}
          </Sheet>
        );
      })()}
    </div>
  );
};
