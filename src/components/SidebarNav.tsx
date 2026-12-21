import { motion } from 'framer-motion';
import { CalendarCheck2, LayoutDashboard, Settings, Sparkles, Sun } from 'lucide-react';
import { DF_SPRING } from '../lib/motion';

export type AppPage = 'overview' | 'my-day' | 'smart-planner' | 'dream-corner' | 'settings';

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

const DREAM_ITEM = {
  id: 'dream-corner' as AppPage,
  label: 'Dream Corner',
  description: 'Vision & milestones',
  Icon: Sparkles,
};

const SETTINGS_ITEM = {
  id: 'settings' as AppPage,
  label: 'Settings',
  description: 'Appearance & themes',
  Icon: Settings,
};

const ALL_MOBILE_ITEMS = [...NAV_ITEMS, DREAM_ITEM, SETTINGS_ITEM];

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
      {/* Desktop Dark Translucent Sidebar */}
      <aside className="df-sidebar-glass hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-r">
        <div className="sticky top-0 flex h-screen flex-col justify-between px-4 py-5">
          <div className="space-y-8">
            {/* Brand Lockup */}
            <div className="flex items-center gap-3 px-1.5">
              <DayflowBrandMark />
              <div className="min-w-0">
                <div className="font-display text-[17px] leading-none font-bold tracking-[-0.03em] text-df-ink">
                  DAYFLOW
                </div>
                <p className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-df-muted">
                  Study OS
                </p>
              </div>
            </div>

            <div className="h-px bg-df-line" />

            {/* Primary Navigation */}
            <nav aria-label="Primary navigation" className="space-y-1.5">
              <p className="px-2.5 pb-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-df-muted/75">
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
                        className="df-nav-bar absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full"
                      />
                    )}

                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 ${
                        active
                          ? 'border-df-accent/38 bg-df-accent/14 text-df-accent shadow-[0_0_16px_-4px_rgba(var(--df-accent-rgb),var(--df-glow-ring-alpha))]'
                          : 'border-df-line bg-df-inset text-df-muted group-hover:border-df-accent/28 group-hover:text-df-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:scale-110" />
                    </div>

                    <div className="relative z-10 min-w-0">
                      <div className="truncate font-display text-[13px] font-semibold tracking-[-0.01em]">
                        {label}
                      </div>
                      <div
                        className={`truncate text-[10.5px] transition-colors ${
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

            {/* Special Featured Section: Dream Corner */}
            <div className="space-y-1.5 border-t border-df-line pt-4">
              <p className="px-2.5 pb-1 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-df-accent-text/90">
                Sanctuary
              </p>
              {(() => {
                const { id, label, description, Icon } = DREAM_ITEM;
                const active = activePage === id;
                return (
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                      active
                        ? 'text-df-ink'
                        : 'text-df-soft hover:bg-df-accent/10 hover:text-df-ink'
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
                        className="df-nav-bar absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full"
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 ${
                        active
                          ? 'border-df-accent/40 bg-df-accent/16 text-df-accent shadow-[0_0_16px_-4px_rgba(var(--df-accent-rgb),var(--df-glow-ring-alpha))]'
                          : 'border-df-accent/22 bg-df-accent/10 text-df-accent group-hover:border-df-accent/40'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 transition-transform duration-150 group-hover:scale-110" />
                    </div>
                    <div className="relative z-10 min-w-0">
                      <div className="truncate font-display text-[13px] font-semibold tracking-[-0.01em]">
                        {label}
                      </div>
                      <div className="truncate text-[10.5px] text-df-muted">
                        {description}
                      </div>
                    </div>
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Bottom Settings Link + Open-Canvas Sync Ledger */}
          <div className="space-y-4">
            <div className="border-t border-df-line pt-3">
              {(() => {
                const { id, label, description, Icon } = SETTINGS_ITEM;
                const active = activePage === id;
                return (
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${
                      active
                        ? 'text-df-ink'
                        : 'text-df-muted hover:bg-df-elevated hover:text-df-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bg"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="df-nav-active absolute inset-0 rounded-xl"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-bar"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="df-nav-bar absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full"
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-150 ${
                        active
                          ? 'border-df-accent/38 bg-df-accent/14 text-df-accent shadow-[0_0_16px_-4px_rgba(var(--df-accent-rgb),var(--df-glow-ring-alpha))]'
                          : 'border-df-line bg-df-inset text-df-muted group-hover:border-df-accent/28 group-hover:text-df-ink'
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
                          active ? 'text-df-muted' : 'text-df-muted/70'
                        }`}
                      >
                        {description}
                      </div>
                    </div>
                  </button>
                );
              })()}
            </div>

            <div className="border-t border-df-line px-1.5 pt-4 text-[11px]">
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
              <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <p className="font-display text-lg leading-none font-bold text-df-ink">
                    {taskCount}
                  </p>
                  <p className="mt-1 text-[10.5px] text-df-muted">Queued</p>
                </div>
                <div className="border-l border-df-line pl-3">
                  <p className="font-display text-lg leading-none font-bold text-df-accent">
                    {todaySessionCount}
                  </p>
                  <p className="mt-1 text-[10.5px] text-df-muted">Today</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="df-sidebar-glass flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 lg:hidden"
      >
        <div className="flex items-center gap-2">
          <DayflowBrandMark size="sm" />
          <span className="font-display text-sm font-bold tracking-[-0.03em] text-df-ink">
            DAYFLOW
          </span>
        </div>
        <div className="df-surface-inset inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl p-0.5">
          {ALL_MOBILE_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-df-ink' : 'text-df-muted hover:text-df-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active-bg"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="df-nav-active absolute inset-0 rounded-lg"
                  />
                )}
                <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? 'text-df-accent' : ''}`} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
