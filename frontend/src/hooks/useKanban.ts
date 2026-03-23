import { useState, useCallback } from 'react';
import type { Task, Status } from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

export function useKanban() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await taskApi.getTasks({ root_only: true, sort: 'priority_score', order: 'desc' });
      setTasks(response.tasks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'タスクの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  const moveTask = useCallback(async (taskId: number, newStatus: Status) => {
    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    );
    try {
      await taskApi.updateStatus(taskId, { status: newStatus });
    } catch (err) {
      // Revert on error
      await fetchTasks();
      setError(err instanceof Error ? err.message : 'ステータスの更新に失敗しました');
    }
  }, [fetchTasks]);

  const tasksByStatus = (status: Status): Task[] =>
    tasks.filter((t) => t.status === status);

  return {
    tasks,
    loading,
    error,
    fetchTasks,
    moveTask,
    tasksByStatus,
  };
}
