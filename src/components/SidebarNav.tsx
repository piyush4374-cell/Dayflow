import { motion } from 'framer-motion';
import {
  BarChart3,
  CalendarCheck2,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Settings,
  Sparkles,
  Sun,
  Timer,
} from 'lucide-react';
import { DF_SPRING } from '../lib/motion';

export type AppPage =
  | 'overview'
  | 'my-day'
  | 'my-timetable'
  | 'all-tasks'
  | 'dream-corner'
  | 'projects'
  | 'focus'
  | 'analytics'
  | 'settings';

interface SidebarNavItem {
  id: AppPage;
  label: string;
  description: string;
  Icon: typeof LayoutDashboard;
  badge?: string;
}

export const SIDEBAR_NAV_ITEMS: SidebarNavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Dashboard & snapshot',
    Icon: LayoutDashboard,
  },
  {
    id: 'my-day',
    label: 'My Day',
    description: 'Today & checklist',
    Icon: Sun,
  },
  {
    id: 'my-timetable',
    label: 'My Timetable',
    description: 'Custom time slots',
    Icon: CalendarCheck2,
  },
  {
    id: 'all-tasks',
    label: 'All Tasks',
    description: 'Full task index',
    Icon: ListTodo,
  },
  {
    id: 'dream-corner',
    label: 'Dream Corner',
    description: 'Vision & milestones',
    Icon: Sparkles,
  },
  {
    id: 'projects',
    label: 'Projects',
    description: 'Coming soon',
    Icon: FolderKanban,
    badge: 'Soon',
  },
  {
    id: 'focus',
    label: 'Focus',
    description: 'Deep work timer',
    Icon: Timer,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Real progress data',
    Icon: BarChart3,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Ambient themes',
    Icon: Settings,
  },
];

interface SidebarNavProps {
  activePage: AppPage;
  taskCount: number;
  todaySessionCount: number;
  onNavigate: (page: AppPage) => void;
}

function DayflowBrandMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[12px]';
  const svg = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-5 w-5';
  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-df-accent/30 bg-df-elevated text-df-ink shadow-[inset_0_1px_0_var(--df-specular-top),0_0_22px_-8px_rgba(var(--df-accent-rgb),var(--df-glow-nav-alpha))] ${box}`}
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
          stroke="var(--df-accent)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="6.2" cy="17.5" r="1.4" fill="var(--df-accent-2)" />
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
      {/* Desktop & Tablet Dark Translucent Sidebar */}
      <aside className="df-sidebar-glass hidden md:flex md:w-[220px] lg:w-[244px] md:shrink-0 md:flex-col md:border-r">
        <div className="sticky top-0 flex h-screen flex-col justify-between overflow-y-auto px-3 py-3.5">
          <div className="space-y-3">
            {/* Brand Lockup */}
            <div className="flex items-center gap-2.5 px-2">
              <DayflowBrandMark />
              <div className="min-w-0">
                <div className="font-display text-[17px] leading-none font-bold tracking-[-0.03em] text-df-ink">
                  DAYFLOW
                </div>
                <p className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-df-muted">
                  Personal OS
                </p>
              </div>
            </div>

            <div className="h-px bg-df-line" />

            {/* Single Unified Primary Navigation (9 items, zero duplicates) */}
            <nav aria-label="Primary navigation" className="space-y-0.5">
              <p className="px-2.5 pb-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-df-muted/75">
                Workspace
              </p>
              {SIDEBAR_NAV_ITEMS.map(({ id, label, description, Icon, badge }) => {
                const active = activePage === id;
                const isDream = id === 'dream-corner';
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    className={`group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors duration-150 ${
                      active
                        ? 'text-df-ink'
                        : 'text-df-muted hover:bg-df-elevated hover:text-df-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bg"
                        transition={DF_SPRING}
                        className="df-nav-active absolute inset-0 rounded-xl"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bar"
                        transition={DF_SPRING}
                        className="df-nav-bar absolute top-2 bottom-2 left-0 w-[3px] rounded-full"
                      />
                    )}

                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 ${
                        active
                          ? 'border-df-accent/40 bg-df-accent/14 text-df-accent shadow-[0_0_16px_-4px_rgba(var(--df-accent-rgb),var(--df-glow-ring-alpha))]'
                          : isDream
                            ? 'border-df-accent/25 bg-df-accent/10 text-df-accent group-hover:border-df-accent/40'
                            : 'border-df-line bg-df-inset text-df-muted group-hover:border-df-accent/28 group-hover:text-df-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:scale-110" />
                    </div>

                    <div className="relative z-10 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-[13px] font-semibold tracking-[-0.01em]">
                          {label}
                        </span>
                        {badge && (
                          <span className="shrink-0 rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-df-muted">
                            {badge}
                          </span>
                        )}
                      </div>
                      <div
                        className={`truncate text-[10px] transition-colors ${
                          active ? 'text-df-muted' : 'text-df-muted/70'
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
          <div className="mt-3 border-t border-df-line px-2 pt-3 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-df-muted">
                SQLite Sync
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-df-accent">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="df-live-ping absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-df-accent opacity-55" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-df-accent" />
                </span>
                Live
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3 tabular-nums">
              <div>
                <p className="font-display text-lg leading-none font-bold text-df-ink">
                  {taskCount}
                </p>
                <p className="mt-1 text-[10.5px] text-df-muted">Tasks</p>
              </div>
              <div className="border-l border-df-line pl-3">
                <p className="font-display text-lg leading-none font-bold text-df-accent">
                  {todaySessionCount}
                </p>
                <p className="mt-1 text-[10.5px] text-df-muted">Slots</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Navigation Strip (wraps cleanly so all 9 items stay visible) */}
      <nav
        aria-label="Mobile navigation"
        className="df-sidebar-glass flex flex-col gap-2 border-b px-3 py-2.5 md:hidden"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DayflowBrandMark size="sm" />
            <span className="font-display text-sm font-bold tracking-[-0.03em] text-df-ink">
              DAYFLOW
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-df-muted">
            {taskCount} tasks · {todaySessionCount} slots
          </span>
        </div>
        <div className="df-surface-inset flex max-w-full flex-wrap items-center gap-1 rounded-xl p-1">
          {SIDEBAR_NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(id)}
                className={`relative inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-df-ink' : 'text-df-muted hover:text-df-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active-bg"
                    transition={DF_SPRING}
                    className="df-nav-active absolute inset-0 rounded-lg"
                  />
                )}
                <Icon className={`relative z-10 h-3 w-3 ${active ? 'text-df-accent' : ''}`} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
