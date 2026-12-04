import { isPersonalDemoMode } from './demoMode';

export const STORAGE_KEYS = {
  USER_ROLE: 'gathern_user_role_v3',
  MARKETER_ID: 'gathern_marketer_id_v3',
  GUARD: 'gathern_guard_v3',
  PROPERTIES: 'gathern_properties_v3',
  SELECTED_PROPERTY: 'gathern_selected_property_v3',
  MARKETERS: 'gathern_marketers_v3',
  BOOKINGS: 'gathern_bookings_v3',
  OVERRIDES: 'gathern_overrides_v3',
  LOGS: 'gathern_logs_v3',
  NOTIFICATIONS: 'gathern_notifications_v3',
  TEMPLATES: 'gathern_message_templates_v3',
  USER_ACCOUNTS: 'amasa_user_accounts_v1',
  COMMISSION_REQUESTS: 'amasa_commission_requests_v1',
  AUTH: 'amasa_auth_v1',
  SOUND_ENABLED: 'gathern_sound_enabled_v3',
  RESET_TOKENS: 'amasa_reset_tokens_v1',
  CALENDAR_SYNC_STATUS: 'property_calendar_sync_status',
  CALENDAR_SYNC_URLS: 'property_calendar_sync_urls',
  GUARDS_LIST: 'amasa_guards_list_v1',
  ADMIN_BROADCASTS: 'amasa_admin_broadcasts_v1',
  ACKNOWLEDGED_BROADCASTS: 'amasa_acknowledged_broadcasts_v1',
  COORDINATOR_SERVICES: 'amasa_coordinator_services_v1',
  COORDINATORS: 'amasa_coordinators_v1',
  COORDINATOR_ID: 'amasa_coordinator_id_v1',
  EXPENSES: 'amasa_expenses_v1',
  GUARD_TASKS: 'amasa_guard_tasks_v1',
  GUARD_TASK_TEMPLATES: 'amasa_guard_task_templates_v1',
  SPECIAL_ADMIN_FEE_BOXES: 'amasa_special_admin_fee_boxes_v1',
  SUPERVISOR_OVERRIDES: 'amasa_supervisor_overrides_v1',
  SUPERVISOR_CUSTOM_RATES: 'amasa_supervisor_custom_rates_v1',
  KAYAN_ITEMS: 'amasa_kayan_items_v1',
  KAYAN_SETTINGS: 'amasa_kayan_settings_v1',
  KAYAN_ORDERS: 'amasa_kayan_orders_v1',
  KAYAN_DRAFT: 'amasa_kayan_draft_v1',
  JOURNEY_MILESTONE_TASKS: 'amasa_journey_milestone_tasks_v1',
} as const;

/**
 * تنظيف لمرة واحدة للذاكرة المحلية القديمة.
 * القاعدة السحابية (Firestore) هي المرجع الوحيد للبيانات؛ أي نسخة قديمة أو تجريبية
 * محفوظة في المتصفح تُمسح مرة واحدة حتى لا تظهر ولا يمكنها العودة إلى القاعدة.
 * لا تُمسح بيانات الدخول والصلاحيات ولا تفضيلات الجهاز.
 */
const CLEAN_CACHE_FLAG = 'amasa_clean_cache_v2';
const CLEAN_CACHE_KEYS: string[] = [
  STORAGE_KEYS.PROPERTIES,
  STORAGE_KEYS.SELECTED_PROPERTY,
  STORAGE_KEYS.BOOKINGS,
  STORAGE_KEYS.OVERRIDES,
  STORAGE_KEYS.LOGS,
  STORAGE_KEYS.NOTIFICATIONS,
  STORAGE_KEYS.TEMPLATES,
  STORAGE_KEYS.COMMISSION_REQUESTS,
  STORAGE_KEYS.ADMIN_BROADCASTS,
  STORAGE_KEYS.ACKNOWLEDGED_BROADCASTS,
  STORAGE_KEYS.COORDINATOR_SERVICES,
  STORAGE_KEYS.EXPENSES,
  STORAGE_KEYS.GUARD_TASKS,
  STORAGE_KEYS.GUARD_TASK_TEMPLATES,
  STORAGE_KEYS.SPECIAL_ADMIN_FEE_BOXES,
  STORAGE_KEYS.SUPERVISOR_OVERRIDES,
  STORAGE_KEYS.SUPERVISOR_CUSTOM_RATES,
  STORAGE_KEYS.KAYAN_ITEMS,
  STORAGE_KEYS.KAYAN_SETTINGS,
  STORAGE_KEYS.KAYAN_ORDERS,
  STORAGE_KEYS.KAYAN_DRAFT,
  STORAGE_KEYS.JOURNEY_MILESTONE_TASKS,
  STORAGE_KEYS.MARKETERS,
  STORAGE_KEYS.GUARDS_LIST,
  STORAGE_KEYS.COORDINATORS,
  STORAGE_KEYS.GUARD,
];

(function purgeStaleLocalCacheOnce() {
  try {
    if (typeof localStorage === 'undefined') return;
    if (localStorage.getItem(CLEAN_CACHE_FLAG) === '1') return;
    for (const k of CLEAN_CACHE_KEYS) localStorage.removeItem(k);
    localStorage.setItem(CLEAN_CACHE_FLAG, '1');
  } catch {
    /* التخزين غير متاح: لا شيء يُمسح */
  }
})();

const demoMemoryStorage = new Map<string, string>();

const COMPACT_CACHE_THRESHOLD_CHARS = 1_500_000;

