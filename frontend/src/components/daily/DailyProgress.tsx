import { useMemo } from 'react';
import type { Task, CalendarEvent } from '../../types/task.ts';
import { calcEffortStats } from '../../utils/progressUtils.ts';

interface DailyProgressProps {
  selfLane: Task[];
  parallelLane: Task[];
  calendarEvents?: CalendarEvent[];
}

export function DailyProgress({ selfLane, parallelLane, calendarEvents = [] }: DailyProgressProps) {
  const { taskWork, meetingMin, totalEffortMin } = useMemo(
    () => calcEffortStats(selfLane, parallelLane, calendarEvents),
    [selfLane, parallelLane, calendarEvents],
  );

  const { totalTasks, doneTasks, totalMin, completedMin, percentage } = taskWork;

  if (totalTasks === 0 && meetingMin === 0) return null;

  const barColor = percentage >= 100 ? '#10B981' : percentage > 50 ? '#34D399' : '#F6AD55';

  const formatTime = (min: number) => {
    if (min < 60) return `${min}分`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m > 0 ? `${h}h${m}m` : `${h}h`;
  };

  return (
    <div
      className="flex items-center gap-4 rounded-xl px-5 py-2.5 opacity-0 animate-fade-slide-up stagger-1"
      style={{
        background: 'rgba(21, 21, 32, 0.5)',
        border: '1px solid rgba(255,255,255,0.04)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {/* Progress bar */}
      <div className="flex-1 flex items-center gap-3">
        <div
          className="flex-1 h-[4px] rounded-full overflow-hidden"
          style={{ background: 'rgba(255,255,255,0.04)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.min(percentage, 100)}%`,
              background: barColor,
              boxShadow: `0 0 8px ${barColor}40`,
            }}
          />
        </div>
      </div>

      {/* Stats text */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Task work */}
        <span className="text-[11px] font-medium" style={{ color: '#6b6b88' }}>
          {completedMin}分 / {totalMin}分
        </span>
        {percentage > 0 && (
          <span className="text-[11px] font-bold" style={{ color: barColor }}>
            {percentage}%
          </span>
        )}
        <span className="text-[10px]" style={{ color: '#3a3a52' }}>
          {doneTasks}/{totalTasks} tasks
        </span>
        {doneTasks === totalTasks && totalTasks > 0 && (
          <span className="text-[11px]" style={{ color: '#10B981' }}>
            Goal reached!
          </span>
        )}

        {/* Separator + MTG + Total */}
        {meetingMin > 0 && (
          <>
            <span className="text-[10px]" style={{ color: '#2a2a3e' }}>|</span>
            <span className="text-[11px] font-medium" style={{ color: '#FF6B6B' }}>
              MTG {formatTime(meetingMin)}
            </span>
          </>
        )}
        <span className="text-[10px]" style={{ color: '#2a2a3e' }}>|</span>
        <span className="text-[11px] font-bold" style={{ color: '#818CF8' }}>
          計 {formatTime(totalEffortMin)}
        </span>
      </div>
    </div>
  );
}
