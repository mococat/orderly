import { useMemo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { Task } from '../../types/task.ts';
import { CATEGORY_COLORS, CATEGORY_LABELS } from '../../types/task.ts';
import { Clock, GripVertical, CheckCircle2 } from 'lucide-react';

interface UnscheduledPoolProps {
  tasks: Task[];
  allTasks?: Task[];
  onComplete?: (task: Task) => void;
  onTaskClick?: (task: Task) => void;
}

function DraggableCard({ task, onComplete, onTaskClick, parentName }: { task: Task; onComplete?: (task: Task) => void; onTaskClick?: (task: Task) => void; parentName?: string }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `unscheduled-${task.id}`,
    data: { task },
  });

  const catColor = CATEGORY_COLORS[task.category];
  const priorityPercent = Math.min(task.priority_score * 100, 100);
  const isDone = task.status === 'done';

  const style: React.CSSProperties = {
    transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
    opacity: isDragging ? 0.5 : isDone ? 0.4 : 1,
    background: 'rgba(21, 21, 32, 0.6)',
    border: '1px solid rgba(255,255,255,0.04)',
    backdropFilter: 'blur(8px)',
    cursor: 'pointer',
    touchAction: 'none',
  };

  return (
    <div
      ref={setNodeRef}
      className="flex-shrink-0 rounded-lg px-3 py-2.5 transition-all duration-200 select-none relative group/card"
      style={style}
      onClick={() => !isDragging && onTaskClick?.(task)}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(26, 26, 40, 0.8)';
        e.currentTarget.style.borderColor = `${catColor.dot}30`;
        e.currentTarget.style.boxShadow = `0 4px 16px ${catColor.glow}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(21, 21, 32, 0.6)';
        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.04)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {/* Quick complete button */}
      {!isDone && (
        <button
          className="absolute top-1 right-1 z-10 opacity-0 group-hover/card:opacity-100 transition-all duration-150 rounded-full p-0.5"
          style={{ color: '#10B981' }}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onComplete?.(task);
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.filter = 'drop-shadow(0 0 6px rgba(16,185,129,0.6))';
            e.currentTarget.style.transform = 'scale(1.15)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.filter = 'none';
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          <CheckCircle2 size={14} />
        </button>
      )}

      <div className="flex items-center gap-2 mb-1.5">
        <div
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical size={10} style={{ color: '#3a3a52' }} />
        </div>
        <span
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ background: catColor.dot, boxShadow: `0 0 6px ${catColor.glow}` }}
        />
        <span
          className="text-[11px] font-semibold truncate max-w-[140px] font-display"
          style={{
            color: '#e8e8f0',
            textDecoration: isDone ? 'line-through' : 'none',
          }}
        >
          {task.title}
        </span>
      </div>

      {parentName && (
        <div
          className="text-[9px] mt-0.5 truncate"
          style={{ color: '#6b6b88' }}
        >
          ↑ {parentName}
        </div>
      )}

      <div className="flex items-center gap-2 pl-5">
        <span
          className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
          style={{ background: catColor.bg, color: catColor.text }}
        >
          {CATEGORY_LABELS[task.category]}
        </span>

        {task.estimated_minutes != null && (
          <span
            className="flex items-center gap-0.5 text-[9px] font-medium"
            style={{ color: '#6b6b88' }}
          >
            <Clock size={8} />
            {task.estimated_minutes}m
          </span>
        )}

        {/* Priority bar */}
        <div className="flex items-center gap-1">
          <div
            className="h-1 rounded-full overflow-hidden"
            style={{ width: '28px', background: 'rgba(255,255,255,0.04)' }}
          >
            <div
              className="h-full rounded-full priority-rainbow"
              style={{ width: `${priorityPercent}%` }}
            />
          </div>
          <span className="text-[8px] font-mono" style={{ color: '#3a3a52' }}>
            {task.priority_score.toFixed(1)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function UnscheduledPool({ tasks, allTasks, onComplete, onTaskClick }: UnscheduledPoolProps) {
  const parentMap = useMemo(() => {
    const map = new Map<number, Task>();
    if (allTasks) {
      for (const t of allTasks) {
        map.set(t.id, t);
      }
    }
    return map;
  }, [allTasks]);

  if (tasks.length === 0) return null;

  return (
    <div
      className="rounded-xl p-4"
      style={{
        background: 'rgba(21, 21, 32, 0.4)',
        border: '1px solid rgba(255,255,255,0.04)',
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <span
          className="text-[10px] font-bold uppercase tracking-widest"
          style={{ color: '#6b6b88' }}
        >
          Up Next
        </span>
        <span
          className="text-[10px] font-mono px-1.5 py-0.5 rounded"
          style={{ background: 'rgba(246,173,85,0.08)', color: '#F6AD55' }}
        >
          {tasks.length}
        </span>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'thin' }}>
        {tasks.map((task) => (
          <DraggableCard key={task.id} task={task} onComplete={onComplete} onTaskClick={onTaskClick} parentName={task.parent_id ? parentMap.get(task.parent_id)?.title : undefined} />
        ))}
      </div>
    </div>
  );
}
