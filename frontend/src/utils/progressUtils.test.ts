import { describe, it, expect } from 'vitest';
import { calcDailyProgress, calcMeetingMinutes, calcEffortStats } from './progressUtils';
import type { Task, CalendarEvent } from '../types/task';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: 'Test',
    description: null,
    category: 'routine',
    status: 'todo',
    priority_score: 0,
    parent_id: null,
    deadline: null,
    estimated_minutes: 30,
    actual_minutes: null,
    is_blocking_others: false,
    dependency_task_id: null,
    concentration_cost: 'medium',
    execution_type: 'self',
    schedule_after: null,
    assigned_date: null,
    time_block_start: null,
    time_block_end: null,
    bottleneck_note: null,
    subtask_execution: 'parallel',
    sort_order: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    completed_at: null,
    ...overrides,
  };
}

describe('calcDailyProgress', () => {
  it('returns zeros for empty arrays', () => {
    const result = calcDailyProgress([], []);
    expect(result).toEqual({
      totalTasks: 0,
      doneTasks: 0,
      totalMin: 0,
      completedMin: 0,
      percentage: 0,
    });
  });

  it('counts all tasks as done when all are done', () => {
    const tasks = [
      makeTask({ id: 1, status: 'done', estimated_minutes: 60, actual_minutes: 55 }),
      makeTask({ id: 2, status: 'done', estimated_minutes: 30, actual_minutes: 30 }),
    ];
    const result = calcDailyProgress(tasks, []);
    expect(result.totalTasks).toBe(2);
    expect(result.doneTasks).toBe(2);
    expect(result.completedMin).toBe(85); // 55 + 30
    expect(result.totalMin).toBe(90); // 60 + 30
    expect(result.percentage).toBe(94); // Math.round(85/90*100)
  });

  it('handles partially completed tasks', () => {
    const self = [makeTask({ id: 1, status: 'done', estimated_minutes: 60, actual_minutes: 50 })];
    const parallel = [makeTask({ id: 2, status: 'todo', estimated_minutes: 40 })];
    const result = calcDailyProgress(self, parallel);
    expect(result.totalTasks).toBe(2);
    expect(result.doneTasks).toBe(1);
    expect(result.totalMin).toBe(100); // 60 + 40
    expect(result.completedMin).toBe(50); // actual_minutes of done task
    expect(result.percentage).toBe(50);
  });

  it('uses default 30min when estimated_minutes is null', () => {
    const result = calcDailyProgress(
      [makeTask({ id: 1, status: 'todo', estimated_minutes: null })],
      [],
    );
    expect(result.totalMin).toBe(30);
  });

  it('uses estimated_minutes as fallback for actual_minutes on done tasks', () => {
    const result = calcDailyProgress(
      [makeTask({ id: 1, status: 'done', estimated_minutes: 45, actual_minutes: null })],
      [],
    );
    expect(result.completedMin).toBe(45);
  });

  it('uses default 30 when both estimated and actual are null on done task', () => {
    const result = calcDailyProgress(
      [makeTask({ id: 1, status: 'done', estimated_minutes: null, actual_minutes: null })],
      [],
    );
    expect(result.completedMin).toBe(30);
    expect(result.totalMin).toBe(30);
    expect(result.percentage).toBe(100);
  });

  it('combines selfLane and parallelLane', () => {
    const self = [makeTask({ id: 1, estimated_minutes: 60 })];
    const parallel = [makeTask({ id: 2, estimated_minutes: 40 })];
    const result = calcDailyProgress(self, parallel);
    expect(result.totalTasks).toBe(2);
    expect(result.totalMin).toBe(100);
  });
});

describe('calcMeetingMinutes', () => {
  it('returns 0 for empty array', () => {
    expect(calcMeetingMinutes([])).toBe(0);
  });

  it('calculates minutes for a single event', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Standup', start: '09:00', end: '09:30', all_day: false },
    ];
    expect(calcMeetingMinutes(events)).toBe(30);
  });

  it('sums multiple events', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Standup', start: '09:00', end: '09:30', all_day: false },
      { id: '2', title: 'Review', start: '14:00', end: '15:00', all_day: false },
    ];
    expect(calcMeetingMinutes(events)).toBe(90); // 30 + 60
  });

  it('excludes all-day events', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Holiday', start: '00:00', end: '23:59', all_day: true },
      { id: '2', title: 'MTG', start: '10:00', end: '11:00', all_day: false },
    ];
    expect(calcMeetingMinutes(events)).toBe(60);
  });

  it('handles zero-duration events', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Reminder', start: '10:00', end: '10:00', all_day: false },
    ];
    expect(calcMeetingMinutes(events)).toBe(0);
  });
});

describe('calcEffortStats', () => {
  it('combines task work and meeting time', () => {
    const self = [makeTask({ id: 1, status: 'done', estimated_minutes: 60, actual_minutes: 50 })];
    const events: CalendarEvent[] = [
      { id: '1', title: 'MTG', start: '14:00', end: '15:00', all_day: false },
    ];
    const result = calcEffortStats(self, [], events);
    expect(result.taskWork.completedMin).toBe(50);
    expect(result.meetingMin).toBe(60);
    expect(result.totalEffortMin).toBe(110); // 50 + 60
  });

  it('works with no meetings', () => {
    const self = [makeTask({ id: 1, status: 'done', estimated_minutes: 30, actual_minutes: 25 })];
    const result = calcEffortStats(self, [], []);
    expect(result.meetingMin).toBe(0);
    expect(result.totalEffortMin).toBe(25);
  });

  it('works with no tasks', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'MTG', start: '09:00', end: '10:30', all_day: false },
    ];
    const result = calcEffortStats([], [], events);
    expect(result.taskWork.completedMin).toBe(0);
    expect(result.meetingMin).toBe(90);
    expect(result.totalEffortMin).toBe(90);
  });
});
