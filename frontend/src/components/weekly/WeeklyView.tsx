import { ChevronLeft, ChevronRight, CalendarDays, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { WeeklyDayData, Task } from '../../types/task.ts';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../types/task.ts';

interface WeeklyViewProps {
  startDate: string;
  days: WeeklyDayData[];
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onThisWeek: () => void;
  onTaskClick?: (task: Task) => void;
}

function formatMinutes(minutes: number): string {
  if (minutes === 0) return '-';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h${m}m` : `${h}h`;
}

function getWorkloadColor(totalMinutes: number): { bg: string; border: string } {
  if (totalMinutes === 0) return { bg: 'rgba(255,255,255,0.02)', border: 'rgba(255,255,255,0.04)' };
  if (totalMinutes <= 120) return { bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.15)' };
  if (totalMinutes <= 300) return { bg: 'rgba(250,204,21,0.06)', border: 'rgba(250,204,21,0.15)' };
  return { bg: 'rgba(255,107,107,0.06)', border: 'rgba(255,107,107,0.15)' };
}

function formatWeekRange(startDate: string, days: WeeklyDayData[]): string {
  const start = new Date(startDate + 'T00:00:00');
  const endDate = days.length > 0 ? new Date(days[days.length - 1].date + 'T00:00:00') : start;
  const startMonth = start.getMonth() + 1;
  const startDay = start.getDate();
  const endMonth = endDate.getMonth() + 1;
  const endDay = endDate.getDate();
  if (startMonth === endMonth) {
    return `${start.getFullYear()}/${startMonth}/${startDay} - ${endDay}`;
  }
  return `${startMonth}/${startDay} - ${endMonth}/${endDay}`;
}

function CompactTaskCard({ task, onClick }: { task: Task; onClick?: (task: Task) => void }) {
  const catColor = CATEGORY_COLORS[task.category];

  return (
    <div
      className="rounded-md px-2 py-1.5 mb-1.5 cursor-pointer transition-all duration-200 group/card"
      style={{
        background: 'rgba(21, 21, 32, 0.5)',
        border: '1px solid rgba(255,255,255,0.04)',
        borderLeft: `2px solid ${catColor.dot}`,
      }}
      onClick={() => onClick?.(task)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(26, 26, 40, 0.7)';
        e.currentTarget.style.boxShadow = `0 2px 12px rgba(0,0,0,0.2), 0 0 12px ${catColor.glow}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(21, 21, 32, 0.5)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div
        className="text-[10px] font-medium leading-tight line-clamp-2"
        style={{ color: task.status === 'done' ? '#3a3a52' : '#c0c0d0' }}
      >
        {task.title}
      </div>
      <div className="flex items-center gap-1.5 mt-1">
        <span
          className="inline-flex items-center gap-0.5 text-[8px] font-bold uppercase tracking-wide"
          style={{ color: catColor.text }}
        >
          <span
            className="w-1 h-1 rounded-full"
            style={{ background: catColor.dot }}
          />
          {CATEGORY_LABELS[task.category]}
        </span>
        {task.estimated_minutes != null && (
          <span className="text-[8px] font-medium" style={{ color: '#3a3a52' }}>
            {formatMinutes(task.estimated_minutes)}
          </span>
        )}
      </div>
    </div>
  );
}

export function WeeklyView({ startDate, days, onPrevWeek, onNextWeek, onThisWeek, onTaskClick }: WeeklyViewProps) {
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const isThisWeek = days.some((d) => d.date === todayStr);

  const handleDayClick = (date: string) => {
    navigate(`/daily?date=${date}`);
  };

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
            onClick={onPrevWeek}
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
            {formatWeekRange(startDate, days)}
          </h2>

          <button
            onClick={onNextWeek}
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

          {!isThisWeek && (
            <button
              onClick={onThisWeek}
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
              This Week
            </button>
          )}
        </div>
      </div>

      {/* Week grid */}
      <div
        className="flex-1 overflow-y-auto rounded-xl opacity-0 animate-fade-slide-up stagger-2"
        style={{
          background: 'rgba(21, 21, 32, 0.3)',
          border: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        <div className="grid grid-cols-7 h-full" style={{ minHeight: '500px' }}>
          {days.map((day, i) => {
            const isToday = day.date === todayStr;
            const workload = getWorkloadColor(day.total_estimated_minutes);

            return (
              <div
                key={day.date}
                className="flex flex-col opacity-0 animate-fade-slide-up"
                style={{
                  animationDelay: `${(i + 2) * 0.03}s`,
                  borderRight: i < 6 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                  background: isToday ? 'rgba(246,173,85,0.03)' : 'transparent',
                  boxShadow: isToday ? 'inset 0 0 40px rgba(246,173,85,0.04)' : 'none',
                }}
              >
                {/* Day header */}
                <div
                  className="px-3 py-2.5 cursor-pointer transition-all duration-150"
                  style={{
                    background: workload.bg,
                    borderBottom: `1px solid ${isToday ? 'rgba(246,173,85,0.2)' : workload.border}`,
                  }}
                  onClick={() => handleDayClick(day.date)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = workload.bg;
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[13px] font-bold font-display"
                        style={{
                          color: isToday ? '#F6AD55' : '#e8e8f0',
                          textShadow: isToday ? '0 0 12px rgba(246,173,85,0.4)' : 'none',
                        }}
                      >
                        {new Date(day.date + 'T00:00:00').getDate()}
                      </span>
                      <span
                        className="text-[10px] font-medium"
                        style={{ color: isToday ? '#F6AD55' : '#6b6b88' }}
                      >
                        {day.day_of_week}
                      </span>
                    </div>

                    {isToday && (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: '#F6AD55',
                          boxShadow: '0 0 8px rgba(246,173,85,0.6)',
                        }}
                      />
                    )}
                  </div>

                  {/* Stats */}
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: day.completed_count === day.total_count && day.total_count > 0 ? '#10B981' : '#6b6b88' }}
                    >
                      {day.completed_count}/{day.total_count}
                    </span>
                    <span className="flex items-center gap-0.5 text-[9px] font-medium" style={{ color: '#3a3a52' }}>
                      <Clock size={8} />
                      {formatMinutes(day.total_estimated_minutes)}
                    </span>
                  </div>
                </div>

                {/* Task cards */}
                <div className="flex-1 p-1.5 overflow-y-auto">
                  {day.tasks.map((task) => (
                    <CompactTaskCard key={task.id} task={task} onClick={onTaskClick} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
