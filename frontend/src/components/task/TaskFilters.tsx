import { SlidersHorizontal } from 'lucide-react';
import type { Category, Status, ExecutionType } from '../../types/task.ts';
import {
  ALL_CATEGORIES,
  ALL_STATUSES,
  ALL_EXECUTION_TYPES,
  CATEGORY_LABELS,
  STATUS_LABELS,
  EXECUTION_TYPE_LABELS,
  CATEGORY_COLORS,
} from '../../types/task.ts';

export interface FilterState {
  categories: Category[];
  statuses: Status[];
  executionType: ExecutionType | null;
  sort: 'priority_score' | 'deadline' | 'created_at' | 'status';
  order: 'asc' | 'desc';
}

interface TaskFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
}

export function TaskFilters({ filters, onChange }: TaskFiltersProps) {
  const toggleCategory = (cat: Category) => {
    const next = filters.categories.includes(cat)
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    onChange({ ...filters, categories: next });
  };

  const toggleStatus = (st: Status) => {
    const next = filters.statuses.includes(st)
      ? filters.statuses.filter((s) => s !== st)
      : [...filters.statuses, st];
    onChange({ ...filters, statuses: next });
  };

  const setExecutionType = (et: ExecutionType | null) => {
    onChange({ ...filters, executionType: et });
  };

  return (
    <div
      className="rounded-xl p-5 space-y-4"
      style={{
        background: 'rgba(21, 21, 32, 0.4)',
        border: '1px solid rgba(255,255,255,0.03)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 text-[11px] font-semibold tracking-widest uppercase" style={{ color: '#6b6b88' }}>
        <SlidersHorizontal size={13} />
        Filters
      </div>

      {/* Category pills */}
      <div>
        <div className="text-[10px] font-medium tracking-wider uppercase mb-2" style={{ color: '#3a3a52' }}>
          Category
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_CATEGORIES.map((cat) => {
            const active = filters.categories.includes(cat);
            const catColor = CATEGORY_COLORS[cat];
            return (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150"
                style={{
                  background: active ? catColor.bg : 'rgba(255,255,255,0.02)',
                  color: active ? catColor.text : '#3a3a52',
                  border: `1px solid ${active ? catColor.text + '20' : 'transparent'}`,
                }}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status pills */}
      <div>
        <div className="text-[10px] font-medium tracking-wider uppercase mb-2" style={{ color: '#3a3a52' }}>
          Status
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_STATUSES.map((st) => {
            const active = filters.statuses.includes(st);
            return (
              <button
                key={st}
                onClick={() => toggleStatus(st)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150"
                style={{
                  background: active ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.02)',
                  color: active ? '#F6AD55' : '#3a3a52',
                  border: `1px solid ${active ? 'rgba(246,173,85,0.2)' : 'transparent'}`,
                }}
              >
                {STATUS_LABELS[st]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom row: Execution Type + Sort */}
      <div className="flex flex-wrap items-end gap-6">
        {/* Execution type */}
        <div>
          <div className="text-[10px] font-medium tracking-wider uppercase mb-2" style={{ color: '#3a3a52' }}>
            Exec Type
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => setExecutionType(null)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150"
              style={{
                background: filters.executionType === null ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.02)',
                color: filters.executionType === null ? '#F6AD55' : '#3a3a52',
              }}
            >
              All
            </button>
            {ALL_EXECUTION_TYPES.map((et) => (
              <button
                key={et}
                onClick={() => setExecutionType(et)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-150"
                style={{
                  background: filters.executionType === et ? 'rgba(246,173,85,0.1)' : 'rgba(255,255,255,0.02)',
                  color: filters.executionType === et ? '#F6AD55' : '#3a3a52',
                }}
              >
                {EXECUTION_TYPE_LABELS[et]}
              </button>
            ))}
          </div>
        </div>

        {/* Sort */}
        <div>
          <div className="text-[10px] font-medium tracking-wider uppercase mb-2" style={{ color: '#3a3a52' }}>
            Sort
          </div>
          <select
            value={`${filters.sort}:${filters.order}`}
            onChange={(e) => {
              const [sort, order] = e.target.value.split(':') as [FilterState['sort'], FilterState['order']];
              onChange({ ...filters, sort, order });
            }}
            className="text-[11px] px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors duration-150 appearance-none pr-8"
            style={{
              background: 'rgba(255,255,255,0.03)',
              color: '#6b6b88',
              border: '1px solid rgba(255,255,255,0.05)',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b6b88' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 8px center',
            }}
          >
            <option value="priority_score:desc">Priority High</option>
            <option value="priority_score:asc">Priority Low</option>
            <option value="deadline:asc">Deadline Soon</option>
            <option value="deadline:desc">Deadline Far</option>
            <option value="created_at:desc">Newest</option>
            <option value="created_at:asc">Oldest</option>
          </select>
        </div>
      </div>
    </div>
  );
}
