import React, { useState } from 'react';
import { X, TrendingUp, DollarSign, Printer, Download, Building, Calendar } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isBookingCheckedOut, getBookingCommissionAmount, getBookingAdminFeeAmount } from '../../lib/financials';

interface PropertyProfitLossModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PropertyProfitLossModal: React.FC<PropertyProfitLossModalProps> = ({ isOpen, onClose }) => {
  const { properties, bookings, expenses } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().slice(0, 7)); // YYYY-MM

  if (!isOpen) return null;

  // Filter bookings for the selected month
  const monthBookings = bookings.filter((b) => {
    if (b.status === 'cancelled') return false;
    const checkDate = b.checkInDate || b.createdAt?.split('T')[0] || '';
    return checkDate.startsWith(selectedMonth);
  });

  const checkedOutBookings = monthBookings.filter((b) => isBookingCheckedOut(b));

  // Compute per-property financials
  const propertyStats = properties.map((prop) => {
    const propBookings = checkedOutBookings.filter((b) => b.propertyId === prop.id);
    const grossRevenue = propBookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
    const commissions = propBookings.reduce((sum, b) => sum + getBookingCommissionAmount(b), 0);
    const adminFees = propBookings.reduce((sum, b) => sum + getBookingAdminFeeAmount(b), 0);
    
    // Expenses for this property in this month
    const propExpenses = expenses.filter(
      (e) => e.propertyId === prop.id && e.date.startsWith(selectedMonth)
    );
    const totalExpenses = propExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    const netProfit = grossRevenue - commissions - totalExpenses;

    return {
      property: prop,
      bookingsCount: propBookings.length,
      grossRevenue,
      commissions,
      adminFees,
      totalExpenses,
      netProfit,
    };
  });

  const totalGross = propertyStats.reduce((sum, p) => sum + p.grossRevenue, 0);
  const totalCommissions = propertyStats.reduce((sum, p) => sum + p.commissions, 0);
  const totalExpensesAll = propertyStats.reduce((sum, p) => sum + p.totalExpenses, 0);
  const totalNetProfit = totalGross - totalCommissions - totalExpensesAll;

  const exportCsv = () => {
    const headers = ['العقار', 'عدد الحجوزات', 'إجمالي الإيرادات (ر.س)', 'عمولات المسوقين (ر.س)', 'المصروفات التشغيلية (ر.س)', 'صافي الربح (ر.س)'];
    const rows = propertyStats.map((p) => [
      p.property.name,
      p.bookingsCount,
      p.grossRevenue,
      p.commissions,
      p.totalExpenses,
      p.netProfit,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `amasa-profit-loss-${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs font-['Tajawal',sans-serif]">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-hidden shadow-2xl border border-purple-100 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-l from-purple-900 via-indigo-900 to-purple-950 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <TrendingUp className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">تقرير الأرباح والخسائر الشهرية (P&L)</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-4 bg-purple-50/70 border-b border-purple-100 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-purple-700" />
            <span className="text-xs font-bold text-slate-700">اختر الشهر:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white border border-purple-300 rounded-xl px-3 py-1.5 font-mono text-xs font-bold text-purple-950 outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportCsv}
              className="px-3.5 py-2 bg-purple-900 hover:bg-purple-950 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة التقرير</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border-b border-slate-200">
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] text-slate-500 block">إجمالي الإيرادات (بعد الخروج):</span>
            <span className="text-base font-black text-slate-900 font-mono">{totalGross.toLocaleString()} ر.س</span>
          </div>
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] text-amber-700 block">إجمالي العمولات:</span>
            <span className="text-base font-black text-amber-800 font-mono">{totalCommissions.toLocaleString()} ر.س</span>
          </div>
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-[11px] text-rose-700 block">إجمالي المصروفات:</span>
            <span className="text-base font-black text-rose-800 font-mono">{totalExpensesAll.toLocaleString()} ر.س</span>
          </div>
          <div className="bg-emerald-50 p-3.5 rounded-2xl border border-emerald-200 shadow-2xs">
            <span className="text-[11px] text-emerald-800 block font-bold">صافي الأرباح الصافي:</span>
            <span className="text-base font-black text-emerald-900 font-mono">{totalNetProfit.toLocaleString()} ر.س</span>
          </div>
        </div>

        {/* Property Table */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-purple-100/70 text-purple-950 font-black border-b border-purple-200">
                  <th className="py-3 px-3.5 rounded-r-xl">العقار / الشاليه</th>
                  <th className="py-3 px-3 text-center">الحجوزات</th>
                  <th className="py-3 px-3 text-left">الإيرادات (ر.س)</th>
                  <th className="py-3 px-3 text-left">العمولات (ر.س)</th>
                  <th className="py-3 px-3 text-left">المصروفات (ر.س)</th>
                  <th className="py-3 px-3.5 text-left rounded-l-xl">صافي الربح (ر.س)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {propertyStats.map((item) => (
                  <tr key={item.property.id} className="hover:bg-purple-50/40">
                    <td className="py-3 px-3.5 font-bold text-slate-900 flex items-center gap-2">
                      <Building className="w-4 h-4 text-purple-700 shrink-0" />
                      <span>{item.property.name}</span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">{item.bookingsCount}</td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900">{item.grossRevenue.toLocaleString()} ر.س</td>
                    <td className="py-3 px-3 font-mono font-semibold text-amber-700">{item.commissions.toLocaleString()} ر.س</td>
                    <td className="py-3 px-3 font-mono font-semibold text-rose-700">{item.totalExpenses.toLocaleString()} ر.س</td>
                    <td className="py-3 px-3.5 font-mono font-black text-emerald-700">{item.netProfit.toLocaleString()} ر.س</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
