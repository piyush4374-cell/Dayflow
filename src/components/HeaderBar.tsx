import { motion } from 'framer-motion';
import {
  BookmarkCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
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
  const crumb =
    activePage === 'overview'
      ? 'Overview'
      : activePage === 'my-day'
        ? 'My Day'
        : 'Smart Planner';

  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(110,220,160,0.12)] bg-[#07110E]/82 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-7">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-[#91A69A]">
          <span>Workspace</span>
          <span aria-hidden="true" className="text-[#91A69A]/40">/</span>
          <span className="font-semibold text-[#F0F7F2]">{crumb}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Planning Mode Switch */}
          <div
            role="group"
            aria-label="Planning horizon mode"
            className="inline-flex rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] p-0.5"
          >
            {(['daily', 'weekly'] as const).map((mode) => {
              const active = planningMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeMode(mode)}
                  className={`relative rounded-[9px] px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    active ? 'text-[#F0F7F2]' : 'text-[#91A69A] hover:text-[#F0F7F2]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="header-mode-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                      className="absolute inset-0 rounded-[9px] border border-[#39E58C]/20 bg-[#152920]"
                    />
                  )}
                  <span className="relative z-10">{mode}</span>
                </button>
              );
            })}
          </div>

          {/* Date Stepper */}
          <div className="flex items-center rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#102019] px-1 py-0.5">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() => onChangeDate(addDaysIso(planningDate, -stepDays))}
              className="rounded-lg p-1.5 text-[#91A69A] transition hover:bg-[#152920] hover:text-[#F0F7F2] active:scale-95"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-2 text-xs font-medium text-[#F0F7F2]">
              <Calendar className="h-3.5 w-3.5 text-[#39E58C]" />
              <span className="tabular-nums whitespace-nowrap">
                {formatDateShort(planningDate)}
              </span>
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
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold text-[#39E58C] transition hover:bg-[#39E58C]/12 active:scale-95"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() => onChangeDate(addDaysIso(planningDate, stepDays))}
              className="rounded-lg p-1.5 text-[#91A69A] transition hover:bg-[#152920] hover:text-[#F0F7F2] active:scale-95"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Primary Accent CTA */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onGenerate}
            className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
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
            className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-50"
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-[#39E58C]" />
            <span>Save Schedule</span>
          </button>
        </div>
      </div>
    </header>
  );
}
