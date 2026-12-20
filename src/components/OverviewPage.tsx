import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Sparkles,
  Target,
} from 'lucide-react';
import { calculateProgressMetrics } from '../../shared/scheduler';
import { formatDateShort, formatDuration, formatTimeDisplay } from '../../shared/time';
import type { PlannerBootstrapState, ScheduledSession } from '../../shared/types';
import { PRIORITY_STYLES, getCategoryStyle } from '../lib/theme';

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

  const todaySessions = state.activeSchedule.sessions.filter(
    (s) => s.date === state.planningDate && s.kind !== 'break'
  );

  const upcomingTasks = [...state.tasks]
    .sort((a, b) => {
      const da = a.deadline ?? '9999-12-31';
      const db = b.deadline ?? '9999-12-31';
      return da < db ? -1 : da > db ? 1 : a.createdAt.localeCompare(b.createdAt);
    })
    .slice(0, 6);

  const unscheduledCount = state.activeSchedule.unscheduledTasks.length;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-5 sm:px-6">
      {/* Welcome / Command Card */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E3DA] bg-white p-5 shadow-2xs"
      >
        <div>
          <p className="text-xs font-medium text-emerald-700">
            {formatDateShort(state.planningDate)} · {state.planningMode.toUpperCase()} MODE
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#17191C]">
            Study Overview
          </h1>
          <p className="mt-1 text-xs text-[#6B7280]">
            Real-time metrics computed directly from your persisted tasks, timetable, and completion
            history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.tasks.length === 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onLoadSampleData()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Load Sample Week</span>
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={onGeneratePlan}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#17191C] transition hover:border-emerald-300 hover:bg-white"
          >
            <CalendarClock className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              {state.activeSchedule.sessions.some((s) => s.kind === 'study')
                ? 'Regenerate Plan'
                : 'Generate Plan'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenSmartPlanner}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
          >
            <span>Open Smart Planner</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </motion.section>

      {/* Real KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Planned Study Time',
            value: formatDuration(dailyProgress.totalPlannedMinutes),
            sub: `${dailyProgress.totalSessions} session${dailyProgress.totalSessions === 1 ? '' : 's'} on ${formatDateShort(state.planningDate)}`,
            Icon: Clock,
            accent: 'text-[#17191C]',
          },
          {
            label: 'Completed Study Time',
            value: formatDuration(dailyProgress.completedMinutes),
            sub: `${dailyProgress.completedSessions} completed today`,
            Icon: CheckCircle2,
            accent: 'text-emerald-700',
          },
          {
            label: 'Remaining Study Time',
            value: formatDuration(dailyProgress.remainingMinutes),
            sub:
              dailyProgress.skippedMinutes > 0
                ? `${formatDuration(dailyProgress.skippedMinutes)} skipped`
                : 'Pending in today’s timetable',
            Icon: Target,
            accent: 'text-[#17191C]',
          },
          {
            label: 'Completion Rate',
            value: `${dailyProgress.completionPercentage}%`,
            sub:
              state.activeSchedule.mode === 'weekly'
                ? `Overall plan: ${weekProgress.completionPercentage}%`
                : `${unscheduledCount} unscheduled task${unscheduledCount === 1 ? '' : 's'}`,
            Icon: Sparkles,
            accent: 'text-emerald-700',
          },
        ].map(({ label, value, sub, Icon, accent }) => (
          <div
            key={label}
            className="rounded-2xl border border-[#E7E3DA] bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6B7280]">{label}</span>
              <Icon className="h-4 w-4 text-emerald-600" />
            </div>
            <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${accent}`}>
              {value}
            </p>
            <p className="mt-1 text-[11px] text-[#8A909E]">{sub}</p>
          </div>
        ))}
      </section>

      {/* Unscheduled Alert Banner (real count) */}
      {unscheduledCount > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{unscheduledCount}</strong> task{unscheduledCount === 1 ? '' : 's'} could not
              be fitted automatically and are preserved with reasons in Smart Planner.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSmartPlanner}
            className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Review Unscheduled
          </button>
        </section>
      )}

      {/* Three Real Data Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Today's Timetable Snapshot */}
        <section className="rounded-2xl border border-[#E7E3DA] bg-white p-4 shadow-2xs lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#17191C]">
                Today&apos;s Timetable ({formatDateShort(state.planningDate)})
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                Study blocks and fixed commitments currently scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Manage →
            </button>
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DFDBD2] bg-[#FAF8F5] px-4 py-10 text-center">
              <p className="text-xs font-medium text-[#525866]">
                No sessions scheduled for {formatDateShort(state.planningDate)}
              </p>
              <p className="mt-1 text-[11px] text-[#8A909E]">
                Open Smart Planner to add tasks and generate your timetable.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {todaySessions.slice(0, 8).map((s) => {
                if (s.kind === 'commitment') {
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                        <span className="truncate font-semibold text-slate-800">{s.title}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-600 tabular-nums">
                        {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)}
                      </span>
                    </div>
                  );
                }

                const catStyle = getCategoryStyle(s.category);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs ${catStyle.cardBg} ${catStyle.cardBorder}`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        aria-label={
                          s.status === 'completed'
                            ? `Reopen ${s.title}`
                            : `Complete ${s.title}`
                        }
                        onClick={() => void onToggleComplete(s)}
                        className={
                          s.status === 'completed'
                            ? 'text-emerald-600'
                            : 'text-[#8A909E] hover:text-emerald-600'
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate font-semibold text-[#17191C] ${
                            s.status === 'completed' ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {s.title}
                        </p>
                        <p className="text-[11px] text-[#525866] tabular-nums">
                          {formatTimeDisplay(s.startTime)} – {formatTimeDisplay(s.endTime)} ·{' '}
                          {formatDuration(s.durationMinutes)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}
                    >
                      {s.category}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Side Summary Stack */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E7E3DA] bg-white p-4 shadow-2xs">
            <h2 className="font-display text-sm font-semibold text-[#17191C]">
              Upcoming Tasks
            </h2>
            {upcomingTasks.length === 0 ? (
              <p className="mt-2 text-xs text-[#8A909E]">No tasks in the queue yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {upcomingTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE6DD] bg-[#FAF8F5] px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#17191C]">{t.title}</p>
                      <p className="text-[10px] text-[#6B7280] tabular-nums">
                        {formatDuration(t.estimatedMinutes)} ·{' '}
                        {t.deadline ? `Due ${t.deadline}` : 'No deadline'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLES[t.priority]}`}
                    >
                      {t.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E7E3DA] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#17191C]">
                Workspace Capacity
              </h2>
              <Bookmark className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#6B7280]">Active Study Days</span>
                <span className="font-semibold text-[#17191C] tabular-nums">
                  {enabledDays.length} / 7
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#6B7280]">Weekly Study Cap</span>
                <span className="font-semibold text-[#17191C] tabular-nums">
                  {formatDuration(weeklyCapacityMinutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#6B7280]">Fixed Commitments</span>
                <span className="font-semibold text-[#17191C] tabular-nums">
                  {state.commitments.length}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#6B7280]">Saved Snapshots</span>
                <span className="font-semibold text-[#17191C] tabular-nums">
                  {state.savedSchedules.length}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E7E3DA] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#17191C]">
                Recent Activity
              </h2>
              <History className="h-4 w-4 text-[#6B7280]" />
            </div>
            {state.completionHistory.length === 0 ? (
              <p className="mt-2 text-xs text-[#8A909E]">
                No completed or skipped sessions logged yet.
              </p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {state.completionHistory.slice(0, 4).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-[#374151]">{entry.taskTitle}</span>
                    <span className="shrink-0 text-[10px] font-medium capitalize text-emerald-700">
                      {entry.action}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
