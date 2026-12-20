import {
  BookmarkCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { addDaysIso, formatDateShort, getTodayIsoDate } from '../../shared/time';
import type { PlanningMode } from '../../shared/types';
import type { AppPage } from './SidebarNav';

interface HeaderBarProps {
  activePage: AppPage;
  planningDate: string;
  planningMode: PlanningMode;
  hasGeneratedSessions: boolean;
  isBusy: boolean;
  onChangeDate: (nextDate: string) => void;
  onChangeMode: (mode: PlanningMode) => void;
  onGenerate: () => void;
  onSaveSchedule: () => void;
}

export function HeaderBar({
  activePage,
  planningDate,
  planningMode,
  hasGeneratedSessions,
  isBusy,
  onChangeDate,
  onChangeMode,
  onGenerate,
  onSaveSchedule,
}: HeaderBarProps) {
  const stepDays = planningMode === 'weekly' ? 7 : 1;
  const pageTitle =
    activePage === 'overview'
      ? 'Overview'
      : activePage === 'my-day'
        ? 'My Day'
        : 'Smart Planner';
  const pageSubtitle =
    activePage === 'overview'
      ? 'Real-time study progress, deadlines, and daily snapshot'
      : activePage === 'my-day'
        ? 'Focused daily execution, tasks, timeline, and focus timer'
        : 'Deterministic automatic study scheduling · Three-column workspace';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E7E3DA] bg-[#FAF8F5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 lg:hidden">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold tracking-tight text-[#17191C]">
                {pageTitle}
              </span>
              {activePage === 'smart-planner' && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Study Engine
                </span>
              )}
            </div>
            <p className="text-xs text-[#6B7280]">{pageSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Planning Mode Switch */}
          <div
            role="group"
            aria-label="Planning horizon mode"
            className="inline-flex rounded-xl border border-[#E5E1D8] bg-[#F2EFE8] p-0.5"
          >
            {(['daily', 'weekly'] as const).map((mode) => {
              const active = planningMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeMode(mode)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                    active
                      ? 'bg-white text-[#17191C] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#17191C]'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          {/* Date Stepper */}
          <div className="flex items-center rounded-xl border border-[#E5E1D8] bg-white px-1 py-1 shadow-2xs">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() => onChangeDate(addDaysIso(planningDate, -stepDays))}
              className="rounded-lg p-1 text-[#525866] transition hover:bg-[#F5F2EB] hover:text-[#17191C]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-2 text-xs font-medium text-[#17191C]">
              <Calendar className="h-3.5 w-3.5 text-emerald-600" />
              <span className="tabular-nums">{formatDateShort(planningDate)}</span>
              <input
                type="date"
                aria-label="Planning date"
                value={planningDate}
                onChange={(e) => {
                  if (e.target.value) onChangeDate(e.target.value);
                }}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              aria-label="Today"
              onClick={() => onChangeDate(getTodayIsoDate())}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-50"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() => onChangeDate(addDaysIso(planningDate, stepDays))}
              className="rounded-lg p-1 text-[#525866] transition hover:bg-[#F5F2EB] hover:text-[#17191C]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Generate / Regenerate */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onGenerate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {hasGeneratedSessions ? (
              <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{hasGeneratedSessions ? 'Regenerate Plan' : 'Generate Plan'}</span>
          </button>

          {/* Save Schedule */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onSaveSchedule}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E1D8] bg-white px-3 py-2 text-xs font-medium text-[#17191C] transition hover:border-emerald-300 hover:bg-emerald-50/40 disabled:opacity-50"
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Save Schedule</span>
          </button>

          <span
            title="Persisted in SQLite"
            className="hidden items-center gap-1 rounded-lg border border-[#EAE6DD] bg-white/80 px-2 py-1.5 text-[11px] font-medium text-[#6B7280] md:inline-flex"
          >
            <Database className="h-3 w-3 text-emerald-600" />
            <span>Synced</span>
          </span>
        </div>
      </div>
    </header>
  );
}
