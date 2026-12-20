import { CalendarCheck2, Database, LayoutDashboard, Sparkles, Sun } from 'lucide-react';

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
    description: 'Live metrics & snapshot',
    Icon: LayoutDashboard,
  },
  {
    id: 'my-day',
    label: 'My Day',
    description: 'Daily focus & tasks',
    Icon: Sun,
  },
  {
    id: 'smart-planner',
    label: 'Smart Planner',
    description: 'Timetable & scheduler',
    Icon: CalendarCheck2,
  },
];

export function SidebarNav({
  activePage,
  taskCount,
  todaySessionCount,
  onNavigate,
}: SidebarNavProps) {
  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[224px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E7E3DA] lg:bg-white/75 lg:backdrop-blur-md">
        <div className="sticky top-0 flex h-screen flex-col justify-between p-4">
          <div className="space-y-6">
            {/* Brand */}
            <div className="flex items-center gap-2.5 px-1.5 pt-1">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold tracking-tight text-[#17191C]">
                  DAYFLOW
                </div>
                <p className="truncate text-[11px] text-[#6B7280]">Productivity OS</p>
              </div>
            </div>

            {/* Primary Navigation — no duplicates */}
            <nav aria-label="Primary navigation" className="space-y-1">
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A909E]">
                Workspace
              </p>
              {NAV_ITEMS.map(({ id, label, description, Icon }) => {
                const active = activePage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition ${
                      active
                        ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200/80'
                        : 'text-[#525866] hover:bg-[#F5F2EB] hover:text-[#17191C]'
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#F2EFE8] text-[#525866]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{label}</div>
                      <div className="truncate text-[10px] text-[#6B7280]">{description}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Live Synced Footer */}
          <div className="rounded-2xl border border-[#EAE6DD] bg-[#FAF8F5] p-3 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#17191C]">
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              <span>SQLite Synced</span>
            </div>
            <div className="mt-2 space-y-1 text-[#6B7280] tabular-nums">
              <div className="flex items-center justify-between">
                <span>Queued Tasks</span>
                <span className="font-semibold text-[#17191C]">{taskCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Today&apos;s Sessions</span>
                <span className="font-semibold text-[#17191C]">{todaySessionCount}</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-between gap-2 border-b border-[#E7E3DA] bg-white px-4 py-2.5 lg:hidden"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="font-display text-sm font-bold tracking-tight text-[#17191C]">
            DAYFLOW
          </span>
        </div>
        <div className="inline-flex rounded-xl border border-[#E5E1D8] bg-[#F4F1EA] p-0.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-[#17191C] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#17191C]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-emerald-600" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
