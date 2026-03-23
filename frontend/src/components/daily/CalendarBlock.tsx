import type { CalendarEvent } from '../../types/task.ts';
import { CalendarDays, Clock, MapPin } from 'lucide-react';

interface CalendarBlockProps {
  event: CalendarEvent;
  hourHeight: number;
  startHour: number;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function formatTime(time: string): string {
  return time.slice(0, 5);
}

export function CalendarBlock({ event, hourHeight, startHour }: CalendarBlockProps) {
  const startMin = timeToMinutes(event.start);
  const endMin = timeToMinutes(event.end);
  const durationMin = endMin - startMin;
  const offsetMin = startMin - startHour * 60;

  const top = (offsetMin / 60) * hourHeight;
  const height = Math.max((durationMin / 60) * hourHeight, 28);

  return (
    <div
      className="absolute left-1 right-1 rounded-lg overflow-hidden pointer-events-none select-none"
      style={{
        top: `${top}px`,
        height: `${height}px`,
        background: 'rgba(107,107,136,0.08)',
        borderLeft: '3px solid #6b6b88',
        minHeight: '28px',
        opacity: 0.85,
      }}
    >
      {/* Diagonal stripe overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.07]"
        style={{
          backgroundImage: `repeating-linear-gradient(
            135deg,
            #6b6b88,
            #6b6b88 2px,
            transparent 2px,
            transparent 8px
          )`,
        }}
      />

      <div className="relative px-2.5 py-1.5 h-full flex flex-col justify-center gap-0.5">
        {/* Title row */}
        <div className="flex items-center gap-1.5">
          <CalendarDays
            size={10}
            style={{ color: '#6b6b88', flexShrink: 0 }}
          />
          <div
            className="text-[11px] font-semibold leading-tight truncate font-display"
            style={{ color: '#9090a8' }}
          >
            {event.title}
          </div>
        </div>

        {/* Time + location (only show if enough space) */}
        {height >= 48 && (
          <div className="flex items-center gap-2">
            <span
              className="text-[9px] font-medium flex items-center gap-1"
              style={{ color: '#6b6b88' }}
            >
              <Clock size={8} />
              {formatTime(event.start)} - {formatTime(event.end)}
            </span>

            {event.location && (
              <span
                className="text-[9px] font-medium flex items-center gap-1 truncate"
                style={{ color: '#6b6b88' }}
              >
                <MapPin size={8} />
                {event.location}
              </span>
            )}

            {/* Calendar badge */}
            <span
              className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
              style={{
                background: 'rgba(107,107,136,0.12)',
                color: '#6b6b88',
              }}
            >
              Cal
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
