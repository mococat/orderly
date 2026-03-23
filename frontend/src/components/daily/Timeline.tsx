import { useState, useEffect, useRef } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight, CalendarDays, Zap, CalendarX2, RefreshCw, RotateCcw } from 'lucide-react';
import type { Task, BlockedTime, CalendarEvent, WorkSettings } from '../../types/task.ts';
import { TimeBlock } from './TimeBlock.tsx';
import { CalendarBlock } from './CalendarBlock.tsx';
import { UnscheduledPool } from './UnscheduledPool.tsx';
import { AutoScheduleModal } from './AutoScheduleModal.tsx';
import { CompletionModal } from './CompletionModal.tsx';
import { DailyProgress } from './DailyProgress.tsx';

interface TimelineProps {
  date: string;
  selfLane: Task[];
  parallelLane: Task[];
  unscheduled: Task[];
  calendarEvents?: CalendarEvent[];
  calendarConnected?: boolean;
  calendarIcalUrl?: string;
  onConnectCalendar?: (url: string) => Promise<void>;
  onDisconnectCalendar?: () => void;
  onRefreshCalendar?: () => Promise<void>;
  onPrevDay: () => void;
  onNextDay: () => void;
  onToday: () => void;
  onScheduleTask: (id: number, req: { assigned_date: string; time_block_start: string; time_block_end: string }) => Promise<void>;
  onAutoSchedule: (blockedTimes?: BlockedTime[], workStart?: string, workEnd?: string) => Promise<void>;
  onTaskClick?: (task: Task) => void;
  onCompleteTask?: (taskId: number, actualMinutes: number, bottleneckNote?: string) => Promise<void>;
  onInterruptTask?: (taskId: number, actualMinutes: number, bottleneckNote?: string) => Promise<void>;
  onSendToTomorrow?: (taskId: number) => Promise<void>;
  workSettings?: WorkSettings;
  onSaveWorkSettings?: (settings: WorkSettings) => Promise<void>;
}

const START_HOUR = 8;
const END_HOUR = 23;
const HOUR_HEIGHT = 80;
const DAY_NAMES = ['日', '月', '火', '水', '木', '金', '土'];

function formatDateDisplay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const dayName = DAY_NAMES[d.getDay()];
  return `${dateStr} (${dayName})`;
}

function DroppableSlot({ hour, half, laneId }: { hour: number; half: 0 | 1; laneId: string }) {
  const slotId = `${laneId}-${String(hour).padStart(2, '0')}:${half === 0 ? '00' : '30'}`;
  const { setNodeRef, isOver } = useDroppable({ id: slotId });

  return (
    <div
      ref={setNodeRef}
      className="absolute left-0 right-0 transition-colors duration-150"
      style={{
        top: `${(hour - START_HOUR) * HOUR_HEIGHT + half * (HOUR_HEIGHT / 2)}px`,
        height: `${HOUR_HEIGHT / 2}px`,
        background: isOver ? 'rgba(129,140,248,0.08)' : 'transparent',
        borderRadius: isOver ? '6px' : '0',
        border: isOver ? '1px dashed rgba(129,140,248,0.3)' : '1px solid transparent',
      }}
    />
  );
}

function CurrentTimeLine() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();

  if (hours < START_HOUR || hours >= END_HOUR) return null;

  const top = ((hours - START_HOUR) * 60 + minutes) / 60 * HOUR_HEIGHT;

  return (
    <div
      className="absolute left-0 right-0 z-20 pointer-events-none"
      style={{ top: `${top}px` }}
    >
      <div className="flex items-center">
        <div
          className="w-2 h-2 rounded-full -ml-1"
          style={{
            background: '#F6AD55',
            boxShadow: '0 0 8px rgba(246,173,85,0.6)',
          }}
        />
        <div
          className="flex-1 h-[1.5px]"
          style={{
            background: 'linear-gradient(90deg, #F6AD55, rgba(246,173,85,0.2))',
            boxShadow: '0 0 8px rgba(246,173,85,0.3)',
          }}
        />
      </div>
    </div>
  );
}

