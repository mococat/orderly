import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, BarChart3, AlertTriangle, TrendingUp, Target, Clock, Ban, PieChart, LineChart, ShieldCheck } from 'lucide-react';
import { useAnalytics } from '../hooks/useAnalytics.ts';
import type { AnalyticsPeriod } from '../hooks/useAnalytics.ts';
import type { Category } from '../types/task.ts';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../types/task.ts';

// === Utility ===

function formatMinutes(minutes: number): string {
  if (minutes === 0) return '0m';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function accuracyColor(accuracy: number): string {
  if (accuracy >= 0.8) return '#10B981';
  if (accuracy >= 0.6) return '#FACC15';
  return '#FF6B6B';
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

const PERIODS: AnalyticsPeriod[] = ['day', 'week', 'month'];
const PERIOD_LABELS: Record<AnalyticsPeriod, string> = { day: 'Day', week: 'Week', month: 'Month' };

// === Sub-components ===

function StatCard({ label, value, sub, color, delay }: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
  delay: number;
}) {
  return (
    <div
      className="rounded-xl px-5 py-4 opacity-0 animate-fade-slide-up"
      style={{
        background: 'rgba(21,21,32,0.5)',
        border: '1px solid rgba(255,255,255,0.04)',
        animationDelay: `${delay}s`,
      }}
    >
      <p
        className="text-[10px] font-bold uppercase tracking-widest mb-2"
        style={{ color: '#3a3a52' }}
      >
        {label}
      </p>
      <p
        className="text-[28px] font-bold font-display tracking-[-0.04em] leading-none"
        style={{ color: color || '#e8e8f0' }}
      >
        {value}
      </p>
      {sub && (
        <p className="text-[12px] mt-1 font-medium" style={{ color: '#6b6b88' }}>
          {sub}
        </p>
      )}
    </div>
  );
}

function CategoryBar({ category, percentage, taskCount, completedCount, estimatedMinutes, actualMinutes, index }: {
  category: string;
  percentage: number;
  taskCount: number;
  completedCount: number;
  estimatedMinutes: number;
  actualMinutes: number;
  index: number;
}) {
  const colors = CATEGORY_COLORS[category as Category] || { bg: 'rgba(148,163,184,0.10)', text: '#94A3B8', dot: '#94A3B8' };
  const label = CATEGORY_LABELS[category as Category] || category;
  const pct = Math.round(percentage * 100);

  return (
    <div
      className="flex items-center gap-3 opacity-0 animate-fade-slide-up"
      style={{ animationDelay: `${0.1 + index * 0.04}s` }}
    >
      {/* Category label */}
      <div className="flex items-center gap-2 w-[100px] flex-shrink-0">
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ background: colors.dot, boxShadow: `0 0 6px ${colors.glow}` }}
        />
        <span className="text-[12px] font-medium truncate" style={{ color: colors.text }}>
          {label}
        </span>
      </div>

      {/* Bar */}
      <div className="flex-1 h-[22px] rounded-md overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
        <div
          className="h-full rounded-md"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${colors.bg}, ${colors.text}30)`,
            borderRight: `2px solid ${colors.text}`,
            transition: 'width 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          }}
        />
      </div>

      {/* Stats */}
      <div className="flex items-center gap-3 flex-shrink-0 w-[160px]">
        <span className="text-[12px] font-bold font-display" style={{ color: colors.text }}>
          {pct}%
        </span>
        <span className="text-[11px]" style={{ color: '#6b6b88' }}>
          {completedCount}/{taskCount}
        </span>
        <span className="text-[11px]" style={{ color: '#3a3a52' }}>
          {formatMinutes(actualMinutes || estimatedMinutes)}
        </span>
      </div>
    </div>
  );
}

function EstimationTrendChart({ trend }: {
  trend: { date: string; estimated_minutes: number; actual_minutes: number; accuracy: number; task_count: number }[];
}) {
  if (trend.length === 0) return null;

  const maxMinutes = Math.max(...trend.map(t => Math.max(t.estimated_minutes, t.actual_minutes)), 1);

  return (
    <div className="flex items-end gap-1.5" style={{ height: '180px' }}>
      {trend.map((item, i) => {
        const estHeight = (item.estimated_minutes / maxMinutes) * 160;
        const actHeight = (item.actual_minutes / maxMinutes) * 160;
        const accColor = accuracyColor(item.accuracy);

        return (
          <div key={item.date} className="flex-1 flex flex-col items-center gap-1">
            {/* Bars */}
            <div className="flex-1 flex items-end gap-[2px] w-full justify-center">
              {/* Estimated */}
              <div
                className="rounded-t-sm"
                style={{
                  width: '40%',
                  height: `${estHeight}px`,
                  background: 'rgba(144,144,168,0.2)',
                  border: '1px solid rgba(144,144,168,0.15)',
                  transition: 'height 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                  transitionDelay: `${i * 0.03}s`,
                }}
                title={`Est: ${formatMinutes(item.estimated_minutes)}`}
              />
              {/* Actual */}
              <div
                className="rounded-t-sm"
                style={{
                  width: '40%',
                  height: `${actHeight}px`,
                  background: `${accColor}30`,
                  border: `1px solid ${accColor}50`,
                  transition: 'height 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                  transitionDelay: `${i * 0.03}s`,
                }}
                title={`Act: ${formatMinutes(item.actual_minutes)} (${Math.round(item.accuracy * 100)}%)`}
              />
            </div>
            {/* Date label */}
            <span className="text-[9px] font-mono" style={{ color: '#3a3a52' }}>
              {formatDateLabel(item.date)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// === Main Page ===

export function AnalyticsPage() {
  const {
    period, date, summary, categoryBreakdown, estimationTrend, bottlenecks,
    loading, error, fetchAll, changePeriod, prevDate, nextDate, trendDays,
  } = useAnalytics();

  useEffect(() => {
    fetchAll(period, date, trendDays);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Header */}
      <div
        className="flex items-center justify-between rounded-xl px-5 py-3.5 opacity-0 animate-fade-slide-up"
        style={{
          background: 'rgba(21,21,32,0.5)',
          border: '1px solid rgba(255,255,255,0.04)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div className="flex items-center gap-3">
          <BarChart3 size={18} style={{ color: '#FB923C' }} />
          <h2
            className="text-[18px] font-bold font-display tracking-[-0.02em]"
            style={{
              background: 'linear-gradient(135deg, #e8e8f0, #FB923C)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Analytics
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Period selector */}
          <div
            className="flex rounded-lg overflow-hidden"
            style={{ border: '1px solid rgba(255,255,255,0.06)' }}
          >
            {PERIODS.map((p) => (
              <button
                key={p}
                onClick={() => changePeriod(p)}
                className="px-3.5 py-1.5 text-[11px] font-bold transition-all duration-200"
                style={{
                  background: period === p
                    ? 'linear-gradient(135deg, rgba(129,140,248,0.2), rgba(232,121,249,0.2))'
                    : 'transparent',
                  color: period === p ? '#e8e8f0' : '#3a3a52',
                }}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>

          {/* Date navigation */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={prevDate}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#e8e8f0';
                e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#6b6b88';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-[12px] font-medium font-display min-w-[90px] text-center" style={{ color: '#9090a8' }}>
              {date}
            </span>
            <button
              onClick={nextDate}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#e8e8f0';
                e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#6b6b88';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Loading / Error */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: '#818CF8', borderTopColor: 'transparent' }} />
        </div>
      )}

      {error && (
        <div
          className="rounded-xl px-5 py-4 text-[13px] font-medium"
          style={{ background: 'rgba(255,107,107,0.08)', border: '1px solid rgba(255,107,107,0.15)', color: '#FF6B6B' }}
        >
          {error}
        </div>
      )}

      {!loading && !error && summary && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-5 gap-3">
            <StatCard
              label="Total Tasks"
              value={summary.total_tasks}
              delay={0.05}
            />
            <StatCard
              label="Completed"
              value={`${summary.completed_tasks}/${summary.total_tasks}`}
              sub={`${Math.round(summary.completion_rate * 100)}%`}
              delay={0.08}
            />
            <StatCard
              label="Accuracy"
              value={`${Math.round(summary.estimation_accuracy * 100)}%`}
              color={accuracyColor(summary.estimation_accuracy)}
              delay={0.11}
            />
            <StatCard
              label="Avg / Day"
              value={summary.avg_tasks_per_day.toFixed(1)}
              delay={0.14}
            />
            <StatCard
              label="Blocked"
              value={summary.blocked_tasks}
              color={summary.blocked_tasks > 0 ? '#FF6B6B' : '#10B981'}
              delay={0.17}
            />
          </div>

          {/* Category Breakdown + Est vs Actual overview */}
          <div className="grid grid-cols-2 gap-4">
            {/* Category Breakdown */}
            <div
              className="rounded-xl px-5 py-4 opacity-0 animate-fade-slide-up stagger-3"
              style={{
                background: 'rgba(21,21,32,0.5)',
                border: '1px solid rgba(255,255,255,0.04)',
              }}
            >
              <div className="flex items-center gap-2 mb-4">
                <Target size={14} style={{ color: '#818CF8' }} />
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                  Category Breakdown
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                {(categoryBreakdown?.categories ?? []).map((cat, i) => (
                  <CategoryBar
                    key={cat.category}
                    category={cat.category}
                    percentage={cat.percentage}
                    taskCount={cat.task_count}
                    completedCount={cat.completed_count}
                    estimatedMinutes={cat.estimated_minutes}
                    actualMinutes={cat.actual_minutes}
                    index={i}
                  />
                ))}
                {(categoryBreakdown?.categories ?? []).length === 0 && (
                  <div className="flex flex-col items-center justify-center py-8 gap-2">
                    <PieChart size={28} strokeWidth={1.2} style={{ color: '#3a3a52' }} />
                    <p className="text-[12px] font-medium" style={{ color: '#6b6b88' }}>No category data yet</p>
                    <p className="text-[10px]" style={{ color: '#3a3a52' }}>Complete some tasks to see the breakdown</p>
                  </div>
                )}
              </div>
            </div>

            {/* Est vs Actual summary */}
            <div
              className="rounded-xl px-5 py-4 opacity-0 animate-fade-slide-up stagger-4"
              style={{
                background: 'rgba(21,21,32,0.5)',
                border: '1px solid rgba(255,255,255,0.04)',
              }}
            >
              <div className="flex items-center gap-2 mb-4">
                <Clock size={14} style={{ color: '#E879F9' }} />
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                  Estimated vs Actual
                </p>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-sm" style={{ background: 'rgba(144,144,168,0.3)', border: '1px solid rgba(144,144,168,0.2)' }} />
                    <span className="text-[10px] font-medium" style={{ color: '#6b6b88' }}>Estimated</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-sm" style={{ background: 'rgba(16,185,129,0.3)', border: '1px solid rgba(16,185,129,0.3)' }} />
                    <span className="text-[10px] font-medium" style={{ color: '#6b6b88' }}>Actual</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#3a3a52' }}>Total Estimated</p>
                    <p className="text-[22px] font-bold font-display" style={{ color: '#9090a8' }}>
                      {formatMinutes(summary.total_estimated_minutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: '#3a3a52' }}>Total Actual</p>
                    <p className="text-[22px] font-bold font-display" style={{ color: '#e8e8f0' }}>
                      {formatMinutes(summary.total_actual_minutes)}
                    </p>
                  </div>
                </div>
                {/* Accuracy bar */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                      Estimation Accuracy
                    </span>
                    <span
                      className="text-[13px] font-bold font-display"
                      style={{ color: accuracyColor(summary.estimation_accuracy) }}
                    >
                      {Math.round(summary.estimation_accuracy * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round(summary.estimation_accuracy * 100))}%`,
                        background: `linear-gradient(90deg, ${accuracyColor(summary.estimation_accuracy)}40, ${accuracyColor(summary.estimation_accuracy)})`,
                        transition: 'width 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Estimation Trend */}
          <div
            className="rounded-xl px-5 py-4 opacity-0 animate-fade-slide-up stagger-5"
            style={{
              background: 'rgba(21,21,32,0.5)',
              border: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp size={14} style={{ color: '#2DD4BF' }} />
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                Estimation Accuracy Trend ({trendDays} days)
              </p>
            </div>
            {(estimationTrend?.trend ?? []).length > 0 ? (
              <EstimationTrendChart trend={estimationTrend?.trend ?? []} />
            ) : (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <LineChart size={28} strokeWidth={1.2} style={{ color: '#3a3a52' }} />
                <p className="text-[12px] font-medium" style={{ color: '#6b6b88' }}>No trend data available</p>
                <p className="text-[10px]" style={{ color: '#3a3a52' }}>Track estimates and actuals to see accuracy trends</p>
              </div>
            )}
            {/* Reference line label */}
            {(estimationTrend?.trend ?? []).length > 0 && (
              <div className="flex items-center gap-2 mt-3">
                <div className="flex-1 h-px" style={{ background: 'rgba(16,185,129,0.15)' }} />
                <span className="text-[9px] font-mono" style={{ color: 'rgba(16,185,129,0.4)' }}>100% accuracy line</span>
                <div className="flex-1 h-px" style={{ background: 'rgba(16,185,129,0.15)' }} />
              </div>
            )}
          </div>

          {/* Bottleneck Analysis */}
          <div
            className="rounded-xl px-5 py-4 opacity-0 animate-fade-slide-up stagger-6"
            style={{
              background: 'rgba(21,21,32,0.5)',
              border: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={14} style={{ color: '#FF6B6B' }} />
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                Bottleneck Analysis
              </p>
            </div>

            {(bottlenecks?.bottlenecks ?? []).length > 0 ? (
              <>
                {/* Table header */}
                <div
                  className="grid gap-3 px-3 py-2 rounded-lg mb-1"
                  style={{
                    gridTemplateColumns: '2fr 1.2fr 0.7fr 0.7fr 1fr 1.5fr',
                    background: 'rgba(255,255,255,0.02)',
                  }}
                >
                  {['Task', 'Category', 'Est', 'Actual', 'Overrun', 'Note'].map((h) => (
                    <span key={h} className="text-[9px] font-bold uppercase tracking-widest" style={{ color: '#3a3a52' }}>
                      {h}
                    </span>
                  ))}
                </div>

                {/* Rows */}
                {(bottlenecks?.bottlenecks ?? [])
                  .sort((a, b) => b.overrun_minutes - a.overrun_minutes)
                  .map((item, i) => {
                    const catColors = CATEGORY_COLORS[item.category as Category] || { dot: '#94A3B8', text: '#94A3B8' };
                    const catLabel = CATEGORY_LABELS[item.category as Category] || item.category;
                    return (
                      <div
                        key={item.task_id}
                        className="grid gap-3 px-3 py-2.5 rounded-lg opacity-0 animate-fade-slide-up"
                        style={{
                          gridTemplateColumns: '2fr 1.2fr 0.7fr 0.7fr 1fr 1.5fr',
                          background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                          animationDelay: `${0.2 + i * 0.03}s`,
                        }}
                      >
                        <span className="text-[12px] font-medium truncate" style={{ color: '#e8e8f0' }}>
                          {item.task_title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <div
                            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                            style={{ background: catColors.dot }}
                          />
                          <span className="text-[11px] truncate" style={{ color: catColors.text }}>
                            {catLabel}
                          </span>
                        </div>
                        <span className="text-[12px] font-mono" style={{ color: '#6b6b88' }}>
                          {formatMinutes(item.estimated_minutes)}
                        </span>
                        <span className="text-[12px] font-mono" style={{ color: '#e8e8f0' }}>
                          {formatMinutes(item.actual_minutes)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[12px] font-mono font-bold" style={{ color: '#FF6B6B' }}>
                            +{formatMinutes(item.overrun_minutes)}
                          </span>
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                            style={{
                              background: 'rgba(255,107,107,0.1)',
                              color: '#FF6B6B',
                            }}
                          >
                            {Math.round(item.overrun_percentage * 100)}%
                          </span>
                        </div>
                        <span className="text-[11px] truncate" style={{ color: item.bottleneck_note ? '#9090a8' : '#3a3a52' }}>
                          {item.bottleneck_note || '-'}
                        </span>
                      </div>
                    );
                  })}

                {/* Summary row */}
                <div
                  className="flex items-center justify-between mt-3 pt-3"
                  style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Ban size={12} style={{ color: '#FF6B6B' }} />
                      <span className="text-[11px] font-medium" style={{ color: '#6b6b88' }}>
                        Total overrun:
                      </span>
                      <span className="text-[13px] font-bold font-display" style={{ color: '#FF6B6B' }}>
                        {formatMinutes(bottlenecks?.total_overrun_minutes ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium" style={{ color: '#6b6b88' }}>
                        Worst category:
                      </span>
                      {(() => {
                        const worstCat = bottlenecks?.most_overrun_category;
                        const worstColors = worstCat ? CATEGORY_COLORS[worstCat as Category] : null;
                        const worstLabel = worstCat ? (CATEGORY_LABELS[worstCat as Category] || worstCat) : '-';
                        return (
                          <span className="flex items-center gap-1.5">
                            {worstColors && (
                              <div className="w-1.5 h-1.5 rounded-full" style={{ background: worstColors.dot }} />
                            )}
                            <span className="text-[12px] font-bold" style={{ color: worstColors?.text || '#6b6b88' }}>
                              {worstLabel}
                            </span>
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 gap-2">
                <ShieldCheck size={28} strokeWidth={1.2} style={{ color: '#3a3a52' }} />
                <p className="text-[12px] font-medium" style={{ color: '#6b6b88' }}>No bottlenecks detected</p>
                <p className="text-[10px]" style={{ color: '#3a3a52' }}>Great work! No tasks with significant time overruns</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
