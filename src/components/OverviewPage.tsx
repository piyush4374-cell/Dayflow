import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Lock,
  Sparkles,
} from 'lucide-react';
import { calculateProgressMetrics } from '../../shared/scheduler';
import {
  WEEKDAY_SHORT,
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
} from '../../shared/time';
import type { PlannerBootstrapState, ScheduledSession } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { PRIORITY_DOTS, getCategoryStyle } from '../lib/theme';

interface OverviewPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onOpenSmartPlanner: () => void;
  onGeneratePlan: () => void;
  onLoadSampleData: () => Promise<void>;
  onToggleComplete: (session: ScheduledSession) => Promise<void>;
}

export function OverviewPage({
  state,
  isBusy,
  onOpenSmartPlanner,
  onGeneratePlan,
  onLoadSampleData,
  onToggleComplete,
}: OverviewPageProps) {
  const dailyProgress = calculateProgressMetrics(
    state.activeSchedule.sessions,
    state.planningDate
  );
  const weekProgress = calculateProgressMetrics(state.activeSchedule.sessions);
  const enabledDays = state.availability.filter((d) => d.enabled);
  const weeklyCapacityMinutes = enabledDays.reduce(
    (sum, d) => sum + d.dailyStudyLimitMinutes,
    0
  );

  const todayTimeline = state.activeSchedule.sessions.filter(
    (s) => s.date === state.planningDate
  );

  const weekDates = getWeekDatesMondayStart(state.planningDate);
  const weeklyChartData = weekDates.map((dateStr) => {
    const wd = getWeekdayFromIso(dateStr);
    const daySetting = state.availability.find((a) => a.weekday === wd);
    const dayMetrics = calculateProgressMetrics(state.activeSchedule.sessions, dateStr);
    const capMins = daySetting?.enabled ? daySetting.dailyStudyLimitMinutes : 0;
    return {
      dateStr,
      label: WEEKDAY_SHORT[wd],
      isActiveDay: dateStr === state.planningDate,
      capMins,
      completedMins: dayMetrics.completedMinutes,
      plannedMins: dayMetrics.remainingMinutes,
      skippedMins: dayMetrics.skippedMinutes,
      totalMins: dayMetrics.totalPlannedMinutes,
    };
  });
  const maxChartMins = Math.max(
    120,
    ...weeklyChartData.map((d) => Math.max(d.capMins, d.totalMins))
  );

  const upcomingTasks = [...state.tasks]
    .sort((a, b) => {
      const da = a.deadline ?? '9999-12-31';
      const db = b.deadline ?? '9999-12-31';
      return da < db ? -1 : da > db ? 1 : a.createdAt.localeCompare(b.createdAt);
    })
    .slice(0, 6);

  const unscheduledCount = state.activeSchedule.unscheduledTasks.length;
  const topUnscheduledReason = state.activeSchedule.unscheduledTasks[0]?.reasonMessage;

  const ringRadius = 39;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (dailyProgress.completionPercentage / 100) * ringCircumference;

  const hasStudySessions = state.activeSchedule.sessions.some((s) => s.kind === 'study');

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      {/* 1. CINEMATIC DARK-EMERALD WELCOME HERO */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="df-hero-glass relative overflow-hidden rounded-[24px] p-6 sm:p-8"
      >
        {/* Soft ambient corner sheen (no grid lines, dots, or patterns) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-72 w-96 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(57, 229, 140, 0.16) 0%, rgba(32, 185, 120, 0.06) 44%, transparent 72%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)] lg:gap-8">
          {/* Editorial Headline */}
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tracking-[0.13em] uppercase text-df-muted">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-df-accent df-accent-dot-glow" />
                <span>{formatDateShort(state.planningDate)}</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="hidden text-df-muted/40 sm:inline">/</span>
                <span>Study Overview</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-df-accent">
                <span className="hidden text-df-muted/40 sm:inline">/</span>
                <span>{state.planningMode} mode</span>
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-df-ink sm:text-[40px]">
              Your day,
              <br />
              <span className="text-df-muted">deliberately paced.</span>
            </h1>

            <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-df-muted">
              {dailyProgress.totalSessions > 0
                ? `${dailyProgress.totalSessions} session${dailyProgress.totalSessions === 1 ? '' : 's'} arranged for ${formatDateShort(state.planningDate)} — ${formatDuration(dailyProgress.remainingMinutes)} remaining${dailyProgress.skippedMinutes > 0 ? `, ${formatDuration(dailyProgress.skippedMinutes)} skipped` : ''}.`
                : 'No study sessions scheduled for this day yet. Open Smart Planner to build your deterministic timetable.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="df-btn-primary group inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <span>Open Smart Planner</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onGeneratePlan}
                className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                <span>{hasStudySessions ? 'Regenerate Plan' : 'Generate Plan'}</span>
              </button>

              {state.tasks.length === 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onLoadSampleData()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-df-accent/30 bg-df-accent/10 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-df-accent transition hover:bg-df-accent/18"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Load Sample Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Embedded Elevated Telemetry Plate */}
          <div className="df-elevated flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:gap-5">
            <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
              <svg className="h-[92px] w-[92px] -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-ring-track)"
                  strokeWidth="6.5"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-accent)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.6, ease: DF_EASE }}
                  className="df-accent-ring-glow"
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-lg font-bold text-df-ink tabular-nums">
                  {dailyProgress.completionPercentage}%
                </span>
                <p className="font-mono text-[9px] tracking-[0.12em] uppercase text-df-muted">
                  Done
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-3 border-t border-df-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Planned
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-df-ink tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.totalPlannedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {dailyProgress.totalSessions} block{dailyProgress.totalSessions === 1 ? '' : 's'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Done
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-df-accent tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.completedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {dailyProgress.completedSessions} finished
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Left
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-df-ink tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.remainingMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {state.activeSchedule.mode === 'weekly'
                    ? `Wk ${weekProgress.completionPercentage}%`
                    : `${unscheduledCount} unplaced`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. MODERN WEEKLY ALLOCATION CHART + COMPACT TELEMETRY LEDGER */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.85fr)]">
        {/* Real-Data Weekly Study Allocation Chart */}
        <section className="df-card df-card-hover rounded-2xl p-5">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-accent">
                CADENCE
              </span>
              <h2 className="font-display text-base font-bold text-df-ink">
                Weekly Study Allocation
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] text-df-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[var(--df-chart-completed)]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[var(--df-chart-planned)]" />
                Planned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[var(--df-chart-skipped)]" />
                Skipped
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 items-end gap-2.5 pt-2 sm:gap-4">
            {weeklyChartData.map((day, idx) => {
              const capHeightPct = Math.round((day.capMins / maxChartMins) * 100);
              const completedPct = Math.round((day.completedMins / maxChartMins) * 100);
              const plannedPct = Math.round((day.plannedMins / maxChartMins) * 100);
              const skippedPct = Math.round((day.skippedMins / maxChartMins) * 100);

              return (
                <div
                  key={day.dateStr}
                  tabIndex={0}
                  aria-label={`${day.label}: ${formatDuration(day.totalMins)} planned, ${formatDuration(day.completedMins)} completed, ${formatDuration(day.capMins)} daily limit`}
                  className="group relative flex flex-col items-center gap-2 rounded-lg focus-visible:outline-2"
                >
                  {/* Lightweight pure-CSS hover tooltip */}
                  <div
                    role="tooltip"
                    className="df-tooltip df-modal-glass absolute -top-11 left-1/2 z-20 rounded-lg px-2 py-1 text-[10px] font-medium whitespace-nowrap text-df-ink tabular-nums"
                  >
                    {day.label}: {formatDuration(day.completedMins)} done · {formatDuration(day.capMins)} cap
                  </div>
                  <span className="font-mono text-[10px] text-df-muted tabular-nums">
                    {day.totalMins > 0 ? formatDuration(day.totalMins) : '0m'}
                  </span>
                  <div className="df-surface-inset relative flex h-28 w-full max-w-[44px] items-end overflow-hidden rounded-lg transition-transform duration-200 group-hover:scale-[1.03]">
                    {/* Available capacity backdrop marker */}
                    {capHeightPct > 0 && (
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-dashed"
                        style={{
                          height: `${capHeightPct}%`,
                          backgroundColor: 'var(--df-chart-cap-bg)',
                          borderColor: 'var(--df-chart-cap-border)',
                        }}
                      />
                    )}
                    {/* Stacked actual session bars */}
                    <div className="relative z-10 flex h-full w-full flex-col justify-end">
                      {skippedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${skippedPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.03 }}
                          className="w-full"
                          style={{ backgroundColor: 'var(--df-chart-skipped)' }}
                        />
                      )}
                      {plannedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${plannedPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.03 + 0.04 }}
                          className="w-full"
                          style={{ backgroundColor: 'var(--df-chart-planned)' }}
                        />
                      )}
                      {completedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${completedPct}%` }}
                          transition={{ duration: 0.5, delay: idx * 0.03 + 0.08 }}
                          className="df-accent-dot-glow w-full"
                          style={{ backgroundColor: 'var(--df-chart-completed)' }}
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10.5px] font-medium tracking-[0.06em] uppercase ${
                      day.isActiveDay
                        ? 'rounded-md bg-df-accent/15 px-1.5 py-0.5 text-df-accent'
                        : 'text-df-muted'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Telemetry Ledger (varied surface — single vertical ruled plate) */}
        <section className="df-card df-card-hover flex flex-col justify-between rounded-2xl p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-muted">
              System Capacity
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-df-accent" />
          </div>

          <dl className="divide-y divide-df-line">
            {[
              { idx: '01', label: 'Queued Tasks', value: String(state.tasks.length) },
              { idx: '02', label: 'Active Study Days', value: `${enabledDays.length} / 7` },
              { idx: '03', label: 'Weekly Capacity', value: formatDuration(weeklyCapacityMinutes) },
              { idx: '04', label: 'Fixed Commitments', value: String(state.commitments.length) },
              { idx: '05', label: 'Saved Snapshots', value: String(state.savedSchedules.length) },
            ].map((item) => (
              <div
                key={item.idx}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <dt className="flex items-center gap-2 text-df-muted">
                  <span className="font-mono text-[10px] text-df-accent-2">{item.idx}</span>
                  <span>{item.label}</span>
                </dt>
                <dd className="font-display text-base font-bold text-df-ink tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* 3. ASYMMETRIC LOWER CANVAS: VERTICAL TIMELINE + UPCOMING / ACTIVITY */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.85fr)]">
        {/* LEFT: OPEN VERTICAL TIMELINE */}
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-df-line pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-accent">
                SEQ. 01
              </span>
              <h2 className="font-display text-lg font-bold text-df-ink">
                Today&apos;s Sequence
              </h2>
              <span className="hidden text-xs text-df-muted sm:inline">
                {formatDateShort(state.planningDate)}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="inline-flex items-center gap-1 text-xs font-semibold text-df-accent transition hover:text-df-accent-text"
            >
              <span>Edit in Smart Planner</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todayTimeline.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-df-line bg-df-inset px-6 py-12 text-center">
              <Clock className="mx-auto h-6 w-6 text-df-accent/75" />
              <p className="mt-2.5 font-display text-sm font-semibold text-df-ink">
                An open canvas for {formatDateShort(state.planningDate)}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-df-muted">
                Add study tasks and click Generate Plan to assemble a conflict-free sequence.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayTimeline.map((s) => {
                if (s.kind === 'break') {
                  return (
                    <div key={s.id} className="flex items-center gap-4">
                      <span className="w-16 shrink-0 text-right font-mono text-[11px] text-df-muted/75 tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex flex-1 items-center gap-3 pl-5 before:absolute before:inset-y-[-14px] before:left-0 before:w-px before:bg-df-line-soft">
                        <span className="absolute top-1/2 -left-[3.5px] h-2 w-2 -translate-y-1/2 rounded-full bg-df-accent-2/50" />
                        <div className="h-px flex-1 border-t border-dashed border-df-line" />
                        <span className="shrink-0 font-mono text-[10.5px] tracking-[0.06em] uppercase text-df-muted">
                          {s.durationMinutes}m recharge break
                        </span>
                        <div className="h-px flex-1 border-t border-dashed border-df-line" />
                      </div>
                    </div>
                  );
                }

                if (s.kind === 'commitment') {
                  return (
                    <div key={s.id} className="flex items-stretch gap-4">
                      <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] text-df-muted tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-df-line-soft">
                        <span className="absolute top-[18px] -left-[4.5px] h-2.5 w-2.5 rounded-[2px] bg-df-muted/70" />
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-df-line-soft bg-df-inset px-4 py-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Lock className="h-3.5 w-3.5 shrink-0 text-df-muted" />
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold text-df-soft">
                                {s.title}
                              </p>
                              <p className="text-[11px] text-df-muted tabular-nums">
                                {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                            Fixed
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }

                const catStyle = getCategoryStyle(s.category);
                const isCompleted = s.status === 'completed';
                const isSkipped = s.status === 'skipped';

                const nodeClass = isCompleted
                  ? 'h-3 w-3 rounded-full df-accent-dot-glow'
                  : isSkipped
                    ? 'h-2.5 w-2.5 rounded-full border border-dashed border-[var(--df-warn-accent)] bg-df-deep'
                    : 'h-2.5 w-2.5 rounded-full border-2 border-df-accent bg-df-deep df-accent-dot-glow';

                const surfaceClass = isCompleted
                  ? 'df-card-featured df-card-lift border-df-accent/28'
                  : isSkipped
                    ? 'df-warn-box border-dashed opacity-85'
                    : 'df-card df-card-lift';

                return (
                  <div key={s.id} className="flex items-stretch gap-4">
                    <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] font-medium text-df-muted tabular-nums">
                      {formatTimeDisplay(s.startTime)}
                    </span>
                    <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-df-line-soft">
                      <span className={`absolute top-[18px] -left-[5px] ${nodeClass}`} />
                      <div
                        className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl px-4 py-3.5 transition ${surfaceClass}`}
                      >
                        {!isSkipped && (
                          <span
                            className={`absolute inset-y-2.5 left-0 w-[3px] rounded-r-full ${
                              isCompleted ? 'bg-df-accent' : catStyle.accentBar
                            }`}
                          />
                        )}
                        <div className="flex min-w-0 items-center gap-3 pl-1">
                          <button
                            type="button"
                            aria-label={
                              isCompleted ? `Reopen ${s.title}` : `Complete ${s.title}`
                            }
                            onClick={() => void onToggleComplete(s)}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition active:scale-90 ${
                              isCompleted
                                ? 'border-df-accent bg-df-accent text-df-on-accent'
                                : 'border-df-muted/45 bg-df-inset text-transparent hover:border-df-accent'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`truncate font-display text-[15px] font-semibold tracking-[-0.015em] ${
                                isCompleted
                                  ? 'text-df-soft line-through decoration-df-accent/50'
                                  : 'text-df-ink'
                              }`}
                            >
                              {s.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-df-muted tabular-nums">
                              {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`hidden rounded-md px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex ${
                              isCompleted
                                ? 'bg-df-accent/12 text-df-accent-text'
                                : `${catStyle.badgeBg} ${catStyle.badgeText}`
                            }`}
                          >
                            {s.category}
                          </span>
                          <span
                            className={`font-mono text-[10px] tracking-[0.08em] uppercase ${
                              isCompleted
                                ? 'text-df-accent'
                                : isSkipped
                                  ? 'text-[var(--df-warn-accent)]'
                                  : 'text-df-muted'
                            }`}
                          >
                            {isCompleted ? 'Done' : isSkipped ? 'Skipped' : 'Planned'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT STACK */}
        <aside className="space-y-6">
          {/* Subtle Amber Attention Callout */}
          {unscheduledCount > 0 && (
            <section className="rounded-2xl border df-warn-box border-l-[3px] border-l-[var(--df-warn-accent)] p-4 backdrop-blur-sm">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--df-warn-accent)]" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-[var(--df-warn-title)]">
                    {unscheduledCount} task{unscheduledCount === 1 ? '' : 's'} need attention
                  </p>
                  {topUnscheduledReason && (
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--df-warn-text)]">
                      {topUnscheduledReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSmartPlanner}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-lg border df-warn-btn px-3 py-1.5 text-[11px] font-semibold transition"
                  >
                    <span>Review unscheduled</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Upcoming Tasks — Dark Glass Index Sheet */}
          <section className="df-card df-card-hover overflow-hidden rounded-2xl">
            <div className="flex items-baseline justify-between border-b border-df-line px-5 py-3.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-df-accent">
                  IDX
                </span>
                <h2 className="font-display text-sm font-bold text-df-ink">
                  Upcoming Tasks
                </h2>
              </div>
              <span className="font-mono text-[10.5px] text-df-muted tabular-nums">
                {state.tasks.length} total
              </span>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-df-muted">
                Your task index is empty.
              </p>
            ) : (
              <ul className="divide-y divide-df-line">
                {upcomingTasks.map((t, idx) => (
                  <li
                    key={t.id}
                    className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-df-elevated"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[10.5px] text-df-muted/70 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-df-ink">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-df-muted tabular-nums">
                          {t.deadline ? `Due ${t.deadline}` : 'Flexible deadline'} · {t.category}
                        </p>
                      </div>
                    </div>
                    <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-[10.5px] font-medium text-df-soft">
                      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[t.priority]}`} />
                      {t.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Activity — Open-Canvas Log */}
          <section className="border-t border-df-line pt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-muted">
                Recent Activity
              </span>
              <span className="font-mono text-[10px] text-df-muted/75 tabular-nums">
                {state.completionHistory.length} logged
              </span>
            </div>

            {state.completionHistory.length === 0 ? (
              <p className="text-xs text-df-muted">
                Completed and skipped sessions will appear here automatically.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {state.completionHistory.slice(0, 5).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          entry.action === 'completed'
                            ? 'bg-df-accent'
                            : entry.action === 'skipped'
                              ? 'bg-[var(--df-warn-accent)]'
                              : 'bg-df-muted'
                        }`}
                      />
                      <span className="truncate text-df-soft">{entry.taskTitle}</span>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[10px] tracking-[0.06em] uppercase ${
                        entry.action === 'completed'
                          ? 'text-df-accent'
                          : entry.action === 'skipped'
                            ? 'text-[var(--df-warn-accent)]'
                            : 'text-df-muted'
                      }`}
                    >
                      {entry.action}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
