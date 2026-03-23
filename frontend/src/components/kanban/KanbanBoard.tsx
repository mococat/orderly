import { DndContext, PointerSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { Clock, AlertTriangle, LayoutDashboard } from 'lucide-react';
import type { Task, Status } from '../../types/task.ts';
import {
  ALL_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  CATEGORY_LABELS,
  CATEGORY_COLORS,
} from '../../types/task.ts';

interface KanbanBoardProps {
  tasksByStatus: (status: Status) => Task[];
  onMoveTask: (taskId: number, newStatus: Status) => Promise<void>;
  onTaskClick?: (task: Task) => void;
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
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function KanbanCard({ task, onTaskClick }: { task: Task; onTaskClick?: (task: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `task-${task.id}`,
    data: { task },
  });
  const catColor = CATEGORY_COLORS[task.category];
  const priorityPercent = Math.min(task.priority_score * 100, 100);
  const urgent = isDeadlineUrgent(task.deadline);
  const overdue = isDeadlinePast(task.deadline);

  const style: React.CSSProperties = {
    background: 'rgba(21, 21, 32, 0.5)',
    border: '1px solid rgba(255,255,255,0.04)',
    backdropFilter: 'blur(8px)',
    borderLeft: `3px solid ${catColor.dot}`,
    opacity: isDragging ? 0.5 : 1,
    transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
    cursor: 'grab',
    zIndex: isDragging ? 100 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className="rounded-lg p-3 mb-2 transition-all duration-200 group animate-card-enter"
      style={style}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(26, 26, 40, 0.7)';
        e.currentTarget.style.boxShadow = `0 4px 20px rgba(0,0,0,0.3), 0 0 20px ${catColor.glow}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(21, 21, 32, 0.5)';
        e.currentTarget.style.boxShadow = 'none';
      }}
      onClick={() => onTaskClick?.(task)}
    >
      {/* Title */}
      <h4
        className="text-[12px] font-semibold leading-snug mb-2 font-display tracking-[-0.01em] line-clamp-2"
        style={{ color: '#e8e8f0' }}
      >
        {task.title}
      </h4>

      {/* Category + Time */}
      <div className="flex items-center gap-1.5 mb-2">
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase"
          style={{ background: catColor.bg, color: catColor.text }}
        >
          <span
            className="w-1 h-1 rounded-full"
            style={{ background: catColor.dot, boxShadow: `0 0 4px ${catColor.glow}` }}
          />
          {CATEGORY_LABELS[task.category]}
        </span>

        {task.estimated_minutes != null && (
          <span
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium"
            style={{ background: 'rgba(255,255,255,0.04)', color: '#6b6b88' }}
          >
            <Clock size={8} />
            {task.estimated_minutes}m
          </span>
        )}
      </div>

      {/* Bottom: deadline + priority */}
      <div className="flex items-center justify-between">
        {task.deadline ? (
          <span
            className="inline-flex items-center gap-0.5 text-[10px] font-medium"
            style={{
              color: overdue ? '#FF6B6B' : urgent ? '#FACC15' : '#3a3a52',
            }}
          >
            {(overdue || urgent) && <AlertTriangle size={9} />}
            {formatDeadline(task.deadline)}
          </span>
        ) : (
          <span />
        )}

        {/* Priority bar */}
        <div
          className="h-0.5 rounded-full overflow-hidden"
          style={{ width: '32px', background: 'rgba(255,255,255,0.04)' }}
        >
          <div
            className="h-full rounded-full priority-rainbow"
            style={{ width: `${priorityPercent}%`, opacity: 0.6 + (priorityPercent / 100) * 0.4 }}
          />
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  onTaskClick,
}: {
  status: Status;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
}) {
  const colors = STATUS_COLORS[status];
  const { setNodeRef, isOver } = useDroppable({ id: `column-${status}` });

  return (
    <div
      ref={setNodeRef}
      className="flex flex-col min-w-[220px] flex-1 rounded-xl transition-all duration-200"
      style={{
        background: isOver
          ? `rgba(21, 21, 32, 0.7)`
          : 'rgba(21, 21, 32, 0.3)',
        border: isOver
          ? `1px solid ${colors.dot}40`
          : '1px solid rgba(255,255,255,0.04)',
        boxShadow: isOver ? `0 0 30px ${colors.glow}` : 'none',
      }}
    >
      {/* Column header */}
      <div
        className="flex items-center justify-between px-3.5 py-3 rounded-t-xl"
        style={{
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          background: `linear-gradient(135deg, ${colors.bg}, transparent)`,
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{
              background: colors.dot,
              boxShadow: `0 0 8px ${colors.glow}, 0 0 3px ${colors.dot}`,
            }}
          />
          <span
            className="text-[11px] font-bold font-display tracking-[-0.01em]"
            style={{ color: colors.text }}
          >
            {STATUS_LABELS[status]}
          </span>
        </div>
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
          style={{ background: colors.bg, color: colors.text }}
        >
          {tasks.length}
        </span>
      </div>

      {/* Cards */}
      <div className="flex-1 p-2 overflow-y-auto max-h-[calc(100vh-200px)]" style={{ minHeight: '100px' }}>
        {tasks.map((task) => (
          <KanbanCard key={task.id} task={task} onTaskClick={onTaskClick} />
        ))}
        {tasks.length === 0 && (
          <div className="flex items-center justify-center py-8">
            <span className="text-[11px]" style={{ color: '#222233' }}>Clear</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function KanbanBoard({ tasksByStatus, onMoveTask, onTaskClick }: KanbanBoardProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const taskData = active.data.current?.task as Task | undefined;
    if (!taskData) return;

    const overId = over.id as string;
    if (!overId.startsWith('column-')) return;

    const newStatus = overId.replace('column-', '') as Status;
    if (newStatus === taskData.status) return;

    await onMoveTask(taskData.id, newStatus);
  };

  const allEmpty = ALL_STATUSES.every((status) => tasksByStatus(status).length === 0);

  if (allEmpty) {
    return (
      <div
        className="flex flex-col items-center justify-center h-full gap-3 rounded-xl"
        style={{
          background: 'rgba(21, 21, 32, 0.3)',
          border: '1px solid rgba(255,255,255,0.04)',
          minHeight: '400px',
        }}
      >
        <LayoutDashboard size={40} strokeWidth={1.2} style={{ color: '#3a3a52' }} />
        <p className="text-[14px] font-semibold font-display" style={{ color: '#6b6b88' }}>
          Ready to start
        </p>
        <p className="text-[12px]" style={{ color: '#3a3a52' }}>
          Create your first task to begin your journey
        </p>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4 h-full">
        {ALL_STATUSES.map((status, i) => (
          <div
            key={status}
            className="opacity-0 animate-fade-slide-up"
            style={{ animationDelay: `${i * 0.04}s`, display: 'flex', flex: 1, minWidth: '220px' }}
          >
            <KanbanColumn
              status={status}
              tasks={tasksByStatus(status)}
              onTaskClick={onTaskClick}
            />
          </div>
        ))}
      </div>
    </DndContext>
  );
}
