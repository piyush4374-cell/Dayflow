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
        {/* Subtle hairline top sheen & corner architecture */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-full w-1/2 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #39E58C 1px, transparent 1px), linear-gradient(to bottom, #39E58C 1px, transparent 1px)',
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(ellipse 80% 90% at 88% 18%, black, transparent 70%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)] lg:gap-8">
          {/* Editorial Headline */}
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tracking-[0.13em] uppercase text-[#91A69A]">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#39E58C] shadow-[0_0_8px_rgba(57,229,140,0.9)]" />
                <span>{formatDateShort(state.planningDate)}</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="hidden text-[#91A69A]/40 sm:inline">/</span>
                <span>Study Overview</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-[#39E58C]">
                <span className="hidden text-[#91A69A]/40 sm:inline">/</span>
                <span>{state.planningMode} mode</span>
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-[#F0F7F2] sm:text-[40px]">
              Your day,
              <br />
              <span className="text-[#91A69A]">deliberately paced.</span>
            </h1>

            <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-[#91A69A]">
              {dailyProgress.totalSessions > 0
                ? `${dailyProgress.totalSessions} session${dailyProgress.totalSessions === 1 ? '' : 's'} arranged for ${formatDateShort(state.planningDate)} — ${formatDuration(dailyProgress.remainingMinutes)} remaining${dailyProgress.skippedMinutes > 0 ? `, ${formatDuration(dailyProgress.skippedMinutes)} skipped` : ''}.`
                : 'No study sessions scheduled for this day yet. Open Smart Planner to build your deterministic timetable.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <span>Open Smart Planner</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#39E58C]/30 bg-[#39E58C]/10 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-[#39E58C] transition hover:bg-[#39E58C]/18"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Load Sample Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Embedded Elevated Telemetry Plate */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[rgba(110,220,160,0.16)] bg-[#152920]/75 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:gap-5">
            <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
              <svg className="h-[92px] w-[92px] -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(145,166,154,0.18)"
                  strokeWidth="6.5"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#39E58C"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  style={{ filter: 'drop-shadow(0 0 6px rgba(57, 229, 140, 0.45))' }}
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-lg font-bold text-[#F0F7F2] tabular-nums">
                  {dailyProgress.completionPercentage}%
                </span>
                <p className="font-mono text-[9px] tracking-[0.12em] uppercase text-[#91A69A]">
                  Done
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-3 border-t border-[rgba(110,220,160,0.12)] pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#91A69A]">
                  Planned
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#F0F7F2] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.totalPlannedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#91A69A]">
                  {dailyProgress.totalSessions} block{dailyProgress.totalSessions === 1 ? '' : 's'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#91A69A]">
                  Done
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#39E58C] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.completedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#91A69A]">
                  {dailyProgress.completedSessions} finished
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#91A69A]">
                  Left
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#F0F7F2] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.remainingMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#91A69A]">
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
        <section className="df-card rounded-2xl p-5">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#39E58C]">
                CADENCE
              </span>
              <h2 className="font-display text-base font-bold text-[#F0F7F2]">
                Weekly Study Allocation
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] text-[#91A69A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#39E58C]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[#20B978]/55" />
                Planned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-amber-400/75" />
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
                <div key={day.dateStr} className="flex flex-col items-center gap-2">
                  <span className="font-mono text-[10px] text-[#91A69A] tabular-nums">
                    {day.totalMins > 0 ? formatDuration(day.totalMins) : '0m'}
                  </span>
                  <div className="relative flex h-28 w-full max-w-[44px] items-end overflow-hidden rounded-lg border border-[rgba(110,220,160,0.08)] bg-[#0B1712]">
                    {/* Available capacity backdrop marker */}
                    {capHeightPct > 0 && (
                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-dashed border-[rgba(110,220,160,0.22)] bg-[#152920]/45"
                        style={{ height: `${capHeightPct}%` }}
                      />
                    )}
                    {/* Stacked actual session bars */}
                    <div className="relative z-10 flex h-full w-full flex-col justify-end">
                      {skippedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${skippedPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.03 }}
                          className="w-full bg-amber-400/70"
                        />
                      )}
                      {plannedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${plannedPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.03 + 0.04 }}
                          className="w-full bg-[#20B978]/65"
                        />
                      )}
                      {completedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${completedPct}%` }}
                          transition={{ duration: 0.5, delay: idx * 0.03 + 0.08 }}
                          className="w-full bg-[#39E58C] shadow-[0_0_12px_rgba(57,229,140,0.4)]"
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10.5px] font-medium tracking-[0.06em] uppercase ${
                      day.isActiveDay
                        ? 'rounded-md bg-[#39E58C]/15 px-1.5 py-0.5 text-[#39E58C]'
                        : 'text-[#91A69A]'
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
        <section className="df-card flex flex-col justify-between rounded-2xl p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#91A69A]">
              System Capacity
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#39E58C]" />
          </div>

          <dl className="divide-y divide-[rgba(110,220,160,0.1)]">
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
                <dt className="flex items-center gap-2 text-[#91A69A]">
                  <span className="font-mono text-[10px] text-[#20B978]">{item.idx}</span>
                  <span>{item.label}</span>
                </dt>
                <dd className="font-display text-base font-bold text-[#F0F7F2] tabular-nums">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* 3. ASYMMETRIC LOWER CANVAS: VERTICAL TIMELINE + UPCOMING / ACTIVITY */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.85fr)]">
        {/* LEFT: OPEN VERTICAL TIMELINE DIRECTLY ON #07110E */}
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-[rgba(110,220,160,0.12)] pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#39E58C]">
                SEQ. 01
              </span>
              <h2 className="font-display text-lg font-bold text-[#F0F7F2]">
                Today&apos;s Sequence
              </h2>
              <span className="hidden text-xs text-[#91A69A] sm:inline">
                {formatDateShort(state.planningDate)}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#39E58C] transition hover:text-[#6AF0AB]"
            >
              <span>Edit in Smart Planner</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todayTimeline.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[rgba(110,220,160,0.18)] bg-[#0B1712]/70 px-6 py-12 text-center">
              <Clock className="mx-auto h-6 w-6 text-[#39E58C]/75" />
              <p className="mt-2.5 font-display text-sm font-semibold text-[#F0F7F2]">
                An open canvas for {formatDateShort(state.planningDate)}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[#91A69A]">
                Add study tasks and click Generate Plan to assemble a conflict-free sequence.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayTimeline.map((s) => {
                if (s.kind === 'break') {
                  return (
                    <div key={s.id} className="flex items-center gap-4">
                      <span className="w-16 shrink-0 text-right font-mono text-[11px] text-[#91A69A]/75 tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex flex-1 items-center gap-3 pl-5 before:absolute before:inset-y-[-14px] before:left-0 before:w-px before:bg-[rgba(110,220,160,0.14)]">
                        <span className="absolute top-1/2 -left-[3.5px] h-2 w-2 -translate-y-1/2 rounded-full bg-[#20B978]/50" />
                        <div className="h-px flex-1 border-t border-dashed border-[rgba(110,220,160,0.18)]" />
                        <span className="shrink-0 font-mono text-[10.5px] tracking-[0.06em] uppercase text-[#91A69A]">
                          {s.durationMinutes}m recharge break
                        </span>
                        <div className="h-px flex-1 border-t border-dashed border-[rgba(110,220,160,0.18)]" />
                      </div>
                    </div>
                  );
                }

                if (s.kind === 'commitment') {
                  return (
                    <div key={s.id} className="flex items-stretch gap-4">
                      <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] text-[#91A69A] tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-[rgba(110,220,160,0.14)]">
                        <span className="absolute top-[18px] -left-[4.5px] h-2.5 w-2.5 rounded-[2px] bg-[#91A69A]/70" />
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[rgba(145,166,154,0.16)] bg-[#0B1712] px-4 py-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#91A69A]" />
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold text-[#C6D8CE]">
                                {s.title}
                              </p>
                              <p className="text-[11px] text-[#91A69A] tabular-nums">
                                {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] tracking-[0.1em] uppercase text-[#91A69A]">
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
                  ? 'h-3 w-3 rounded-full bg-[#39E58C] shadow-[0_0_10px_rgba(57,229,140,0.75)]'
                  : isSkipped
                    ? 'h-2.5 w-2.5 rounded-full border border-dashed border-amber-400 bg-[#07110E]'
                    : 'h-2.5 w-2.5 rounded-full border-2 border-[#39E58C] bg-[#07110E]';

                const surfaceClass = isCompleted
                  ? 'border border-[#39E58C]/25 bg-[#122B21]/85'
                  : isSkipped
                    ? 'border border-dashed border-amber-400/30 bg-[#0B1712]/50 opacity-85'
                    : 'df-card df-card-hover';

                return (
                  <div key={s.id} className="flex items-stretch gap-4">
                    <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] font-medium text-[#91A69A] tabular-nums">
                      {formatTimeDisplay(s.startTime)}
                    </span>
                    <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-[rgba(110,220,160,0.14)]">
                      <span className={`absolute top-[18px] -left-[5px] ${nodeClass}`} />
                      <div
                        className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl px-4 py-3.5 transition ${surfaceClass}`}
                      >
                        {!isSkipped && (
                          <span
                            className={`absolute inset-y-2.5 left-0 w-[3px] rounded-r-full ${
                              isCompleted ? 'bg-[#39E58C]' : catStyle.accentBar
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
                                ? 'border-[#39E58C] bg-[#39E58C] text-[#07110E]'
                                : 'border-[#91A69A]/45 bg-[#0B1712] text-transparent hover:border-[#39E58C]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`truncate font-display text-[15px] font-semibold tracking-[-0.015em] ${
                                isCompleted
                                  ? 'text-[#B8D9C7] line-through decoration-[#39E58C]/50'
                                  : 'text-[#F0F7F2]'
                              }`}
                            >
                              {s.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#91A69A] tabular-nums">
                              {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`hidden rounded-md px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex ${
                              isCompleted
                                ? 'bg-[#39E58C]/12 text-[#8AF0BA]'
                                : `${catStyle.badgeBg} ${catStyle.badgeText}`
                            }`}
                          >
                            {s.category}
                          </span>
                          <span
                            className={`font-mono text-[10px] tracking-[0.08em] uppercase ${
                              isCompleted
                                ? 'text-[#39E58C]'
                                : isSkipped
                                  ? 'text-amber-300'
                                  : 'text-[#91A69A]'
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
            <section className="rounded-2xl border border-amber-400/22 border-l-[3px] border-l-amber-400 bg-amber-500/[0.08] p-4 backdrop-blur-sm">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-amber-100">
                    {unscheduledCount} task{unscheduledCount === 1 ? '' : 's'} need attention
                  </p>
                  {topUnscheduledReason && (
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-amber-200/80">
                      {topUnscheduledReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSmartPlanner}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-400/15 px-3 py-1.5 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-400/25"
                  >
                    <span>Review unscheduled</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Upcoming Tasks — Dark Glass Index Sheet */}
          <section className="df-card overflow-hidden rounded-2xl">
            <div className="flex items-baseline justify-between border-b border-[rgba(110,220,160,0.12)] px-5 py-3.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#39E58C]">
                  IDX
                </span>
                <h2 className="font-display text-sm font-bold text-[#F0F7F2]">
                  Upcoming Tasks
                </h2>
              </div>
              <span className="font-mono text-[10.5px] text-[#91A69A] tabular-nums">
                {state.tasks.length} total
              </span>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#91A69A]">
                Your task index is empty.
              </p>
            ) : (
              <ul className="divide-y divide-[rgba(110,220,160,0.08)]">
                {upcomingTasks.map((t, idx) => (
                  <li
                    key={t.id}
                    className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#152920]/70"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[10.5px] text-[#91A69A]/70 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#F0F7F2]">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#91A69A] tabular-nums">
                          {t.deadline ? `Due ${t.deadline}` : 'Flexible deadline'} · {t.category}
                        </p>
                      </div>
                    </div>
                    <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-[10.5px] font-medium text-[#C6D8CE]">
                      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[t.priority]}`} />
                      {t.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Activity — Open-Canvas Log */}
          <section className="border-t border-[rgba(110,220,160,0.12)] pt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#91A69A]">
                Recent Activity
              </span>
              <span className="font-mono text-[10px] text-[#91A69A]/75 tabular-nums">
                {state.completionHistory.length} logged
              </span>
            </div>

            {state.completionHistory.length === 0 ? (
              <p className="text-xs text-[#91A69A]">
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
                            ? 'bg-[#39E58C]'
                            : entry.action === 'skipped'
                              ? 'bg-amber-400'
                              : 'bg-[#91A69A]'
                        }`}
                      />
                      <span className="truncate text-[#D7E4DC]">{entry.taskTitle}</span>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[10px] tracking-[0.06em] uppercase ${
                        entry.action === 'completed'
                          ? 'text-[#39E58C]'
                          : entry.action === 'skipped'
                            ? 'text-amber-300'
                            : 'text-[#91A69A]'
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