export function Timeline({
  date,
  selfLane,
  parallelLane,
  unscheduled,
  calendarEvents,
  calendarConnected,
  calendarIcalUrl,
  onConnectCalendar,
  onDisconnectCalendar,
  onRefreshCalendar,
  onPrevDay,
  onNextDay,
  onToday,
  onScheduleTask,
  onAutoSchedule,
  onTaskClick,
  onCompleteTask,
  onInterruptTask,
  onSendToTomorrow,
  workSettings,
  onSaveWorkSettings,
}: TimelineProps) {
  const [autoScheduleOpen, setAutoScheduleOpen] = useState(false);
  const [completionTask, setCompletionTask] = useState<Task | null>(null);
  const [showIcalInput, setShowIcalInput] = useState(false);
  const [icalInputValue, setIcalInputValue] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const timelineRef = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  // Scroll to current time on mount
  useEffect(() => {
    if (timelineRef.current) {
      const now = new Date();
      const currentHour = now.getHours();
      if (currentHour >= START_HOUR && currentHour < END_HOUR) {
        const scrollTop = ((currentHour - START_HOUR) * HOUR_HEIGHT) - HOUR_HEIGHT;
        timelineRef.current.scrollTop = Math.max(0, scrollTop);
      }
    }
  }, [date]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const taskData = active.data.current?.task as Task | undefined;
    if (!taskData) return;

    // Parse droppable ID: "lane-HH:MM"
    const overId = over.id as string;
    const parts = overId.split('-');
    const timeStr = parts[parts.length - 1];

    // Default duration: use estimated_minutes or 60min
    const durationMin = taskData.estimated_minutes ?? 60;
    const [startH, startM] = timeStr.split(':').map(Number);
    const endTotalMin = startH * 60 + startM + durationMin;
    const endH = Math.floor(endTotalMin / 60);
    const endM = endTotalMin % 60;
    const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

    await onScheduleTask(taskData.id, {
      assigned_date: date,
      time_block_start: timeStr,
      time_block_end: endTime,
    });
  };

  const isToday = date === new Date().toISOString().slice(0, 10);

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex flex-col h-full gap-4">
        {/* Header */}
        <div
          className="flex items-center justify-between rounded-xl px-5 py-3.5 opacity-0 animate-fade-slide-up"
          style={{
            background: 'rgba(21, 21, 32, 0.5)',
            border: '1px solid rgba(255,255,255,0.04)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div className="flex items-center gap-3">
            {/* Prev */}
            <button
              onClick={onPrevDay}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#e8e8f0';
                e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#6b6b88';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <ChevronLeft size={18} />
            </button>

            {/* Date */}
            <h2
              className="text-[16px] font-bold font-display tracking-[-0.02em]"
              style={{ color: '#e8e8f0' }}
            >
              {formatDateDisplay(date)}
            </h2>

            {/* Next */}
            <button
              onClick={onNextDay}
              className="p-1.5 rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#e8e8f0';
                e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#6b6b88';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <ChevronRight size={18} />
            </button>

            {/* Today button */}
            {!isToday && (
              <button
                onClick={onToday}
                className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-md transition-all duration-150 ml-1"
                style={{
                  background: 'rgba(246,173,85,0.08)',
                  color: '#F6AD55',
                  border: '1px solid rgba(246,173,85,0.15)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(246,173,85,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(246,173,85,0.08)';
                }}
              >
                <CalendarDays size={10} />
                Today
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Calendar connection indicator */}
            {calendarConnected ? (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.12)' }}>
                  <div
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: '#10B981', boxShadow: '0 0 6px rgba(16,185,129,0.5)' }}
                  />
                  <span className="text-[10px] font-semibold" style={{ color: '#10B981' }}>
                    Calendar
                  </span>
                  {calendarIcalUrl && (
                    <span className="text-[9px] ml-1 max-w-[120px] truncate" style={{ color: '#6b6b88' }}>
                      {calendarIcalUrl.replace(/^https?:\/\//, '').slice(0, 20)}...
                    </span>
                  )}
                </div>
                {onRefreshCalendar && (
                  <button
                    onClick={onRefreshCalendar}
                    className="btn-press flex items-center gap-1 text-[9px] font-medium transition-all duration-150 px-1.5 py-1 rounded"
                    style={{ color: '#6b6b88' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#818CF8';
                      e.currentTarget.style.background = 'rgba(129,140,248,0.06)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#6b6b88';
                      e.currentTarget.style.background = 'transparent';
                    }}
                    title="Refresh calendar events"
                  >
                    <RefreshCw size={10} />
                    Refresh
                  </button>
                )}
                {onDisconnectCalendar && (
                  <button
                    onClick={onDisconnectCalendar}
                    className="text-[9px] font-medium transition-all duration-150 px-1.5 py-1 rounded"
                    style={{ color: '#3a3a52' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#FF6B6B';
                      e.currentTarget.style.background = 'rgba(255,107,107,0.06)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#3a3a52';
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            ) : onConnectCalendar ? (
              <div className="flex items-center gap-1.5">
                {showIcalInput ? (
                  <div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={icalInputValue}
                        onChange={(e) => setIcalInputValue(e.target.value)}
                        placeholder="https://calendar.google.com/calendar/ical/..."
                        className="text-[10px] px-2.5 py-1.5 rounded-lg outline-none"
                        style={{
                          background: 'rgba(21, 21, 32, 0.8)',
                          border: '1px solid rgba(129,140,248,0.2)',
                          color: '#e8e8f0',
                          width: '280px',
                          fontFamily: "'DM Sans', system-ui, sans-serif",
                        }}
                        onFocus={(e) => {
                          e.currentTarget.style.borderColor = 'rgba(129,140,248,0.4)';
                          e.currentTarget.style.boxShadow = '0 0 12px rgba(129,140,248,0.1)';
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = 'rgba(129,140,248,0.2)';
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      />
                      <button
                        onClick={async () => {
                          if (!icalInputValue.trim()) return;
                          setConnecting(true);
                          setConnectError('');
                          try {
                            await onConnectCalendar(icalInputValue.trim());
                            setShowIcalInput(false);
                            setIcalInputValue('');
                          } catch (err) {
                            setConnectError(err instanceof Error ? err.message : 'Failed to connect calendar');
                          } finally {
                            setConnecting(false);
                          }
                        }}
                        disabled={connecting || !icalInputValue.trim()}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg transition-all duration-150"
                        style={{
                          background: connecting ? 'rgba(129,140,248,0.08)' : 'rgba(16,185,129,0.1)',
                          color: connecting ? '#6b6b88' : '#10B981',
                          border: `1px solid ${connecting ? 'rgba(129,140,248,0.15)' : 'rgba(16,185,129,0.2)'}`,
                          cursor: connecting || !icalInputValue.trim() ? 'not-allowed' : 'pointer',
                          opacity: !icalInputValue.trim() ? 0.5 : 1,
                        }}
                      >
                        {connecting ? 'Connecting...' : 'Connect'}
                      </button>
                      <button
                        onClick={() => { setShowIcalInput(false); setIcalInputValue(''); }}
                        className="text-[9px] font-medium transition-all duration-150 px-1.5 py-1.5 rounded"
                        style={{ color: '#6b6b88' }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = '#FF6B6B'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = '#6b6b88'; }}
                      >
                        Cancel
                      </button>
                    </div>
                    {connectError && (
                      <p className="text-[10px] mt-1" style={{ color: '#FF6B6B' }}>
                        {connectError}
                      </p>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => setShowIcalInput(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg transition-all duration-150"
                    style={{
                      color: '#6b6b88',
                      border: '1px solid rgba(107,107,136,0.15)',
                      background: 'transparent',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#9090a8';
                      e.currentTarget.style.background = 'rgba(107,107,136,0.06)';
                      e.currentTarget.style.borderColor = 'rgba(107,107,136,0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = '#6b6b88';
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'rgba(107,107,136,0.15)';
                    }}
                  >
                    <CalendarDays size={11} />
                    Connect Calendar
                  </button>
                )}
              </div>
            ) : null}

          {/* Reschedule from Now button (only on today) */}
          {isToday && (selfLane.length > 0 || parallelLane.length > 0) && (
            <button
              onClick={() => {
                const now = new Date();
                const hh = String(now.getHours()).padStart(2, '0');
                const mm = String(now.getMinutes()).padStart(2, '0');
                onAutoSchedule(undefined, `${hh}:${mm}`);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-lg transition-all duration-200"
              style={{
                background: 'rgba(246,173,85,0.1)',
                color: '#F6AD55',
                border: '1px solid rgba(246,173,85,0.2)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(246,173,85,0.18)';
                e.currentTarget.style.boxShadow = '0 0 20px rgba(246,173,85,0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(246,173,85,0.1)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <RotateCcw size={12} />
              Reschedule Now
            </button>
          )}

          {/* Auto Schedule button */}
          <button
            onClick={() => setAutoScheduleOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold rounded-lg transition-all duration-200"
            style={{
              background: 'linear-gradient(135deg, rgba(129,140,248,0.15), rgba(232,121,249,0.15))',
              color: '#e8e8f0',
              border: '1px solid rgba(129,140,248,0.2)',
              boxShadow: '0 0 20px rgba(129,140,248,0.08)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(129,140,248,0.25), rgba(232,121,249,0.25))';
              e.currentTarget.style.boxShadow = '0 0 30px rgba(129,140,248,0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(129,140,248,0.15), rgba(232,121,249,0.15))';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(129,140,248,0.08)';
            }}
          >
            <Zap size={12} />
            Auto Schedule
          </button>
          </div>
        </div>

        {/* Daily progress */}
        {(selfLane.length > 0 || parallelLane.length > 0) && (
          <DailyProgress selfLane={selfLane} parallelLane={parallelLane} calendarEvents={calendarEvents} />
        )}

        {/* Timeline grid */}
        <div
          ref={timelineRef}
          className="flex-1 overflow-y-auto rounded-xl opacity-0 animate-fade-slide-up stagger-2"
          style={{
            background: 'rgba(21, 21, 32, 0.3)',
            border: '1px solid rgba(255,255,255,0.04)',
          }}
        >
          {/* Lane headers */}
          <div
            className="sticky top-0 z-30 flex"
            style={{
              background: 'rgba(15, 15, 24, 0.95)',
              backdropFilter: 'blur(12px)',
              borderBottom: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <div className="w-[60px] flex-shrink-0 px-3 py-2.5">
              <span
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: '#3a3a52' }}
              >
                Time
              </span>
            </div>
            <div
              className="flex-1 px-3 py-2.5"
              style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}
            >
              <span
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: '#818CF8' }}
              >
                Self Lane
              </span>
            </div>
            <div
              className="flex-1 px-3 py-2.5"
              style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}
            >
              <span
                className="text-[9px] font-bold uppercase tracking-widest"
                style={{ color: '#D946EF' }}
              >
                Parallel Lane
              </span>
            </div>
          </div>

          {/* Empty state when no tasks scheduled */}
          {selfLane.length === 0 && parallelLane.length === 0 && (
            <div
              className="flex flex-col items-center justify-center py-20 gap-3"
              style={{ minHeight: '300px' }}
            >
              <CalendarX2 size={40} strokeWidth={1.2} style={{ color: '#3a3a52' }} />
              <p className="text-[14px] font-semibold font-display" style={{ color: '#6b6b88' }}>
                Timeline clear
              </p>
              <p className="text-[12px]" style={{ color: '#3a3a52' }}>
                Ready to plan your route — auto-schedule or drag tasks
              </p>
            </div>
          )}

          {/* Time grid */}
          <div className="flex" style={{ minHeight: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}>
            {/* Time labels */}
            <div className="w-[60px] flex-shrink-0 relative">
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="absolute left-0 right-0 flex items-start justify-end pr-3"
                  style={{ top: `${(hour - START_HOUR) * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                >
                  <span
                    className="text-[10px] font-mono font-medium -mt-1.5"
                    style={{ color: '#3a3a52' }}
                  >
                    {String(hour).padStart(2, '0')}:00
                  </span>
                </div>
              ))}
            </div>

            {/* Self lane */}
            <div
              className="flex-1 relative"
              style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}
            >
              {/* Hour grid lines */}
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="absolute left-0 right-0"
                  style={{
                    top: `${(hour - START_HOUR) * HOUR_HEIGHT}px`,
                    height: '1px',
                    background: 'rgba(255,255,255,0.03)',
                  }}
                />
              ))}
              {/* Half-hour grid lines */}
              {hours.map((hour) => (
                <div
                  key={`half-${hour}`}
                  className="absolute left-0 right-0"
                  style={{
                    top: `${(hour - START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2}px`,
                    height: '1px',
                    background: 'rgba(255,255,255,0.015)',
                  }}
                />
              ))}

              {/* Drop zones */}
              {hours.map((hour) => (
                <div key={`drop-self-${hour}`}>
                  <DroppableSlot hour={hour} half={0} laneId="self" />
                  <DroppableSlot hour={hour} half={1} laneId="self" />
                </div>
              ))}

              {/* Task blocks */}
              {selfLane.map((task) => (
                <TimeBlock
                  key={task.id}
                  task={task}
                  hourHeight={HOUR_HEIGHT}
                  startHour={START_HOUR}
                  onClick={onTaskClick}
                  onComplete={setCompletionTask}
                  onSendToTomorrow={onSendToTomorrow}
                />
              ))}

              {/* Calendar event blocks */}
              {calendarEvents?.filter(e => !e.all_day).map((event) => (
                <CalendarBlock
                  key={`cal-${event.id}`}
                  event={event}
                  hourHeight={HOUR_HEIGHT}
                  startHour={START_HOUR}
                />
              ))}

              {/* Current time indicator */}
              {isToday && <CurrentTimeLine />}
            </div>

            {/* Parallel lane - 3 sub-columns */}
            {(() => {
              // Assign parallel tasks to sub-lanes (max 3) to avoid overlap
              const subLanes: Task[][] = [[], [], []];
              const subLaneCursors = [0, 0, 0]; // track end time in minutes for each sub-lane
              for (const task of parallelLane) {
                const startStr = task.time_block_start || '00:00';
                const [sh, sm] = startStr.split(':').map(Number);
                const startMin = sh * 60 + sm;
                // Find the sub-lane with the earliest cursor that fits
                let bestIdx = 0;
                let bestCursor = Infinity;
                for (let i = 0; i < 3; i++) {
                  if (subLaneCursors[i] <= startMin && subLaneCursors[i] < bestCursor) {
                    bestCursor = subLaneCursors[i];
                    bestIdx = i;
                  }
                }
                // If no lane fits (all overlap), skip — task will appear in unscheduled pool
                if (bestCursor === Infinity) {
                  console.warn(`[Timeline] Task ${task.id} skipped: all 3 parallel sub-lanes occupied at ${startStr}`);
                  continue;
                }
                subLanes[bestIdx].push(task);
                const endStr = task.time_block_end || '00:00';
                const [eh, em] = endStr.split(':').map(Number);
                subLaneCursors[bestIdx] = eh * 60 + em;
              }

              return subLanes.map((laneTasks, laneIdx) => (
                <div
                  key={`parallel-${laneIdx}`}
                  className="flex-1 relative"
                  style={{ borderLeft: '1px solid rgba(255,255,255,0.04)' }}
                >
                  {/* Hour grid lines */}
                  {hours.map((hour) => (
                    <div
                      key={hour}
                      className="absolute left-0 right-0"
                      style={{
                        top: `${(hour - START_HOUR) * HOUR_HEIGHT}px`,
                        height: '1px',
                        background: 'rgba(255,255,255,0.03)',
                      }}
                    />
                  ))}
                  {/* Half-hour grid lines */}
                  {hours.map((hour) => (
                    <div
                      key={`half-${hour}`}
                      className="absolute left-0 right-0"
                      style={{
                        top: `${(hour - START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2}px`,
                        height: '1px',
                        background: 'rgba(255,255,255,0.015)',
                      }}
                    />
                  ))}

                  {/* Drop zones */}
                  {hours.map((hour) => (
                    <div key={`drop-parallel-${laneIdx}-${hour}`}>
                      <DroppableSlot hour={hour} half={0} laneId={`parallel-${laneIdx}`} />
                      <DroppableSlot hour={hour} half={1} laneId={`parallel-${laneIdx}`} />
                    </div>
                  ))}

                  {/* Task blocks */}
                  {laneTasks.map((task) => (
                    <TimeBlock
                      key={task.id}
                      task={task}
                      hourHeight={HOUR_HEIGHT}
                      startHour={START_HOUR}
                      onClick={onTaskClick}
                      onComplete={setCompletionTask}
                      onSendToTomorrow={onSendToTomorrow}
                    />
                  ))}

                  {/* Current time indicator */}
                  {laneIdx === 0 && isToday && <CurrentTimeLine />}
                </div>
              ));
            })()}
          </div>
        </div>

        {/* Unscheduled pool */}
        <div className="opacity-0 animate-fade-slide-up stagger-3">
          <UnscheduledPool tasks={unscheduled} allTasks={[...selfLane, ...parallelLane, ...unscheduled]} onComplete={setCompletionTask} onTaskClick={onTaskClick} />
        </div>

        {/* Auto schedule modal */}
        <AutoScheduleModal
          isOpen={autoScheduleOpen}
          onClose={() => setAutoScheduleOpen(false)}
          date={date}
          onSchedule={onAutoSchedule}
          calendarConnected={calendarConnected}
          calendarEvents={calendarEvents}
          onConnectCalendar={onConnectCalendar}
          workSettings={workSettings}
          onSaveWorkSettings={onSaveWorkSettings}
        />

        {/* Completion modal */}
        {onCompleteTask && (
          <CompletionModal
            isOpen={completionTask !== null}
            onClose={() => setCompletionTask(null)}
            task={completionTask}
            onComplete={onCompleteTask}
            onInterrupt={onInterruptTask}
          />
        )}
      </div>
    </DndContext>
  );
}
