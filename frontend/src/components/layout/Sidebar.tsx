import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ListTodo,
  Calendar,
  CalendarDays,
  CalendarRange,
  Columns3,
  BarChart3,
  Hexagon,
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', color: '#F6AD55' },
  { to: '/tasks', icon: ListTodo, label: 'Tasks', color: '#818CF8' },
  { to: '/daily', icon: Calendar, label: 'Daily', color: '#2DD4BF' },
  { to: '/weekly', icon: CalendarDays, label: 'Weekly', color: '#E879F9' },
  { to: '/monthly', icon: CalendarRange, label: 'Monthly', color: '#38BDF8' },
  { to: '/kanban', icon: Columns3, label: 'Kanban', color: '#F472B6' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics', color: '#FB923C' },
];

export function Sidebar() {
  const location = useLocation();

  return (
    <aside
      className="fixed left-0 top-0 bottom-0 w-[220px] flex flex-col z-40"
      style={{
        background: 'linear-gradient(180deg, #0d0d16 0%, #08080e 100%)',
        borderRight: '1px solid rgba(255,255,255,0.03)',
      }}
    >
      {/* Logo */}
      <div className="px-5 pt-6 pb-8">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Hexagon size={28} strokeWidth={1.5} style={{ color: '#F6AD55' }} />
            <div
              className="absolute inset-0 blur-xl opacity-40"
              style={{ background: 'radial-gradient(circle, #F6AD55, transparent)' }}
            />
          </div>
          <div>
            <h1
              className="text-[17px] font-bold tracking-[-0.02em] font-display"
              style={{
                background: 'linear-gradient(135deg, #F6AD55, #E879F9)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Orderly
            </h1>
          </div>
        </div>
        <div
          className="mt-3 h-px"
          style={{
            background: 'linear-gradient(90deg, rgba(246,173,85,0.3), rgba(232,121,249,0.2), transparent)',
          }}
        />
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-0.5">
        {navItems.map(({ to, icon: Icon, label, color }, i) => {
          const isActive = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
          return (
            <NavLink
              key={to}
              to={to}
              className="group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-smooth"
              style={{
                color: isActive ? color : '#4a4a62',
                background: isActive ? `${color}12` : 'transparent',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.color = color;
                  e.currentTarget.style.background = `${color}08`;
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.color = '#4a4a62';
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              {/* Active indicator line */}
              {isActive && (
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-r-full"
                  style={{
                    background: color,
                    boxShadow: `0 0 8px ${color}60`,
                  }}
                />
              )}
              <Icon size={16} strokeWidth={isActive ? 2 : 1.5} />
              <span
                className="opacity-0 animate-fade-slide-up"
                style={{ animationDelay: `${i * 0.03}s` }}
              >
                {label}
              </span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer with subtle gradient */}
      <div className="px-5 py-4" style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
        <p
          className="text-[10px] tracking-widest uppercase font-medium"
          style={{
            background: 'linear-gradient(90deg, #3a3a52, #222233)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          v0.1.0
        </p>
      </div>
    </aside>
  );
}
