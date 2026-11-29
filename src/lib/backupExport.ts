import { Property } from '../types';
import { getMediaFromIndexedDB } from './mediaStorage';

export interface MediaBackupItem {
  id: string;
  propertyId: string;
  propertyName: string;
  sectionName?: string;
  title: string;
  kind: 'video' | 'image' | 'drive_folder';
  sourceType: 'firebase_storage' | 'cloudinary' | 'indexeddb_local' | 'google_drive' | 'youtube' | 'server_upload' | 'data_url' | 'external';
  url: string;
}

export function classifyMediaSource(url: string): MediaBackupItem['sourceType'] {
  const lower = (url || '').trim().toLowerCase();
  if (lower.startsWith('idb://')) return 'indexeddb_local';
  if (lower.startsWith('data:')) return 'data_url';
  if (lower.includes('firebasestorage.googleapis.com') || lower.includes('storage.googleapis.com')) {
    return 'firebase_storage';
  }
  if (lower.includes('res.cloudinary.com') || lower.includes('cloudinary.com')) {
    return 'cloudinary';
  }
  if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) {
    return 'google_drive';
  }
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'youtube';
  }
  if (lower.startsWith('/uploads/')) return 'server_upload';
  return 'external';
}

export function sourceTypeLabelAr(source: MediaBackupItem['sourceType']): string {
  switch (source) {
    case 'firebase_storage':
      return 'Firebase Storage (سحابي)';
    case 'cloudinary':
      return 'Cloudinary (سحابي)';
    case 'indexeddb_local':
      return 'محفوظ محلياً بهذا المتصفح (IndexedDB)';
    case 'google_drive':
      return 'Google Drive';
    case 'youtube':
      return 'YouTube';
    case 'server_upload':
      return 'خادم التطبيق (/uploads)';
    case 'data_url':
      return 'مضمن داخل البيانات (Base64)';
    default:
      return 'رابط خارجي';
  }
}

