import React, { useEffect } from 'react';
import { ArrowRightLeft, ChevronLeft, Download, LogOut, Megaphone, RefreshCw, Sparkles, type LucideProps } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from './PWAInstallButton';
import { downloadZipSafely } from '../lib/downloadZip';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { usePwaUpdate } from '../lib/pwaUpdater';
import { useNavItems } from './nav/useNavItems';
import { Avatar, BrandMark, C, Gem, LuxIcon } from './ui/lux';
import { Act, Tile } from './ui/kit';

interface HeaderProps {
  onOpenNotifications: () => void;
  onOpenRoleSwitcher: () => void;
  onOpenGeminiAI?: () => void;
  navMenuOpen: boolean;
  setNavMenuOpen: (open: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  onOpenRoleSwitcher,
  onOpenGeminiAI,
  navMenuOpen,
  setNavMenuOpen,
}) => {
  const {
    currentMarketer,
    currentCoordinator,
    guard,
    isAdmin,
    isGuard,
    isCoordinator,
    isSupervisor,
    unreadNotificationsCount,
    activeTab,
    setActiveTab,
    canViewCalendar,
    setAdminBroadcastModalOpen,
    simulation,
    logout,
  } = useApp();

  const { updateAvailable, isChecking, isApplying, checkForUpdate, applyUpdateNow } = usePwaUpdate();
  const { apkInfo } = usePWAInstall();
  const { all, visible: visibleNavItems, activeBookingsCount, todayCount } = useNavItems();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavMenuOpen(false);
    };
    if (navMenuOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navMenuOpen, setNavMenuOpen]);

  const currentPageTitle = all.find((item) => item.id === activeTab)?.label || 'AMASA RESORT';

  const goHome = () => {
    const targetTab = canViewCalendar ? 'calendar' : visibleNavItems[0]?.id || (isGuard ? 'dashboard' : 'bookings');
    setActiveTab(targetTab);
    setNavMenuOpen(false);
  };

  const accountName = isAdmin
    ? 'الإدارة العامة'
    : isGuard
    ? guard.name
    : isCoordinator
    ? currentCoordinator?.name || 'منسقة'
    : currentMarketer?.name || '';
  const accountRole = isAdmin ? 'الإدارة' : isGuard ? 'الحارس' : isCoordinator ? 'المنسقة' : isSupervisor ? 'Supervisor' : 'مسوّق';
  const accountLetter = isAdmin ? 'A' : (accountName || accountRole).trim().charAt(0) || 'A';

  const navAlert = activeBookingsCount > 0 || (isGuard && todayCount > 0);

  const SpinIcon = (props: LucideProps) => (
    <RefreshCw {...props} className={isChecking || isApplying ? 'animate-spin' : undefined} />
  );

  return (
    <>
      {navMenuOpen && (
        <div
          onClick={() => setNavMenuOpen(false)}
          className="fixed inset-0 z-40 lux-fade"
          style={{ background: 'rgba(19, 10, 36, 0.36)', backdropFilter: 'blur(4px)' }}
          aria-hidden="true"
        />
      )}

      {/* ───────── الشريط الرئيسي المنسدل ───────── */}
      <header
        className={`sticky top-0 ${navMenuOpen ? 'z-50' : 'z-30'} px-3 pt-2 pb-3`}
        style={{ background: 'linear-gradient(180deg, rgba(247,243,236,.97) 58%, rgba(247,243,236,0))' }}
      >
        <div className="lx-bar max-w-5xl mx-auto overflow-hidden transition-all">
          {/* الصف الرئيسي الدائم */}
          <div className="h-[64px] px-2.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setNavMenuOpen(!navMenuOpen)}
              className="lx-dome relative w-12 h-12 rounded-full flex items-center justify-center cursor-pointer shrink-0"
              style={
                navMenuOpen
                  ? { background: '#1B0E33', color: '#E8D4A2', boxShadow: '0 0 0 1px rgba(201,164,92,0.75)' }
                  : { color: C.am }
              }
              aria-label={navMenuOpen ? 'إغلاق القائمة الرئيسية' : 'فتح الشريط الرئيسي المنسدل'}
              aria-expanded={navMenuOpen}
            >
              <LuxIcon name={navMenuOpen ? 'close' : 'menu'} size={23} strokeWidth={1.9} />
              {!navMenuOpen && navAlert && (
                <span className="absolute top-1 left-1">
                  <Gem color={C.garn} size={11} pulse />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={goHome}
              className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer select-none active:scale-[.985] transition-transform"
              aria-label={`AMASA RESORT — ${currentPageTitle}`}
            >
              <BrandMark size={44} />
              <span className="flex flex-col min-w-0 leading-none">
                <span className="text-[12px] font-semibold tracking-[.3em]" style={{ color: '#8D6B2C' }}>
                  AMASA RESORT
                </span>
                <span className="text-[17px] font-bold truncate mt-1.5" style={{ color: C.txt }}>
                  {currentPageTitle}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNavMenuOpen(false);
                onOpenNotifications();
              }}
              className="lx-dome relative w-12 h-12 rounded-full flex items-center justify-center cursor-pointer shrink-0"
              style={{ color: C.am }}
              aria-label={
                unreadNotificationsCount > 0
                  ? `الإشعارات والتنبيهات، ${unreadNotificationsCount} غير مقروءة`
                  : 'الإشعارات والتنبيهات'
              }
            >
              <LuxIcon name="bell" size={24} strokeWidth={1.8} />
              {unreadNotificationsCount > 0 && (
                <span className="lx-count absolute -top-1.5 -left-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-bold flex items-center justify-center">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>

          {/* القائمة المنسدلة المرتبة عمودياً تحت بعض */}
          {navMenuOpen && (
            <nav
              aria-label="اختيارات الشريط الرئيسي"
              className="lx-unfold border-t px-3.5 py-3.5 space-y-3 overflow-y-auto overscroll-contain"
              style={{
                borderColor: 'rgba(201, 164, 92, 0.28)',
                background: '#FBF8F2',
                maxHeight: 'calc(100dvh - 96px)',
              }}
            >
              {/* 1. الأقسام الرئيسية — قائمة عمودية تحت بعض */}
              <div className="lx-bar-nav">
                {visibleNavItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setNavMenuOpen(false);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={item.label}
                      className="lx-bar-item lx-press"
                    >
                      <Tile icon={item.icon} tone="amy" size={36} dark={isActive} />
                      <span className="lx-bar-item-label">{item.label}</span>
                      {item.badge !== undefined && <span className="lx-bar-badge">{item.badge}</span>}
                      <ChevronLeft
                        className="w-4 h-4 shrink-0"
                        style={{ color: isActive ? '#E8D4A2' : '#5B2EA6', opacity: isActive ? 1 : 0.65 }}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              {/* 2. بيانات الحساب والتبديل وتسجيل الخروج */}
              <div
                className="pt-3 border-t space-y-2.5"
                style={{ borderColor: 'rgba(27, 14, 51, 0.08)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0 px-1">
                  <Avatar letter={accountLetter} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-extrabold truncate text-[#1A0F2E]">
                      {accountName || accountRole}
                    </p>
                    <p className="text-[12px] font-semibold truncate text-[#5E5575]">
                      {simulation?.isSimulating ? 'وضع المعاينة' : accountRole}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Act
                    tone="gold"
                    icon={ArrowRightLeft}
                    label="تبديل الحساب"
                    onClick={() => {
                      setNavMenuOpen(false);
                      onOpenRoleSwitcher();
                    }}
                  />
                  <Act
                    tone="garnS"
                    icon={LogOut}
                    label="تسجيل الخروج"
                    onClick={() => {
                      setNavMenuOpen(false);
                      logout();
                    }}
                  />
                </div>
              </div>

              {/* 3. الأدوات السريعة — عمودياً بدون قص */}
              <div
                className="pt-3 border-t flex flex-col gap-2"
                style={{ borderColor: 'rgba(27, 14, 51, 0.08)' }}
              >
                {isAdmin && (
                  <Act
                    tone="ink"
                    icon={Megaphone}
                    label="تعميم وقرار للفرق"
                    onClick={() => {
                      setNavMenuOpen(false);
                      setAdminBroadcastModalOpen(true);
                    }}
                  />
                )}
                {onOpenGeminiAI && (
                  <Act
                    tone="gold"
                    icon={Sparkles}
                    label="المساعد الذكي (AMASA AI)"
                    onClick={() => {
                      setNavMenuOpen(false);
                      onOpenGeminiAI();
                    }}
                  />
                )}
                <PWAInstallButton variant="act" />
                <Act
                  tone={updateAvailable ? 'jade' : 'soft'}
                  icon={SpinIcon}
                  label={
                    isApplying ? 'جاري التحديث…' : isChecking ? 'جاري الفحص…' : updateAvailable ? 'تحديث التطبيق الآن' : 'فحص التحديثات'
                  }
                  disabled={isChecking || isApplying}
                  onClick={async () => {
                    if (updateAvailable) {
                      await applyUpdateNow();
                    } else {
                      const found = await checkForUpdate();
                      if (found) await applyUpdateNow();
                    }
                  }}
                />
              </div>

              {/* 4. حزم المشروع (للإدارة فقط عند توفر الخادم) — عمودياً بدون قص */}
              {isAdmin && apkInfo.serverOnline && (
                <div
                  className="pt-3 border-t flex flex-col gap-2"
                  style={{ borderColor: 'rgba(27, 14, 51, 0.08)' }}
                >
                  {[
                    { href: '/amasa-source.zip', name: 'amasa-source.zip', label: 'تحميل ملف المصدر (Source)' },
                    { href: '/amasa-dist.zip', name: 'amasa-dist.zip', label: 'تحميل ملف الرئيسي (Dist)' },
                    { href: '/amasa-android-studio.zip', name: 'amasa-android-studio.zip', label: 'تحميل مشروع Android Studio' },
                    { href: '/amasa-mobile-starter.zip', name: 'amasa-mobile-starter.zip', label: 'تحميل حزمة تطبيق الجوال لكلود' },
                  ].map((d) => (
                    <Act
                      key={d.href}
                      tone="white"
                      icon={Download}
                      label={d.label}
                      href={d.href}
                      download={d.name}
                      onClick={(e) => downloadZipSafely(e as React.MouseEvent<HTMLAnchorElement>, d.href, d.name)}
                    />
                  ))}
                </div>
              )}
            </nav>
          )}
        </div>
      </header>
    </>
  );
};

