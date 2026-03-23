import { useState, useEffect } from 'react';
import { useDaily } from '../hooks/useDaily.ts';
import { useTasks } from '../hooks/useTasks.ts';
import { useWorkSettings } from '../hooks/useWorkSettings.ts';
import { useToast } from '../components/common/Toast.tsx';
import { Timeline } from '../components/daily/Timeline.tsx';
import { TaskForm } from '../components/task/TaskForm.tsx';
import { Loader2 } from 'lucide-react';
import type { Task, CreateTaskRequest } from '../types/task.ts';

export function DailyPage() {
  const {
    date,
    selfLane,
    parallelLane,
    unscheduled,
    loading,
    error,
    fetchDaily,
    scheduleTask,
    autoSchedule,
    completeTask,
    interruptTask,
    sendToTomorrow,
    goToday,
    nextDay,
    prevDay,
    calendar,
  } = useDaily();
  const { tasks, createTask, updateTask, deleteTask } = useTasks();
  const workSettingsHook = useWorkSettings();
  const { toast } = useToast();
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    fetchDaily(date);
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const handleTaskClick = (task: Task) => {
    setEditingTask(task);
    setFormOpen(true);
  };

  const handleSubmit = async (data: CreateTaskRequest) => {
    if (!editingTask) return;
    try {
      await updateTask(editingTask.id, data);
      toast('success', 'Task updated');
      await fetchDaily(date);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to update task');
    }
  };

  const handleDuplicate = async (data: CreateTaskRequest) => {
    try {
      await createTask(data);
      toast('success', 'Task duplicated');
      setFormOpen(false);
      setEditingTask(null);
      await fetchDaily(date);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to duplicate task');
    }
  };

  const handleDelete = async (taskId: number) => {
    try {
      await deleteTask(taskId);
      toast('success', 'Task deleted');
      setFormOpen(false);
      setEditingTask(null);
      await fetchDaily(date);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'Failed to delete task');
    }
  };

  if (loading && selfLane.length === 0 && parallelLane.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={24} className="animate-spin" style={{ color: '#818CF8' }} />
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

      <Timeline
        date={date}
        selfLane={selfLane}
        parallelLane={parallelLane}
        unscheduled={unscheduled}
        calendarEvents={calendar.events}
        calendarConnected={calendar.connected}
        calendarIcalUrl={calendar.icalUrl}
        onConnectCalendar={calendar.connect}
        onDisconnectCalendar={calendar.disconnect}
        onRefreshCalendar={() => calendar.refreshEvents(date)}
        onPrevDay={prevDay}
        onNextDay={nextDay}
        onToday={goToday}
        onScheduleTask={scheduleTask}
        onAutoSchedule={autoSchedule}
        onTaskClick={handleTaskClick}
        onCompleteTask={completeTask}
        onInterruptTask={interruptTask}
        onSendToTomorrow={sendToTomorrow}
        workSettings={workSettingsHook.settings}
        onSaveWorkSettings={workSettingsHook.update}
      />

      <TaskForm
        isOpen={formOpen}
        onClose={() => { setFormOpen(false); setEditingTask(null); }}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        onDuplicate={handleDuplicate}
        editingTask={editingTask}
        allTasks={[...selfLane, ...parallelLane, ...unscheduled]}
      />
    </div>
  );
}
