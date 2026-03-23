import { User, Bot, ArrowUpRight, Clock, AlertTriangle, ChevronRight, Trash2 } from 'lucide-react';
import type { Task, Status } from '../../types/task.ts';
import {
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  CONCENTRATION_LABELS,
  EXECUTION_TYPE_LABELS,
  ALL_STATUSES,
  STATUS_LABELS,
} from '../../types/task.ts';
import { StatusBadge } from './StatusBadge.tsx';

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onStatusChange: (taskId: number, status: Status) => void;
  onDelete?: (taskId: number) => void;
  indent?: boolean;
  depth?: number;
  index?: number;
}

function ExecutionIcon({ type }: { type: Task['execution_type'] }) {
  const colors: Record<string, string> = {
    self: '#818CF8',
    ai: '#D946EF',
    delegate: '#38BDF8',
  };
  switch (type) {
    case 'self':
      return <User size={12} style={{ color: colors.self }} />;
    case 'ai':
      return <Bot size={12} style={{ color: colors.ai }} />;
    case 'delegate':
      return <ArrowUpRight size={12} style={{ color: colors.delegate }} />;
  }
}

function isDeadlineUrgent(deadline: string | null): boolean {
  if (!deadline) return false;
  const diff = new Date(deadline).getTime() - Date.now();
  return diff > 0 && diff < 24 * 60 * 60 * 1000;
}

function isDeadlinePast(deadline: string | null): boolean {
  if (!deadline) return false;
  return new Date(deadline).getTime() < Date.now();
}

function formatDeadline(deadline: string): string {
  const d = new Date(deadline);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
}

