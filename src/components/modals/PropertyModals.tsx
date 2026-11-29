import React, { useRef, useState } from 'react';
import { Upload, X, MapPin, Film, FileText, Building, Save, Check, Edit2, ExternalLink, ShieldCheck, Send, Trash2, Star, Phone, AlertCircle, Play, Loader2, Share2, Download } from 'lucide-react';
import { VideoUploader, SmartVideoPlayer } from '../video/VideoUploader';
import { DriveEmbed } from '../drive/DriveEmbed';
import { compressImageFile, isExternalVideoLink, shareOrDownloadVideoFile, uploadPhotoFile } from '../../lib/mediaStorage';
import { useApp } from '../../context/AppContext';
import { OfficialContractDocument } from '../contracts/OfficialContractDocument';
import { sendOrDownloadContractPdf, SendContractPdfResult } from '../../lib/contractPdf';
import {
  addDaysToDateKey,
  extractImageUrl,
  getFullUnitSectionPrices,
  getLocalTodayDateKey,
  shouldMergePropertySections,
} from '../../lib/propertyUtils';

interface PropertyModalsProps {
  type: 'details' | 'photos' | 'location' | 'contract' | null;
  onClose: () => void;
}

export const PropertyModals: React.FC<PropertyModalsProps> = ({ type, onClose }) => {
  const {
    selectedProperty,
    guardsList,
    updateProperty,
    isAdmin,
    canCreateContract,
    togglePropertyPublished,
    openTemplatesModal,
    deletePropertyPhoto,
    addPropertyPhotos,
    setPropertyCoverPhoto,
    addPropertyVideo,
    deletePropertyVideo,
    savePropertiesNow,
  } = useApp();

  const [newPhotoUrlInput, setNewPhotoUrlInput] = useState('');
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [confirmDeletePhotoUrl, setConfirmDeletePhotoUrl] = useState<string | null>(null);
  const [sharingVideoIndex, setSharingVideoIndex] = useState<number | null>(null);
  const [videoShareNote, setVideoShareNote] = useState<string | null>(null);

  const contractPreviewRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [contractTermsText, setContractTermsText] = useState(
    (selectedProperty.contractTerms || []).join('\n')
  );
  const [inTime, setInTime] = useState(selectedProperty.checkInTimeText || 'الساعة ٥ م');
  const [outTime, setOutTime] = useState(selectedProperty.checkOutTimeText || 'الساعة ٢ م');
  const [insurance, setInsurance] = useState(selectedProperty.insuranceAmount || 300);
  const [iban, setIban] = useState(selectedProperty.iban || '');
  const [bankName, setBankName] = useState(selectedProperty.bankName || 'مصرف الراجحي');
  const [wifiName, setWifiName] = useState(selectedProperty.wifiName || '');
  const [wifiPassword, setWifiPassword] = useState(selectedProperty.wifiPassword || '');
  const [arrivalInstructions, setArrivalInstructions] = useState(selectedProperty.arrivalInstructions || '');
  const [breakfastNote, setBreakfastNote] = useState(selectedProperty.breakfastNote || '');
  const [googleMapsUrl, setGoogleMapsUrl] = useState(selectedProperty.googleMapsUrl || '');
  const [isExportingContractPdf, setIsExportingContractPdf] = useState<'download' | 'whatsapp' | null>(null);
  const [contractPdfNotice, setContractPdfNotice] = useState<SendContractPdfResult | null>(null);
  const [activeSectionTab, setActiveSectionTab] = useState<'section-1' | 'section-2' | 'all'>('section-1');

  if (!type) return null;

  const handleSaveContractTerms = () => {
    const list = contractTermsText
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean);

    updateProperty(selectedProperty.id, {
      contractTerms: list,
      checkInTimeText: inTime,
      checkOutTimeText: outTime,
      insuranceAmount: Number(insurance),
      iban,
      bankName,
      wifiName: wifiName.trim() || undefined,
      wifiPassword: wifiPassword.trim() || undefined,
      arrivalInstructions: arrivalInstructions.trim() || undefined,
      breakfastNote: breakfastNote.trim() || undefined,
      googleMapsUrl: googleMapsUrl.trim() || undefined,
    });
    setIsEditing(false);
  };

  const todayIso = getLocalTodayDateKey();
  const tomorrowIso = addDaysToDateKey(todayIso, 1);
  const effectiveWeekdayPrice = shouldMergePropertySections(selectedProperty)
    ? getFullUnitSectionPrices(selectedProperty).weekday
    : selectedProperty.basePriceWeekday || 0;
  const sampleContractBooking = {
    bookingNumber: 'نموذج-معتمد',
    propertyId: selectedProperty.id,
    propertyName: selectedProperty.name,
    customerName: 'اسم الضيف الكريم',
    customerPhone: '05xxxxxxxx',
    checkInDate: todayIso,
    checkOutDate: tomorrowIso,
    nightsCount: 1,
    totalPrice: effectiveWeekdayPrice,
    depositPaid: selectedProperty.defaultDeposit,
    remainingAmount: Math.max(0, effectiveWeekdayPrice - (selectedProperty.defaultDeposit || 0)),
    insuranceAmount: selectedProperty.insuranceAmount,
    guestsCount: selectedProperty.capacity,
  };

  const handlePropertyContractPdf = async (mode: 'download' | 'whatsapp') => {
    if (!contractPreviewRef.current) return;
    setIsExportingContractPdf(mode);
    setContractPdfNotice(null);
    try {
      const res = await sendOrDownloadContractPdf({
        element: contractPreviewRef.current,
        booking: sampleContractBooking,
        property: selectedProperty,
        mode,
      });
      setContractPdfNotice(res);
    } finally {
      setIsExportingContractPdf(null);
    }
  };

  const hasSections = selectedProperty.sections && selectedProperty.sections.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className={`bg-white rounded-3xl w-full ${type === 'contract' ? 'max-w-3xl' : 'max-w-lg'} overflow-hidden shadow-2xl border border-purple-100 max-h-[92vh] flex flex-col font-['Tajawal',sans-serif]`} dir="rtl">
        {/* Header */}
        <div className="bg-gradient-to-l from-purple-900 via-purple-800 to-indigo-900 p-4 text-white flex items-center justify-between">
          <div>
            <span className="text-xs text-purple-200">{selectedProperty.name}</span>
            <h3 className="font-bold text-base text-white">
              {type === 'details' && 'معلومات ومواصفات المكان'}
              {type === 'photos' && 'ألبوم الصور والفيديو'}
              {type === 'location' && 'موقع الاستراحة (اللوكيشن)'}
              {type === 'contract' && 'عقد وبنود إيجار الاستراحة'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* TYPE: DETAILS */}
          {type === 'details' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedProperty.coverImage}
                    alt={selectedProperty.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover border border-purple-100"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{selectedProperty.name}</h4>
                    <p className="text-slate-500 mt-0.5">{selectedProperty.location}</p>
                    <p className="text-purple-700 font-bold font-mono mt-0.5">
                      {effectiveWeekdayPrice} ر.س / ليلة
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => togglePropertyPublished(selectedProperty.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                    selectedProperty.isPublished
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                      : 'bg-rose-50 text-rose-800 border border-rose-300'
                  }`}
                >
                  <span>{selectedProperty.isPublished ? 'معروض للجميع' : 'موقوف كاملاً'}</span>
                </button>
              </div>

              {hasSections && (
                <div className="p-3 bg-purple-50/80 rounded-2xl border border-purple-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-purple-950">
                    <span>{selectedProperty.name} قسمين مستقلين:</span>
                    <span className="text-[10px] bg-purple-200/80 text-purple-900 px-2 py-0.5 rounded-full">
                      تصفح الأقسام والأسعار
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSectionTab('section-1')}
                      className={`p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeSectionTab === 'section-1'
                          ? 'bg-[#6B2896] text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-purple-100/50 border border-purple-150'
                      }`}
                    >
                      {selectedProperty.id === 'al-taraf' ? 'القسم الأول (نساء)' : 'القسم الأول'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSectionTab('section-2')}
                      className={`p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeSectionTab === 'section-2'
                          ? 'bg-[#6B2896] text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-purple-100/50 border border-purple-150'
                      }`}
                    >
                      {selectedProperty.id === 'al-taraf' ? 'القسم الثاني (رجال)' : 'القسم الثاني'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSectionTab('all')}
                      className={`p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeSectionTab === 'all'
                          ? 'bg-[#6B2896] text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-purple-100/50 border border-purple-150'
                      }`}
                    >
                      كامل الاستراحة
                    </button>
                  </div>
                </div>
              )}

              {/* Assigned Guard Box */}
              {selectedProperty.assignedGuardName && (
                <div className="p-3.5 bg-gradient-to-r from-amber-50 to-purple-50 rounded-2xl border border-amber-200/90 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-xs text-slate-900 block">
                          حارس العقار المسؤول: {selectedProperty.assignedGuardName}
                        </span>
                        <span className="text-[10px] text-amber-800 font-mono">
                          {selectedProperty.assignedGuardPhone || '—'}
                        </span>
                      </div>
                    </div>
                    {selectedProperty.assignedGuardPhone && (
                      <div className="flex items-center gap-1">
                        <a
                          href={`tel:${selectedProperty.assignedGuardPhone}`}
                          className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 flex items-center gap-1"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>اتصال</span>
                        </a>
                        <a
                          href={`https://wa.me/966${selectedProperty.assignedGuardPhone.replace(/\D/g, '').replace(/^0/, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold flex items-center gap-1"
                        >
                          <Send className="w-3 h-3 text-white" />
                          <span>واتساب</span>
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500 bg-white/80 p-1.5 rounded-lg border border-amber-100">
                    <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>يستلم هذا الحارس حصرياً إشعارات وتنبيهات هذا العقار فقط.</span>
                  </div>
                </div>
              )}

              <div className="p-3 bg-purple-50 rounded-2xl border border-purple-200 space-y-1">
                <span className="font-bold text-purple-950 block">بيانات الحساب البنكي:</span>
                <p>• البنك: <strong>{selectedProperty.bankName}</strong></p>
                <p>• المستفيد: <strong>{selectedProperty.accountHolder}</strong></p>
                <p className="font-mono text-purple-900 text-[11px]">• الآيبان: {selectedProperty.iban}</p>
              </div>

              {/* Google Drive Embed */}
              <div className="space-y-2">
                <span className="font-bold text-slate-900 block text-sm">مجلد ملفات Google Drive:</span>
                <input
                  type="url"
                  placeholder="رابط مجلد Google Drive (يجب أن يكون عاماً)..."
                  value={selectedProperty.driveUrl || ''}
                  onChange={(e) => updateProperty(selectedProperty.id, { driveUrl: e.target.value })}
                  dir="ltr"
                  className="w-full p-2 bg-white rounded-lg border border-purple-200 text-xs font-mono"
                />
                {selectedProperty.driveUrl && <DriveEmbed folderUrl={selectedProperty.driveUrl} />}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl text-center">
                <div>
                  <span className="text-[10px] text-slate-500 block">السعة</span>
                  <span className="font-bold text-purple-950 font-mono text-sm">{selectedProperty.capacity} فرد</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">غرف النوم</span>
                  <span className="font-bold text-purple-950 font-mono text-sm">{selectedProperty.bedrooms}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">دورات المياه</span>
                  <span className="font-bold text-purple-950 font-mono text-sm">{selectedProperty.bathrooms}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">المساحة</span>
                  <span className="font-bold text-purple-950 font-mono text-sm">{selectedProperty.areaM2} م²</span>
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-900 block mb-2">المرافق والتجهيزات:</span>
                <div className="space-y-1.5">
                  {(selectedProperty.features || []).map((feat: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 text-slate-700">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TYPE: PHOTOS */}
          {type === 'photos' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <p className="text-slate-600 text-xs">
                  معرض صور لعقار <strong className="text-purple-900">{selectedProperty.name}</strong> ({selectedProperty.images?.length || 0} صورة):
                </p>
                <label className={`bg-purple-700 hover:bg-purple-800 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors ${isUploadingImages ? 'opacity-70 pointer-events-none' : ''}`}>
                  {isUploadingImages ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{isUploadingImages ? uploadProgressText || 'جاري الرفع والحفظ...' : 'رفع صور جديدة'}</span>
                  <input
                    type="file"
                    accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp"
                    multiple
                    className="hidden"
                    disabled={isUploadingImages}
                    onChange={async (e) => {
                      const files = e.target.files;
                      if (!files || files.length === 0) return;
                      setIsUploadingImages(true);
                      const newUrls: string[] = [];
                      try {
                        for (let i = 0; i < files.length; i++) {
                          setUploadProgressText(`رفع ومعالجة ${i + 1}/${files.length}...`);
                          const uploaded = await uploadPhotoFile(files[i], (msg) => setUploadProgressText(msg));
                          if (uploaded) newUrls.push(uploaded);
                        }
                        if (newUrls.length > 0) {
                          addPropertyPhotos(selectedProperty.id, newUrls);
                        }
                      } catch (err) {
                        console.error('Failed to upload images:', err);
                      } finally {
                        setIsUploadingImages(false);
                        setUploadProgressText('');
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
              </div>

              {/* Video Uploader and Display */}
              <div className="space-y-3">
                <VideoUploader
                  propertyId={selectedProperty.id}
                  onUploadSuccess={(url) => {
                    addPropertyVideo(selectedProperty.id, url);
                  }}
                  onSaveAndFinish={async () => {
                    await savePropertiesNow();
                    onClose();
                  }}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(selectedProperty.videoUrls || []).map((url: string, i: number) => (
                    <div key={i} className="relative aspect-video bg-black rounded-xl overflow-hidden group">
                      <SmartVideoPlayer url={url} className="w-full h-full object-cover" />
                      {!isExternalVideoLink(url) && (
                        <button
                          type="button"
                          disabled={sharingVideoIndex === i}
                          onClick={async () => {
                            setSharingVideoIndex(i);
                            setVideoShareNote(null);
                            try {
                              const res = await shareOrDownloadVideoFile(url, `فيديو_${selectedProperty.name}_${i + 1}`);
                              if (res.status !== 'cancelled') {
                                setVideoShareNote(res.message);
                              }
                            } catch (err: any) {
                              setVideoShareNote(err?.message || 'تعذر تجهيز ملف الفيديو');
                            } finally {
                              setSharingVideoIndex(null);
                            }
                          }}
                          className="absolute bottom-2 left-2 px-2.5 py-1 bg-purple-700/95 hover:bg-purple-800 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-md disabled:opacity-60"
                        >
                          {sharingVideoIndex === i ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Share2 className="w-3 h-3" />
                          )}
                          <span>{sharingVideoIndex === i ? 'جاري التجهيز...' : 'مشاركة كملف'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          deletePropertyVideo(selectedProperty.id, i);
                        }}
                        className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white rounded-full opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shadow-md"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                {videoShareNote && (
                  <div className="text-[11px] font-bold text-purple-900 bg-purple-50 border border-purple-200 rounded-xl p-2">
                    {videoShareNote}
                  </div>
                )}
              </div>

              {/* Add URL input */}
              <div className="flex items-center gap-1.5 p-2 bg-purple-50 rounded-xl border border-purple-200">
                <input
                  type="url"
                  placeholder="رابط صورة مباشر (URL)..."
                  value={newPhotoUrlInput}
                  onChange={(e) => setNewPhotoUrlInput(e.target.value)}
                  dir="ltr"
                  className="w-full p-2 bg-white rounded-lg border border-purple-200 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPhotoUrlInput.trim()) return;
                    addPropertyPhotos(selectedProperty.id, [newPhotoUrlInput.trim()]);
                    setNewPhotoUrlInput('');
                  }}
                  className="px-3 py-2 bg-purple-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
                >
                  إضافة
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(selectedProperty.images || [selectedProperty.coverImage])
                  .map((item) => extractImageUrl(item))
                  .filter(Boolean)
                  .map((img: string, idx: number) => {
                  const isCover = img === selectedProperty.coverImage;
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl overflow-hidden border-2 p-1.5 space-y-1.5 bg-slate-50 transition-all ${
                        isCover ? 'border-amber-400 ring-2 ring-amber-200 bg-amber-50/40' : 'border-purple-100'
                      }`}
                    >
                      <div className="relative rounded-xl overflow-hidden h-36 bg-slate-200">
                        <img
                          src={img}
                          alt={`${selectedProperty.name} - صورة ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {isCover && (
                          <span className="absolute top-1.5 right-1.5 bg-amber-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                            <Star className="w-2.5 h-2.5 fill-white" />
                            <span>الغلاف الرئيسي</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1">
                        {isCover ? (
                          <span className="text-[10px] text-amber-700 font-bold px-2 py-0.5 bg-amber-100 rounded-md">
                            ⭐ الغلاف الحالي
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPropertyCoverPhoto(selectedProperty.id, img)}
                            className="px-2 py-1 bg-white hover:bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Star className="w-3 h-3 text-amber-500" />
                            <span>تعيين كغلاف</span>
                          </button>
                        )}

                        {confirmDeletePhotoUrl === img ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                deletePropertyPhoto(selectedProperty.id, img);
                                setConfirmDeletePhotoUrl(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePhotoUrl(null)}
                              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePhotoUrl(img)}
                            className="p-1 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TYPE: LOCATION */}
          {type === 'location' && (
            <div className="space-y-4">
              <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200 flex items-start gap-3">
                <MapPin className="w-5 h-5 text-purple-700 shrink-0 mt-1" />
                <div>
                  <span className="font-bold text-sm text-purple-950 block">العنوان الدقيق:</span>
                  <p className="text-slate-700 mt-1">{selectedProperty.location}</p>
                </div>
              </div>

              <a
                href={`https://maps.google.com/?q=${selectedProperty.coordinates?.lat ?? 24.7136},${selectedProperty.coordinates?.lng ?? 46.6753}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold text-center block transition-colors shadow-xs"
              >
                فتح اللوكيشن في خرائط Google
              </a>
            </div>
          )}

          {/* TYPE: CONTRACT */}
          {type === 'contract' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-purple-50 rounded-2xl border border-purple-200">
                <div className="flex items-center gap-2 text-purple-900 font-bold">
                  <ShieldCheck className="w-5 h-5 text-purple-700" />
                  <span>عقد وبنود الإيجار المعتمد لعقار {selectedProperty.name}</span>
                </div>
                {(isAdmin || canCreateContract) && (
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className="flex items-center gap-1 text-xs text-purple-800 hover:text-purple-950 font-bold cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{isEditing ? 'إلغاء التعديل' : 'تعديل الصيغة'}</span>
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-purple-200">
                  <h5 className="font-bold text-slate-800 text-xs">تعديل بنود وأوقات العقد:</h5>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">وقت الدخول:</label>
                      <input
                        type="text"
                        value={inTime}
                        onChange={(e) => setInTime(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">وقت الخروج:</label>
                      <input
                        type="text"
                        value={outTime}
                        onChange={(e) => setOutTime(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">مبلغ التأمين (ريال):</label>
                      <input
                        type="number"
                        value={insurance}
                        onChange={(e) => setInsurance(Number(e.target.value))}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">البنك:</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">اسم شبكة الواي فاي:</label>
                      <input
                        type="text"
                        value={wifiName}
                        onChange={(e) => setWifiName(e.target.value)}
                        placeholder="مثال: AMASA-Guest"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-600 block mb-1">كلمة مرور الواي فاي:</label>
                      <input
                        type="text"
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        placeholder="مثال: 12345678"
                        dir="ltr"
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono text-right"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">ملاحظة الإفطار في العقد (اختياري):</label>
                    <input
                      type="text"
                      value={breakfastNote}
                      onChange={(e) => setBreakfastNote(e.target.value)}
                      placeholder="مثال: يحضره الحارس إلى الفيلا يومياً من الساعة 7:30 حتى 8:30 صباحاً."
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">إرشادات الوصول للضيف:</label>
                    <textarea
                      rows={2}
                      value={arrivalInstructions}
                      onChange={(e) => setArrivalInstructions(e.target.value)}
                      placeholder="وصف الطريق للبوابة والتواصل مع الحارس..."
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl leading-relaxed text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">رابط موقع Google Maps:</label>
                    <input
                      type="url"
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      dir="ltr"
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono text-left"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">الشروط والأحكام (كل بند في سطر):</label>
                    <textarea
                      rows={5}
                      value={contractTermsText}
                      onChange={(e) => setContractTermsText(e.target.value)}
                      className="w-full p-3 bg-white border border-slate-200 rounded-xl leading-relaxed text-xs"
                    />
                  </div>

                  <button
                    onClick={handleSaveContractTerms}
                    className="w-full py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Save className="w-4 h-4" />
                    <span>حفظ صيغة العقد الجديدة</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-stone-600">
                      معاينة الهيكل الرسمي الموحد للعقد بصيغة PDF:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isExportingContractPdf !== null}
                        onClick={() => handlePropertyContractPdf('whatsapp')}
                        className="px-3 py-1.5 bg-[#193B30] hover:bg-[#122D24] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {isExportingContractPdf === 'whatsapp' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>إرسال نموذج PDF</span>
                      </button>
                      <button
                        type="button"
                        disabled={isExportingContractPdf !== null}
                        onClick={() => handlePropertyContractPdf('download')}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {isExportingContractPdf === 'download' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>تحميل PDF</span>
                      </button>
                    </div>
                  </div>

                  {contractPdfNotice && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#193B30] font-bold text-xs flex flex-wrap items-center justify-between gap-2">
                      <span>{contractPdfNotice.message}</span>
                      {contractPdfNotice.whatsappUrl && contractPdfNotice.status === 'downloaded' && (
                        <a
                          href={contractPdfNotice.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[11px] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>فتح واتساب</span>
                        </a>
                      )}
                    </div>
                  )}

                  <OfficialContractDocument
                    ref={contractPreviewRef}
                    booking={sampleContractBooking}
                    property={selectedProperty}
                    guards={guardsList}
                  />
                </div>
              )}

              <div className="pt-2 border-t border-purple-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openTemplatesModal('contract');
                  }}
                  className="text-xs text-purple-700 hover:text-purple-900 font-bold flex items-center gap-1.5 p-2 rounded-xl hover:bg-purple-50 transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>تعديل صيغ وقوالب رسائل الواتساب والعقد العامة</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-medium">
            {type === 'photos' ? 'يتم حفظ الفيديوهات والصور فوراً في النظام وقاعدة البيانات' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 rounded-xl font-bold text-slate-800 transition-colors cursor-pointer text-xs"
            >
              {type === 'photos' ? 'إلغاء' : 'إغلاق'}
            </button>
            {type === 'photos' && (
              <button
                onClick={async () => {
                  await savePropertiesNow();
                  onClose();
                }}
                className="px-5 py-2 bg-gradient-to-r from-purple-800 to-indigo-800 hover:from-purple-900 hover:to-indigo-900 text-white rounded-xl font-extrabold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all active:scale-95"
              >
                <Check className="w-4 h-4 text-emerald-300" />
                <span>حفظ وإنهاء</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
