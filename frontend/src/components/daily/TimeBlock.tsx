import { useDraggable } from '@dnd-kit/core';
import type { Task } from '../../types/task.ts';
import { CATEGORY_COLORS, CATEGORY_LABELS, STATUS_COLORS } from '../../types/task.ts';
import { Clock, CheckCircle2, GripVertical, ArrowRight } from 'lucide-react';

interface TimeBlockProps {
  task: Task;
  hourHeight: number;
  startHour: number;
  onClick?: (task: Task) => void;
  onComplete?: (task: Task) => void;
  onSendToTomorrow?: (taskId: number) => Promise<void>;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function formatTime(time: string): string {
  return time.slice(0, 5);
}

export function TimeBlock({ task, hourHeight, startHour, onClick, onComplete, onSendToTomorrow }: TimeBlockProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `scheduled-${task.id}`,
    data: { task },
  });

  if (!task.time_block_start || !task.time_block_end) return null;

  const startMin = timeToMinutes(task.time_block_start);
  const endMin = timeToMinutes(task.time_block_end);
  const durationMin = endMin - startMin;
  const offsetMin = startMin - startHour * 60;

  const top = (offsetMin / 60) * hourHeight;
  const height = Math.max((durationMin / 60) * hourHeight, 28);

  const catColor = CATEGORY_COLORS[task.category];
  const statusColor = STATUS_COLORS[task.status];
  const isMeeting = task.category === 'meeting';
  const isDone = task.status === 'done';

  return (
    <div
      ref={setNodeRef}
      className="absolute left-1 right-1 rounded-lg cursor-pointer transition-all duration-200 overflow-hidden group/block"
      style={{
        top: `${top}px`,
        height: `${height}px`,
        background: catColor.bg,
        borderLeft: isDone ? '3px solid #10B981' : `3px solid ${catColor.dot}`,
        minHeight: '28px',
        opacity: isDragging ? 0.3 : isDone ? 0.4 : 1,
      }}
      onMouseEnter={(e) => {
        if (!isDragging) {
          e.currentTarget.style.boxShadow = `0 4px 20px ${catColor.glow}, 0 0 30px ${catColor.glow}`;
          e.currentTarget.style.transform = 'translateY(-1px)';
          e.currentTarget.style.zIndex = '10';
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.zIndex = '1';
      }}
      onClick={() => !isDragging && onClick?.(task)}
    >
      {/* Meeting stripe overlay */}
      {isMeeting && (
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.08]"
          style={{
            backgroundImage: `repeating-linear-gradient(
              135deg,
              ${catColor.dot},
              ${catColor.dot} 2px,
              transparent 2px,
              transparent 8px
            )`,
          }}
        />
      )}

      {/* Drag handle */}
      {!isDone && (
        <div
          {...listeners}
          {...attributes}
          className="absolute top-1.5 left-1 z-10 opacity-0 group-hover/block:opacity-60 transition-all duration-150 cursor-grab active:cursor-grabbing rounded p-0.5"
          style={{ color: catColor.text }}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical size={12} />
        </div>
      )}

      {/* Quick action buttons (hidden on done tasks) */}
      {!isDone && (
        <div className="absolute top-1.5 right-1.5 z-10 flex items-center gap-1 opacity-0 group-hover/block:opacity-100 transition-all duration-150">
          {/* Send to tomorrow */}
          {onSendToTomorrow && (
            <button
              className="btn-press rounded-full p-1"
              style={{ color: '#F6AD55', background: 'rgba(246,173,85,0.1)' }}
              onClick={(e) => {
                e.stopPropagation();
                onSendToTomorrow(task.id);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.filter = 'drop-shadow(0 0 8px rgba(246,173,85,0.6))';
                e.currentTarget.style.transform = 'scale(1.15)';
                e.currentTarget.style.background = 'rgba(246,173,85,0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.filter = 'none';
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.background = 'rgba(246,173,85,0.1)';
              }}
              title="Send to tomorrow"
            >
              <ArrowRight size={16} />
            </button>
          )}
          {/* Quick complete */}
          <button
            className="btn-press rounded-full p-1"
            style={{ color: '#10B981', background: 'rgba(16,185,129,0.1)' }}
            onClick={(e) => {
              e.stopPropagation();
              onComplete?.(task);
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.filter = 'drop-shadow(0 0 8px rgba(16,185,129,0.6))';
              e.currentTarget.style.transform = 'scale(1.15)';
              e.currentTarget.style.background = 'rgba(16,185,129,0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.filter = 'none';
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.background = 'rgba(16,185,129,0.1)';
            }}
          >
            <CheckCircle2 size={20} />
          </button>
        </div>
      )}

      <div className="relative px-2.5 py-1.5 h-full flex flex-col justify-center gap-0.5">
        {/* Title */}
        <div
          className="text-[11px] font-semibold leading-tight truncate font-display"
          style={{
            color: catColor.text,
            textDecoration: isDone ? 'line-through' : 'none',
          }}
        >
          {task.title}
        </div>

        {/* Time + meta (only show if enough space) */}
        {height >= 48 && (
          <div className="flex items-center gap-2">
            <span
              className="text-[9px] font-medium flex items-center gap-1"
              style={{ color: `${catColor.text}99` }}
            >
              <Clock size={8} />
              {formatTime(task.time_block_start)} - {formatTime(task.time_block_end)}
            </span>

            {/* Category badge */}
            <span
              className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
              style={{
                background: `${catColor.dot}18`,
                color: catColor.text,
              }}
            >
              {CATEGORY_LABELS[task.category]}
            </span>

            {/* Status dot */}
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{
                background: statusColor.dot,
                boxShadow: `0 0 6px ${statusColor.glow}`,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
