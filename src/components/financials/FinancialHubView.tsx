import React, { useState, useEffect } from 'react';
import { ArrowRight, DollarSign, CreditCard, BarChart3, TrendingUp, ShieldCheck } from 'lucide-react';
import { NetProfitSection } from './NetProfitSection';
import { PayoutRequestsSection } from './PayoutRequestsSection';
import { ComparativeAnalyticsSection } from './ComparativeAnalyticsSection';
import { SupervisorCommissionSection } from './SupervisorCommissionSection';
import { MarketerCommissionSection } from './MarketerCommissionSection';
import { Head, Seg, Act } from '../ui/kit';
import { localTodayStr } from '../../lib/format';
import { useApp } from '../../context/AppContext';

interface FinancialHubViewProps {
  onBack: () => void;
  initialTab?: 'profits' | 'payouts' | 'analytics' | 'supervisor' | 'mine';
  /** عرض المسوّق: عمولاته وطلبات صرفه فقط، بدون أرباح العقارات أو الرسوم أو التحليل */
  marketerView?: boolean;
}

export const FinancialHubView: React.FC<FinancialHubViewProps> = ({
  onBack,
  initialTab = 'profits',
  marketerView = false,
}) => {
  const { isAdmin, canViewFinancials, canApprovePayouts, currentMarketer } = useApp();
  const canSeeSupervisor = isAdmin || canViewFinancials || canApprovePayouts || Boolean(marketerView && currentMarketer?.isSupervisor);
  const isPlainMarketer = marketerView && !isAdmin && Boolean(currentMarketer) && !currentMarketer?.isSupervisor;
  const canAccessExecutiveFinancials = !marketerView && (isAdmin || canViewFinancials);
  const getTodayStr = () => localTodayStr();
  const getFirstDayOfMonth = () => getTodayStr().slice(0, 8) + '01';

  const [activeTab, setActiveTab] = useState<'profits' | 'payouts' | 'analytics' | 'supervisor' | 'mine'>(
    isPlainMarketer ? 'mine' : initialTab === 'supervisor' && canSeeSupervisor ? 'supervisor' : canAccessExecutiveFinancials ? initialTab : 'payouts'
  );
  const [fromDate, setFromDate] = useState(getFirstDayOfMonth());
  const [toDate, setToDate] = useState(getTodayStr());
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState('all');

  useEffect(() => {
    if (isPlainMarketer) {
      if (activeTab !== 'mine') setActiveTab('mine');
      return;
    }
    if (!canAccessExecutiveFinancials && activeTab !== 'payouts' && !(activeTab === 'supervisor' && canSeeSupervisor)) {
      setActiveTab('payouts');
    }
  }, [canAccessExecutiveFinancials, canSeeSupervisor, isPlainMarketer, activeTab]);

  return (
    <div className="pb-28 max-w-3xl mx-auto px-3 sm:px-4 pt-3 space-y-3 font-['Tajawal',sans-serif]">
      {/* الرأس والتنقل بين الأقسام */}
      <section className="lux-card p-4 space-y-3.5">
        <Head
          title={canAccessExecutiveFinancials ? 'المركز المالي' : 'عمولاتي وطلبات الصرف'}
          icon={DollarSign}
          tone="jade"
          action={<Act small tone="line" icon={ArrowRight} label="رجوع" title="العودة للمزيد" onClick={onBack} />}
        />
        {(canAccessExecutiveFinancials || canSeeSupervisor) && (
        <Seg
          label="أقسام المركز المالي"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            ...(canAccessExecutiveFinancials ? [{ id: 'profits' as const, label: 'الأرباح', icon: TrendingUp }] : []),
            { id: 'payouts' as const, label: 'الصرف', icon: CreditCard },
            ...(canSeeSupervisor ? [{ id: 'supervisor' as const, label: 'عمولة المشرف', icon: ShieldCheck }] : []),
            ...(canAccessExecutiveFinancials ? [{ id: 'analytics' as const, label: 'التحليل', icon: BarChart3 }] : []),
          ]}
        />
        )}
      </section>

      <div className="animate-in fade-in duration-150">
        {canAccessExecutiveFinancials && activeTab === 'profits' && (
          <NetProfitSection
            fromDate={fromDate}
            toDate={toDate}
            setFromDate={setFromDate}
            setToDate={setToDate}
            selectedPropertyFilter={selectedPropertyFilter}
            setSelectedPropertyFilter={setSelectedPropertyFilter}
          />
        )}

        {activeTab === 'mine' && isPlainMarketer && <MarketerCommissionSection />}

        {activeTab === 'payouts' && !isPlainMarketer && <PayoutRequestsSection />}

        {activeTab === 'supervisor' && canSeeSupervisor && <SupervisorCommissionSection />}

        {canAccessExecutiveFinancials && activeTab === 'analytics' && (
          <ComparativeAnalyticsSection fromDate={fromDate} toDate={toDate} setFromDate={setFromDate} setToDate={setToDate} />
        )}
      </div>
    </div>
  );
};
