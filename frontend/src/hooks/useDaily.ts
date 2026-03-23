import { useState, useCallback } from 'react';
import type { Task, BlockedTime, ScheduleTaskRequest } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';
import { useCalendar } from './useCalendar.ts';
import { formatDate } from '../utils/dateUtils.ts';

export function useDaily() {
  const [date, setDate] = useState(formatDate(new Date()));
  const [selfLane, setSelfLane] = useState<Task[]>([]);
  const [parallelLane, setParallelLane] = useState<Task[]>([]);
  const [unscheduled, setUnscheduled] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calendar = useCalendar();

  const fetchDaily = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await taskApi.getDailyView(targetDate);
      setSelfLane(response.self_lane ?? []);
      setParallelLane(response.parallel_lane ?? []);
      setUnscheduled(response.unscheduled ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'デイリービューの取得に失敗しました');
    } finally {
      setLoading(false);
    }
    // Also fetch calendar events for this date
    calendar.fetchEvents(targetDate);
  }, [calendar]);

  const scheduleTask = useCallback(async (id: number, req: ScheduleTaskRequest) => {
    await taskApi.scheduleTask(id, req);
    await fetchDaily(date);
  }, [fetchDaily, date]);

  const autoSchedule = useCallback(async (blockedTimes?: BlockedTime[], workStart?: string, workEnd?: string) => {
    setLoading(true);
    setError(null);
    try {
      await taskApi.autoSchedule({
        date,
        work_start: workStart || '',
        work_end: workEnd || '',
        blocked_times: blockedTimes,
      });
      await fetchDaily(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : '自動スケジュールに失敗しました');
    } finally {
      setLoading(false);
    }
  }, [fetchDaily, date]);

  const completeTask = useCallback(async (taskId: number, actualMinutes: number, bottleneckNote?: string) => {
    await taskApi.updateStatus(taskId, { status: 'done' });
    await taskApi.updateTime(taskId, {
      actual_minutes: actualMinutes,
      bottleneck_note: bottleneckNote ?? null,
    });
    await fetchDaily(date);
  }, [fetchDaily, date]);

  const interruptTask = useCallback(async (taskId: number, actualMinutes: number, bottleneckNote?: string) => {
    // Find the task to calculate remaining time
    const allTasks = [...selfLane, ...parallelLane, ...unscheduled];
    const task = allTasks.find(t => t.id === taskId);
    const estimated = task?.estimated_minutes ?? 0;
    const remaining = Math.max(estimated - actualMinutes, 0);

    // Update: reduce estimated_minutes to remaining, set status=todo, clear time_block, record actual time
    // Send empty string to signal "clear this field" to the backend
    await taskApi.updateTask(taskId, {
      estimated_minutes: remaining > 0 ? remaining : 0,
      status: 'todo',
      time_block_start: '',
      time_block_end: '',
      assigned_date: '',
    } as any);
    await taskApi.updateTime(taskId, {
      actual_minutes: actualMinutes,
      bottleneck_note: bottleneckNote ?? null,
    });
    await fetchDaily(date);
  }, [fetchDaily, date, selfLane, parallelLane, unscheduled]);

  const sendToTomorrow = useCallback(async (taskId: number) => {
    const tomorrow = new Date(date);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = formatDate(tomorrow);
    await taskApi.updateTask(taskId, {
      assigned_date: tomorrowStr,
      time_block_start: '',
      time_block_end: '',
    } as any);
    await fetchDaily(date);
  }, [fetchDaily, date]);

  const goToday = useCallback(() => {
    const today = formatDate(new Date());
    setDate(today);
    fetchDaily(today);
  }, [fetchDaily]);

  const nextDay = useCallback(() => {
    const d = new Date(date);
    d.setDate(d.getDate() + 1);
    const next = formatDate(d);
    setDate(next);
    fetchDaily(next);
  }, [fetchDaily, date]);

  const prevDay = useCallback(() => {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    const prev = formatDate(d);
    setDate(prev);
    fetchDaily(prev);
  }, [fetchDaily, date]);

  return {
    date,
    selfLane,
    parallelLane,
    unscheduled,
    loading,
    error,
    fetchDaily,
    scheduleTask,
    autoSchedule,
    completeTask,
    interruptTask,
    sendToTomorrow,
    goToday,
    nextDay,
    prevDay,
    calendar,
  };
}
