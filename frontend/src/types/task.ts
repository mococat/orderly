// === Enums ===

export type Category =
  | 'implementation_backend'
  | 'implementation_frontend'
  | 'implementation_infra'
  | 'design'
  | 'review'
  | 'issue_management'
  | 'delegate_ask'
  | 'reply'
  | 'routine'
  | 'meeting';

export type Status =
  | 'todo'
  | 'waiting'
  | 'ai_running'
  | 'in_progress'
  | 'in_review'
  | 'done';

export type ConcentrationCost = 'low' | 'medium' | 'high';

export type ExecutionType = 'self' | 'ai' | 'delegate';

export type SubtaskExecution = 'parallel' | 'sequential';

// === Models ===

export interface Task {
  id: number;
  title: string;
  description: string | null;
  category: Category;
  status: Status;
  priority_score: number;
  parent_id: number | null;
  deadline: string | null;
  estimated_minutes: number | null;
  actual_minutes: number | null;
  is_blocking_others: boolean;
  dependency_task_id: number | null;
  concentration_cost: ConcentrationCost;
  execution_type: ExecutionType;
  schedule_after: string | null;
  assigned_date: string | null;
  time_block_start: string | null;
  time_block_end: string | null;
  bottleneck_note: string | null;
  subtask_execution: SubtaskExecution;
  sort_order: number;
  children?: Task[];
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

// === Request Types ===

export interface CreateTaskRequest {
  title: string;
  description?: string;
  category: Category;
  status?: Status;
  parent_id?: number | null;
  deadline?: string | null;
  estimated_minutes?: number | null;
  is_blocking_others?: boolean;
  dependency_task_id?: number | null;
  concentration_cost?: ConcentrationCost;
  execution_type?: ExecutionType;
  schedule_after?: string | null;
  assigned_date?: string | null;
  time_block_start?: string | null;
  time_block_end?: string | null;
  subtask_execution?: SubtaskExecution;
  sort_order?: number;
}

export type UpdateTaskRequest = Partial<CreateTaskRequest>;

export interface UpdateStatusRequest {
  status: Status;
}

export interface UpdateTimeRequest {
  actual_minutes: number;
  bottleneck_note?: string | null;
}

// === Response Types ===

export interface TaskListResponse {
  tasks: Task[];
  total: number;
}

export interface TaskResponse {
  task: Task;
}

export interface PriorityRecalcResponse {
  updated_count: number;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

// === Query Parameters ===

export interface TaskListParams {
  category?: string;
  status?: string;
  execution_type?: ExecutionType;
  assigned_date?: string;
  parent_id?: number;
  root_only?: boolean;
  sort?: 'priority_score' | 'deadline' | 'created_at' | 'status';
  order?: 'asc' | 'desc';
}

// === Display Labels ===

export const CATEGORY_LABELS: Record<Category, string> = {
  implementation_backend: 'Backend',
  implementation_frontend: 'Frontend',
  implementation_infra: 'Infra',
  design: 'Design',
  review: 'Review',
  issue_management: 'Issue',
  delegate_ask: '依頼',
  reply: '返信',
  routine: '定期',
  meeting: 'MTG',
};

export const STATUS_LABELS: Record<Status, string> = {
  todo: 'Next',
  waiting: 'Standby',
  ai_running: 'AI Running',
  in_progress: 'On It',
  in_review: 'Review',
  done: 'Done',
};

export const CONCENTRATION_LABELS: Record<ConcentrationCost, string> = {
  low: 'Light',
  medium: 'Medium',
  high: 'Deep',
};

export const EXECUTION_TYPE_LABELS: Record<ExecutionType, string> = {
  self: 'Self',
  ai: 'AI',
  delegate: 'Delegate',
};

// === Color Maps (CSS variable based) ===

export const CATEGORY_COLORS: Record<Category, { bg: string; text: string; dot: string; glow: string }> = {
  implementation_backend: { bg: 'rgba(129,140,248,0.12)', text: '#818CF8', dot: '#818CF8', glow: 'rgba(129,140,248,0.25)' },
  implementation_frontend: { bg: 'rgba(45,212,191,0.12)', text: '#2DD4BF', dot: '#2DD4BF', glow: 'rgba(45,212,191,0.25)' },
  implementation_infra: { bg: 'rgba(251,146,60,0.12)', text: '#FB923C', dot: '#FB923C', glow: 'rgba(251,146,60,0.25)' },
  design: { bg: 'rgba(168,85,247,0.12)', text: '#A855F7', dot: '#A855F7', glow: 'rgba(168,85,247,0.25)' },
  review: { bg: 'rgba(232,121,249,0.12)', text: '#E879F9', dot: '#E879F9', glow: 'rgba(232,121,249,0.25)' },
  issue_management: { bg: 'rgba(244,114,182,0.12)', text: '#F472B6', dot: '#F472B6', glow: 'rgba(244,114,182,0.25)' },
  delegate_ask: { bg: 'rgba(56,189,248,0.12)', text: '#38BDF8', dot: '#38BDF8', glow: 'rgba(56,189,248,0.25)' },
  reply: { bg: 'rgba(250,204,21,0.12)', text: '#FACC15', dot: '#FACC15', glow: 'rgba(250,204,21,0.25)' },
  routine: { bg: 'rgba(148,163,184,0.10)', text: '#94A3B8', dot: '#94A3B8', glow: 'rgba(148,163,184,0.20)' },
  meeting: { bg: 'rgba(255,107,107,0.12)', text: '#FF6B6B', dot: '#FF6B6B', glow: 'rgba(255,107,107,0.25)' },
};

export const STATUS_COLORS: Record<Status, { bg: string; text: string; dot: string; glow: string }> = {
  todo: { bg: 'rgba(100,116,139,0.12)', text: '#94A3B8', dot: '#64748B', glow: 'rgba(100,116,139,0.2)' },
  waiting: { bg: 'rgba(250,204,21,0.12)', text: '#FACC15', dot: '#FACC15', glow: 'rgba(250,204,21,0.3)' },
  ai_running: { bg: 'rgba(217,70,239,0.12)', text: '#D946EF', dot: '#D946EF', glow: 'rgba(217,70,239,0.3)' },
  in_progress: { bg: 'rgba(59,130,246,0.12)', text: '#3B82F6', dot: '#3B82F6', glow: 'rgba(59,130,246,0.3)' },
  in_review: { bg: 'rgba(245,158,11,0.12)', text: '#F59E0B', dot: '#F59E0B', glow: 'rgba(245,158,11,0.3)' },
  done: { bg: 'rgba(16,185,129,0.12)', text: '#10B981', dot: '#10B981', glow: 'rgba(16,185,129,0.3)' },
};

export const ALL_CATEGORIES: Category[] = [
  'implementation_backend',
  'implementation_frontend',
  'implementation_infra',
  'design',
  'review',
  'issue_management',
  'delegate_ask',
  'reply',
  'routine',
  'meeting',
];

export const ALL_STATUSES: Status[] = [
  'todo',
  'waiting',
  'ai_running',
  'in_progress',
  'in_review',
  'done',
];

export const ALL_EXECUTION_TYPES: ExecutionType[] = ['self', 'ai', 'delegate'];

// === Work Settings ===

export interface WorkSettings {
  work_start: string;
  work_end: string;
}

// === Phase 2: Daily View Types ===

export interface DailyViewResponse {
  date: string;
  self_lane: Task[];
  parallel_lane: Task[];
  unscheduled: Task[];
}

export interface BlockedTime {
  start: string; // HH:mm
  end: string;   // HH:mm
  label: string;
}

export interface AutoScheduleRequest {
  date: string;
  work_start?: string;
  work_end?: string;
  blocked_times?: BlockedTime[];
  reschedule_from?: string; // "HH:MM"
}

export interface AutoScheduleResponse {
  scheduled: { task_id: number; assigned_date: string; time_block_start: string; time_block_end: string; lane: string }[];
  unscheduled: number[];
}

export interface ScheduleTaskRequest {
  assigned_date: string;
  time_block_start: string;
  time_block_end: string;
}

// === Phase 3: Calendar Types ===

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;  // HH:mm
  end: string;    // HH:mm
  all_day: boolean;
  location?: string;
}

export interface CalendarEventsResponse {
  events: CalendarEvent[];
  authenticated: boolean;
}

export interface CalendarStatusResponse {
  connected: boolean;
  ical_url: string;
}

// === Phase 4: Views Types ===

export interface WeeklyDayData {
  date: string;
  day_of_week: string;
  tasks: Task[];
  total_estimated_minutes: number;
  total_actual_minutes: number;
  completed_count: number;
  total_count: number;
}

export interface WeeklyViewResponse {
  start_date: string;
  end_date: string;
  days: WeeklyDayData[];
}

export interface MonthlyDayData {
  date: string;
  task_count: number;
  completed_count: number;
  has_deadline: boolean;
  categories: string[];
  total_estimated_minutes: number;
}

export interface MonthlyViewResponse {
  year: number;
  month: number;
  days: MonthlyDayData[];
}

// === Phase 5: Analytics Types ===

export interface AnalyticsSummary {
  period: string;
  start_date: string;
  end_date: string;
  total_tasks: number;
  completed_tasks: number;
  completion_rate: number;
  total_estimated_minutes: number;
  total_actual_minutes: number;
  estimation_accuracy: number;
  avg_tasks_per_day: number;
  blocked_tasks: number;
}

export interface CategoryBreakdownItem {
  category: string;
  task_count: number;
  completed_count: number;
  estimated_minutes: number;
  actual_minutes: number;
  percentage: number;
}

export interface CategoryBreakdownResponse {
  period: string;
  categories: CategoryBreakdownItem[];
}

export interface EstimationTrendItem {
  date: string;
  estimated_minutes: number;
  actual_minutes: number;
  accuracy: number;
  task_count: number;
}

export interface EstimationTrendResponse {
  days: number;
  trend: EstimationTrendItem[];
}

export interface BottleneckItem {
  task_id: number;
  task_title: string;
  category: string;
  estimated_minutes: number;
  actual_minutes: number;
  overrun_minutes: number;
  overrun_percentage: number;
  bottleneck_note: string | null;
}

export interface BottlenecksResponse {
  period: string;
  bottlenecks: BottleneckItem[];
  total_overrun_minutes: number;
  most_overrun_category: string;
}