function isQuotaExceededError(err: any): boolean {
  return Boolean(
    err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014 ||
        err.number === -2147024882 ||
        String(err.message || '').toLowerCase().includes('quota'))
  );
}

export function stripHeavyDataUrlsForStorage<T>(val: T, depth = 0): T {
  if (val === undefined || val === null) return val;
  if (depth > 8) return val;
  if (typeof val === 'string') {
    if (val.startsWith('data:') && val.length > 2048) {
      return '' as unknown as T;
    }
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => stripHeavyDataUrlsForStorage(item, depth + 1)) as unknown as T;
  }
  if (typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripHeavyDataUrlsForStorage(v, depth + 1);
      }
    }
    return out as T;
  }
  return val;
}

export class StorageService {
  static get<T>(key: string, fallback: T): T {
    try {
      if (isPersonalDemoMode()) {
        const demoVal = demoMemoryStorage.get(key);
        if (demoVal === undefined) return fallback;
        return JSON.parse(demoVal) as T;
      }
      const val = localStorage.getItem(key);
      if (val === null || val === undefined) return fallback;
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }

  static getString(key: string, fallback: string): string {
    try {
      if (isPersonalDemoMode()) {
        const demoVal = demoMemoryStorage.get(key);
        return demoVal !== undefined ? demoVal : fallback;
      }
      const val = localStorage.getItem(key);
      return val !== null && val !== undefined ? val : fallback;
    } catch {
      return fallback;
    }
  }

  static set<T>(key: string, value: T): void {
    try {
      if (isPersonalDemoMode()) {
        demoMemoryStorage.set(key, typeof value === 'string' ? value : JSON.stringify(value));
        return;
      }
      if (typeof localStorage === 'undefined') return;

      const rawSerialized = typeof value === 'string' ? value : JSON.stringify(value);
      const isHeavyCacheKey =
        key === STORAGE_KEYS.BOOKINGS ||
        key === STORAGE_KEYS.PROPERTIES ||
        key === STORAGE_KEYS.LOGS ||
        key === STORAGE_KEYS.NOTIFICATIONS ||
        key === STORAGE_KEYS.COMMISSION_REQUESTS;

      const payloadToWrite =
        isHeavyCacheKey && rawSerialized.length > COMPACT_CACHE_THRESHOLD_CHARS && typeof value !== 'string'
          ? JSON.stringify(stripHeavyDataUrlsForStorage(value))
          : rawSerialized;

      try {
        localStorage.setItem(key, payloadToWrite);
      } catch (e: any) {
        if (!isQuotaExceededError(e)) {
          console.warn(`Storage save error for key ${key}:`, e);
          return;
        }

        const nonCriticalKeys: string[] = [
          STORAGE_KEYS.LOGS,
          STORAGE_KEYS.NOTIFICATIONS,
          STORAGE_KEYS.CALENDAR_SYNC_STATUS,
          'amasa_media_cache_v1',
          STORAGE_KEYS.KAYAN_ORDERS,
          STORAGE_KEYS.GUARD_TASKS,
          STORAGE_KEYS.GUARD_TASK_TEMPLATES,
          STORAGE_KEYS.JOURNEY_MILESTONE_TASKS,
          STORAGE_KEYS.OVERRIDES,
          STORAGE_KEYS.SUPERVISOR_OVERRIDES,
          STORAGE_KEYS.COMMISSION_REQUESTS,
          STORAGE_KEYS.ADMIN_BROADCASTS,
          STORAGE_KEYS.EXPENSES,
          STORAGE_KEYS.COORDINATOR_SERVICES,
        ];
        for (const k of nonCriticalKeys) {
          if (k !== key) {
            try {
              localStorage.removeItem(k);
            } catch {}
          }
        }

        const compactedPayload =
          typeof value === 'string'
            ? value
            : JSON.stringify(stripHeavyDataUrlsForStorage(value));

        try {
          localStorage.setItem(key, compactedPayload);
          return;
        } catch {
          // Second-tier eviction: clear other large sync-backed caches (Firestore re-hydrates on load)
          const secondaryCaches: string[] = [
            STORAGE_KEYS.PROPERTIES,
            STORAGE_KEYS.BOOKINGS,
            STORAGE_KEYS.MARKETERS,
            STORAGE_KEYS.COORDINATORS,
            STORAGE_KEYS.GUARDS_LIST,
            STORAGE_KEYS.TEMPLATES,
          ];
          for (const k of secondaryCaches) {
            if (k !== key) {
              try {
                localStorage.removeItem(k);
              } catch {}
            }
          }
          try {
            localStorage.setItem(key, compactedPayload);
          } catch (finalErr) {
            try {
              localStorage.removeItem(key);
            } catch {}
            console.warn(`Skipped local cache write for ${key} (browser storage quota full); data stays synced in memory/Firebase.`, finalErr);
          }
        }
      }
    } catch (e: any) {
      console.warn(`Storage save error for key ${key}:`, e);
    }
  }

  static remove(key: string): void {
    try {
      if (isPersonalDemoMode()) {
        demoMemoryStorage.delete(key);
        return;
      }
      localStorage.removeItem(key);
    } catch (e) {
      console.warn(`Storage remove error for key ${key}:`, e);
    }
  }

  static clear(): void {
    try {
      if (isPersonalDemoMode()) {
        demoMemoryStorage.clear();
        return;
      }
      localStorage.clear();
    } catch (e) {
      console.warn('Storage clear error:', e);
    }
  }
}
