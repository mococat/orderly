import { useEffect, useState } from 'react';
import { Hexagon, ArrowRight, CheckCircle2, Target, TrendingUp, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AnalyticsSummary } from '../types/task.ts';
import { getAnalyticsSummary } from '../api/taskApi.ts';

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

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatToday(): { dateStr: string; display: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateStr = `${y}-${m}-${d}`;
  const dayName = DAY_NAMES[now.getDay()];
  return { dateStr, display: `${y}.${m}.${d} ${dayName}` };
}

export function DashboardPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const { dateStr, display } = formatToday();

  useEffect(() => {
    setLoading(true);
    getAnalyticsSummary('day', dateStr)
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoading(false));
  }, [dateStr]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh]">
      {/* Multi-color ambient glow */}
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] opacity-[0.06] pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 40% 40%, #818CF8, transparent 50%), radial-gradient(circle at 60% 60%, #E879F9, transparent 50%)',
        }}
      />

      <div className="relative opacity-0 animate-fade-slide-up">
        <Hexagon size={56} strokeWidth={1} style={{ color: '#F6AD55' }} />
        <div
          className="absolute inset-0 blur-2xl opacity-30"
          style={{ background: 'linear-gradient(135deg, #F6AD55, #E879F9)' }}
        />
      </div>

      <h2
        className="mt-8 text-[32px] font-bold font-display tracking-[-0.04em] opacity-0 animate-fade-slide-up stagger-2"
        style={{
          background: 'linear-gradient(135deg, #e8e8f0, #818CF8, #E879F9)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        Dashboard
      </h2>

      {/* Today's date */}
      <p
        className="mt-2 text-[14px] font-medium font-display opacity-0 animate-fade-slide-up stagger-3"
        style={{ color: '#6b6b88' }}
      >
        {display}
      </p>

      {/* Summary stats */}
      {!loading && summary && (
        <div className="grid grid-cols-4 gap-3 mt-8 w-full max-w-[600px] opacity-0 animate-fade-slide-up stagger-4">
          <div
            className="rounded-xl px-4 py-3 text-center"
            style={{ background: 'rgba(21,21,32,0.5)', border: '1px solid rgba(255,255,255,0.04)' }}
          >
            <CheckCircle2 size={16} className="mx-auto mb-1.5" style={{ color: '#10B981' }} />
            <p className="text-[20px] font-bold font-display" style={{ color: '#e8e8f0' }}>
              {summary.completed_tasks}/{summary.total_tasks}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#3a3a52' }}>
              Completed
            </p>
          </div>

          <div
            className="rounded-xl px-4 py-3 text-center"
            style={{ background: 'rgba(21,21,32,0.5)', border: '1px solid rgba(255,255,255,0.04)' }}
          >
            <Target size={16} className="mx-auto mb-1.5" style={{ color: accuracyColor(summary.estimation_accuracy) }} />
            <p className="text-[20px] font-bold font-display" style={{ color: accuracyColor(summary.estimation_accuracy) }}>
              {Math.round(summary.estimation_accuracy * 100)}%
            </p>
            <p className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#3a3a52' }}>
              Accuracy
            </p>
          </div>

          <div
            className="rounded-xl px-4 py-3 text-center"
            style={{ background: 'rgba(21,21,32,0.5)', border: '1px solid rgba(255,255,255,0.04)' }}
          >
            <TrendingUp size={16} className="mx-auto mb-1.5" style={{ color: '#818CF8' }} />
            <p className="text-[20px] font-bold font-display" style={{ color: '#e8e8f0' }}>
              {formatMinutes(summary.total_actual_minutes)}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#3a3a52' }}>
              Time Spent
            </p>
          </div>

          <div
            className="rounded-xl px-4 py-3 text-center"
            style={{ background: 'rgba(21,21,32,0.5)', border: '1px solid rgba(255,255,255,0.04)' }}
          >
            <AlertTriangle size={16} className="mx-auto mb-1.5" style={{ color: summary.blocked_tasks > 0 ? '#FF6B6B' : '#3a3a52' }} />
            <p className="text-[20px] font-bold font-display" style={{ color: summary.blocked_tasks > 0 ? '#FF6B6B' : '#e8e8f0' }}>
              {summary.blocked_tasks}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#3a3a52' }}>
              Blocked
            </p>
          </div>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="mt-8 opacity-0 animate-fade-slide-up stagger-4">
          <div className="w-5 h-5 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: '#818CF8', borderTopColor: 'transparent' }} />
        </div>
      )}

      {/* Quick links */}
      <div className="flex items-center gap-3 mt-8 opacity-0 animate-fade-slide-up stagger-5">
        <Link
          to="/daily"
          className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200"
          style={{
            background: 'linear-gradient(135deg, rgba(45,212,191,0.12), rgba(129,140,248,0.12))',
            color: '#2DD4BF',
            border: '1px solid rgba(45,212,191,0.2)',
          }}
        >
          Today's Tasks
          <ArrowRight size={14} />
        </Link>

        <Link
          to="/weekly"
          className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200"
          style={{
            background: 'linear-gradient(135deg, rgba(232,121,249,0.12), rgba(129,140,248,0.12))',
            color: '#E879F9',
            border: '1px solid rgba(232,121,249,0.2)',
          }}
        >
          This Week
          <ArrowRight size={14} />
        </Link>

        <Link
          to="/analytics"
          className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200"
          style={{
            background: 'linear-gradient(135deg, rgba(251,146,60,0.12), rgba(232,121,249,0.12))',
            color: '#FB923C',
            border: '1px solid rgba(251,146,60,0.2)',
          }}
        >
          Analytics
          <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}