export function extractPropertyMediaItems(properties: Property[]): MediaBackupItem[] {
  const items: MediaBackupItem[] = [];
  const seen = new Set<string>();

  const pushItem = (item: Omit<MediaBackupItem, 'id' | 'sourceType'>) => {
    const cleanUrl = typeof item.url === 'string' ? item.url.trim() : '';
    if (!cleanUrl) return;
    const dedupKey = `${item.propertyId}::${item.sectionName || ''}::${item.kind}::${cleanUrl}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    items.push({
      ...item,
      id: `media_${items.length + 1}`,
      url: cleanUrl,
      sourceType: classifyMediaSource(cleanUrl),
    });
  };

  for (const prop of properties) {
    const propName = prop.name || prop.id;
    if (Array.isArray(prop.videoItems)) {
      prop.videoItems.forEach((v, idx) => {
        pushItem({
          propertyId: prop.id,
          propertyName: propName,
          title: v?.title?.trim() || `فيديو ${propName} (${idx + 1})`,
          kind: 'video',
          url: v?.url || '',
        });
      });
    }
    if (Array.isArray(prop.videoUrls)) {
      prop.videoUrls.forEach((u, idx) => {
        pushItem({
          propertyId: prop.id,
          propertyName: propName,
          title: `فيديو ${propName} (${idx + 1})`,
          kind: 'video',
          url: typeof u === 'string' ? u : '',
        });
      });
    }
    if (prop.driveUrl) {
      pushItem({
        propertyId: prop.id,
        propertyName: propName,
        title: `مجلد Google Drive — ${propName}`,
        kind: 'drive_folder',
        url: prop.driveUrl,
      });
    }
    if (typeof prop.coverImage === 'string' && prop.coverImage.trim()) {
      pushItem({
        propertyId: prop.id,
        propertyName: propName,
        title: `صورة الغلاف — ${propName}`,
        kind: 'image',
        url: prop.coverImage,
      });
    }
    if (Array.isArray(prop.images)) {
      prop.images.forEach((img, idx) => {
        if (typeof img === 'string' && img.trim()) {
          pushItem({
            propertyId: prop.id,
            propertyName: propName,
            title: `صورة ${propName} (${idx + 1})`,
            kind: 'image',
            url: img,
          });
        }
      });
    }

    if (Array.isArray(prop.sections)) {
      for (const sec of prop.sections) {
        const secName = sec.name || sec.title || sec.id;
        if (Array.isArray(sec.videoItems)) {
          sec.videoItems.forEach((v, idx) => {
            pushItem({
              propertyId: prop.id,
              propertyName: propName,
              sectionName: secName,
              title: v?.title?.trim() || `فيديو ${propName} - ${secName} (${idx + 1})`,
              kind: 'video',
              url: v?.url || '',
            });
          });
        }
        if (Array.isArray(sec.videoUrls)) {
          sec.videoUrls.forEach((u, idx) => {
            pushItem({
              propertyId: prop.id,
              propertyName: propName,
              sectionName: secName,
              title: `فيديو ${propName} - ${secName} (${idx + 1})`,
              kind: 'video',
              url: typeof u === 'string' ? u : '',
            });
          });
        }
        if (typeof sec.coverImage === 'string' && sec.coverImage.trim()) {
          pushItem({
            propertyId: prop.id,
            propertyName: propName,
            sectionName: secName,
            title: `غلاف ${secName} — ${propName}`,
            kind: 'image',
            url: sec.coverImage,
          });
        }
        if (Array.isArray(sec.images)) {
          sec.images.forEach((img, idx) => {
            if (typeof img === 'string' && img.trim()) {
              pushItem({
                propertyId: prop.id,
                propertyName: propName,
                sectionName: secName,
                title: `صورة ${secName} (${idx + 1})`,
                kind: 'image',
                url: img,
              });
            }
          });
        }
      }
    }
  }

  return items;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

export function downloadFullJsonBackup(payload: Record<string, unknown>): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `amasa-full-backup-${dateStamp}.json`;
  const jsonText = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'AMASA Resort Management Backup',
      ...payload,
    },
    null,
    2
  );
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadMediaCatalogHtml(items: MediaBackupItem[]): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `amasa-videos-and-media-${dateStamp}.html`;
  const videos = items.filter((i) => i.kind === 'video' || i.kind === 'drive_folder');
  const images = items.filter((i) => i.kind === 'image');

  const renderRows = (list: MediaBackupItem[]) =>
    list
      .map(
        (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(item.propertyName)}</strong>${item.sectionName ? ` — ${escapeHtml(item.sectionName)}` : ''}</td>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(sourceTypeLabelAr(item.sourceType))}</td>
        <td>${
          item.sourceType === 'indexeddb_local'
            ? '<span>محلي بالمتصفح (حمّله من شاشة التطبيق)</span>'
            : `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" download>فتح / تنزيل الملف</a>`
        }</td>
      </tr>`
      )
      .join('\n');

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>فهرس الفيديوهات والوسائط — AMASA (${dateStamp})</title>
  <style>
    body { font-family: Tahoma, Arial, sans-serif; background: #f8fafc; color: #0f172a; padding: 24px; line-height: 1.6; }
    h1, h2 { color: #4c1d95; }
    .box { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: right; }
    th { background: #f3e8ff; color: #3b0764; }
    a { color: #6d28d9; font-weight: bold; }
  </style>
</head>
<body>
  <h1>فهرس الفيديوهات والصور المرفوعة — نظام AMASA</h1>
  <p>تاريخ التصدير: ${dateStamp} | إجمالي الفيديوهات والمجلدات: ${videos.length} | إجمالي الصور: ${images.length}</p>
  <div class="box">
    <h2>1. الفيديوهات وروابط Google Drive (${videos.length})</h2>
    <table>
      <thead><tr><th>#</th><th>العقار / القسم</th><th>العنوان</th><th>مكان الحفظ</th><th>الرابط</th></tr></thead>
      <tbody>${renderRows(videos) || '<tr><td colspan="5">لا توجد فيديوهات مسجلة حالياً</td></tr>'}</tbody>
    </table>
  </div>
  <div class="box">
    <h2>2. الصور (${images.length})</h2>
    <table>
      <thead><tr><th>#</th><th>العقار / القسم</th><th>العنوان</th><th>مكان الحفظ</th><th>الرابط</th></tr></thead>
      <tbody>${renderRows(images) || '<tr><td colspan="5">لا توجد صور مسجلة حالياً</td></tr>'}</tbody>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function downloadSingleMediaItem(item: MediaBackupItem): Promise<{ ok: boolean; message: string }> {
  const safeBase = item.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || item.id;
  const defaultExt = item.kind === 'video' ? 'mp4' : 'jpg';

  if (item.sourceType === 'indexeddb_local') {
    const stored = await getMediaFromIndexedDB(item.url);
    if (!stored) {
      return {
        ok: false,
        message: 'هذا الفيديو محفوظ في ذاكرة المتصفح الأصلية التي رُفع منها فقط. افتح الموقع من نفس المتصفح والجهاز لتحميله.',
      };
    }
    if (stored instanceof Blob) {
      const ext = stored.type.includes('/') ? stored.type.split('/')[1].split(';')[0] : defaultExt;
      triggerBlobDownload(stored, `${safeBase}.${ext}`);
      return { ok: true, message: 'تم تنزيل الفيديو المحفوظ محلياً بنجاح.' };
    }
    if (typeof stored === 'string' && stored.startsWith('data:')) {
      const res = await fetch(stored);
      const blob = await res.blob();
      triggerBlobDownload(blob, `${safeBase}.${defaultExt}`);
      return { ok: true, message: 'تم تنزيل الملف بنجاح.' };
    }
  }

  if (item.sourceType === 'data_url') {
    const res = await fetch(item.url);
    const blob = await res.blob();
    const ext = blob.type.includes('/') ? blob.type.split('/')[1].split(';')[0] : defaultExt;
    triggerBlobDownload(blob, `${safeBase}.${ext}`);
    return { ok: true, message: 'تم تنزيل الملف بنجاح.' };
  }

  if (item.sourceType === 'firebase_storage' || item.sourceType === 'cloudinary' || item.sourceType === 'server_upload') {
    try {
      const res = await fetch(item.url);
      if (res.ok) {
        const blob = await res.blob();
        const ext = blob.type.includes('/') ? blob.type.split('/')[1].split(';')[0] : defaultExt;
        triggerBlobDownload(blob, `${safeBase}.${ext}`);
        return { ok: true, message: 'تم تنزيل الملف من السحابة بنجاح.' };
      }
    } catch {
      // Fallback to direct anchor below
    }
  }

  // External link (Google Drive / YouTube / direct HTTPS without CORS download)
  const link = document.createElement('a');
  link.href = item.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.download = `${safeBase}.${defaultExt}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return { ok: true, message: 'تم فتح الرابط للتنزيل/الحفظ.' };
}
