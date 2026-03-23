import { useState, useEffect, useCallback } from 'react';
import { Plus, Loader2, Inbox, RefreshCw } from 'lucide-react';
import type { Task, Status, CreateTaskRequest } from '../../types/task.ts';
import type { FilterState } from './TaskFilters.tsx';
import { useTasks } from '../../hooks/useTasks.ts';
import { useToast } from '../common/Toast.tsx';
import { TaskCard } from './TaskCard.tsx';
import { TaskFilters } from './TaskFilters.tsx';
import { TaskForm } from './TaskForm.tsx';
import { recalculatePriority } from '../../api/taskApi.ts';

function flattenTasks(tasks: Task[]): Task[] {
  const seen = new Set<number>();
  const result: Task[] = [];
  const collect = (list: Task[]) => {
    for (const t of list) {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        result.push(t);
      }
      if (t.children && t.children.length > 0) {
        collect(t.children);
      }
    }
  };
  collect(tasks);
  return result;
}

function TaskChildren({ children, depth, onEdit, onStatusChange, onDelete, getIndex }: {
  children: Task[];
  depth: number;
  onEdit: (task: Task) => void;
  onStatusChange: (taskId: number, status: Status) => void;
  onDelete: (taskId: number) => Promise<void>;
  getIndex: () => number;
}) {
  return (
    <div className="mt-1.5 space-y-1.5">
      {children.map((child) => (
        <div key={child.id}>
          <TaskCard
            task={child}
            onEdit={onEdit}
            onStatusChange={onStatusChange}
            onDelete={onDelete}
            indent
            depth={depth}
            index={getIndex()}
          />
          {child.children && child.children.length > 0 && (
            <TaskChildren
              children={child.children}
              depth={depth + 1}
              onEdit={onEdit}
              onStatusChange={onStatusChange}
              onDelete={onDelete}
              getIndex={getIndex}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function TaskList() {
  const { tasks, total, loading, error, fetchTasks, createTask, updateTask, deleteTask, updateStatus } =
    useTasks();
  const { toast } = useToast();

  const [filters, setFilters] = useState<FilterState>({
    categories: [],
    statuses: [],
    executionType: null,
    sort: 'priority_score',
    order: 'desc',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [recalculating, setRecalculating] = useState(false);

  const buildParams = useCallback(() => {
    return {
      category: filters.categories.length > 0 ? filters.categories.join(',') : undefined,
      status: filters.statuses.length > 0 ? filters.statuses.join(',') : undefined,
      execution_type: filters.executionType ?? undefined,
      sort: filters.sort,
      order: filters.order,
      root_only: true,
    };
  }, [filters]);

  useEffect(() => {
    void fetchTasks(buildParams());
  }, [fetchTasks, buildParams]);

  const handleSubmit = async (data: CreateTaskRequest) => {
    try {
      if (editingTask) {
        await updateTask(editingTask.id, data);
        toast('success', 'Task updated');
      } else {
        await createTask(data);
        toast('success', 'Task created');
      }
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to save task');
    }
  };

  const handleEdit = (task: Task) => {
    setEditingTask(task);
    setFormOpen(true);
  };

  const handleDelete = async (taskId: number) => {
    try {
      await deleteTask(taskId);
      toast('success', 'Task deleted');
      setFormOpen(false);
      setEditingTask(null);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to delete task');
    }
  };

  const handleDuplicate = async (data: CreateTaskRequest) => {
    try {
      await createTask(data);
      toast('success', 'Task duplicated');
      setFormOpen(false);
      setEditingTask(null);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to duplicate task');
    }
  };

  const handleStatusChange = async (taskId: number, status: Status) => {
    try {
      await updateStatus(taskId, { status });
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await recalculatePriority();
      await fetchTasks(buildParams());
    } finally {
      setRecalculating(false);
    }
  };

  const handleNewTask = () => {
    setEditingTask(null);
    setFormOpen(true);
  };

  let cardIndex = 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1
            className="text-[28px] font-bold font-display tracking-[-0.03em]"
            style={{ color: '#e8e8f0' }}
          >
            Tasks
          </h1>
          <p className="text-[13px] mt-1" style={{ color: '#3a3a52' }}>
            {total} steps ahead
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-lg transition-all duration-200 disabled:opacity-30"
            style={{
              color: '#6b6b88',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.05)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
              e.currentTarget.style.color = '#c0c0d0';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
              e.currentTarget.style.color = '#6b6b88';
            }}
          >
            <RefreshCw size={13} className={recalculating ? 'animate-spin' : ''} />
            Recalc
          </button>
          <button
            onClick={handleNewTask}
            className="btn-press inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-bold rounded-lg transition-all duration-200"
            style={{
              background: 'linear-gradient(135deg, #818CF8, #E879F9)',
              color: '#fff',
              boxShadow: '0 4px 20px rgba(129,140,248,0.25), 0 0 40px rgba(232,121,249,0.1)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.boxShadow = '0 6px 28px rgba(129,140,248,0.35), 0 0 60px rgba(232,121,249,0.15)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 4px 20px rgba(129,140,248,0.25), 0 0 40px rgba(232,121,249,0.1)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <Plus size={14} strokeWidth={2.5} />
            New Task
          </button>
        </div>
      </div>

      {/* Filters */}
      <TaskFilters filters={filters} onChange={setFilters} />

      {/* Error */}
      {error && (
        <div
          className="p-4 rounded-xl text-[13px]"
          style={{
            background: 'rgba(248,113,113,0.08)',
            border: '1px solid rgba(248,113,113,0.15)',
            color: '#F87171',
          }}
        >
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="relative">
            <Loader2 size={28} className="animate-spin" style={{ color: '#F6AD55' }} />
            <div
              className="absolute inset-0 blur-xl opacity-30"
              style={{ background: '#F6AD55' }}
            />
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading && tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="relative">
            <Inbox size={48} strokeWidth={1} style={{ color: '#222233' }} />
          </div>
          <p className="mt-6 text-[15px] font-semibold font-display" style={{ color: '#3a3a52' }}>
            Ready to start
          </p>
          <p className="mt-1 text-[12px]" style={{ color: '#222233' }}>
            Create your first task to begin your journey
          </p>
          <button
            onClick={handleNewTask}
            className="btn-press mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200"
            style={{
              background: 'linear-gradient(135deg, #818CF8, #E879F9)',
              color: '#fff',
              boxShadow: '0 4px 20px rgba(129,140,248,0.25)',
            }}
          >
            <Plus size={14} />
            Create Task
          </button>
        </div>
      )}

      {/* Task cards */}
      {!loading && tasks.length > 0 && (
        <div className="space-y-2">
          {tasks.map((task) => {
            const currentIndex = cardIndex++;
            return (
              <div key={task.id}>
                <TaskCard
                  task={task}
                  onEdit={handleEdit}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  index={currentIndex}
                />
                {/* Subtasks (recursive) */}
                {task.children && task.children.length > 0 && (
                  <TaskChildren
                    children={task.children}
                    depth={1}
                    onEdit={handleEdit}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    getIndex={() => cardIndex++}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Task form modal */}
      <TaskForm
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        onDuplicate={handleDuplicate}
        editingTask={editingTask}
        allTasks={flattenTasks(tasks)}
      />
    </div>
  );
}
