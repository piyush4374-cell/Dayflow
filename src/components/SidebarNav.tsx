import { motion } from 'framer-motion';
import { CalendarCheck2, LayoutDashboard, Sun } from 'lucide-react';

export type AppPage = 'overview' | 'my-day' | 'smart-planner';

interface SidebarNavProps {
  activePage: AppPage;
  taskCount: number;
  todaySessionCount: number;
  onNavigate: (page: AppPage) => void;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  description: string;
  Icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Studio & cadence',
    Icon: LayoutDashboard,
  },
  {
    id: 'my-day',
    label: 'My Day',
    description: 'Focus & checklist',
    Icon: Sun,
  },
  {
    id: 'smart-planner',
    label: 'Smart Planner',
    description: 'Timetable engine',
    Icon: CalendarCheck2,
  },
];

function DayflowBrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[12px]';
  const svg = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-5 w-5';
  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-[#39E58C]/25 bg-[#152920] text-[#F0F7F2] shadow-[inset_0_1px_0_rgba(240,247,242,0.12),0_0_22px_-8px_rgba(57,229,140,0.5)] ${box}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={svg}
        aria-hidden="true"
      >
        <path
          d="M5 6.5h7.5a3.5 3.5 0 0 1 0 7H5V6.5Z"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M11 17.5h8"
          stroke="#39E58C"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="6.2" cy="17.5" r="1.4" fill="#20B978" />
      </svg>
    </div>
  );
}

export function SidebarNav({
  activePage,
  taskCount,
  todaySessionCount,
  onNavigate,
}: SidebarNavProps) {
  return (
    <>
      {/* Desktop Dark Translucent Sidebar */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[rgba(110,220,160,0.12)] lg:bg-[#0B1712]/88 lg:backdrop-blur-md">
        <div className="sticky top-0 flex h-screen flex-col justify-between px-4 py-5">
          <div className="space-y-8">
            {/* Brand Lockup */}
            <div className="flex items-center gap-3 px-1.5">
              <DayflowBrandMark />
              <div className="min-w-0">
                <div className="font-display text-[17px] leading-none font-bold tracking-[-0.03em] text-[#F0F7F2]">
                  DAYFLOW
                </div>
                <p className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#91A69A]">
                  Study OS
                </p>
              </div>
            </div>

            <div className="h-px bg-[rgba(110,220,160,0.1)]" />

            {/* Primary Navigation */}
            <nav aria-label="Primary navigation" className="space-y-1.5">
              <p className="px-2.5 pb-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-[#91A69A]/75">
                Navigate
              </p>
              {NAV_ITEMS.map(({ id, label, description, Icon }) => {
                const active = activePage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                      active
                        ? 'text-[#F0F7F2]'
                        : 'text-[#91A69A] hover:bg-[#152920]/60 hover:text-[#F0F7F2]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bg"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute inset-0 rounded-xl border border-[#39E58C]/25 bg-[#152920] shadow-[inset_0_1px_0_rgba(240,247,242,0.06),0_0_24px_-12px_rgba(57,229,140,0.45)]"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bar"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-[#39E58C] shadow-[0_0_10px_rgba(57,229,140,0.75)]"
                      />
                    )}

                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 ${
                        active
                          ? 'border-[#39E58C]/30 bg-[#39E58C]/12 text-[#39E58C]'
                          : 'border-[rgba(110,220,160,0.1)] bg-[#102019] text-[#91A69A] group-hover:border-[#39E58C]/25 group-hover:text-[#F0F7F2]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>

                    <div className="relative z-10 min-w-0">
                      <div className="truncate font-display text-[13px] font-semibold tracking-[-0.01em]">
                        {label}
                      </div>
                      <div
                        className={`truncate text-[10.5px] transition-colors ${
                          active ? 'text-[#91A69A]' : 'text-[#91A69A]/70'
                        }`}
                      >
                        {description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Open-Canvas Sync Ledger */}
          <div className="border-t border-[rgba(110,220,160,0.12)] px-1.5 pt-4 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#91A69A]">
                SQLite Sync
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#39E58C]">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#39E58C] opacity-55" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#39E58C]" />
                </span>
                Live
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
              <div>
                <p className="font-display text-lg leading-none font-bold text-[#F0F7F2]">
                  {taskCount}
                </p>
                <p className="mt-1 text-[10.5px] text-[#91A69A]">Queued</p>
              </div>
              <div className="border-l border-[rgba(110,220,160,0.12)] pl-3">
                <p className="font-display text-lg leading-none font-bold text-[#39E58C]">
                  {todaySessionCount}
                </p>
                <p className="mt-1 text-[10.5px] text-[#91A69A]">Today</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(110,220,160,0.12)] bg-[#0B1712]/95 px-3 py-2.5 backdrop-blur-md lg:hidden"
      >
        <div className="flex items-center gap-2">
          <DayflowBrandMark size="sm" />
          <span className="font-display text-sm font-bold tracking-[-0.03em] text-[#F0F7F2]">
            DAYFLOW
          </span>
        </div>
        <div className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] p-0.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-[#F0F7F2]' : 'text-[#91A69A] hover:text-[#F0F7F2]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active-bg"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-lg border border-[#39E58C]/25 bg-[#152920]"
                  />
                )}
                <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? 'text-[#39E58C]' : ''}`} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
