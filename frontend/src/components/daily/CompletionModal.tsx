import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import type { Task } from '../../types/task.ts';
import { Modal } from '../common/Modal.tsx';
import { Clock } from 'lucide-react';

type Mode = 'complete' | 'interrupt';

interface CompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  onComplete: (taskId: number, actualMinutes: number, bottleneckNote?: string) => Promise<void>;
  onInterrupt?: (taskId: number, actualMinutes: number, bottleneckNote?: string) => Promise<void>;
}

const inputStyle = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.06)',
  color: '#c0c0d0',
};

const inputFocusHandlers = {
  onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    e.currentTarget.style.borderColor = 'rgba(246,173,85,0.3)';
    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(246,173,85,0.08)';
  },
  onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
    e.currentTarget.style.boxShadow = 'none';
  },
};

export function CompletionModal({ isOpen, onClose, task, onComplete, onInterrupt }: CompletionModalProps) {
  const [mode, setMode] = useState<Mode>('complete');
  const [actualMinutes, setActualMinutes] = useState('');
  const [bottleneckNote, setBottleneckNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && task) {
      setMode('complete');
      setActualMinutes(task.estimated_minutes?.toString() ?? '');
      setBottleneckNote('');
    }
  }, [isOpen, task]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!task || !actualMinutes) return;

    setSubmitting(true);
    try {
      const note = bottleneckNote.trim() || undefined;
      const minutes = parseInt(actualMinutes, 10);
      if (mode === 'interrupt' && onInterrupt) {
        await onInterrupt(task.id, minutes, note);
      } else {
        await onComplete(task.id, minutes, note);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClasses = 'w-full px-3 py-2.5 text-[13px] rounded-lg transition-all duration-150 outline-none placeholder:text-[#3a3a52]';
  const labelClasses = 'block text-[10px] font-semibold tracking-wider uppercase mb-1.5';

  const remainingMinutes = (task?.estimated_minutes ?? 30) - (parseInt(actualMinutes, 10) || 0);

  const modeButtonStyle = (active: boolean, color: 'orange' | 'purple') => {
    if (active) {
      return color === 'orange'
        ? { background: 'rgba(246,173,85,0.15)', color: '#F6AD55', border: '1px solid rgba(246,173,85,0.3)' }
        : { background: 'rgba(129,140,248,0.15)', color: '#818CF8', border: '1px solid rgba(129,140,248,0.3)' };
    }
    return {
      background: 'rgba(255,255,255,0.03)',
      color: '#6b6b88',
      border: '1px solid rgba(255,255,255,0.06)',
    };
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={mode === 'complete' ? 'タスク完了' : '一時停止'}>
      {task && (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Mode toggle */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('complete')}
              className="flex-1 px-3 py-2 text-[12px] font-semibold rounded-lg transition-all duration-150"
              style={modeButtonStyle(mode === 'complete', 'orange')}
            >
              Complete
            </button>
            <button
              type="button"
              onClick={() => setMode('interrupt')}
              className="flex-1 px-3 py-2 text-[12px] font-semibold rounded-lg transition-all duration-150"
              style={modeButtonStyle(mode === 'interrupt', 'purple')}
            >
              Pause
            </button>
          </div>

          {/* Task title */}
          <div
            className="px-4 py-3 rounded-lg"
            style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.04)',
            }}
          >
            <span
              className="text-[13px] font-semibold font-display"
              style={{ color: '#e8e8f0' }}
            >
              {task.title}
            </span>
            {task.estimated_minutes != null && (
              <div
                className="flex items-center gap-1 mt-1.5"
                style={{ color: '#6b6b88' }}
              >
                <Clock size={10} />
                <span className="text-[10px] font-medium">
                  見積: {task.estimated_minutes}分
                </span>
              </div>
            )}
          </div>

          {/* Actual minutes */}
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>
              {mode === 'complete' ? '実績時間 (分)' : '実績時間（これまで） (分)'}{' '}
              <span style={{ color: '#F87171' }}>*</span>
            </label>
            <input
              type="number"
              value={actualMinutes}
              onChange={(e) => setActualMinutes(e.target.value)}
              placeholder={mode === 'complete' ? '実際にかかった時間' : 'これまでにかかった時間'}
              min={1}
              className={inputClasses}
              style={inputStyle}
              {...inputFocusHandlers}
              required
            />
          </div>

          {/* Remaining time (interrupt mode only) */}
          {mode === 'interrupt' && actualMinutes && (
            <div
              className="px-4 py-2.5 rounded-lg text-[12px] font-medium"
              style={
                remainingMinutes > 0
                  ? { background: 'rgba(129,140,248,0.08)', color: '#818CF8', border: '1px solid rgba(129,140,248,0.15)' }
                  : { background: 'rgba(248,113,113,0.08)', color: '#F87171', border: '1px solid rgba(248,113,113,0.15)' }
              }
            >
              {remainingMinutes > 0
                ? `${(parseInt(actualMinutes, 10) || 0)} min progressed — ${remainingMinutes} min to go`
                : 'Fully progressed — consider marking as done'}
            </div>
          )}

          {/* Bottleneck note / Interruption reason */}
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>
              {mode === 'complete' ? 'ボトルネック・メモ' : '一時停止メモ'}
            </label>
            <textarea
              value={bottleneckNote}
              onChange={(e) => setBottleneckNote(e.target.value)}
              placeholder={mode === 'complete' ? '振り返りメモ...' : '後で再開するためのメモ...'}
              rows={3}
              className={`${inputClasses} resize-none`}
              style={inputStyle}
              {...inputFocusHandlers}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88', background: 'rgba(255,255,255,0.03)' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}
            >
              キャンセル
            </button>
            {mode === 'complete' ? (
              <button
                type="submit"
                disabled={submitting || !actualMinutes}
                className="px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
                style={{
                  background: 'linear-gradient(135deg, #10B981, #059669)',
                  color: '#0a0a0f',
                  boxShadow: '0 4px 16px rgba(16,185,129,0.25)',
                }}
                onMouseEnter={(e) => {
                  if (!submitting && actualMinutes) {
                    e.currentTarget.style.boxShadow = '0 6px 24px rgba(16,185,129,0.35)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = '0 4px 16px rgba(16,185,129,0.25)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {submitting ? '処理中...' : '完了にする'}
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || !actualMinutes}
                className="px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
                style={{
                  background: 'linear-gradient(135deg, #818CF8, #6366F1)',
                  color: '#0a0a0f',
                  boxShadow: '0 4px 16px rgba(129,140,248,0.25)',
                }}
                onMouseEnter={(e) => {
                  if (!submitting && actualMinutes) {
                    e.currentTarget.style.boxShadow = '0 6px 24px rgba(129,140,248,0.35)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = '0 4px 16px rgba(129,140,248,0.25)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {submitting ? '処理中...' : 'Pause & Continue Later'}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
