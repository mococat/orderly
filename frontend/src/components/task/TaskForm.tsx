import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import type {
  Task,
  Category,
  Status,
  ConcentrationCost,
  ExecutionType,
  SubtaskExecution,
  CreateTaskRequest,
} from '../../types/task.ts';
import {
  ALL_CATEGORIES,
  ALL_STATUSES,
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  STATUS_LABELS,
  CONCENTRATION_LABELS,
  EXECUTION_TYPE_LABELS,
} from '../../types/task.ts';
import { Modal } from '../common/Modal.tsx';
import { ArrowLeft, Trash2, Copy } from 'lucide-react';

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTaskRequest) => Promise<void>;
  onDelete?: (taskId: number) => Promise<void>;
  onDuplicate?: (data: CreateTaskRequest) => Promise<void>;
  editingTask?: Task | null;
  allTasks: Task[];
}

// === Category Presets ===
interface CategoryPreset {
  concentration_cost: ConcentrationCost;
  execution_type: ExecutionType;
  estimated_minutes?: number;
  is_blocking_others?: boolean;
  placeholder: string;
}

const CATEGORY_PRESETS: Record<Category, CategoryPreset> = {
  implementation_backend: {
    concentration_cost: 'high',
    execution_type: 'ai',
    estimated_minutes: 60,
    placeholder: 'API実装、DB設計...',
  },
  implementation_frontend: {
    concentration_cost: 'high',
    execution_type: 'ai',
    estimated_minutes: 60,
    placeholder: 'コンポーネント実装、画面修正...',
  },
  implementation_infra: {
    concentration_cost: 'high',
    execution_type: 'ai',
    estimated_minutes: 45,
    placeholder: 'Terraform、K8s設定...',
  },
  design: {
    concentration_cost: 'high',
    execution_type: 'self',
    estimated_minutes: 60,
    placeholder: 'DB設計、API設計、アーキテクチャ...',
  },
  review: {
    concentration_cost: 'medium',
    execution_type: 'self',
    estimated_minutes: 30,
    placeholder: 'PR #xxx レビュー...',
  },
  issue_management: {
    concentration_cost: 'low',
    execution_type: 'ai',
    estimated_minutes: 15,
    placeholder: 'Issue作成、整理...',
  },
  delegate_ask: {
    concentration_cost: 'low',
    execution_type: 'delegate',
    estimated_minutes: 10,
    placeholder: '〇〇さんに△△を依頼...',
  },
  reply: {
    concentration_cost: 'low',
    execution_type: 'self',
    estimated_minutes: 10,
    placeholder: 'Slack返信、メール対応...',
  },
  routine: {
    concentration_cost: 'low',
    execution_type: 'self',
    estimated_minutes: 30,
    placeholder: '週報、日報、定例準備...',
  },
  meeting: {
    concentration_cost: 'low',
    execution_type: 'self',
    estimated_minutes: 60,
    placeholder: '定例MTG、1on1...',
  },
};

const concentrationOptions: ConcentrationCost[] = ['low', 'medium', 'high'];
const executionOptions: ExecutionType[] = ['self', 'ai', 'delegate'];

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

const inputStyle = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.06)',
  color: '#c0c0d0',
};

const inputFocusHandlers = {
  onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.currentTarget.style.borderColor = 'rgba(246,173,85,0.3)';
    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(246,173,85,0.08)';
  },
  onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)';
    e.currentTarget.style.boxShadow = 'none';
  },
};

// Collect a task's own ID and all descendant IDs to prevent circular parent assignment
function getDescendantIds(taskId: number, tasks: Task[]): Set<number> {
  const ids = new Set<number>([taskId]);
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const t of tasks) {
      if (t.parent_id === current && !ids.has(t.id)) {
        ids.add(t.id);
        queue.push(t.id);
      }
    }
  }
  return ids;
}

