import type { Status } from '../../types/task.ts';
import { STATUS_LABELS, STATUS_COLORS } from '../../types/task.ts';

interface StatusBadgeProps {
  status: Status;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const colors = STATUS_COLORS[status];
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full ${sizeClasses}`}
      style={{ background: colors.bg, color: colors.text }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full animate-pulse"
        style={{
          background: colors.dot,
          boxShadow: `0 0 8px ${colors.glow}, 0 0 3px ${colors.dot}`,
          animationDuration: status === 'ai_running' ? '1.5s' : '3s',
        }}
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
