import type { Task } from '../types/task';
import type { CalendarEvent } from '../types/task';

export interface ProgressStats {
  totalTasks: number;
  doneTasks: number;
  totalMin: number;
  completedMin: number;
  percentage: number;
}

export interface EffortStats {
  taskWork: ProgressStats;
  meetingMin: number;
  totalEffortMin: number;
}

/**
 * Calculates daily progress statistics from self-lane and parallel-lane tasks.
 */
export function calcDailyProgress(selfLane: Task[], parallelLane: Task[]): ProgressStats {
  const allTasks = [...selfLane, ...parallelLane];
  const total = allTasks.length;
  const done = allTasks.filter((t) => t.status === 'done').length;
  const estTotal = allTasks.reduce((sum, t) => sum + (t.estimated_minutes ?? 30), 0);
  const estCompleted = allTasks
    .filter((t) => t.status === 'done')
    .reduce((sum, t) => sum + (t.actual_minutes ?? t.estimated_minutes ?? 30), 0);
  const pct = estTotal > 0 ? Math.round((estCompleted / estTotal) * 100) : 0;

  return {
    totalTasks: total,
    doneTasks: done,
    totalMin: estTotal,
    completedMin: estCompleted,
    percentage: pct,
  };
}

/**
 * Parses "HH:mm" or "HH:MM" into minutes from midnight.
 */
function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Calculates total meeting minutes from calendar events (non-all-day).
 */
export function calcMeetingMinutes(events: CalendarEvent[]): number {
  return events
    .filter((e) => !e.all_day)
    .reduce((sum, e) => {
      const start = parseTimeToMinutes(e.start);
      const end = parseTimeToMinutes(e.end);
      return sum + Math.max(end - start, 0);
    }, 0);
}

/**
 * Calculates combined effort stats: task work + meeting time.
 */
export function calcEffortStats(
  selfLane: Task[],
  parallelLane: Task[],
  calendarEvents: CalendarEvent[],
): EffortStats {
  const taskWork = calcDailyProgress(selfLane, parallelLane);
  const meetingMin = calcMeetingMinutes(calendarEvents);

  return {
    taskWork,
    meetingMin,
    totalEffortMin: taskWork.completedMin + meetingMin,
  };
}
