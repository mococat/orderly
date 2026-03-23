import { useState, useCallback } from 'react';
import type { MonthlyDayData } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

export function useMonthly() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [days, setDays] = useState<MonthlyDayData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMonth = useCallback(async (y: number, m: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await taskApi.getMonthlyView(y, m);
      setDays(response.days ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'マンスリービューの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  const prevMonth = useCallback(() => {
    let newMonth = month - 1;
    let newYear = year;
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    }
    setYear(newYear);
    setMonth(newMonth);
    fetchMonth(newYear, newMonth);
  }, [fetchMonth, year, month]);

  const nextMonth = useCallback(() => {
    let newMonth = month + 1;
    let newYear = year;
    if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    setYear(newYear);
    setMonth(newMonth);
    fetchMonth(newYear, newMonth);
  }, [fetchMonth, year, month]);

  const goThisMonth = useCallback(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    setYear(y);
    setMonth(m);
    fetchMonth(y, m);
  }, [fetchMonth]);

  return {
    year,
    month,
    days,
    loading,
    error,
    fetchMonth,
    prevMonth,
    nextMonth,
    goThisMonth,
  };
}
