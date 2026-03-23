import { useState, useCallback } from 'react';
import type {
  AnalyticsSummary,
  CategoryBreakdownResponse,
  EstimationTrendResponse,
  BottlenecksResponse,
} from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type AnalyticsPeriod = 'day' | 'week' | 'month';

export function useAnalytics() {
  const [period, setPeriod] = useState<AnalyticsPeriod>('week');
  const [date, setDate] = useState(() => formatDate(new Date()));
  const [trendDays, setTrendDays] = useState(14);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [categoryBreakdown, setCategoryBreakdown] = useState<CategoryBreakdownResponse | null>(null);
  const [estimationTrend, setEstimationTrend] = useState<EstimationTrendResponse | null>(null);
  const [bottlenecks, setBottlenecks] = useState<BottlenecksResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async (p: AnalyticsPeriod, d: string, days: number = 14) => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, categoryData, trendData, bottleneckData] = await Promise.all([
        taskApi.getAnalyticsSummary(p, d),
        taskApi.getCategoryBreakdown(p, d),
        taskApi.getEstimationTrend(days),
        taskApi.getBottlenecks(p, d),
      ]);
      setSummary(summaryData);
      setCategoryBreakdown(categoryData);
      setEstimationTrend(trendData);
      setBottlenecks(bottleneckData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics');
    } finally {
      setLoading(false);
    }
  }, []);

  const changePeriod = useCallback((newPeriod: AnalyticsPeriod) => {
    setPeriod(newPeriod);
    fetchAll(newPeriod, date, trendDays);
  }, [date, trendDays, fetchAll]);

  const changeDate = useCallback((newDate: string) => {
    setDate(newDate);
    fetchAll(period, newDate, trendDays);
  }, [period, trendDays, fetchAll]);

  const prevDate = useCallback(() => {
    const d = new Date(date + 'T00:00:00');
    if (period === 'day') d.setDate(d.getDate() - 1);
    else if (period === 'week') d.setDate(d.getDate() - 7);
    else d.setMonth(d.getMonth() - 1);
    const newDate = formatDate(d);
    setDate(newDate);
    fetchAll(period, newDate, trendDays);
  }, [date, period, trendDays, fetchAll]);

  const nextDate = useCallback(() => {
    const d = new Date(date + 'T00:00:00');
    if (period === 'day') d.setDate(d.getDate() + 1);
    else if (period === 'week') d.setDate(d.getDate() + 7);
    else d.setMonth(d.getMonth() + 1);
    const newDate = formatDate(d);
    setDate(newDate);
    fetchAll(period, newDate, trendDays);
  }, [date, period, trendDays, fetchAll]);

  return {
    period,
    date,
    trendDays,
    summary,
    categoryBreakdown,
    estimationTrend,
    bottlenecks,
    loading,
    error,
    fetchAll,
    changePeriod,
    changeDate,
    setTrendDays,
    prevDate,
    nextDate,
  };
}
