import { motion } from 'framer-motion';
import {
  BookmarkCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { addDaysIso, formatDateShort, getTodayIsoDate } from '../../shared/time';
import type { PlanningMode } from '../../shared/types';
import { DF_SPRING } from '../lib/motion';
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
        : activePage === 'settings'
          ? 'Settings / Appearance'
          : 'Smart Planner';

  return (
    <header className="df-header-glass sticky top-0 z-30 border-b">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-7">
        <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-df-muted">
          <span>Workspace</span>
          <span aria-hidden="true" className="text-df-muted/40">/</span>
          <span className="font-semibold text-df-ink">{crumb}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Planning Mode Switch */}
          <div
            role="group"
            aria-label="Planning horizon mode"
            className="df-surface-inset inline-flex rounded-xl p-0.5"
          >
            {(['daily', 'weekly'] as const).map((mode) => {
              const active = planningMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeMode(mode)}
                  className={`relative rounded-[9px] px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    active ? 'text-df-ink' : 'text-df-muted hover:text-df-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="header-mode-pill"
                      transition={DF_SPRING}
                      className="df-elevated absolute inset-0 rounded-[9px] border-df-accent/28 shadow-[0_0_16px_-6px_rgba(var(--df-accent-rgb),var(--df-glow-ring-alpha))]"
                    />
                  )}
                  <span className="relative z-10">{mode}</span>
                </button>
              );
            })}
          </div>

          {/* Date Stepper */}
          <div className="df-surface-inset flex items-center rounded-xl px-1 py-0.5">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() => onChangeDate(addDaysIso(planningDate, -stepDays))}
              className="rounded-lg p-1.5 text-df-muted transition hover:bg-df-elevated hover:text-df-ink active:scale-95"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-2 text-xs font-medium text-df-ink">
              <Calendar className="h-3.5 w-3.5 text-df-accent" />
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
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold text-df-accent transition hover:bg-df-accent/12 active:scale-95"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() => onChangeDate(addDaysIso(planningDate, stepDays))}
              className="rounded-lg p-1.5 text-df-muted transition hover:bg-df-elevated hover:text-df-ink active:scale-95"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Primary Accent CTA */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onGenerate}
            className="df-btn-primary group inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasGeneratedSessions ? (
              <RefreshCw className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-45" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
            )}
            <span>{hasGeneratedSessions ? 'Regenerate Plan' : 'Generate Plan'}</span>
          </button>

          {/* Save Schedule */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onSaveSchedule}
            className="df-btn-ghost group inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-df-accent" />
            ) : (
              <BookmarkCheck className="h-3.5 w-3.5 text-df-accent transition-transform duration-150 group-hover:scale-110" />
            )}
            <span>Save Schedule</span>
          </button>
        </div>
      </div>
    </header>
  );
}
