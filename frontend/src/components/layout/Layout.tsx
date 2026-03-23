import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar.tsx';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="grain mesh-bg min-h-screen">
      <Sidebar />
      <main className="ml-[220px] min-h-screen">
        {/* Multi-color ambient glow */}
        <div
          className="pointer-events-none fixed top-0 right-0 w-[800px] h-[600px] opacity-[0.05]"
          style={{
            background: 'radial-gradient(ellipse at 80% 15%, #E879F9, transparent 60%), radial-gradient(ellipse at 60% 40%, #818CF8, transparent 50%)',
          }}
        />
        <div className="relative p-8 max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
