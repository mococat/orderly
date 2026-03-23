import { useState, useCallback } from 'react';
import type { WeeklyDayData } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';
import { formatDate, getMonday } from '../utils/dateUtils.ts';

export function useWeekly() {
  const [startDate, setStartDate] = useState(() => formatDate(getMonday(new Date())));
  const [days, setDays] = useState<WeeklyDayData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWeek = useCallback(async (start: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await taskApi.getWeeklyView(start);
      setDays(response.days ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ウィークリービューの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  const prevWeek = useCallback(() => {
    const d = new Date(startDate + 'T00:00:00');
    d.setDate(d.getDate() - 7);
    const prev = formatDate(d);
    setStartDate(prev);
    fetchWeek(prev);
  }, [fetchWeek, startDate]);

  const nextWeek = useCallback(() => {
    const d = new Date(startDate + 'T00:00:00');
    d.setDate(d.getDate() + 7);
    const next = formatDate(d);
    setStartDate(next);
    fetchWeek(next);
  }, [fetchWeek, startDate]);

  const goThisWeek = useCallback(() => {
    const monday = formatDate(getMonday(new Date()));
    setStartDate(monday);
    fetchWeek(monday);
  }, [fetchWeek]);

  return {
    startDate,
    days,
    loading,
    error,
    fetchWeek,
    prevWeek,
    nextWeek,
    goThisWeek,
  };
}
