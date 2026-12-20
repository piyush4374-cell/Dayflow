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
    <header className="sticky top-0 z-30 border-b border-[#161D1A]/[0.07] bg-[#F6F3EB]/88 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-7">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-[#6E766F]">
          <span>Workspace</span>
          <span aria-hidden="true" className="text-[#B8B1A2]">/</span>
          <span className="font-semibold text-[#102A20]">{crumb}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Planning Mode Switch */}
          <div
            role="group"
            aria-label="Planning horizon mode"
            className="inline-flex rounded-xl border border-[#161D1A]/[0.09] bg-[#ECE8DD]/80 p-0.5"
          >
            {(['daily', 'weekly'] as const).map((mode) => {
              const active = planningMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeMode(mode)}
                  className={`relative rounded-[9px] px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    active ? 'text-[#102A20]' : 'text-[#666F69] hover:text-[#102A20]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="header-mode-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                      className="absolute inset-0 rounded-[9px] bg-[#FFFDF9] shadow-[0_1px_2px_rgba(22,29,26,0.1)]"
                    />
                  )}
                  <span className="relative z-10">{mode}</span>
                </button>
              );
            })}
          </div>

          {/* Date Stepper */}
          <div className="flex items-center rounded-xl border border-[#161D1A]/[0.09] bg-[#FFFDF9] px-1 py-0.5 shadow-[0_1px_2px_rgba(22,29,26,0.03)]">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() => onChangeDate(addDaysIso(planningDate, -stepDays))}
              className="rounded-lg p-1.5 text-[#4B5550] transition hover:bg-[#ECE8DD]/70 hover:text-[#102A20] active:scale-95"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-2 text-xs font-medium text-[#161D1A]">
              <Calendar className="h-3.5 w-3.5 text-[#133428]" />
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
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold text-[#133428] transition hover:bg-[#E7F0EB] active:scale-95"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() => onChangeDate(addDaysIso(planningDate, stepDays))}
              className="rounded-lg p-1.5 text-[#4B5550] transition hover:bg-[#ECE8DD]/70 hover:text-[#102A20] active:scale-95"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Primary Forest CTA */}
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#161D1A]/[0.1] bg-[#FFFDF9] px-3 py-2 text-xs font-medium whitespace-nowrap text-[#161D1A] transition hover:border-[#133428]/30 hover:bg-white active:scale-[0.98] disabled:opacity-50"
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-[#133428]" />
            <span>Save Schedule</span>
          </button>
        </div>
      </div>
    </header>
  );
}
