import axios from 'axios';
import type {
  Task,
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateStatusRequest,
  UpdateTimeRequest,
  TaskListResponse,
  TaskResponse,
  PriorityRecalcResponse,
  TaskListParams,
  DailyViewResponse,
  AutoScheduleRequest,
  AutoScheduleResponse,
  ScheduleTaskRequest,
  CalendarStatusResponse,
  CalendarEventsResponse,
  WeeklyViewResponse,
  MonthlyViewResponse,
  AnalyticsSummary,
  CategoryBreakdownResponse,
  EstimationTrendResponse,
  BottlenecksResponse,
  WorkSettings,
} from '../types/task.ts';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8081/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function getTasks(params?: TaskListParams): Promise<TaskListResponse> {
  const { data } = await api.get<TaskListResponse>('/tasks', { params });
  return data;
}

export async function getTask(id: number): Promise<Task> {
  const { data } = await api.get<TaskResponse>(`/tasks/${id}`);
  return data.task;
}

export async function createTask(req: CreateTaskRequest): Promise<Task> {
  const { data } = await api.post<TaskResponse>('/tasks', req);
  return data.task;
}

export async function updateTask(id: number, req: UpdateTaskRequest): Promise<Task> {
  const { data } = await api.put<TaskResponse>(`/tasks/${id}`, req);
  return data.task;
}

export async function deleteTask(id: number): Promise<void> {
  await api.delete(`/tasks/${id}`);
}

export async function updateStatus(id: number, req: UpdateStatusRequest): Promise<Task> {
  const { data } = await api.patch<TaskResponse>(`/tasks/${id}/status`, req);
  return data.task;
}

export async function updateTime(id: number, req: UpdateTimeRequest): Promise<Task> {
  const { data } = await api.patch<TaskResponse>(`/tasks/${id}/time`, req);
  return data.task;
}

export async function recalculatePriority(): Promise<PriorityRecalcResponse> {
  const { data } = await api.post<PriorityRecalcResponse>('/tasks/calculate-priority');
  return data;
}

// === Phase 2: Daily View APIs ===

export async function getDailyView(date: string): Promise<DailyViewResponse> {
  const { data } = await api.get<DailyViewResponse>('/tasks/daily', { params: { date } });
  return data;
}

export async function autoSchedule(req: AutoScheduleRequest): Promise<AutoScheduleResponse> {
  const { data } = await api.post<AutoScheduleResponse>('/tasks/auto-schedule', req);
  return data;
}

export async function scheduleTask(id: number, req: ScheduleTaskRequest): Promise<Task> {
  const { data } = await api.patch<TaskResponse>(`/tasks/${id}/schedule`, req);
  return data.task;
}

// === Settings APIs ===

export async function getWorkSettings(): Promise<WorkSettings> {
  const { data } = await api.get<WorkSettings>('/settings/work-hours');
  return data;
}

export async function updateWorkSettings(settings: WorkSettings): Promise<WorkSettings> {
  const { data } = await api.put<WorkSettings>('/settings/work-hours', settings);
  return data;
}

// === Phase 3: Calendar APIs ===

export async function getCalendarStatus(): Promise<CalendarStatusResponse> {
  const { data } = await api.get<CalendarStatusResponse>('/calendar/status');
  return data;
}

export async function connectCalendar(icalUrl: string): Promise<CalendarStatusResponse> {
  const { data } = await api.post<CalendarStatusResponse>('/calendar/connect', { ical_url: icalUrl });
  return data;
}

export async function getCalendarEvents(date: string): Promise<CalendarEventsResponse> {
  const { data } = await api.get<CalendarEventsResponse>('/calendar/events', { params: { date } });
  return data;
}

export async function refreshCalendarEvents(date: string): Promise<CalendarEventsResponse> {
  const { data } = await api.post<CalendarEventsResponse>('/calendar/refresh', null, { params: { date } });
  return data;
}

export async function disconnectCalendar(): Promise<void> {
  await api.delete('/calendar/disconnect');
}

// === Phase 4: Views APIs ===

export async function getWeeklyView(startDate: string): Promise<WeeklyViewResponse> {
  const { data } = await api.get<WeeklyViewResponse>('/tasks/weekly', { params: { start_date: startDate } });
  return data;
}

export async function getMonthlyView(year: number, month: number): Promise<MonthlyViewResponse> {
  const { data } = await api.get<MonthlyViewResponse>('/tasks/monthly', { params: { year, month } });
  return data;
}

// === Phase 5: Analytics APIs ===

export async function getAnalyticsSummary(period: string, date: string): Promise<AnalyticsSummary> {
  const { data } = await api.get<AnalyticsSummary>('/analytics/summary', { params: { period, date } });
  return data;
}

export async function getCategoryBreakdown(period: string, date: string): Promise<CategoryBreakdownResponse> {
  const { data } = await api.get<CategoryBreakdownResponse>('/analytics/category-breakdown', { params: { period, date } });
  return data;
}

export async function getEstimationTrend(days: number): Promise<EstimationTrendResponse> {
  const { data } = await api.get<EstimationTrendResponse>('/analytics/estimation-trend', { params: { days } });
  return data;
}

export async function getBottlenecks(period: string, date: string): Promise<BottlenecksResponse> {
  const { data } = await api.get<BottlenecksResponse>('/analytics/bottlenecks', { params: { period, date } });
  return data;
}
