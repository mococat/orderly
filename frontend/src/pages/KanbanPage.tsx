import { useEffect, useState } from 'react';
import { useKanban } from '../hooks/useKanban.ts';
import { KanbanBoard } from '../components/kanban/KanbanBoard.tsx';
import { TaskForm } from '../components/task/TaskForm.tsx';
import type { Task, CreateTaskRequest } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';
import { useToast } from '../components/common/Toast.tsx';
import { Loader2 } from 'lucide-react';

export function KanbanPage() {
  const { tasks, loading, error, fetchTasks, moveTask, tasksByStatus } = useKanban();
  const { toast } = useToast();
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    fetchTasks();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTaskClick = (task: Task) => {
    setEditingTask(task);
    setFormOpen(true);
  };

  const handleFormSubmit = async (data: CreateTaskRequest) => {
    try {
      if (editingTask) {
        await taskApi.updateTask(editingTask.id, data);
        toast('success', 'Task updated');
      } else {
        await taskApi.createTask(data);
        toast('success', 'Task created');
      }
      await fetchTasks();
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to save task');
    }
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setEditingTask(null);
  };

  if (loading && tasks.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={24} className="animate-spin" style={{ color: '#F472B6' }} />
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-32px)] flex flex-col">
      {error && (
        <div
          className="mb-3 px-4 py-2.5 rounded-lg text-[12px] font-medium"
          style={{
            background: 'rgba(255,107,107,0.08)',
            color: '#FF6B6B',
            border: '1px solid rgba(255,107,107,0.15)',
          }}
        >
          {error}
        </div>
      )}

      <KanbanBoard
        tasksByStatus={tasksByStatus}
        onMoveTask={moveTask}
        onTaskClick={handleTaskClick}
      />

      <TaskForm
        isOpen={formOpen}
        onClose={handleFormClose}
        onSubmit={handleFormSubmit}
        editingTask={editingTask}
        allTasks={tasks}
      />
    </div>
  );
}
