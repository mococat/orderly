import { useEffect } from 'react';
import { useMonthly } from '../hooks/useMonthly.ts';
import { MonthlyView } from '../components/monthly/MonthlyView.tsx';
import { Loader2 } from 'lucide-react';

export function MonthlyPage() {
  const { year, month, days, loading, error, fetchMonth, prevMonth, nextMonth, goThisMonth } = useMonthly();

  useEffect(() => {
    fetchMonth(year, month);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && days.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={24} className="animate-spin" style={{ color: '#38BDF8' }} />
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

      <MonthlyView
        year={year}
        month={month}
        days={days}
        onPrevMonth={prevMonth}
        onNextMonth={nextMonth}
        onThisMonth={goThisMonth}
      />
    </div>
  );
}
