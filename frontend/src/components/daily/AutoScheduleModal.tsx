import { useState, useEffect } from 'react';
import { Modal } from '../common/Modal.tsx';
import { Plus, Trash2, Zap, Loader2, CalendarDays, Save } from 'lucide-react';
import type { BlockedTime, CalendarEvent, WorkSettings } from '../../types/task.ts';

interface AutoScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  date: string;
  onSchedule: (blockedTimes?: BlockedTime[], workStart?: string, workEnd?: string) => Promise<void>;
  calendarConnected?: boolean;
  calendarEvents?: CalendarEvent[];
  onConnectCalendar?: (url: string) => Promise<void>;
  workSettings?: WorkSettings;
  onSaveWorkSettings?: (settings: WorkSettings) => Promise<void>;
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(21, 21, 32, 0.8)',
  border: '1px solid rgba(255,255,255,0.06)',
  color: '#e8e8f0',
  borderRadius: '8px',
  padding: '8px 12px',
  fontSize: '13px',
  fontFamily: "'DM Sans', system-ui, sans-serif",
  outline: 'none',
  width: '100%',
};

const TIME_OPTIONS_30MIN = Array.from({ length: 33 }, (_, i) => {
  const h = Math.floor((i * 30 + 7 * 60) / 60);
  const m = (i * 30 + 7 * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}).filter((t) => t <= '23:30');

export function AutoScheduleModal({ isOpen, onClose, date, onSchedule, calendarConnected, calendarEvents, onConnectCalendar, workSettings, onSaveWorkSettings }: AutoScheduleModalProps) {
  const [workStart, setWorkStart] = useState(workSettings?.work_start || '09:00');
  const [workEnd, setWorkEnd] = useState(workSettings?.work_end || '18:00');
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Sync with loaded work settings
  useEffect(() => {
    if (workSettings) {
      setWorkStart(workSettings.work_start);
      setWorkEnd(workSettings.work_end);
    }
  }, [workSettings]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTime[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ scheduled: number; unscheduled: number } | null>(null);
  const [icalInputValue, setIcalInputValue] = useState('');
  const [connectingCalendar, setConnectingCalendar] = useState(false);
  const [connectError, setConnectError] = useState('');

  const addBlockedTime = () => {
    setBlockedTimes([...blockedTimes, { start: '12:00', end: '13:00', label: '' }]);
  };

  const removeBlockedTime = (index: number) => {
    setBlockedTimes(blockedTimes.filter((_, i) => i !== index));
  };

  const updateBlockedTime = (index: number, field: keyof BlockedTime, value: string) => {
    const updated = [...blockedTimes];
    updated[index] = { ...updated[index], [field]: value };
    setBlockedTimes(updated);
  };

  const handleSchedule = async () => {
    setLoading(true);
    setResult(null);
    try {
      // Merge manual blocked times + calendar events (non-all-day) into one list
      const allBlocked: BlockedTime[] = [...blockedTimes];
      if (calendarEvents) {
        for (const evt of calendarEvents) {
          if (!evt.all_day && evt.start && evt.end && evt.start !== evt.end) {
            allBlocked.push({ start: evt.start, end: evt.end, label: evt.title || 'Calendar Event' });
          }
        }
      }
      await onSchedule(allBlocked.length > 0 ? allBlocked : undefined, workStart, workEnd);
      setResult({ scheduled: 0, unscheduled: 0 }); // The parent refreshes data
      onClose();
    } catch {
      // error handled by parent
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Auto Schedule">
      <div className="space-y-5">
        {/* Date display */}
        <div>
          <label
            className="block text-[10px] font-bold uppercase tracking-widest mb-2"
            style={{ color: '#6b6b88' }}
          >
            Date
          </label>
          <div
            className="px-3 py-2 rounded-lg text-[13px] font-medium"
            style={{ background: 'rgba(21, 21, 32, 0.8)', color: '#e8e8f0', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            {date}
          </div>
        </div>

        {/* Work hours */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              className="text-[10px] font-bold uppercase tracking-widest"
              style={{ color: '#6b6b88' }}
            >
              Work Hours
            </label>
            {onSaveWorkSettings && settingsDirty && (
              <button
                onClick={async () => {
                  setSavingSettings(true);
                  try {
                    await onSaveWorkSettings({ work_start: workStart, work_end: workEnd });
                    setSettingsDirty(false);
                  } finally {
                    setSavingSettings(false);
                  }
                }}
                disabled={savingSettings}
                className="flex items-center gap-1 px-2 py-1 text-[9px] font-semibold rounded-md transition-all duration-150"
                style={{
                  background: 'rgba(16,185,129,0.08)',
                  color: '#10B981',
                  border: '1px solid rgba(16,185,129,0.15)',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(16,185,129,0.15)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(16,185,129,0.08)'; }}
              >
                <Save size={9} />
                {savingSettings ? 'Saving...' : 'Save as default'}
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label
                className="block text-[9px] font-medium mb-1"
                style={{ color: '#4a4a66' }}
              >
                Start
              </label>
              <select
                value={workStart}
                onChange={(e) => { setWorkStart(e.target.value); setSettingsDirty(true); }}
                style={{ ...inputStyle, appearance: 'none' as const }}
              >
                {TIME_OPTIONS_30MIN.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label
                className="block text-[9px] font-medium mb-1"
                style={{ color: '#4a4a66' }}
              >
                End
              </label>
              <select
                value={workEnd}
                onChange={(e) => { setWorkEnd(e.target.value); setSettingsDirty(true); }}
                style={{ ...inputStyle, appearance: 'none' as const }}
              >
                {TIME_OPTIONS_30MIN.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Calendar events section */}
        <div>
          <label
            className="block text-[10px] font-bold uppercase tracking-widest mb-2"
            style={{ color: '#6b6b88' }}
          >
            Google Calendar
          </label>
          {calendarConnected ? (
            <div>
              <div
                className="flex items-center gap-1.5 mb-2 px-2.5 py-1.5 rounded-lg"
                style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.12)' }}
              >
                <div
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: '#10B981', boxShadow: '0 0 6px rgba(16,185,129,0.5)' }}
                />
                <span className="text-[10px] font-semibold" style={{ color: '#10B981' }}>
                  Connected
                </span>
                <span className="text-[10px] ml-1" style={{ color: '#6b6b88' }}>
                  — events auto-blocked
                </span>
              </div>
              {calendarEvents && calendarEvents.filter(e => !e.all_day).length > 0 && (
                <div className="space-y-1">
                  {calendarEvents.filter(e => !e.all_day).map((evt) => (
                    <div
                      key={evt.id}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-md"
                      style={{ background: 'rgba(107,107,136,0.06)', border: '1px solid rgba(107,107,136,0.08)' }}
                    >
                      <CalendarDays size={10} style={{ color: '#6b6b88', flexShrink: 0 }} />
                      <span className="text-[11px] font-medium truncate" style={{ color: '#9090a8' }}>
                        {evt.title}
                      </span>
                      <span className="text-[10px] ml-auto flex-shrink-0" style={{ color: '#6b6b88' }}>
                        {evt.start} - {evt.end}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {calendarEvents && calendarEvents.filter(e => !e.all_day).length === 0 && (
                <p className="text-[11px]" style={{ color: '#3a3a52' }}>
                  No timed events for this date.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <input
                type="url"
                value={icalInputValue}
                onChange={(e) => setIcalInputValue(e.target.value)}
                placeholder="https://calendar.google.com/calendar/ical/..."
                style={{
                  ...inputStyle,
                  border: '1px solid rgba(129,140,248,0.15)',
                  fontSize: '11px',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(129,140,248,0.35)';
                  e.currentTarget.style.boxShadow = '0 0 12px rgba(129,140,248,0.08)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(129,140,248,0.15)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              />
              <button
                onClick={async () => {
                  if (!icalInputValue.trim() || !onConnectCalendar) return;
                  setConnectingCalendar(true);
                  setConnectError('');
                  try {
                    await onConnectCalendar(icalInputValue.trim());
                    setIcalInputValue('');
                  } catch (err) {
                    setConnectError(err instanceof Error ? err.message : 'Failed to connect calendar');
                  } finally {
                    setConnectingCalendar(false);
                  }
                }}
                disabled={connectingCalendar || !icalInputValue.trim()}
                className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-lg transition-all duration-150 w-full justify-center"
                style={{
                  color: connectingCalendar || !icalInputValue.trim() ? '#3a3a52' : '#10B981',
                  border: `1px solid ${connectingCalendar || !icalInputValue.trim() ? 'rgba(107,107,136,0.1)' : 'rgba(16,185,129,0.2)'}`,
                  background: connectingCalendar || !icalInputValue.trim() ? 'transparent' : 'rgba(16,185,129,0.06)',
                  cursor: connectingCalendar || !icalInputValue.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                <CalendarDays size={12} />
                {connectingCalendar ? 'Connecting...' : 'Connect Google Calendar'}
              </button>
              {connectError && (
                <p className="text-[10px]" style={{ color: '#FF6B6B' }}>
                  {connectError}
                </p>
              )}
              <p className="text-[10px]" style={{ color: '#3a3a52' }}>
                Paste your Google Calendar secret iCal URL above.
              </p>
            </div>
          )}
        </div>

        {/* Blocked times */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              className="text-[10px] font-bold uppercase tracking-widest"
              style={{ color: '#6b6b88' }}
            >
              Blocked Times
            </label>
            <button
              onClick={addBlockedTime}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-md transition-all duration-150"
              style={{
                background: 'rgba(129,140,248,0.08)',
                color: '#818CF8',
                border: '1px solid rgba(129,140,248,0.15)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(129,140,248,0.15)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(129,140,248,0.08)';
              }}
            >
              <Plus size={10} />
              Add Block
            </button>
          </div>

          {blockedTimes.length === 0 && (
            <p className="text-[11px]" style={{ color: '#3a3a52' }}>
              No blocked times. MTGs and breaks will not be considered.
            </p>
          )}

          <div className="space-y-2">
            {blockedTimes.map((bt, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="time"
                  value={bt.start}
                  onChange={(e) => updateBlockedTime(i, 'start', e.target.value)}
                  style={{ ...inputStyle, width: '110px', flex: 'none' }}
                />
                <span className="text-[11px]" style={{ color: '#3a3a52' }}>-</span>
                <input
                  type="time"
                  value={bt.end}
                  onChange={(e) => updateBlockedTime(i, 'end', e.target.value)}
                  style={{ ...inputStyle, width: '110px', flex: 'none' }}
                />
                <input
                  type="text"
                  value={bt.label}
                  onChange={(e) => updateBlockedTime(i, 'label', e.target.value)}
                  placeholder="Label (e.g. MTG)"
                  style={inputStyle}
                />
                <button
                  onClick={() => removeBlockedTime(i)}
                  className="p-1.5 rounded-md flex-shrink-0 transition-all duration-150"
                  style={{ color: '#3a3a52' }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = '#FF6B6B';
                    e.currentTarget.style.background = 'rgba(255,107,107,0.08)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = '#3a3a52';
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Result message */}
        {result && (
          <div
            className="px-3 py-2 rounded-lg text-[12px]"
            style={{ background: 'rgba(16,185,129,0.08)', color: '#10B981', border: '1px solid rgba(16,185,129,0.15)' }}
          >
            Scheduled {result.scheduled} tasks. {result.unscheduled > 0 && `${result.unscheduled} to schedule separately.`}
          </div>
        )}

        {/* Schedule button */}
        <button
          onClick={handleSchedule}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-[12px] font-bold rounded-lg transition-all duration-200"
          style={{
            background: loading
              ? 'rgba(129,140,248,0.08)'
              : 'linear-gradient(135deg, rgba(129,140,248,0.2), rgba(232,121,249,0.2))',
            color: loading ? '#6b6b88' : '#e8e8f0',
            border: '1px solid rgba(129,140,248,0.2)',
            boxShadow: loading ? 'none' : '0 0 20px rgba(129,140,248,0.1)',
            cursor: loading ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Scheduling...
            </>
          ) : (
            <>
              <Zap size={14} />
              Auto Schedule
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
