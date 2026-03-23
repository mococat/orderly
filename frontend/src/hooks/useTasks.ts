import { useState, useCallback } from 'react';
import type {
  Task,
  CreateTaskRequest,
  UpdateTaskRequest,
  UpdateStatusRequest,
  UpdateTimeRequest,
  TaskListParams,
} from '../types/task.ts';
import * as taskApi from '../api/taskApi.ts';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastParams, setLastParams] = useState<TaskListParams | undefined>();

  const fetchTasks = useCallback(async (params?: TaskListParams) => {
    setLoading(true);
    setError(null);
    setLastParams(params);
    try {
      const response = await taskApi.getTasks(params);
      setTasks(response.tasks);
      setTotal(response.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'タスクの取得に失敗しました');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchTasks(lastParams);
  }, [fetchTasks, lastParams]);

  const createTask = useCallback(async (req: CreateTaskRequest) => {
    const task = await taskApi.createTask(req);
    await refresh();
    return task;
  }, [refresh]);

  const updateTask = useCallback(async (id: number, req: UpdateTaskRequest) => {
    const task = await taskApi.updateTask(id, req);
    await refresh();
    return task;
  }, [refresh]);

  const deleteTask = useCallback(async (id: number) => {
    await taskApi.deleteTask(id);
    await refresh();
  }, [refresh]);

  const updateStatus = useCallback(async (id: number, req: UpdateStatusRequest) => {
    const task = await taskApi.updateStatus(id, req);
    await refresh();
    return task;
  }, [refresh]);

  const updateTime = useCallback(async (id: number, req: UpdateTimeRequest) => {
    const task = await taskApi.updateTime(id, req);
    await refresh();
    return task;
  }, [refresh]);

  return {
    tasks,
    total,
    loading,
    error,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    updateStatus,
    updateTime,
  };
}
