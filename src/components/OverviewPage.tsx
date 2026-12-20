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
import { formatDateShort, formatDuration, formatTimeDisplay } from '../../shared/time';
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
      {/* 1. SIGNATURE DEEP-FOREST ASYMMETRIC HERO */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="df-forest-hero relative overflow-hidden rounded-[24px] p-6 text-[#F6F3EB] sm:p-8"
      >
        {/* Architectural hairline grid accent in top-right corner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-full w-1/2 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #F6F3EB 1px, transparent 1px), linear-gradient(to bottom, #F6F3EB 1px, transparent 1px)',
            backgroundSize: '42px 42px',
            maskImage: 'radial-gradient(ellipse 80% 90% at 88% 18%, black, transparent 70%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)] lg:gap-8">
          {/* Hero Editorial Copy */}
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tracking-[0.13em] uppercase text-[#B6CBBB]">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6EE7B7]" />
                <span>{formatDateShort(state.planningDate)}</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="hidden text-white/25 sm:inline">/</span>
                <span>Study Overview</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-[#E5C17B]">
                <span className="hidden text-white/25 sm:inline">/</span>
                <span>{state.planningMode} mode</span>
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-[#F6F3EB] sm:text-[40px]">
              Your day,
              <br />
              <span className="text-[#B6CBBB]">deliberately paced.</span>
            </h1>

            <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-[#D0DDD5]">
              {dailyProgress.totalSessions > 0
                ? `${dailyProgress.totalSessions} session${dailyProgress.totalSessions === 1 ? '' : 's'} arranged for ${formatDateShort(state.planningDate)} — ${formatDuration(dailyProgress.remainingMinutes)} left to finish${dailyProgress.skippedMinutes > 0 ? `, with ${formatDuration(dailyProgress.skippedMinutes)} skipped` : ''}.`
                : 'No study blocks are scheduled for this day yet. Open Smart Planner to arrange your tasks or load a sample study week.'}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="df-btn-ivory inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <span>Open Smart Planner</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onGeneratePlan}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/18 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-[#F6F3EB] transition hover:border-white/30 hover:bg-white/[0.11] active:scale-[0.98] disabled:opacity-50"
              >
                <span>{hasStudySessions ? 'Regenerate Plan' : 'Generate Plan'}</span>
              </button>

              {state.tasks.length === 0 && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onLoadSampleData()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#6EE7B7]/30 bg-[#6EE7B7]/10 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-[#A7F3D0] transition hover:bg-[#6EE7B7]/18"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Load Sample Week</span>
                </button>
              )}
            </div>
          </div>

          {/* Embedded Translucent Telemetry Strip (replaces 4 repetitive white KPI cards) */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/12 bg-white/[0.045] p-5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-5">
            <div className="relative flex h-[90px] w-[90px] shrink-0 items-center justify-center">
              <svg className="h-[90px] w-[90px] -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(246,243,235,0.14)"
                  strokeWidth="6.5"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#6EE7B7"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute text-center">
                <span className="font-display text-lg font-bold text-[#F6F3EB] tabular-nums">
                  {dailyProgress.completionPercentage}%
                </span>
                <p className="font-mono text-[9px] tracking-[0.12em] uppercase text-[#B6CBBB]">
                  Done
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-3 border-t border-white/10 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#B6CBBB]">
                  Planned
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#F6F3EB] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.totalPlannedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#9EB8AA]">
                  {dailyProgress.totalSessions} block{dailyProgress.totalSessions === 1 ? '' : 's'}
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#B6CBBB]">
                  Done
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#6EE7B7] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.completedMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#9EB8AA]">
                  {dailyProgress.completedSessions} finished
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#B6CBBB]">
                  Left
                </p>
                <p className="mt-1.5 font-display text-[17px] leading-tight font-bold whitespace-nowrap text-[#F6F3EB] tabular-nums xl:text-[19px]">
                  {formatDuration(dailyProgress.remainingMinutes)}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-[#9EB8AA]">
                  {state.activeSchedule.mode === 'weekly'
                    ? `Wk ${weekProgress.completionPercentage}%`
                    : `${unscheduledCount} unplaced`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. OPEN-CANVAS HAIRLINE METRIC LEDGER (no white box repetition) */}
      <section className="grid grid-cols-2 gap-y-4 border-y border-[#161D1A]/[0.1] py-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { idx: '01', label: 'Queued Tasks', value: String(state.tasks.length) },
          { idx: '02', label: 'Active Study Days', value: `${enabledDays.length} / 7` },
          { idx: '03', label: 'Weekly Capacity', value: formatDuration(weeklyCapacityMinutes) },
          { idx: '04', label: 'Fixed Commitments', value: String(state.commitments.length) },
          { idx: '05', label: 'Saved Snapshots', value: String(state.savedSchedules.length) },
        ].map((item, i) => (
          <div
            key={item.idx}
            className={`px-2 sm:px-4 ${
              i > 0 ? 'lg:border-l lg:border-[#161D1A]/[0.1]' : 'lg:pl-1'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] uppercase text-[#767F79]">
              <span className="text-[#B97D28]">{item.idx}</span>
              <span>{item.label}</span>
            </div>
            <p className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#102A20] tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      {/* 3. ASYMMETRIC EDITORIAL WORKSPACE */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.85fr)]">
        {/* LEFT: OPEN VERTICAL TIMELINE DIRECTLY ON WARM IVORY PAPER */}
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-[#161D1A]/[0.08] pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#B97D28]">
                SEQ. 01
              </span>
              <h2 className="font-display text-lg font-bold text-[#102A20]">
                Today&apos;s Sequence
              </h2>
              <span className="hidden text-xs text-[#6E766F] sm:inline">
                {formatDateShort(state.planningDate)}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#133428] transition hover:text-[#1F5A45]"
            >
              <span>Edit in Smart Planner</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todayTimeline.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7BFAE] bg-[#EFECE3]/45 px-6 py-12 text-center">
              <Clock className="mx-auto h-6 w-6 text-[#133428]/70" />
              <p className="mt-2.5 font-display text-sm font-semibold text-[#102A20]">
                An open canvas for {formatDateShort(state.planningDate)}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[#666F69]">
                Add study tasks and click Generate Plan to assemble a conflict-free daily sequence.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todayTimeline.map((s) => {
                if (s.kind === 'break') {
                  return (
                    <div key={s.id} className="flex items-center gap-4">
                      <span className="w-16 shrink-0 text-right font-mono text-[11px] text-[#7A827C] tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex flex-1 items-center gap-3 pl-5 before:absolute before:inset-y-[-14px] before:left-0 before:w-px before:bg-[#D5CFC2]">
                        <span className="absolute top-1/2 -left-[3.5px] h-2 w-2 -translate-y-1/2 rounded-full bg-[#B9C6BE]" />
                        <div className="h-px flex-1 border-t border-dashed border-[#CBC4B5]" />
                        <span className="shrink-0 font-mono text-[10.5px] tracking-[0.06em] uppercase text-[#6E766F]">
                          {s.durationMinutes}m recharge break
                        </span>
                        <div className="h-px flex-1 border-t border-dashed border-[#CBC4B5]" />
                      </div>
                    </div>
                  );
                }

                if (s.kind === 'commitment') {
                  return (
                    <div key={s.id} className="flex items-stretch gap-4">
                      <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] text-[#6E766F] tabular-nums">
                        {formatTimeDisplay(s.startTime)}
                      </span>
                      <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-[#D5CFC2]">
                        <span className="absolute top-[18px] -left-[4.5px] h-2.5 w-2.5 rounded-[2px] bg-[#6D756F]" />
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D8D3C6] bg-[#EBE7DD] px-4 py-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#4B5550]" />
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold text-[#2B332F]">
                                {s.title}
                              </p>
                              <p className="text-[11px] text-[#606964] tabular-nums">
                                {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] tracking-[0.1em] uppercase text-[#565F5A]">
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
                  ? 'h-3 w-3 rounded-full bg-[#133428] ring-[3px] ring-[#E6EFEA]'
                  : isSkipped
                    ? 'h-2.5 w-2.5 rounded-full border border-dashed border-[#B97D28] bg-[#F6F3EB]'
                    : 'h-2.5 w-2.5 rounded-full border-2 border-[#133428] bg-[#F6F3EB]';

                const surfaceClass = isCompleted
                  ? 'border border-[#C9DBD0] bg-[#E6EFEA]'
                  : isSkipped
                    ? 'border border-dashed border-[#C7BFAE] bg-transparent opacity-80'
                    : 'df-card df-card-hover';

                return (
                  <div key={s.id} className="flex items-stretch gap-4">
                    <span className="w-16 shrink-0 pt-3.5 text-right font-mono text-[11px] font-medium text-[#4F5954] tabular-nums">
                      {formatTimeDisplay(s.startTime)}
                    </span>
                    <div className="relative flex-1 pl-5 before:absolute before:inset-y-[-10px] before:left-0 before:w-px before:bg-[#D5CFC2]">
                      <span className={`absolute top-[18px] -left-[5px] ${nodeClass}`} />
                      <div
                        className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl px-4 py-3.5 transition ${surfaceClass}`}
                      >
                        {!isSkipped && (
                          <span
                            className={`absolute inset-y-2.5 left-0 w-[3px] rounded-r-full ${
                              isCompleted ? 'bg-[#133428]' : catStyle.accentBar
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
                                ? 'border-[#133428] bg-[#133428] text-[#F6F3EB]'
                                : 'border-[#B8B2A4] bg-white text-transparent hover:border-[#133428]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`truncate font-display text-[15px] font-semibold tracking-[-0.015em] ${
                                isCompleted
                                  ? 'text-[#1F4032] line-through decoration-[#133428]/50'
                                  : 'text-[#161D1A]'
                              }`}
                            >
                              {s.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#5F6964] tabular-nums">
                              {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={`hidden rounded-md px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex ${
                              isCompleted
                                ? 'bg-[#133428]/10 text-[#133428]'
                                : `${catStyle.badgeBg} ${catStyle.badgeText}`
                            }`}
                          >
                            {s.category}
                          </span>
                          <span
                            className={`font-mono text-[10px] tracking-[0.08em] uppercase ${
                              isCompleted
                                ? 'text-[#133428]'
                                : isSkipped
                                  ? 'text-[#A06B1F]'
                                  : 'text-[#6E766F]'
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

        {/* RIGHT: CURATED EDITORIAL STACK (VARIED SURFACES) */}
        <aside className="space-y-6">
          {/* Warm Ochre Editorial Attention Strip */}
          {unscheduledCount > 0 && (
            <section className="rounded-2xl border border-[#DFC9A4] border-l-[3px] border-l-[#B97D28] bg-[#F4ECDC] p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A86F1E]" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-semibold text-[#3C280C]">
                    {unscheduledCount} task{unscheduledCount === 1 ? '' : 's'} need attention
                  </p>
                  {topUnscheduledReason && (
                    <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[#6B4B1B]">
                      {topUnscheduledReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSmartPlanner}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#102A20] px-3 py-1.5 text-[11px] font-semibold text-[#F6F3EB] transition hover:bg-[#194032]"
                  >
                    <span>Review unscheduled</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Upcoming Tasks — Warm Alabaster Index Sheet */}
          <section className="df-card overflow-hidden rounded-2xl">
            <div className="flex items-baseline justify-between border-b border-[#161D1A]/[0.07] px-5 py-3.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#B97D28]">
                  IDX
                </span>
                <h2 className="font-display text-sm font-bold text-[#102A20]">
                  Upcoming Tasks
                </h2>
              </div>
              <span className="font-mono text-[10.5px] text-[#7A827C] tabular-nums">
                {state.tasks.length} total
              </span>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[#7A827C]">
                Your task index is empty.
              </p>
            ) : (
              <ul className="divide-y divide-[#161D1A]/[0.06]">
                {upcomingTasks.map((t, idx) => (
                  <li
                    key={t.id}
                    className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#F6F3EB]/70"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-[10.5px] text-[#8E958F] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#161D1A]">
                          {t.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6E766F] tabular-nums">
                          {t.deadline ? `Due ${t.deadline}` : 'Flexible deadline'} · {t.category}
                        </p>
                      </div>
                    </div>
                    <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-[10.5px] font-medium text-[#4B5550]">
                      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[t.priority]}`} />
                      {t.priority}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Activity — Open-Canvas Ledger (zero box wrapper) */}
          <section className="border-t border-[#161D1A]/[0.1] pt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#5C665F]">
                Recent Activity
              </span>
              <span className="font-mono text-[10px] text-[#7A827C] tabular-nums">
                {state.completionHistory.length} logged
              </span>
            </div>

            {state.completionHistory.length === 0 ? (
              <p className="text-xs text-[#7A827C]">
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
                            ? 'bg-[#133428]'
                            : entry.action === 'skipped'
                              ? 'bg-[#B97D28]'
                              : 'bg-[#8E958F]'
                        }`}
                      />
                      <span className="truncate text-[#2B332F]">{entry.taskTitle}</span>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[10px] tracking-[0.06em] uppercase ${
                        entry.action === 'completed'
                          ? 'text-[#133428]'
                          : entry.action === 'skipped'
                            ? 'text-[#A06B1F]'
                            : 'text-[#6E766F]'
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
