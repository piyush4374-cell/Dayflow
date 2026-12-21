import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  ListTodo,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  WEEKDAY_SHORT,
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getTodayIsoDate,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
  parseIsoDateUTC,
  timeToMinutes,
} from '../../shared/time';
import type {
  CreateCustomSlotInput,
  CreateStudyTaskInput,
  CustomSlot,
  PlannerBootstrapState,
  Priority,
  StudyTask,
  TaskStatus,
} from '../../shared/types';
import { DF_EASE, DF_SPRING } from '../lib/motion';
import { getGreetingForHour } from '../lib/taskStatus';
import { PRIORITY_DOTS, PRIORITY_STYLES, getCategoryStyle } from '../lib/theme';
import { ConfirmDialog } from './ConfirmDialog';
import { CustomSlotModal, type SlotModalState } from './CustomSlotModal';
import { FocusTimerPanel } from './FocusTimerPanel';
import { TaskFormModal, type TaskModalState } from './TaskFormModal';

interface MyDayPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onSelectDate: (date: string) => void;
  onCreateSlot: (input: CreateCustomSlotInput) => Promise<void>;
  onUpdateSlot: (id: string, patch: Partial<CreateCustomSlotInput>) => Promise<void>;
  onCreateTask: (input: CreateStudyTaskInput) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
  onMoveTask: (taskId: string, slotId: string | null) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onToggleTaskComplete: (taskId: string, completed: boolean) => Promise<void>;
  onOpenSmartPlanner: () => void;
}

