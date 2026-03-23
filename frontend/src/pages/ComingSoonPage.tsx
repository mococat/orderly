import { Construction } from 'lucide-react';

interface ComingSoonPageProps {
  title: string;
}

export function ComingSoonPage({ title }: ComingSoonPageProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh]">
      <div className="relative opacity-0 animate-fade-slide-up">
        <Construction size={40} strokeWidth={1.2} style={{ color: '#222233' }} />
      </div>
      <h2
        className="mt-6 text-[22px] font-bold font-display tracking-[-0.02em] opacity-0 animate-fade-slide-up stagger-2"
        style={{ color: '#3a3a52' }}
      >
        {title}
      </h2>
      <p
        className="mt-2 text-[12px] opacity-0 animate-fade-slide-up stagger-3"
        style={{ color: '#222233' }}
      >
        Under construction
      </p>
    </div>
  );
}
