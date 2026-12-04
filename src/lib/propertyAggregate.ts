import type { Property } from '../types';

/** مجموعة وسائط تخص وحدة واحدة (أو وسائط قديمة على العقار نفسه) */
export interface UnitMediaGroup {
  key: string;
  unitName: string;
  /** وسائط قديمة محفوظة على العقار نفسه (تبقى ظاهرة ولا تُحذف تلقائيًا) */
  legacy?: boolean;
  propertyId: string;
  images: string[];
  videos: { title: string; url: string; legacyIndex?: number }[];
}

export interface AggregatedProperty {
  /** هل هو حاوية (عقار) أو وحدة مركّبة من أقسام: بياناته مجمّعة من الوحدات */
  isContainer: boolean;
  units: string[];
  groups: UnitMediaGroup[];
  totalImages: number;
  totalVideos: number;
  minPrice: number;
  maxPrice: number;
}

const strImages = (arr: any[] | undefined): string[] =>
  (arr || []).map((x) => (typeof x === 'string' ? x : x?.url || x?.dataUrl || '')).filter(Boolean);

export const getChildPropertyIds = (p: Property): string[] =>
  Array.from(new Set([...(p.mergedPropertyIds || []), ...(p.mergedConfig?.linkedPropertyIds || [])]));

export const isContainerProperty = (p: Property): boolean =>
  getChildPropertyIds(p).length > 0 || (p.sections?.length || 0) > 0;

/** يجمّع بيانات ووسائط العقار/الوحدة من وحداته وأقسامه تلقائيًا */
export function getAggregatedProperty(p: Property, all: Property[]): AggregatedProperty {
  const groups: UnitMediaGroup[] = [];
  const units: string[] = [];
  const prices: number[] = [];
  const seen = new Set<string>();

  const walk = (prop: Property, isRoot: boolean) => {
    if (seen.has(prop.id)) return;
    seen.add(prop.id);

    const childIds = getChildPropertyIds(prop);
    const sections = prop.sections || [];

    if (childIds.length > 0) {
      childIds.forEach((id) => {
        const child = all.find((x) => x.id === id);
        if (child) walk(child, false);
      });
    } else if (sections.length > 0) {
      if (!isRoot) units.push(prop.name);
      sections.forEach((sec) => {
        if (isRoot) units.push(sec.name);
        [sec.priceWeekday, sec.priceWeekend].forEach((v) => Number(v) > 0 && prices.push(Number(v)));
        groups.push({
          key: `${prop.id}:${sec.id}`,
          unitName: sections.length > 1 && !isRoot ? `${prop.name} › ${sec.name}` : sec.name,
          propertyId: prop.id,
          images: strImages(sec.images),
          videos: (sec.videoItems && sec.videoItems.length
            ? sec.videoItems
            : (sec.videoUrls || []).map((url, i) => ({ title: `فيديو ${i + 1}`, url }))
          ).map((v) => ({ title: v.title, url: v.url })),
        });
      });
    } else {
      units.push(prop.name);
      [prop.basePriceWeekday, prop.basePriceWeekend].forEach((v) => Number(v) > 0 && prices.push(Number(v)));
      groups.push({
        key: `${prop.id}:self`,
        unitName: prop.name,
        propertyId: prop.id,
        images: strImages(prop.images),
        videos: (prop.videoItems && prop.videoItems.length
          ? prop.videoItems
          : (prop.videoUrls || []).map((url, i) => ({ title: `فيديو ${i + 1}`, url }))
        ).map((v) => ({ title: v.title, url: v.url })),
      });
    }

    // وسائط قديمة محفوظة على الحاوية نفسها: تبقى ظاهرة للنقل لاحقًا إلى وحدة
    if (childIds.length > 0 || sections.length > 0) {
      const legacyVideos = (prop.videoUrls || []).map((url, i) => ({ title: `فيديو ${i + 1}`, url, legacyIndex: i }));
      // الصور القديمة نُسخت سابقًا من الوحدات، فلا تُعرض؛ تُعرض الفيديوهات القديمة فقط ليتم نقلها أو حذفها
      if (legacyVideos.length) {
        groups.unshift({
          key: `${prop.id}:legacy`,
          unitName: `وسائط قديمة على ${prop.name}`,
          legacy: true,
          propertyId: prop.id,
          images: [],
          videos: legacyVideos,
        });
      }
    }
  };

  walk(p, true);

  return {
    isContainer: isContainerProperty(p),
    units,
    groups,
    totalImages: groups.reduce((a, g) => a + g.images.length, 0),
    totalVideos: groups.reduce((a, g) => a + g.videos.length, 0),
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
  };
}

export const sameLocation = (a?: Property, b?: Property): boolean =>
  !!a && !!b && (a.location || '').trim() === (b.location || '').trim();

export interface EffectiveMedia {
  images: string[];
  videos: { title: string; url: string }[];
}

/**
 * الوسائط الفعلية للعرض والمشاركة:
 * - قسم محدد: وسائط القسم، وإن خلت فوسائط الوحدة نفسها.
 * - وحدة بلا أقسام: وسائطها.
 * - وحدة بأقسام أو عقار حاوٍ: دمج وسائط كل أقسامها ووحداتها (بلا تكرار).
 */
export function getEffectiveMedia(p: Property, all: Property[], sectionId?: string | null): EffectiveMedia {
  const dedupe = <T extends { url?: string }>(list: T[], key: (x: T) => string): T[] => {
    const seen = new Set<string>();
    return list.filter((x) => {
      const k = key(x);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const own = (): EffectiveMedia => ({
    images: dedupe(strImages(p.images).map((url) => ({ url })), (x) => x.url).map((x) => x.url),
    videos: dedupe(
      (p.videoItems && p.videoItems.length
        ? p.videoItems
        : (p.videoUrls || []).map((url, i) => ({ title: `فيديو ${i + 1}`, url }))
      ).map((v) => ({ title: v.title, url: (v.url || '').trim() })),
      (x) => x.url
    ),
  });

  if (sectionId && sectionId !== 'all') {
    const sec = (p.sections || []).find((s) => s.id === sectionId);
    if (sec) {
      const images = strImages(sec.images);
      const videos = (sec.videoItems && sec.videoItems.length
        ? sec.videoItems
        : (sec.videoUrls || []).map((url, i) => ({ title: `فيديو ${i + 1}`, url }))
      ).map((v) => ({ title: v.title, url: (v.url || '').trim() }));
      if (images.length || videos.length) {
        return {
          images: dedupe(images.map((url) => ({ url })), (x) => x.url).map((x) => x.url),
          videos: dedupe(videos, (x) => x.url),
        };
      }
    }
    return own();
  }

  if (!isContainerProperty(p)) return own();

  const agg = getAggregatedProperty(p, all);
  const images = dedupe(
    agg.groups.flatMap((g) => g.images).map((url) => ({ url })),
    (x) => x.url
  ).map((x) => x.url);
  const videos = dedupe(
    agg.groups.flatMap((g) => g.videos).map((v) => ({ title: v.title, url: (v.url || '').trim() })),
    (x) => x.url
  );
  if (images.length === 0) {
    const fallback = own();
    return { images: fallback.images.length ? fallback.images : (p.coverImage ? [p.coverImage] : []), videos };
  }
  return { images, videos };
}