export function TaskCard({ task, onEdit, onStatusChange, onDelete, indent = false, depth = 1, index = 0 }: TaskCardProps) {
  const urgent = isDeadlineUrgent(task.deadline);
  const overdue = isDeadlinePast(task.deadline);
  const childCount = task.children?.length ?? 0;
  const catColor = CATEGORY_COLORS[task.category];
  const priorityPercent = Math.min(task.priority_score * 100, 100);

  return (
    <div
      className="group relative rounded-xl cursor-pointer transition-all duration-300 opacity-0 animate-fade-slide-up animate-card-enter"
      style={{
        animationDelay: `${index * 0.04}s`,
        background: 'rgba(21, 21, 32, 0.5)',
        border: '1px solid rgba(255,255,255,0.04)',
        backdropFilter: 'blur(8px)',
        marginLeft: indent ? `${Math.min(depth, 3) * 2.5}rem` : undefined,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(26, 26, 40, 0.7)';
        e.currentTarget.style.borderColor = catColor.dot + '30';
        e.currentTarget.style.transform = 'translateY(-1px)';
        e.currentTarget.style.boxShadow = `0 8px 32px rgba(0,0,0,0.3), 0 0 40px ${catColor.glow}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(21, 21, 32, 0.5)';
        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.04)';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}
      onClick={() => onEdit(task)}
    >
      {/* Priority gradient bar - left edge with category color */}
      <div
        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full transition-all duration-300"
        style={{
          background: `linear-gradient(180deg, ${catColor.dot}, ${catColor.dot}40)`,
          opacity: 0.4 + (priorityPercent / 100) * 0.6,
          boxShadow: `0 0 8px ${catColor.glow}`,
        }}
      />

      <div className="p-4 pl-5">
        {/* Top row: title + status */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3
            className="text-[13px] font-semibold leading-snug flex-1 min-w-0 font-display tracking-[-0.01em]"
            style={{ color: '#e8e8f0' }}
          >
            {task.title}
          </h3>
          <StatusBadge status={task.status} size="sm" />
        </div>

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {/* Category badge - vivid */}
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-wide uppercase"
            style={{
              background: catColor.bg,
              color: catColor.text,
              boxShadow: `inset 0 0 12px ${catColor.bg}`,
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: catColor.dot, boxShadow: `0 0 6px ${catColor.glow}` }}
            />
            {CATEGORY_LABELS[task.category]}
          </span>

          {/* Execution type - with color */}
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium"
            style={{
              background: task.execution_type === 'ai'
                ? 'rgba(217,70,239,0.08)'
                : task.execution_type === 'delegate'
                  ? 'rgba(56,189,248,0.08)'
                  : 'rgba(129,140,248,0.08)',
              color: task.execution_type === 'ai'
                ? '#D946EF'
                : task.execution_type === 'delegate'
                  ? '#38BDF8'
                  : '#818CF8',
            }}
          >
            <ExecutionIcon type={task.execution_type} />
            {EXECUTION_TYPE_LABELS[task.execution_type]}
          </span>

          {/* Concentration - color coded */}
          <span
            className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium"
            style={{
              background: task.concentration_cost === 'high'
                ? 'rgba(255,107,107,0.08)'
                : task.concentration_cost === 'medium'
                  ? 'rgba(250,204,21,0.08)'
                  : 'rgba(45,212,191,0.08)',
              color: task.concentration_cost === 'high'
                ? '#FF6B6B'
                : task.concentration_cost === 'medium'
                  ? '#FACC15'
                  : '#2DD4BF',
            }}
          >
            {CONCENTRATION_LABELS[task.concentration_cost]}
          </span>

          {/* Estimated time */}
          {task.estimated_minutes != null && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium"
              style={{ background: 'rgba(255,255,255,0.04)', color: '#6b6b88' }}
            >
              <Clock size={10} />
              {task.estimated_minutes}m
            </span>
          )}

          {/* Subtask count */}
          {childCount > 0 && (
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium"
              style={{ background: 'rgba(246,173,85,0.08)', color: '#F6AD55' }}
            >
              +{childCount} sub
            </span>
          )}

          {/* Blocking indicator - vivid red pulse */}
          {task.is_blocking_others && (
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold"
              style={{
                background: 'rgba(255,107,107,0.15)',
                color: '#FF6B6B',
                boxShadow: '0 0 12px rgba(255,107,107,0.1)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full animate-pulse"
                style={{ background: '#FF6B6B', boxShadow: '0 0 6px #FF6B6B' }}
              />
              BLOCKING
            </span>
          )}
        </div>

        {/* Bottom row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Deadline */}
            {task.deadline && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium"
                style={{
                  color: overdue ? '#FF6B6B' : urgent ? '#FACC15' : '#6b6b88',
                  textShadow: overdue ? '0 0 8px rgba(255,107,107,0.3)' : 'none',
                }}
              >
                {(overdue || urgent) && <AlertTriangle size={11} />}
                {formatDeadline(task.deadline)}
              </span>
            )}

            {/* Priority score - rainbow bar */}
            <div className="flex items-center gap-2">
              <div
                className="h-1 rounded-full overflow-hidden"
                style={{ width: '48px', background: 'rgba(255,255,255,0.04)' }}
              >
                <div
                  className="h-full rounded-full priority-rainbow"
                  style={{
                    width: `${priorityPercent}%`,
                    opacity: 0.6 + (priorityPercent / 100) * 0.4,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono" style={{ color: '#3a3a52' }}>
                {task.priority_score.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Quick status buttons + delete */}
          <div
            className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {ALL_STATUSES.filter((s) => s !== task.status).slice(0, 3).map((status) => (
              <button
                key={status}
                onClick={() => onStatusChange(task.id, status)}
                className="flex items-center gap-0.5 px-2 py-1 text-[10px] rounded-md transition-all duration-150"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  color: '#6b6b88',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = catColor.bg;
                  e.currentTarget.style.color = catColor.text;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                  e.currentTarget.style.color = '#6b6b88';
                }}
                title={STATUS_LABELS[status]}
              >
                <ChevronRight size={9} />
                {STATUS_LABELS[status]}
              </button>
            ))}
            {onDelete && (
              <button
                onClick={() => {
                  if (window.confirm(`Delete "${task.title}"?`)) {
                    onDelete(task.id);
                  }
                }}
                className="btn-press flex items-center px-1.5 py-1 rounded-md transition-all duration-150 ml-1"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  color: '#3a3a52',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,107,107,0.12)';
                  e.currentTarget.style.color = '#FF6B6B';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                  e.currentTarget.style.color = '#3a3a52';
                }}
                title="Delete task"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