export function TaskForm({ isOpen, onClose, onSubmit, onDelete, onDuplicate, editingTask, allTasks }: TaskFormProps) {
  // Step 1 = category select, Step 2 = detail form
  const [step, setStep] = useState<1 | 2>(1);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('implementation_backend');
  const [status, setStatus] = useState<Status>('todo');
  const [deadline, setDeadline] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [scheduleAfter, setScheduleAfter] = useState('');
  const [isBlockingOthers, setIsBlockingOthers] = useState(false);
  const [concentrationCost, setConcentrationCost] = useState<ConcentrationCost>('medium');
  const [executionType, setExecutionType] = useState<ExecutionType>('self');
  const [parentId, setParentId] = useState('');
  const [assignedDate, setAssignedDate] = useState('');
  const [subtaskExecution, setSubtaskExecution] = useState<SubtaskExecution>('parallel');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingTask) {
      // Edit mode: skip step 1, go straight to form
      setStep(2);
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setCategory(editingTask.category);
      setStatus(editingTask.status);
      setDeadline(toDatetimeLocalValue(editingTask.deadline));
      setEstimatedMinutes(editingTask.estimated_minutes?.toString() ?? '');
      setScheduleAfter(editingTask.schedule_after ?? '');
      setIsBlockingOthers(editingTask.is_blocking_others);
      setConcentrationCost(editingTask.concentration_cost);
      setExecutionType(editingTask.execution_type);
      setParentId(editingTask.parent_id?.toString() ?? '');
      setAssignedDate(editingTask.assigned_date ?? '');
      setSubtaskExecution(editingTask.subtask_execution ?? 'parallel');
    } else {
      // New task: start at step 1
      setStep(1);
      setTitle('');
      setDescription('');
      setCategory('implementation_backend');
      setStatus('todo');
      setDeadline('');
      setEstimatedMinutes('');
      setScheduleAfter('');
      setIsBlockingOthers(false);
      setConcentrationCost('medium');
      setExecutionType('self');
      setParentId('');
      setAssignedDate(new Date().toISOString().slice(0, 10));
      setSubtaskExecution('parallel');
    }
  }, [editingTask, isOpen]);

  const selectCategory = (cat: Category) => {
    setCategory(cat);
    // Apply presets
    const preset = CATEGORY_PRESETS[cat];
    setConcentrationCost(preset.concentration_cost);
    setExecutionType(preset.execution_type);
    if (preset.estimated_minutes) {
      setEstimatedMinutes(preset.estimated_minutes.toString());
    }
    setIsBlockingOthers(preset.is_blocking_others ?? false);
    setStep(2);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      const data: CreateTaskRequest = {
        title: title.trim(),
        category,
        status,
        concentration_cost: concentrationCost,
        execution_type: executionType,
        is_blocking_others: isBlockingOthers,
      };
      if (description.trim()) data.description = description.trim();
      if (deadline) data.deadline = new Date(deadline).toISOString();
      if (estimatedMinutes) data.estimated_minutes = parseInt(estimatedMinutes, 10);
      if (scheduleAfter) data.schedule_after = scheduleAfter;
      if (parentId) data.parent_id = parseInt(parentId, 10);
      if (assignedDate) data.assigned_date = assignedDate;
      data.subtask_execution = subtaskExecution;

      await onSubmit(data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClasses = 'w-full px-3 py-2.5 text-[13px] rounded-lg transition-all duration-150 outline-none placeholder:text-[#3a3a52]';
  const labelClasses = 'block text-[10px] font-semibold tracking-wider uppercase mb-1.5';

  // === Step Indicator (create mode only) ===
  const StepIndicator = ({ currentStep }: { currentStep: 1 | 2 }) => {
    if (editingTask) return null;
    const stepLabel = currentStep === 1 ? 'Select Category' : 'Task Details';
    return (
      <div className="flex items-center justify-center gap-3 mb-4 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
        {/* Dot 1 */}
        <div
          className="w-2 h-2 rounded-full transition-all duration-300"
          style={{
            background: currentStep === 1 ? '#818CF8' : '#3a3a52',
            boxShadow: currentStep === 1 ? '0 0 8px rgba(129,140,248,0.4)' : 'none',
          }}
        />
        {/* Connector */}
        <div className="w-6 h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />
        {/* Dot 2 */}
        <div
          className="w-2 h-2 rounded-full transition-all duration-300"
          style={{
            background: currentStep === 2 ? '#818CF8' : '#3a3a52',
            boxShadow: currentStep === 2 ? '0 0 8px rgba(129,140,248,0.4)' : 'none',
          }}
        />
        {/* Label */}
        <span className="text-[11px] font-medium ml-2" style={{ color: '#6b6b88' }}>
          Step {currentStep} of 2 — {stepLabel}
        </span>
      </div>
    );
  };

  // === Step 1: Category Selection ===
  if (step === 1 && !editingTask) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="New Task — Select Category">
        <StepIndicator currentStep={1} />
        <div className="grid grid-cols-3 gap-2.5">
          {ALL_CATEGORIES.map((cat, i) => {
            const catColor = CATEGORY_COLORS[cat];
            const preset = CATEGORY_PRESETS[cat];
            return (
              <button
                key={cat}
                onClick={() => selectCategory(cat)}
                className="btn-press group relative rounded-xl p-4 text-left transition-all duration-200 opacity-0 animate-fade-slide-up"
                style={{
                  animationDelay: `${i * 0.03}s`,
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.04)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = catColor.bg;
                  e.currentTarget.style.borderColor = catColor.dot + '30';
                  e.currentTarget.style.boxShadow = `0 4px 20px ${catColor.glow}`;
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.04)';
                  e.currentTarget.style.boxShadow = 'none';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {/* Category dot */}
                <span
                  className="inline-block w-2 h-2 rounded-full mb-2"
                  style={{ background: catColor.dot, boxShadow: `0 0 8px ${catColor.glow}` }}
                />
                {/* Category name */}
                <p
                  className="text-[12px] font-bold font-display"
                  style={{ color: catColor.text }}
                >
                  {CATEGORY_LABELS[cat]}
                </p>
                {/* Preset hints */}
                <div className="flex items-center gap-1.5 mt-2">
                  <span
                    className="text-[9px] font-medium px-1.5 py-0.5 rounded"
                    style={{ background: 'rgba(255,255,255,0.04)', color: '#3a3a52' }}
                  >
                    {EXECUTION_TYPE_LABELS[preset.execution_type]}
                  </span>
                  <span
                    className="text-[9px] font-medium px-1.5 py-0.5 rounded"
                    style={{ background: 'rgba(255,255,255,0.04)', color: '#3a3a52' }}
                  >
                    {CONCENTRATION_LABELS[preset.concentration_cost]}
                  </span>
                  {preset.estimated_minutes && (
                    <span
                      className="text-[9px] font-medium px-1.5 py-0.5 rounded"
                      style={{ background: 'rgba(255,255,255,0.04)', color: '#3a3a52' }}
                    >
                      {preset.estimated_minutes}m
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    );
  }

  // === Step 2: Detail Form ===
  const catColor = CATEGORY_COLORS[category];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTask ? 'Edit Task' : 'New Task'}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Step indicator (create mode only) */}
        <StepIndicator currentStep={2} />

        {/* Back to category select (only for new tasks) */}
        {!editingTask && (
          <div className="flex items-center gap-3 pb-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex items-center gap-1.5 text-[11px] font-medium rounded-lg px-2.5 py-1.5 transition-all duration-150"
              style={{ color: '#6b6b88', background: 'rgba(255,255,255,0.03)' }}
              onMouseEnter={(e) => { e.currentTarget.style.color = '#c0c0d0'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = '#6b6b88'; }}
            >
              <ArrowLeft size={12} />
              Back
            </button>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold"
              style={{ background: catColor.bg, color: catColor.text }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: catColor.dot, boxShadow: `0 0 6px ${catColor.glow}` }}
              />
              {CATEGORY_LABELS[category]}
            </span>
          </div>
        )}

        {/* Title */}
        <div>
          <label className={labelClasses} style={{ color: '#6b6b88' }}>
            Title <span style={{ color: '#F87171' }}>*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={CATEGORY_PRESETS[category].placeholder}
            className={inputClasses}
            style={inputStyle}
            {...inputFocusHandlers}
            autoFocus
            required
          />
        </div>

        {/* Description */}
        <div>
          <label className={labelClasses} style={{ color: '#6b6b88' }}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add details..."
            rows={2}
            className={`${inputClasses} resize-none`}
            style={inputStyle}
            {...inputFocusHandlers}
          />
        </div>

        {/* Category (editable, for edit mode) + Status */}
        {editingTask && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClasses} style={{ color: '#6b6b88' }}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={inputClasses}
                style={{ ...inputStyle, appearance: 'none' as const }}
                {...inputFocusHandlers}
              >
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_LABELS[cat]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClasses} style={{ color: '#6b6b88' }}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Status)}
                className={inputClasses}
                style={{ ...inputStyle, appearance: 'none' as const }}
                {...inputFocusHandlers}
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Deadline + Estimated + Schedule After */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Deadline</label>
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={inputClasses}
              style={inputStyle}
              {...inputFocusHandlers}
            />
          </div>
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Est. Minutes</label>
            <input
              type="number"
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              placeholder="60"
              min={1}
              className={inputClasses}
              style={inputStyle}
              {...inputFocusHandlers}
            />
          </div>
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Schedule After</label>
            <input
              type="time"
              value={scheduleAfter}
              onChange={(e) => setScheduleAfter(e.target.value)}
              className={inputClasses}
              style={inputStyle}
              {...inputFocusHandlers}
            />
          </div>
        </div>

        {/* Concentration + Execution type */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Focus Level</label>
            <div className="flex gap-1.5">
              {concentrationOptions.map((cc) => (
                <button
                  key={cc}
                  type="button"
                  onClick={() => setConcentrationCost(cc)}
                  className="flex-1 px-3 py-2 rounded-lg text-[11px] font-medium transition-all duration-150"
                  style={{
                    background: concentrationCost === cc ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.03)',
                    color: concentrationCost === cc ? '#F6AD55' : '#6b6b88',
                    border: `1px solid ${concentrationCost === cc ? 'rgba(246,173,85,0.2)' : 'rgba(255,255,255,0.04)'}`,
                  }}
                >
                  {CONCENTRATION_LABELS[cc]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Execution</label>
            <div className="flex gap-1.5">
              {executionOptions.map((et) => (
                <button
                  key={et}
                  type="button"
                  onClick={() => setExecutionType(et)}
                  className="flex-1 px-3 py-2 rounded-lg text-[11px] font-medium transition-all duration-150"
                  style={{
                    background: executionType === et ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.03)',
                    color: executionType === et ? '#F6AD55' : '#6b6b88',
                    border: `1px solid ${executionType === et ? 'rgba(246,173,85,0.2)' : 'rgba(255,255,255,0.04)'}`,
                  }}
                >
                  {EXECUTION_TYPE_LABELS[et]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Parent + Assigned date */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Parent Task</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className={inputClasses}
              style={{ ...inputStyle, appearance: 'none' as const }}
              {...inputFocusHandlers}
            >
              <option value="">None</option>
              {(() => {
                const excludeIds = editingTask ? getDescendantIds(editingTask.id, allTasks) : new Set<number>();
                // Build depth map for indentation
                const depthMap = new Map<number, number>();
                const getDepth = (t: Task): number => {
                  if (depthMap.has(t.id)) return depthMap.get(t.id)!;
                  if (!t.parent_id) { depthMap.set(t.id, 0); return 0; }
                  const parent = allTasks.find(p => p.id === t.parent_id);
                  const d = parent ? getDepth(parent) + 1 : 0;
                  depthMap.set(t.id, d);
                  return d;
                };
                return allTasks
                  .filter((t) => !excludeIds.has(t.id))
                  .map((t) => {
                    const depth = getDepth(t);
                    const prefix = depth > 0 ? '　'.repeat(depth) + '└ ' : '';
                    return (
                      <option key={t.id} value={t.id}>{prefix}{t.title}</option>
                    );
                  });
              })()}
            </select>
          </div>
          <div>
            <label className={labelClasses} style={{ color: '#6b6b88' }}>Assigned Date</label>
            <input
              type="date"
              value={assignedDate}
              onChange={(e) => setAssignedDate(e.target.value)}
              className={inputClasses}
              style={inputStyle}
              {...inputFocusHandlers}
            />
          </div>
        </div>

        {/* Blocking toggle */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsBlockingOthers(!isBlockingOthers)}
            className="relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200"
            style={{
              background: isBlockingOthers
                ? 'linear-gradient(90deg, #F6AD55, #ED8936)'
                : 'rgba(255,255,255,0.06)',
              boxShadow: isBlockingOthers ? '0 0 12px rgba(246,173,85,0.3)' : 'none',
            }}
          >
            <span
              className="inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200"
              style={{
                transform: isBlockingOthers ? 'translateX(22px)' : 'translateX(4px)',
                boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
              }}
            />
          </button>
          <span className="text-[12px] font-medium" style={{ color: isBlockingOthers ? '#F6AD55' : '#6b6b88' }}>
            Blocking others
          </span>
        </div>

        {/* Subtask execution mode */}
        <div>
          <label className={labelClasses} style={{ color: '#6b6b88' }}>Subtask Execution</label>
          <div className="flex gap-1.5">
            {(['parallel', 'sequential'] as SubtaskExecution[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSubtaskExecution(mode)}
                className="flex-1 px-3 py-2 rounded-lg text-[11px] font-medium transition-all duration-150"
                style={{
                  background: subtaskExecution === mode ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.03)',
                  color: subtaskExecution === mode ? '#F6AD55' : '#6b6b88',
                  border: `1px solid ${subtaskExecution === mode ? 'rgba(246,173,85,0.2)' : 'rgba(255,255,255,0.04)'}`,
                }}
              >
                {mode === 'parallel' ? 'Parallel' : 'Sequential'}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[10px]" style={{ color: '#4a4a60' }}>
            {subtaskExecution === 'parallel'
              ? 'Subtasks can run simultaneously'
              : 'Subtasks run in sort order, one after another'}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
          {/* Delete button - edit mode only */}
          {editingTask && onDelete && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${editingTask.title}"?`)) {
                  void onDelete(editingTask.id);
                  onClose();
                }
              }}
              className="btn-press inline-flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88', background: 'rgba(255,255,255,0.03)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,107,107,0.12)';
                e.currentTarget.style.color = '#FF6B6B';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                e.currentTarget.style.color = '#6b6b88';
              }}
            >
              <Trash2 size={13} />
              Delete
            </button>
          )}
          {editingTask && onDuplicate && (
            <button
              type="button"
              onClick={async () => {
                const data: CreateTaskRequest = {
                  title: title.trim() + ' (copy)',
                  category,
                  status: 'todo',
                  concentration_cost: concentrationCost,
                  execution_type: executionType,
                  is_blocking_others: isBlockingOthers,
                  subtask_execution: subtaskExecution,
                };
                if (description.trim()) data.description = description.trim();
                if (deadline) data.deadline = new Date(deadline).toISOString();
                if (estimatedMinutes) data.estimated_minutes = parseInt(estimatedMinutes, 10);
                if (scheduleAfter) data.schedule_after = scheduleAfter;
                if (parentId) data.parent_id = parseInt(parentId, 10);
                if (assignedDate) data.assigned_date = assignedDate;
                await onDuplicate(data);
                onClose();
              }}
              className="btn-press inline-flex items-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-150"
              style={{ color: '#6b6b88', background: 'rgba(255,255,255,0.03)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(129,140,248,0.12)';
                e.currentTarget.style.color = '#818CF8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                e.currentTarget.style.color = '#6b6b88';
              }}
            >
              <Copy size={13} />
              Copy
            </button>
          )}
          <div className="flex-1" />

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-150"
            style={{ color: '#6b6b88', background: 'rgba(255,255,255,0.03)' }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !title.trim()}
            className="btn-press px-5 py-2.5 text-[12px] font-semibold rounded-lg transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: 'linear-gradient(135deg, #F6AD55, #ED8936)',
              color: '#0a0a0f',
              boxShadow: '0 4px 16px rgba(246,173,85,0.25)',
            }}
            onMouseEnter={(e) => {
              if (!submitting && title.trim()) {
                e.currentTarget.style.boxShadow = '0 6px 24px rgba(246,173,85,0.35)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.boxShadow = '0 4px 16px rgba(246,173,85,0.25)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {submitting ? 'Saving...' : editingTask ? 'Update' : 'Create'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