function getCurrentMinutesOfDay(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function MyDayPage({
  state,
  isBusy,
  onSelectDate,
  onCreateSlot,
  onUpdateSlot,
  onCreateTask,
  onUpdateTask,
  onMoveTask,
  onDeleteTask,
  onToggleTaskComplete,
  onOpenSmartPlanner,
}: MyDayPageProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [taskModal, setTaskModal] = useState<TaskModalState>(null);
  const [slotModal, setSlotModal] = useState<SlotModalState>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<StudyTask | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [autoStartSignal, setAutoStartSignal] = useState(0);
  const [nowMinutes, setNowMinutes] = useState<number>(getCurrentMinutesOfDay);
  const focusColumnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMinutes(getCurrentMinutesOfDay()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const greeting = getGreetingForHour(new Date().getHours());
  const todayIso = getTodayIsoDate();
  const isViewingToday = state.planningDate === todayIso;
  const displayDate = parseIsoDateUTC(state.planningDate).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const daySlots = useMemo(
    () => state.slots.filter((s) => s.date === state.planningDate),
    [state.slots, state.planningDate]
  );

  const tasksBySlot = useMemo(() => {
    const map = new Map<string, StudyTask[]>();
    for (const task of state.tasks) {
      if (!task.slotId) continue;
      const list = map.get(task.slotId) ?? [];
      list.push(task);
      map.set(task.slotId, list);
    }
    return map;
  }, [state.tasks]);

  const slotById = useMemo(
    () => new Map<string, CustomSlot>(state.slots.map((s) => [s.id, s])),
    [state.slots]
  );

  const daySlotIds = useMemo(() => new Set(daySlots.map((s) => s.id)), [daySlots]);

  const dayTasks = useMemo(
    () => state.tasks.filter((t) => (t.slotId && daySlotIds.has(t.slotId)) || (!t.slotId && t.deadline === state.planningDate)),
    [state.tasks, daySlotIds, state.planningDate]
  );

  // Totals across workspace tasks (keeping all user tasks visible & consistent)
  const totalTasks = state.tasks.length;
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = totalTasks - completedTasks;

  const progressBase = dayTasks.length > 0 ? dayTasks : state.tasks;
  const progressDone = progressBase.filter((t) => t.status === 'completed').length;
  const dailyCompletionPct =
    progressBase.length > 0 ? Math.round((progressDone / progressBase.length) * 100) : 0;

  const filteredTasks = useMemo(() => {
    return state.tasks
      .filter((task) => {
        if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
        if (statusFilter !== 'All' && task.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'completed' ? 1 : -1;
        const da = a.deadline ?? '9999-12-31';
        const db = b.deadline ?? '9999-12-31';
        return da < db ? -1 : da > db ? 1 : a.createdAt.localeCompare(b.createdAt);
      });
  }, [state.tasks, priorityFilter, statusFilter]);

  const weekDates = getWeekDatesMondayStart(state.planningDate);
  const currentTimeLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const handleStartFocusForTask = (taskId: string) => {
    setFocusedTaskId(taskId);
    setAutoStartSignal((n) => n + 1);
    focusColumnRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  };

  // Compute where the current-time marker sits relative to sorted day slots
  const nowMarkerIndex = useMemo(() => {
    if (!isViewingToday) return -1;
    const idx = daySlots.findIndex((s) => {
      try {
        return timeToMinutes(s.endTime) > nowMinutes;
      } catch {
        return false;
      }
    });
    return idx === -1 ? daySlots.length : idx;
  }, [daySlots, isViewingToday, nowMinutes]);

  const renderNowLine = () => (
    <div
      key="now-indicator"
      className="flex items-center gap-2 py-1"
      aria-label={`Current time ${currentTimeLabel}`}
    >
      <span className="df-accent-dot-glow h-2 w-2 shrink-0 rounded-full" />
      <span className="h-px flex-1 bg-gradient-to-r from-df-accent via-df-accent/55 to-transparent" />
      <span className="rounded-md bg-df-accent/14 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-df-accent-text tabular-nums">
        Now · {currentTimeLabel}
      </span>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6">
      {/* 1. Header Card */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: DF_EASE }}
        className="df-hero-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-df-accent/25 bg-df-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-df-accent-text">
              <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
              {displayDate}
            </span>
            {!isViewingToday && (
              <span className="df-warn-box rounded-md px-2 py-0.5 text-[10px] font-medium text-[var(--df-warn-text)]">
                Viewing {formatDateShort(state.planningDate)}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-df-ink sm:text-[26px]">
            {greeting}, ready to focus?
          </h1>

          {/* Inline daily progress bar */}
          <div className="mt-3 flex max-w-md items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-df-elevated">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${dailyCompletionPct}%` }}
                transition={{ duration: 0.45, ease: DF_EASE }}
                className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                style={{
                  boxShadow:
                    dailyCompletionPct > 0
                      ? '0 0 12px rgba(var(--df-accent-rgb), var(--df-glow-ring-alpha))'
                      : 'none',
                }}
              />
            </div>
            <span
              data-testid="myday-progress-percentage"
              className="shrink-0 text-xs font-semibold text-df-ink tabular-nums"
            >
              {dailyCompletionPct}% complete
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="My Day timetable view"
            className="df-surface-inset inline-flex rounded-xl p-1"
          >
            {(
              [
                { id: 'daily', label: 'Daily', Icon: CalendarDays },
                { id: 'weekly', label: 'Weekly', Icon: CalendarRange },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active ? 'text-df-ink' : 'text-df-muted hover:text-df-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="myday-view-pill"
                      transition={DF_SPRING}
                      className="df-elevated absolute inset-0 rounded-lg border-df-accent/30"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 text-df-accent" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSlotModal({ mode: 'create', defaultDate: state.planningDate })}
            className="df-btn-ghost inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-df-accent" />
            <span>New Slot</span>
          </button>

          <button
            type="button"
            onClick={() => setTaskModal({ mode: 'create' })}
            className="df-btn-primary inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Add Task</span>
          </button>
        </div>
      </motion.section>

      {/* 2. Daily Summary Strip (real SQLite-derived metrics) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          {
            label: 'Total Tasks',
            value: String(totalTasks),
            sub: `${daySlots.length} custom slot${daySlots.length === 1 ? '' : 's'} today`,
            testId: 'myday-total-tasks',
            Icon: ListTodo,
            accent: 'text-df-ink',
            highlighted: false,
          },
          {
            label: 'Completed Tasks',
            value: String(completedTasks),
            sub: `${progressDone} finished in view`,
            testId: 'myday-completed-tasks',
            Icon: CheckCircle2,
            accent: 'text-df-accent',
            highlighted: true,
          },
          {
            label: 'Pending Tasks',
            value: String(pendingTasks),
            sub: 'Remaining to complete',
            testId: 'myday-pending-tasks',
            Icon: CalendarClock,
            accent: 'text-df-ink',
            highlighted: false,
          },
          {
            label: 'Day Completion',
            value: `${dailyCompletionPct}%`,
            sub: `${dayTasks.length} scheduled for ${formatDateShort(state.planningDate)}`,
            testId: 'myday-remaining-time',
            Icon: Clock,
            accent: 'text-df-accent',
            highlighted: true,
          },
        ].map(({ label, value, sub, testId, Icon, accent, highlighted }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.04, ease: DF_EASE }}
            className={`df-card-lift relative overflow-hidden rounded-2xl p-4 sm:p-5 ${
              highlighted ? 'df-card-featured' : 'df-card'
            }`}
          >
            {highlighted && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-df-accent/70 via-df-accent-2/40 to-transparent" />
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-df-muted">{label}</span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  highlighted ? 'bg-df-accent/12 text-df-accent' : 'bg-df-elevated text-df-muted'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <p
              data-testid={testId}
              className={`mt-3 font-display text-[26px] leading-none font-bold tabular-nums ${accent}`}
            >
              {value}
            </p>
            <p className="mt-2 text-[11px] text-df-muted/85">{sub}</p>
          </motion.div>
        ))}
      </section>

      {/* Weekly Timetable View inside My Day */}
      {viewMode === 'weekly' ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {weekDates.map((dateStr) => {
            const wd = getWeekdayFromIso(dateStr);
            const slotsForDay = state.slots.filter((s) => s.date === dateStr);
            const isSelected = dateStr === state.planningDate;
            return (
              <div
                key={dateStr}
                className={`flex min-h-[260px] flex-col rounded-2xl border p-3 ${
                  isSelected ? 'df-card-featured df-selected-glow' : 'df-card'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(dateStr);
                    setViewMode('daily');
                  }}
                  className="mb-2.5 flex items-center justify-between border-b border-df-line pb-2 text-left"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-df-ink">{WEEKDAY_SHORT[wd]}</p>
                    <p className="font-mono text-[10px] text-df-muted tabular-nums">
                      {dateStr.slice(5)}
                    </p>
                  </div>
                  <span className="rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 font-mono text-[10px] text-df-accent-text tabular-nums">
                    {slotsForDay.length} slot{slotsForDay.length === 1 ? '' : 's'}
                  </span>
                </button>

                <div className="flex flex-1 flex-col gap-2">
                  {slotsForDay.length === 0 ? (
                    <p className="my-auto text-center text-[11px] text-df-muted/80">Open day</p>
                  ) : (
                    slotsForDay.map((slot) => {
                      const slotTasks = tasksBySlot.get(slot.id) ?? [];
                      const done = slotTasks.filter((t) => t.status === 'completed').length;
                      const catStyle = getCategoryStyle(slot.category);
                      return (
                        <div
                          key={slot.id}
                          onClick={() => {
                            onSelectDate(dateStr);
                            setViewMode('daily');
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectDate(dateStr);
                              setViewMode('daily');
                            }
                          }}
                          className={`cursor-pointer rounded-xl border p-2 text-[10.5px] transition hover:brightness-110 ${catStyle.cardBg} ${catStyle.cardBorder}`}
                        >
                          <p className="truncate font-semibold text-df-ink">{slot.name}</p>
                          <p className="font-mono text-[9.5px] text-df-soft tabular-nums">
                            {formatTimeDisplay(slot.startTime)}–{formatTimeDisplay(slot.endTime)}
                          </p>
                          <p className="mt-1 text-[9.5px] text-df-muted tabular-nums">
                            {done}/{slotTasks.length} done
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSlotModal({ mode: 'create', defaultDate: dateStr })}
                  className="df-btn-ghost mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold"
                >
                  <Plus className="h-3 w-3 text-df-accent" />
                  <span>Add Slot</span>
                </button>
              </div>
            );
          })}
        </section>
      ) : state.tasks.length === 0 && daySlots.length === 0 ? (
        <section className="df-card rounded-2xl border-dashed px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-df-accent/12 text-df-accent">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-df-ink">
            Your day is clear
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-df-muted">
            Add your first task or create a custom time slot to organize your day exactly how you
            want it.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setTaskModal({ mode: 'create' })}
              className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-df-line bg-df-inset px-4 py-2.5 text-xs font-semibold text-df-ink transition hover:border-df-accent/40 hover:bg-df-elevated"
            >
              <span>Open My Timetable</span>
              <ArrowRight className="h-3.5 w-3.5 text-df-accent transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_316px]">
          {/* Left Column — Visual Daily Timetable with Custom Slots & Live Time Line */}
          <section className="df-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-df-ink">
                  Today&apos;s Timetable
                </h2>
                <p className="text-[11px] text-df-muted">
                  {formatDateShort(state.planningDate)} · Custom slots &amp; tasks
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="shrink-0 text-[11px] font-semibold text-df-accent hover:text-df-accent-text"
              >
                Manage slots →
              </button>
            </div>

            {daySlots.length === 0 ? (
              <div className="df-surface-inset rounded-xl border-dashed px-4 py-8 text-center">
                <p className="text-xs font-medium text-df-muted">
                  No custom time slots created for {formatDateShort(state.planningDate)}
                </p>
                <button
                  type="button"
                  onClick={() => setSlotModal({ mode: 'create', defaultDate: state.planningDate })}
                  className="df-btn-primary mt-3 inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Time Slot</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {daySlots.map((slot, idx) => {
                  const slotTasks = tasksBySlot.get(slot.id) ?? [];
                  const doneCount = slotTasks.filter((t) => t.status === 'completed').length;
                  const catStyle = getCategoryStyle(slot.category);
                  let dur = 0;
                  try {
                    dur = Math.max(0, timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime));
                  } catch {
                    dur = 0;
                  }

                  return (
                    <div key={slot.id} className="space-y-2">
                      {nowMarkerIndex === idx && renderNowLine()}
                      <div className={`relative overflow-hidden rounded-2xl border p-3.5 ${catStyle.cardBg} ${catStyle.cardBorder}`}>
                        <div className={`absolute inset-y-0 left-0 w-1 ${catStyle.accentBar}`} />
                        <div className="pl-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-mono text-[10.5px] font-semibold text-df-accent-text tabular-nums">
                                {formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)} ·{' '}
                                {formatDuration(dur)}
                              </p>
                              <h3 className="mt-0.5 font-display text-sm font-bold text-df-ink">
                                {slot.name}
                              </h3>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="rounded-md bg-df-inset/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-df-soft tabular-nums">
                                {doneCount}/{slotTasks.length}
                              </span>
                              <button
                                type="button"
                                aria-label={`Edit slot ${slot.name}`}
                                onClick={() => setSlotModal({ mode: 'edit', slot })}
                                className="rounded-md p-1 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {slotTasks.length > 0 && (
                            <ul className="mt-2.5 space-y-1.5 border-t border-df-line/60 pt-2">
                              {slotTasks.map((t) => {
                                const done = t.status === 'completed';
                                return (
                                  <li
                                    key={t.id}
                                    className="flex items-center justify-between gap-2 text-xs"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => void onToggleTaskComplete(t.id, !done)}
                                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                    >
                                      {done ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-df-accent" />
                                      ) : (
                                        <Circle className="h-3.5 w-3.5 shrink-0 text-df-muted" />
                                      )}
                                      <span
                                        className={`truncate ${
                                          done
                                            ? 'text-df-muted line-through'
                                            : 'font-medium text-df-ink'
                                        }`}
                                      >
                                        {t.title}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Focus on ${t.title}`}
                                      onClick={() => handleStartFocusForTask(t.id)}
                                      className="shrink-0 rounded-md p-1 text-df-accent transition hover:bg-df-accent/15"
                                    >
                                      <Play className="h-3 w-3" />
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {nowMarkerIndex === daySlots.length && renderNowLine()}
              </div>
            )}
          </section>

          {/* Center Column — Full Task List & Controls */}
          <section className="df-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-df-ink">
                  Tasks ({filteredTasks.length})
                </h2>
                <p className="text-[11px] text-df-muted">
                  Synced across My Timetable, All Tasks &amp; Overview — no duplicates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaskModal({ mode: 'create' })}
                className="df-btn-ghost inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold"
              >
                <Plus className="h-3 w-3 text-df-accent" />
                <span>Add Task</span>
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="myday-filter-priority"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-df-muted/85"
                >
                  Priority
                </label>
                <select
                  id="myday-filter-priority"
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
                  className="df-input w-full rounded-xl px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="All">All priorities</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="myday-filter-status"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-df-muted/85"
                >
                  Status
                </label>
                <select
                  id="myday-filter-status"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | TaskStatus)}
                  className="df-input w-full rounded-xl px-2.5 py-1.5 text-xs font-medium"
                >
                  <option value="All">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="df-surface-inset rounded-xl border-dashed px-4 py-8 text-center">
                <p className="text-xs font-medium text-df-muted">
                  No tasks match the current filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPriorityFilter('All');
                    setStatusFilter('All');
                  }}
                  className="mt-2 text-xs font-medium text-df-accent hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {filteredTasks.map((task) => {
                    const catStyle = getCategoryStyle(task.category);
                    const isCompleted = task.status === 'completed';
                    const isFocused = focusedTaskId === task.id;
                    const assignedSlot = task.slotId ? slotById.get(task.slotId) : null;

                    return (
                      <motion.div
                        key={task.id}
                        layout
                        className={`rounded-2xl border p-3.5 transition-all duration-200 ${
                          isFocused
                            ? 'df-selected-glow bg-df-accent/10'
                            : 'border-df-line bg-df-inset hover:border-df-accent/32 hover:bg-df-elevated'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={
                              isCompleted
                                ? `Reopen task ${task.title}`
                                : `Mark task ${task.title} complete`
                            }
                            onClick={() => void onToggleTaskComplete(task.id, !isCompleted)}
                            className={`mt-0.5 shrink-0 rounded-full transition ${
                              isCompleted ? 'text-df-accent' : 'text-df-muted hover:text-df-accent'
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-display text-sm font-semibold text-df-ink ${
                                isCompleted ? 'line-through opacity-70' : ''
                              }`}
                            >
                              {task.title}
                            </p>
                            {task.description && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-df-muted">
                                {task.description}
                              </p>
                            )}

                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium ${PRIORITY_STYLES[task.priority]}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[task.priority]}`}
                                />
                                {task.priority}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}
                              >
                                {task.category}
                              </span>
                              <span
                                className={`rounded-md border px-1.5 py-0.5 font-medium ${
                                  isCompleted ? 'df-status-completed' : 'df-status-planned'
                                }`}
                              >
                                {isCompleted ? 'Completed' : 'Pending'}
                              </span>
                              {assignedSlot && (
                                <span className="rounded-md bg-df-accent/12 px-1.5 py-0.5 font-medium text-df-accent-text tabular-nums">
                                  {assignedSlot.name} · {formatTimeDisplay(assignedSlot.startTime)}
                                </span>
                              )}
                              {task.deadline && (
                                <span className="rounded-md bg-df-elevated px-1.5 py-0.5 text-df-muted tabular-nums ring-1 ring-df-line">
                                  Due {task.deadline}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-df-line pt-2">
                          <select
                            aria-label={`Assign slot for ${task.title}`}
                            value={task.slotId ?? ''}
                            onChange={(e) => void onMoveTask(task.id, e.target.value || null)}
                            className="df-input max-w-[200px] rounded-lg px-2 py-1 text-[10.5px]"
                          >
                            <option value="">Unassigned</option>
                            {state.slots.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({formatTimeDisplay(s.startTime)})
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartFocusForTask(task.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-df-accent/25 bg-df-accent/12 px-2 py-1 text-[11px] font-medium text-df-accent hover:bg-df-accent/20"
                            >
                              <Play className="h-3 w-3" />
                              <span>Focus</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit task ${task.title}`}
                              onClick={() => setTaskModal({ mode: 'edit', task })}
                              className="rounded-lg border border-df-line bg-df-elevated p-1.5 text-df-muted hover:border-df-accent/40 hover:text-df-ink"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete task ${task.title}`}
                              onClick={() => setPendingDeleteTask(task)}
                              className="rounded-lg border border-df-line bg-df-elevated p-1.5 text-df-muted hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* Right Column — Focus Timer */}
          <div ref={focusColumnRef}>
            <FocusTimerPanel
              tasks={state.tasks}
              selectedTaskId={focusedTaskId}
              completedSessionsToday={progressDone}
              autoStartSignal={autoStartSignal}
              isBusy={isBusy}
              onSelectTask={setFocusedTaskId}
              onCompleteTask={async (taskId) => {
                await onToggleTaskComplete(taskId, true);
              }}
              onOpenSmartPlanner={onOpenSmartPlanner}
            />
          </div>
        </div>
      )}

      <CustomSlotModal
        modal={slotModal}
        isBusy={isBusy}
        onClose={() => setSlotModal(null)}
        onCreateSlot={onCreateSlot}
        onUpdateSlot={onUpdateSlot}
      />

      <TaskFormModal
        modal={taskModal}
        slots={state.slots}
        defaultDeadline={state.planningDate}
        isBusy={isBusy}
        onClose={() => setTaskModal(null)}
        onSubmitCreate={onCreateTask}
        onSubmitEdit={onUpdateTask}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteTask)}
        title="Delete task permanently?"
        description={
          pendingDeleteTask
            ? `"${pendingDeleteTask.title}" will be permanently removed from your active tasks and timetable. Past completion log records stay intact.`
            : ''
        }
        confirmLabel="Delete Permanently"
        isBusy={isBusy}
        onCancel={() => setPendingDeleteTask(null)}
        onConfirm={async () => {
          if (!pendingDeleteTask) return;
          await onDeleteTask(pendingDeleteTask.id);
          setPendingDeleteTask(null);
        }}
      />
    </div>
  );
}
