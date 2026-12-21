import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { getDreamCoverPreset } from '../../shared/covers';
import {
  WEEKDAY_SHORT,
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
  timeToMinutes,
} from '../../shared/time';
import type { PlannerBootstrapState } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { getCategoryStyle } from '../lib/theme';

interface OverviewPageProps {
  state: PlannerBootstrapState;
  onOpenSmartPlanner: () => void;
  onOpenDreamCorner: () => void;
  onQuickAddSlot: () => void;
}

export function OverviewPage({
  state,
  onOpenSmartPlanner,
  onOpenDreamCorner,
  onQuickAddSlot,
}: OverviewPageProps) {
  const daySlots = state.slots.filter((s) => s.date === state.planningDate);
  const daySlotIds = new Set(daySlots.map((s) => s.id));
  const dayTasks = state.tasks.filter((t) => t.slotId && daySlotIds.has(t.slotId));

  const totalTasks = state.tasks.length;
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = totalTasks - completedTasks;

  const dayCompleted = dayTasks.filter((t) => t.status === 'completed').length;
  const dayPending = dayTasks.length - dayCompleted;
  const progressBase = dayTasks.length > 0 ? dayTasks : state.tasks;
  const progressDone = progressBase.filter((t) => t.status === 'completed').length;
  const timetablePct =
    progressBase.length > 0 ? Math.round((progressDone / progressBase.length) * 100) : 0;

  // Weekly cadence directly from real custom slots + assigned tasks
  const weekDates = getWeekDatesMondayStart(state.planningDate);
  const weeklyChartData = weekDates.map((dateStr) => {
    const wd = getWeekdayFromIso(dateStr);
    const slots = state.slots.filter((s) => s.date === dateStr);
    const ids = new Set(slots.map((s) => s.id));
    const tasks = state.tasks.filter((t) => t.slotId && ids.has(t.slotId));
    const done = tasks.filter((t) => t.status === 'completed').length;
    const pending = tasks.length - done;
    return {
      dateStr,
      label: WEEKDAY_SHORT[wd],
      isActiveDay: dateStr === state.planningDate,
      slotCount: slots.length,
      done,
      pending,
      total: tasks.length,
    };
  });
  const maxBarTasks = Math.max(3, ...weeklyChartData.map((d) => d.total));

  // Dreams & recently achieved milestones (100% real DB records)
  const activeDreams = state.dreams.filter((d) => d.status === 'active').slice(0, 3);
  const totalActiveDreams = state.dreams.filter((d) => d.status === 'active').length;
  const totalAchievedDreams = state.dreams.filter((d) => d.status === 'achieved').length;

  const recentMilestones = state.dreams
    .flatMap((d) =>
      d.milestones
        .filter((m) => m.completed && m.completedAt)
        .map((m) => ({
          id: m.id,
          title: m.title,
          dreamTitle: d.title,
          completedAt: m.completedAt!,
        }))
    )
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 5);

  const ringRadius = 39;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (timetablePct / 100) * ringCircumference;

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      {/* 1. Cinematic Welcome Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: DF_EASE }}
        className="df-hero-glass relative overflow-hidden rounded-[24px] p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="df-hero-sheen-orb pointer-events-none absolute -top-24 -right-20 h-72 w-96 rounded-full"
        />

        <div className="relative z-10 grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.95fr)] lg:gap-8">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tracking-[0.13em] uppercase text-df-muted">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
                <span>{formatDateShort(state.planningDate)}</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="hidden text-df-muted/40 sm:inline">/</span>
                <span>Overview</span>
              </span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-df-accent">
                <span className="hidden text-df-muted/40 sm:inline">/</span>
                <span>Manual Timetable</span>
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-df-ink sm:text-[40px]">
              Your day,
              <br />
              <span className="text-df-muted">built your way.</span>
            </h1>

            <p className="mt-3.5 max-w-lg text-[13.5px] leading-relaxed text-df-muted">
              {daySlots.length > 0
                ? `${daySlots.length} custom time slot${daySlots.length === 1 ? '' : 's'} arranged for ${formatDateShort(state.planningDate)} with ${dayCompleted} completed and ${dayPending} pending task${dayPending === 1 ? '' : 's'}.`
                : 'No custom time slots created for this day yet. Design your own timetable blocks inside Smart Planner.'}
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
                onClick={onOpenDreamCorner}
                className="df-btn-ghost group inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-df-accent" />
                <span>Dream Corner</span>
              </button>
            </div>
          </div>

          {/* Timetable Progress Plate */}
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
                  {timetablePct}%
                </span>
                <p className="font-mono text-[9px] tracking-[0.12em] uppercase text-df-muted">
                  Done
                </p>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-3 border-t border-df-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Tasks
                </p>
                <p className="mt-1.5 font-display text-[19px] leading-tight font-bold whitespace-nowrap text-df-ink tabular-nums">
                  {totalTasks}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {daySlots.length} slot{daySlots.length === 1 ? '' : 's'} today
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Completed
                </p>
                <p className="mt-1.5 font-display text-[19px] leading-tight font-bold whitespace-nowrap text-df-accent tabular-nums">
                  {completedTasks}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {dayCompleted} today
                </p>
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                  Pending
                </p>
                <p className="mt-1.5 font-display text-[19px] leading-tight font-bold whitespace-nowrap text-df-ink tabular-nums">
                  {pendingTasks}
                </p>
                <p className="mt-1 whitespace-nowrap text-[10.5px] text-df-muted">
                  {totalActiveDreams} dream{totalActiveDreams === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Weekly Timetable Cadence + System Snapshot */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,0.85fr)]">
        <section className="df-card df-card-hover rounded-2xl p-5">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-accent">
                CADENCE
              </span>
              <h2 className="font-display text-base font-bold text-df-ink">
                Weekly Task Progress
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] text-df-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[var(--df-chart-completed)]" />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs bg-[var(--df-chart-planned)]" />
                Pending
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 items-end gap-2.5 pt-2 sm:gap-4">
            {weeklyChartData.map((day, idx) => {
              const completedPct = Math.round((day.done / maxBarTasks) * 100);
              const pendingPct = Math.round((day.pending / maxBarTasks) * 100);
              return (
                <div
                  key={day.dateStr}
                  tabIndex={0}
                  aria-label={`${day.label}: ${day.done} done, ${day.pending} pending, ${day.slotCount} slots`}
                  className="group relative flex flex-col items-center gap-2 rounded-lg focus-visible:outline-2"
                >
                  <div
                    role="tooltip"
                    className="df-tooltip df-modal-glass absolute -top-11 left-1/2 z-20 rounded-lg px-2 py-1 text-[10px] font-medium whitespace-nowrap text-df-ink tabular-nums"
                  >
                    {day.label}: {day.done}/{day.total} done · {day.slotCount} slots
                  </div>
                  <span className="font-mono text-[10px] text-df-muted tabular-nums">
                    {day.total}
                  </span>
                  <div className="df-surface-inset relative flex h-28 w-full max-w-[44px] items-end overflow-hidden rounded-lg transition-transform duration-200 group-hover:scale-[1.03]">
                    <div className="relative z-10 flex h-full w-full flex-col justify-end">
                      {pendingPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pendingPct}%` }}
                          transition={{ duration: 0.4, delay: idx * 0.03 }}
                          className="w-full"
                          style={{ backgroundColor: 'var(--df-chart-planned)' }}
                        />
                      )}
                      {completedPct > 0 && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${completedPct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.03 + 0.05 }}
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

        <section className="df-card df-card-hover flex flex-col justify-between rounded-2xl p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-muted">
              Workspace Snapshot
            </span>
            <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
          </div>

          <dl className="divide-y divide-df-line">
            {[
              { idx: '01', label: 'Custom Slots Today', value: String(daySlots.length) },
              { idx: '02', label: 'Completed Tasks', value: String(completedTasks) },
              { idx: '03', label: 'Pending Tasks', value: String(pendingTasks) },
              { idx: '04', label: 'Active Dreams', value: String(totalActiveDreams) },
              { idx: '05', label: 'Achieved Dreams', value: String(totalAchievedDreams) },
            ].map((item) => (
              <div key={item.idx} className="flex items-center justify-between gap-3 py-2.5 text-xs">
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

      {/* 3. Lower Asymmetric Workspace: Upcoming Time Slots + Active Dreams / Milestones */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.9fr)]">
        {/* Left: Upcoming Time Slots */}
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-df-line pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-accent">
                SLOTS
              </span>
              <h2 className="font-display text-lg font-bold text-df-ink">
                Upcoming Time Slots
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
              <span>Manage in Smart Planner</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {daySlots.length === 0 ? (
            <div className="df-card rounded-2xl border-dashed px-6 py-12 text-center">
              <Clock className="mx-auto h-6 w-6 text-df-accent/80" />
              <p className="mt-2.5 font-display text-sm font-semibold text-df-ink">
                No custom slots yet for {formatDateShort(state.planningDate)}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-df-muted">
                Create your first custom time block — choose any start &amp; end time you prefer.
              </p>
              <button
                type="button"
                onClick={onQuickAddSlot}
                className="df-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <span>Create Time Slot</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {daySlots.map((slot) => {
                const slotTasks = state.tasks.filter((t) => t.slotId === slot.id);
                const done = slotTasks.filter((t) => t.status === 'completed').length;
                const catStyle = getCategoryStyle(slot.category);
                let dur = 0;
                try {
                  dur = Math.max(0, timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime));
                } catch {
                  dur = 0;
                }
                const allDone = slotTasks.length > 0 && done === slotTasks.length;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={onOpenSmartPlanner}
                    className={`df-card-lift relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-2xl border px-4 py-3.5 text-left ${
                      allDone ? 'df-card-featured border-df-accent/30' : 'df-card'
                    }`}
                  >
                    <span className={`absolute inset-y-2.5 left-0 w-[3px] rounded-r-full ${catStyle.accentBar}`} />
                    <div className="flex min-w-0 items-center gap-3.5 pl-1">
                      <span className="w-20 shrink-0 font-mono text-[11px] font-semibold text-df-accent-text tabular-nums">
                        {formatTimeDisplay(slot.startTime)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-[15px] font-semibold text-df-ink">
                          {slot.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-df-muted tabular-nums">
                          {formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)} ·{' '}
                          {formatDuration(dur)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`hidden rounded-md px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                        {slot.category}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums ${
                          allDone ? 'df-status-completed' : 'df-status-planned'
                        }`}
                      >
                        {done}/{slotTasks.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Stack: Active Dreams + Recently Achieved Milestones */}
        <aside className="space-y-6">
          {/* Active Dreams */}
          <section className="df-card overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-df-line px-5 py-3.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-df-accent">
                  DREAMS
                </span>
                <h2 className="font-display text-sm font-bold text-df-ink">
                  Active Dreams
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenDreamCorner}
                className="text-[11px] font-semibold text-df-accent hover:text-df-accent-text"
              >
                Dream Corner →
              </button>
            </div>

            {activeDreams.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-xs text-df-muted">
                  No active dreams yet. Add your first vision in Dream Corner.
                </p>
                <button
                  type="button"
                  onClick={onOpenDreamCorner}
                  className="df-btn-ghost mt-3 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold"
                >
                  <Sparkles className="h-3 w-3 text-df-accent" />
                  <span>Open Dream Corner</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-df-line">
                {activeDreams.map((dream) => {
                  const preset = getDreamCoverPreset(dream.coverPreset);
                  return (
                    <button
                      key={dream.id}
                      type="button"
                      onClick={onOpenDreamCorner}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-df-elevated/60"
                    >
                      <span
                        className="h-10 w-10 shrink-0 rounded-xl border border-df-line"
                        style={
                          dream.coverImageUrl
                            ? {
                                backgroundImage: `url("${dream.coverImageUrl}")`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }
                            : { background: preset.gradient }
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <p className="min-w-0 flex-1 truncate font-display text-[13px] font-semibold text-df-ink">
                            {dream.title}
                          </p>
                          <span className="shrink-0 pl-1 font-mono text-[10.5px] font-semibold text-df-accent-text tabular-nums">
                            {dream.progressPercentage}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-df-inset">
                          <div
                            className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                            style={{ width: `${dream.progressPercentage}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10.5px] text-df-muted">
                          {dream.category}
                          {dream.targetDate ? ` · Target ${dream.targetDate}` : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recently Achieved Milestones */}
          <section className="border-t border-df-line pt-4">
            <div className="mb-3 flex items-baseline justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-muted">
                <Award className="h-3.5 w-3.5 text-df-accent" />
                Recently Achieved Milestones
              </span>
              <span className="font-mono text-[10px] text-df-muted/80 tabular-nums">
                {recentMilestones.length} shown
              </span>
            </div>

            {recentMilestones.length === 0 ? (
              <p className="text-xs text-df-muted">
                Complete milestones in Dream Corner to celebrate them here.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recentMilestones.map((ms) => (
                  <li key={ms.id} className="flex items-start justify-between gap-3 text-xs">
                    <div className="flex min-w-0 items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-df-accent" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-df-ink">{ms.title}</p>
                        <p className="truncate text-[10.5px] text-df-muted">{ms.dreamTitle}</p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-df-accent-text uppercase">
                      Achieved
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
