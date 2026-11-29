import React, { useState, useMemo, useEffect } from 'react';
import {
  MapPin,
  Clock,
  User,
  Plus,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Check,
  Building2,
  Calendar,
  Sparkles,
  Layers,
  ChevronDown,
  Filter,
  ShieldCheck,
  PartyPopper,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { INITIAL_JOURNEY_MILESTONE_TASKS } from '../../data/mock';
import { STORAGE_KEYS, StorageService } from '../../lib/storage';
import { Booking, JourneyMilestoneTask, MilestoneStation, MilestoneStaffRole, MilestoneTaskStatus } from '../../types';

export const CustomerJourneyMilestoneTracker: React.FC = () => {
  const {
    bookings,
    guardsList,
    coordinators,
    isAdmin,
    logActivity,
  } = useApp();

  const [journeyMilestoneTasks, setJourneyMilestoneTasks] = useState<JourneyMilestoneTask[]>(() => {
    const saved = StorageService.get<JourneyMilestoneTask[]>(STORAGE_KEYS.JOURNEY_MILESTONE_TASKS, []);
    return saved && saved.length > 0 ? saved : INITIAL_JOURNEY_MILESTONE_TASKS;
  });

  useEffect(() => {
    StorageService.set(STORAGE_KEYS.JOURNEY_MILESTONE_TASKS, journeyMilestoneTasks);
  }, [journeyMilestoneTasks]);

  const addJourneyMilestoneTask = (
    taskData: Omit<JourneyMilestoneTask, 'id' | 'createdAt' | 'status' | 'assignedBy'> & {
      status?: MilestoneTaskStatus;
      assignedBy?: string;
    }
  ) => {
    const newId = `milestone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowStr = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    const newTask: JourneyMilestoneTask = {
      ...taskData,
      id: newId,
      status: taskData.status || 'pending',
      createdAt: `اليوم ${nowStr}`,
      assignedBy: taskData.assignedBy || (isAdmin ? 'الإدارة العامة' : 'المشرف'),
    };
    setJourneyMilestoneTasks((prev) => [newTask, ...prev]);
    logActivity(
      'الإدارة العامة',
      'admin',
      'إضافة أمر في مسار رحلة العميل',
      `تم إسناد أمر "${newTask.taskTitle}" في محطة (${newTask.stationTitle}) إلى (${newTask.assignedToName})`
    );
    return newTask;
  };

  const updateJourneyMilestoneTask = (id: string, updates: Partial<JourneyMilestoneTask>) => {
    setJourneyMilestoneTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              ...updates,
              completedAt:
                updates.status === 'completed'
                  ? new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
                  : t.completedAt,
            }
          : t
      )
    );
  };

  const deleteJourneyMilestoneTask = (id: string) => {
    setJourneyMilestoneTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const [selectedBookingId, setSelectedBookingId] = useState<string>('all');
  const [activeStationFilter, setActiveStationFilter] = useState<MilestoneStation | 'all'>('all');

  // New task form state
  const [modalOpen, setModalOpen] = useState(false);
  const [targetBookingId, setTargetBookingId] = useState<string>(bookings[0]?.id || '');
  const [station, setStation] = useState<MilestoneStation>('arrival');
  const [taskTitle, setTaskTitle] = useState('');
  const [assignedRole, setAssignedRole] = useState<MilestoneStaffRole>('guard');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [executionTime, setExecutionTime] = useState('حسب الموعد');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'cancelled'),
    [bookings]
  );

  const staffOptions = useMemo(() => {
    const list: { id: string; name: string; role: MilestoneStaffRole; roleLabel: string }[] = [];
    (guardsList || []).forEach((g) => {
      list.push({ id: g.id, name: g.name, role: 'guard', roleLabel: 'حارس العقار' });
    });
    (coordinators || []).forEach((c) => {
      list.push({ id: c.id, name: c.name, role: 'coordinator', roleLabel: 'منسقة' });
    });
    list.push({ id: 'rec-1', name: 'أحمد الاستقبال', role: 'receptionist', roleLabel: 'موظف الاستقبال' });
    list.push({ id: 'admin-1', name: 'الإدارة العامة', role: 'management', roleLabel: 'الإدارة' });
    return list;
  }, [guardsList, coordinators]);

  const filteredTasks = useMemo(() => {
    let list = journeyMilestoneTasks;
    if (selectedBookingId !== 'all') {
      list = list.filter((t) => t.bookingId === selectedBookingId);
    }
    if (activeStationFilter !== 'all') {
      list = list.filter((t) => t.station === activeStationFilter);
    }
    return list;
  }, [journeyMilestoneTasks, selectedBookingId, activeStationFilter]);

  const stationsConfig: { id: MilestoneStation; title: string; subtitle: string; icon: string; color: string }[] = [
    { id: 'arrival', title: 'محطة الوصول', subtitle: 'استقبال العميل عند بوابة العقار وتنسيق الدخول', icon: '📍', color: 'from-purple-500 to-indigo-600' },
    { id: 'reception', title: 'محطة الاستقبال', subtitle: 'تسليم المفاتيح، الرمز السري، والتحقق من الهوية', icon: '🔑', color: 'from-indigo-600 to-purple-700' },
    { id: 'service', title: 'محطة الخدمة والتنسيق', subtitle: 'تجهيز الإفطار، الضيافة، والخدمات الإضافية', icon: '✨', color: 'from-purple-700 to-pink-700' },
    { id: 'departure', title: 'محطة المغادرة', subtitle: 'تسليم المكان، التفتيش، وإعادة التأمين', icon: '🚗', color: 'from-emerald-700 to-teal-800' },
  ];

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!targetBookingId) {
      setErrorMsg('يرجى اختيار الحجز المرتبط بالمهمة.');
      return;
    }
    if (!taskTitle.trim()) {
      setErrorMsg('يرجى إدخال عنوان الأمر أو المهمة.');
      return;
    }

    const matchedBooking = activeBookings.find((b) => b.id === targetBookingId);
    const matchedStaff = staffOptions.find((s) => s.id === selectedStaffId) || {
      id: selectedStaffId || 'general',
      name: 'مسؤول عام',
      role: assignedRole,
      roleLabel: 'مسؤول',
    };

    const stationObj = stationsConfig.find((s) => s.id === station);

    addJourneyMilestoneTask({
      bookingId: targetBookingId,
      bookingNumber: matchedBooking?.bookingNumber || 'معتمد',
      customerName: matchedBooking?.customerName || 'الضيف',
      propertyName: matchedBooking?.propertyName || 'العقار',
      station,
      stationTitle: stationObj?.title || 'محطة العمل',
      taskTitle: taskTitle.trim(),
      assignedToId: matchedStaff.id,
      assignedToName: matchedStaff.name,
      assignedToRole: assignedRole,
      executionTime: executionTime.trim() || 'حسب الموعد',
      notes: notes.trim() || undefined,
    });

    setTaskTitle('');
    setNotes('');
    setModalOpen(false);
  };

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-xs border border-purple-100 space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-100 pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-black text-purple-950 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-700" />
            <span>تتبع مسار دخول العميل وإدارة مهام المحطات</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            تتبع حركة الضيف عبر 4 محطات رئيسية مع إسناد المهام وتحديد المسؤول ومتابعة التنفيذ بدقة.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (activeBookings.length === 0) {
              alert('لا توجد حجوزات نشطة لإضافة مهام مسار الرحلة.');
              return;
            }
            if (!targetBookingId && activeBookings[0]) {
              setTargetBookingId(activeBookings[0].id);
            }
            const matchingStaff = staffOptions.find((s) => s.role === assignedRole);
            if (matchingStaff) {
              setSelectedStaffId(matchingStaff.id);
            }
            setModalOpen(true);
          }}
          className="btn-mauve-shiny px-4 py-2.5 rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 text-purple-200" />
          <span>إضافة أمر / مهمة جديدة</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-2.5 bg-[#FAF8FD] p-3 rounded-2xl border border-purple-200/80 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-purple-950">
          <Filter className="w-4 h-4 text-purple-700" />
          <span>تصفية حسب الحجز:</span>
        </div>
        <select
          value={selectedBookingId}
          onChange={(e) => setSelectedBookingId(e.target.value)}
          className="bg-white border border-purple-200 rounded-xl px-3 py-1.5 font-bold text-xs text-purple-950 outline-hidden focus:border-purple-600"
        >
          <option value="all">جميع الحجوزات النشطة ({activeBookings.length})</option>
          {activeBookings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.propertyName} — {b.customerName} (#{b.bookingNumber})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5 font-bold text-purple-950 mr-auto">
          <span>المحطة:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveStationFilter('all')}
            className={`px-3 py-1 rounded-xl font-bold text-xs cursor-pointer transition-all ${
              activeStationFilter === 'all'
                ? 'bg-purple-900 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-purple-50'
            }`}
          >
            الكل
          </button>
          {stationsConfig.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveStationFilter(s.id)}
              className={`px-3 py-1 rounded-xl font-bold text-xs cursor-pointer transition-all ${
                activeStationFilter === s.id
                  ? 'bg-purple-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-purple-50'
              }`}
            >
              {s.icon} {s.title.replace('محطة ', '')}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Stations Timeline Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stationsConfig.map((stationCfg) => {
          const tasksInStation = filteredTasks.filter((t) => t.station === stationCfg.id);
          return (
            <div
              key={stationCfg.id}
              className="bg-[#FAF8FD] rounded-3xl p-4 border border-purple-200/90 flex flex-col justify-between space-y-3 shadow-2xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-2xl bg-white border border-purple-200 text-lg flex items-center justify-center shadow-xs">
                    {stationCfg.icon}
                  </span>
                  <span className="text-[11px] font-bold font-mono bg-purple-100 text-purple-900 px-2 py-0.5 rounded-full">
                    {tasksInStation.length} مهام
                  </span>
                </div>
                <h4 className="font-black text-sm text-purple-950">{stationCfg.title}</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">{stationCfg.subtitle}</p>
              </div>

              {/* Tasks List in Station */}
              <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[320px]">
                {tasksInStation.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-white/60 rounded-2xl border border-dashed border-purple-200">
                    لا توجد أوامر في هذه المحطة.
                  </div>
                ) : (
                  tasksInStation.map((task) => {
                    const isCompleted = task.status === 'completed';
                    const isInProgress = task.status === 'in_progress';
                    return (
                      <div
                        key={task.id}
                        className={`p-3 rounded-2xl border space-y-2 transition-all ${
                          isCompleted
                            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                            : isInProgress
                            ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                            : 'bg-white border-purple-100 text-slate-900 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-black text-xs leading-snug">{task.taskTitle}</span>
                          <button
                            type="button"
                            onClick={() => deleteJourneyMilestoneTask(task.id)}
                            className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer shrink-0"
                            title="حذف الأمر"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="font-bold flex items-center gap-1 text-purple-900">
                              <User className="w-3 h-3 text-purple-700" />
                              <span>{task.assignedToName}</span>
                            </span>
                            <span className="bg-purple-100/90 text-purple-800 font-bold px-2 py-0.5 rounded-md text-[10px]">
                              {task.assignedToRole === 'guard' ? 'حارس' : task.assignedToRole === 'coordinator' ? 'منسقة' : task.assignedToRole === 'receptionist' ? 'استقبال' : 'إدارة'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-slate-500 font-mono text-[10px]">
                            <span>الحجز: #{task.bookingNumber}</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{task.executionTime}</span>
                            </span>
                          </div>

                          {task.notes && (
                            <p className="text-[10px] text-slate-600 bg-black/5 p-2 rounded-xl italic">
                              ملاحظة: {task.notes}
                            </p>
                          )}
                        </div>

                        {/* Status Controls */}
                        <div className="pt-1.5 border-t border-purple-100/60 flex items-center justify-between gap-1">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              updateJourneyMilestoneTask(task.id, {
                                status: e.target.value as MilestoneTaskStatus,
                              })
                            }
                            className={`w-full text-[11px] font-bold px-2.5 py-1.5 rounded-xl border outline-hidden cursor-pointer ${
                              isCompleted
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : isInProgress
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-purple-50 text-purple-950 border-purple-200'
                            }`}
                          >
                            <option value="pending">⏳ قيد الانتظار</option>
                            <option value="in_progress">⚙️ جاري التنفيذ</option>
                            <option value="completed">✓ مكتمل</option>
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* New Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-purple-200 flex flex-col">
            <div className="bg-purple-900 text-white p-4 flex items-center justify-between">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>إضافة أمر أو مهمة جديدة لمسار رحلة العميل</span>
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="p-5 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">اختر الحجز المرتبط:</label>
                <select
                  value={targetBookingId}
                  onChange={(e) => setTargetBookingId(e.target.value)}
                  className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-bold text-slate-900 focus:outline-hidden"
                >
                  {activeBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.propertyName} — {b.customerName} (#{b.bookingNumber} | دخول: {b.checkInDate})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">محطة مسار الرحلة:</label>
                <select
                  value={station}
                  onChange={(e) => setStation(e.target.value as MilestoneStation)}
                  className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-bold text-purple-950 focus:outline-hidden"
                >
                  {stationsConfig.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {s.title} — {s.subtitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">عنوان الأمر أو المهمة المطلوبة:</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: تسليم الرمز السري عند البوابة وتجهيز القهوة..."
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-bold text-slate-900 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">الدور الوظيفي:</label>
                  <select
                    value={assignedRole}
                    onChange={(e) => {
                      const newRole = e.target.value as MilestoneStaffRole;
                      setAssignedRole(newRole);
                      const matchingStaff = staffOptions.find((s) => s.role === newRole);
                      setSelectedStaffId(matchingStaff ? matchingStaff.id : '');
                    }}
                    className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-bold text-slate-900 focus:outline-hidden"
                  >
                    <option value="guard">حارس العقار</option>
                    <option value="coordinator">المنسقة</option>
                    <option value="receptionist">موظف الاستقبال</option>
                    <option value="management">الإدارة</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">المسؤول عن التنفيذ:</label>
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-bold text-slate-900 focus:outline-hidden"
                  >
                    <option value="">اختر الموظف...</option>
                    {staffOptions
                      .filter((s) => s.role === assignedRole)
                      .map((staff) => (
                        <option key={staff.id} value={staff.id}>
                          {staff.name} ({staff.roleLabel})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">وقت أو موعد التنفيذ:</label>
                <input
                  type="text"
                  placeholder="مثال: الساعة 3:30 عصراً"
                  value={executionTime}
                  onChange={(e) => setExecutionTime(e.target.value)}
                  className="w-full bg-purple-50/70 border border-purple-200 rounded-xl py-2 px-3 font-mono font-bold text-slate-900 focus:outline-hidden"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">ملاحظات إضافية (اختياري):</label>
                <textarea
                  rows={2}
                  placeholder="أي تعليمات أو ملاحظات خاصة للموظف المسؤول..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-purple-50/70 border border-purple-200 rounded-xl p-2.5 text-slate-900 focus:outline-hidden"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2 rounded-xl text-center">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-purple-900 hover:bg-purple-950 text-white font-bold rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  حفظ وإسناد الأمر
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
