import { ChevronLeft, ChevronRight, CalendarDays, AlertTriangle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { MonthlyDayData, Category } from '../../types/task.ts';
import { CATEGORY_COLORS, ALL_CATEGORIES } from '../../types/task.ts';

interface MonthlyViewProps {
  year: number;
  month: number;
  days: MonthlyDayData[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onThisMonth: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatMinutes(minutes: number): string {
  if (minutes === 0) return '';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h${m}m` : `${h}h`;
}

function getCalendarGrid(year: number, month: number): (string | null)[][] {
  const firstDay = new Date(year, month - 1, 1);
  // Monday=0 based day of week
  let startDow = firstDay.getDay() - 1;
  if (startDow < 0) startDow = 6; // Sunday -> 6

  const daysInMonth = new Date(year, month, 0).getDate();
  const weeks: (string | null)[][] = [];
  let currentWeek: (string | null)[] = [];

  // Fill leading nulls
  for (let i = 0; i < startDow; i++) {
    currentWeek.push(null);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    currentWeek.push(dateStr);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // Fill trailing nulls
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return weeks;
}

function DayCell({ dateStr, data, isToday }: { dateStr: string; data?: MonthlyDayData; isToday: boolean }) {
  const navigate = useNavigate();
  const dayNum = new Date(dateStr + 'T00:00:00').getDate();
  const isPast = new Date(dateStr + 'T23:59:59').getTime() < new Date().setHours(0, 0, 0, 0);
  const taskCount = data?.task_count ?? 0;
  const completedCount = data?.completed_count ?? 0;
  const progressPercent = taskCount > 0 ? (completedCount / taskCount) * 100 : 0;

  return (
    <div
      className="relative flex flex-col p-2 min-h-[100px] cursor-pointer transition-all duration-200 group/cell"
      style={{
        background: isToday ? 'rgba(246,173,85,0.03)' : 'transparent',
        borderBottom: '1px solid rgba(255,255,255,0.04)',
        borderRight: '1px solid rgba(255,255,255,0.04)',
        opacity: isPast && !isToday ? 0.5 : 1,
      }}
      onClick={() => navigate(`/daily?date=${dateStr}`)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = isToday
          ? 'rgba(246,173,85,0.06)'
          : 'rgba(255,255,255,0.02)';
        e.currentTarget.style.transform = 'scale(1.01)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = isToday
          ? 'rgba(246,173,85,0.03)'
          : 'transparent';
        e.currentTarget.style.transform = 'scale(1)';
      }}
    >
      {/* Today glow border */}
      {isToday && (
        <div
          className="absolute inset-0 rounded-sm pointer-events-none"
          style={{
            border: '1px solid rgba(246,173,85,0.2)',
            boxShadow: 'inset 0 0 20px rgba(246,173,85,0.04), 0 0 15px rgba(246,173,85,0.06)',
          }}
        />
      )}

      {/* Day number + deadline indicator */}
      <div className="flex items-center justify-between mb-1.5">
        <span
          className="text-[12px] font-bold font-display"
          style={{
            color: isToday ? '#F6AD55' : '#c0c0d0',
            textShadow: isToday ? '0 0 12px rgba(246,173,85,0.4)' : 'none',
          }}
        >
          {dayNum}
        </span>
        {data?.has_deadline && (
          <AlertTriangle
            size={10}
            style={{ color: '#FACC15', filter: 'drop-shadow(0 0 4px rgba(250,204,21,0.4))' }}
          />
        )}
      </div>

      {/* Category dots */}
      {data && data.categories.length > 0 && (
        <div className="flex items-center gap-1 mb-1.5 flex-wrap">
          {data.categories.slice(0, 5).map((cat) => {
            const catColor = ALL_CATEGORIES.includes(cat as Category)
              ? CATEGORY_COLORS[cat as Category]
              : { dot: '#6b6b88', glow: 'rgba(107,107,136,0.2)' };
            return (
              <span
                key={cat}
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  background: catColor.dot,
                  boxShadow: `0 0 4px ${catColor.glow}`,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Task count + time */}
      {taskCount > 0 && (
        <div className="flex items-center gap-2 mb-1">
          <span
            className="text-[10px] font-bold"
            style={{ color: completedCount === taskCount ? '#10B981' : '#6b6b88' }}
          >
            {completedCount}/{taskCount}
          </span>
          {data && data.total_estimated_minutes > 0 && (
            <span className="flex items-center gap-0.5 text-[8px] font-medium" style={{ color: '#3a3a52' }}>
              <Clock size={7} />
              {formatMinutes(data.total_estimated_minutes)}
            </span>
          )}
        </div>
      )}

      {/* Progress bar */}
      {taskCount > 0 && (
        <div className="mt-auto">
          <div
            className="h-[2px] rounded-full overflow-hidden"
            style={{ background: 'rgba(255,255,255,0.04)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progressPercent}%`,
                background: progressPercent === 100
                  ? '#10B981'
                  : 'linear-gradient(90deg, #818CF8, #E879F9)',
                boxShadow: progressPercent === 100
                  ? '0 0 6px rgba(16,185,129,0.4)'
                  : '0 0 6px rgba(129,140,248,0.3)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyCell() {
  return (
    <div
      className="min-h-[100px]"
      style={{
        background: 'rgba(10,10,15,0.3)',
        borderBottom: '1px solid rgba(255,255,255,0.02)',
        borderRight: '1px solid rgba(255,255,255,0.02)',
      }}
    />
  );
}

export function MonthlyView({ year, month, days, onPrevMonth, onNextMonth, onThisMonth }: MonthlyViewProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const weeks = getCalendarGrid(year, month);

  const dayDataMap = new Map(days.map((d) => [d.date, d]));

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header */}
      <div
        className="flex items-center justify-between rounded-xl px-5 py-3.5 opacity-0 animate-fade-slide-up"
        style={{
          background: 'rgba(21, 21, 32, 0.5)',
          border: '1px solid rgba(255,255,255,0.04)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onPrevMonth}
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
            <ChevronLeft size={18} />
          </button>

          <h2
            className="text-[16px] font-bold font-display tracking-[-0.02em]"
            style={{ color: '#e8e8f0' }}
          >
            {MONTH_NAMES[month - 1]} {year}
          </h2>

          <button
            onClick={onNextMonth}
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
            <ChevronRight size={18} />
          </button>

          {!isCurrentMonth && (
            <button
              onClick={onThisMonth}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-md transition-all duration-150 ml-1"
              style={{
                background: 'rgba(246,173,85,0.08)',
                color: '#F6AD55',
                border: '1px solid rgba(246,173,85,0.15)',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(246,173,85,0.15)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(246,173,85,0.08)'; }}
            >
              <CalendarDays size={10} />
              Today
            </button>
          )}
        </div>
      </div>

      {/* Calendar */}
      <div
        className="flex-1 rounded-xl overflow-hidden opacity-0 animate-fade-slide-up stagger-2"
        style={{
          background: 'rgba(21, 21, 32, 0.3)',
          border: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        {/* Day of week headers */}
        <div className="grid grid-cols-7" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          {DAY_HEADERS.map((day) => (
            <div
              key={day}
              className="px-3 py-2.5 text-center"
              style={{ borderRight: '1px solid rgba(255,255,255,0.04)' }}
            >
              <span
                className="text-[10px] font-bold uppercase tracking-widest"
                style={{ color: '#3a3a52' }}
              >
                {day}
              </span>
            </div>
          ))}
        </div>

        {/* Weeks */}
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7">
            {week.map((dateStr, di) =>
              dateStr ? (
                <DayCell
                  key={dateStr}
                  dateStr={dateStr}
                  data={dayDataMap.get(dateStr)}
                  isToday={dateStr === todayStr}
                />
              ) : (
                <EmptyCell key={`empty-${wi}-${di}`} />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
