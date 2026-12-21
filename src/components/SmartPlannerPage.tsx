import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  GripVertical,
  History,
  Inbox,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  WEEKDAY_SHORT,
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
  timeToMinutes,
} from '../../shared/time';
import type {
  CreateCustomSlotInput,
  CreateStudyTaskInput,
  CustomSlot,
  PlannerBootstrapState,
  PlanningMode,
  StudyTask,
} from '../../shared/types';
import { DF_EASE, DF_SPRING } from '../lib/motion';
import { PRIORITY_DOTS, PRIORITY_STYLES, getCategoryStyle } from '../lib/theme';
import { ConfirmDialog } from './ConfirmDialog';
import { CustomSlotModal, type SlotModalState } from './CustomSlotModal';
import { TaskFormModal, type TaskModalState } from './TaskFormModal';

interface SmartPlannerPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onSelectDate: (date: string) => void;
  onChangeMode: (mode: PlanningMode) => void;
  onCreateSlot: (input: CreateCustomSlotInput) => Promise<void>;
  onUpdateSlot: (id: string, patch: Partial<CreateCustomSlotInput>) => Promise<void>;
  onMoveSlot: (id: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteSlot: (id: string, taskAction: 'unassign' | 'delete') => Promise<void>;
  onCreateTask: (input: CreateStudyTaskInput) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
  onMoveTask: (taskId: string, slotId: string | null) => Promise<void>;
  onToggleTaskComplete: (taskId: string, completed: boolean) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

function formatCompletedTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function SmartPlannerPage({
  state,
  isBusy,
  onSelectDate,
  onChangeMode,
  onCreateSlot,
  onUpdateSlot,
  onMoveSlot,
  onDeleteSlot,
  onCreateTask,
  onUpdateTask,
  onMoveTask,
  onToggleTaskComplete,
  onDeleteTask,
}: SmartPlannerPageProps) {
  const [slotModal, setSlotModal] = useState<SlotModalState>(null);
  const [taskModal, setTaskModal] = useState<TaskModalState>(null);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<StudyTask | null>(null);
  const [pendingDeleteSlot, setPendingDeleteSlot] = useState<CustomSlot | null>(null);
  const [unassignedFilter, setUnassignedFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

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

  const slotIdSet = useMemo(() => new Set(state.slots.map((s) => s.id)), [state.slots]);

  const unassignedTasks = useMemo(() => {
    return state.tasks
      .filter((t) => !t.slotId || !slotIdSet.has(t.slotId))
      .filter((t) =>
        unassignedFilter === 'all' ? true : t.status === unassignedFilter
      );
  }, [state.tasks, slotIdSet, unassignedFilter]);

  const totalUnassignedCount = useMemo(
    () => state.tasks.filter((t) => !t.slotId || !slotIdSet.has(t.slotId)).length,
    [state.tasks, slotIdSet]
  );

  const dayTasks = useMemo(() => {
    const ids = new Set(daySlots.map((s) => s.id));
    return state.tasks.filter((t) => t.slotId && ids.has(t.slotId));
  }, [state.tasks, daySlots]);

  const completedDayTasks = dayTasks.filter((t) => t.status === 'completed').length;
  const remainingDayTasks = dayTasks.length - completedDayTasks;
  const completionPct =
    dayTasks.length > 0 ? Math.round((completedDayTasks / dayTasks.length) * 100) : 0;

  const totalSlotMinutes = daySlots.reduce((acc, s) => {
    try {
      return acc + Math.max(0, timeToMinutes(s.endTime) - timeToMinutes(s.startTime));
    } catch {
      return acc;
    }
  }, 0);

  const weekDates = getWeekDatesMondayStart(state.planningDate);

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference;

  const handleDropOnTarget = async (slotId: string | null) => {
    const id = draggedTaskId;
    setDraggedTaskId(null);
    setDragOverTarget(null);
    if (!id) return;
    const task = state.tasks.find((t) => t.id === id);
    if (!task || (task.slotId ?? null) === slotId) return;
    await onMoveTask(id, slotId);
  };

  const renderTaskRow = (task: StudyTask) => {
    const isCompleted = task.status === 'completed';
    const catStyle = getCategoryStyle(task.category);
    const doneTime = isCompleted ? formatCompletedTime(task.completedAt) : null;

    return (
      <motion.div
        key={task.id}
        layout
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        draggable
        onDragStart={() => setDraggedTaskId(task.id)}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverTarget(null);
        }}
        data-testid={`planner-task-${task.id}`}
        className={`group rounded-xl border p-3 transition-all duration-150 ${
          isCompleted
            ? 'df-surface-soft border-df-accent/25 opacity-85'
            : 'df-card-lift bg-df-elevated/70 border-df-line'
        } ${draggedTaskId === task.id ? 'opacity-50 ring-2 ring-df-accent/40' : ''}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span
              title="Drag to move between time slots"
              className="mt-1 hidden cursor-grab text-df-faint opacity-55 transition group-hover:opacity-100 active:cursor-grabbing sm:inline-flex"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>

            <button
              type="button"
              disabled={isBusy}
              aria-label={isCompleted ? `Mark "${task.title}" pending` : `Mark "${task.title}" completed`}
              onClick={() => void onToggleTaskComplete(task.id, !isCompleted)}
              className={`mt-0.5 shrink-0 rounded-full transition active:scale-90 ${
                isCompleted ? 'text-df-accent' : 'text-df-muted hover:text-df-accent'
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-[18px] w-[18px]" />
              ) : (
                <Circle className="h-[18px] w-[18px]" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <p
                className={`font-display text-sm font-semibold text-df-ink ${
                  isCompleted ? 'line-through decoration-df-accent/55 opacity-75' : ''
                }`}
              >
                {task.title}
              </p>
              {task.description && (
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-df-muted">
                  {task.description}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium ${PRIORITY_STYLES[task.priority]}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[task.priority]}`} />
                  {task.priority}
                </span>
                <span className={`rounded-md px-1.5 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                  {task.category}
                </span>
                {task.deadline && (
                  <span className="rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 text-df-muted tabular-nums">
                    Due {task.deadline}
                  </span>
                )}
                {isCompleted && (
                  <span className="df-status-completed rounded-md border px-1.5 py-0.5 font-medium">
                    Done{doneTime ? ` · ${doneTime}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={`Edit task ${task.title}`}
              onClick={() => setTaskModal({ mode: 'edit', task })}
              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-df-accent/35 hover:text-df-ink"
            >
              <Edit3 className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label={`Delete task ${task.title}`}
              onClick={() => setPendingDeleteTask(task)}
              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Move / Reschedule control */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-df-line pt-2">
          <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[10.5px] text-df-muted">
            <span className="shrink-0">Slot:</span>
            <select
              aria-label={`Move ${task.title} to slot`}
              value={task.slotId ?? ''}
              disabled={isBusy}
              onChange={(e) => void onMoveTask(task.id, e.target.value || null)}
              className="df-input min-w-0 max-w-[240px] flex-1 rounded-lg px-2 py-1 text-[11px] font-medium"
            >
              <option value="">Unassigned</option>
              {state.slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.date === state.planningDate ? '' : `${s.date.slice(5)} · `}
                  {s.name} ({formatTimeDisplay(s.startTime)}–{formatTimeDisplay(s.endTime)})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onToggleTaskComplete(task.id, !isCompleted)}
            className="text-[11px] font-semibold text-df-accent-text transition hover:text-df-accent"
          >
            {isCompleted ? 'Mark pending' : 'Complete'}
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="mx-auto max-w-[1560px] space-y-5 px-4 py-5 sm:px-7 sm:py-6">
      {/* 1. Flexible Manual Timetable Header */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: DF_EASE }}
        className="df-hero-glass relative overflow-hidden rounded-[24px] p-5 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="df-hero-sheen-orb pointer-events-none absolute -top-24 -right-20 h-72 w-96 rounded-full"
        />

        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tracking-[0.12em] uppercase text-df-muted">
              <span className="inline-flex items-center gap-2">
                <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
                <span>Smart Planner</span>
              </span>
              <span className="text-df-muted/45">/</span>
              <span className="text-df-accent">{formatDateShort(state.planningDate)}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl leading-tight font-bold tracking-[-0.03em] text-df-ink sm:text-[30px]">
              Personal Productivity Timetable
            </h1>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-df-muted sm:text-[13px]">
              Build your day on your own terms. Create custom time slots with any start and end
              times, drag or move tasks freely, and keep total manual control.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSlotModal({ mode: 'create', defaultDate: state.planningDate })}
                className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>New Time Slot</span>
              </button>
              <button
                type="button"
                onClick={() => setTaskModal({ mode: 'create', defaultSlotId: null })}
                className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-df-accent" />
                <span>Add Task</span>
              </button>

              {/* Daily / Weekly Switch */}
              <div
                role="tablist"
                aria-label="Smart Planner view"
                className="df-surface-inset inline-flex rounded-xl p-1"
              >
                {(
                  [
                    { id: 'daily', label: 'Daily', Icon: CalendarDays },
                    { id: 'weekly', label: 'Weekly', Icon: CalendarRange },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = state.planningMode === id;
                  return (
                    <button
                      key={id}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => onChangeMode(id)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                        active ? 'text-df-ink' : 'text-df-muted hover:text-df-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="smart-planner-mode-pill"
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
            </div>
          </div>

          {/* Daily Completion Plate */}
          <div className="df-elevated flex items-center gap-4 rounded-2xl p-4 sm:min-w-[310px]">
            <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
              <svg className="h-[76px] w-[76px] -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-ring-track)"
                  strokeWidth="6"
                />
                <motion.circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-accent)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.5, ease: DF_EASE }}
                  className="df-accent-ring-glow"
                />
              </svg>
              <span
                data-testid="planner-completion-pct"
                className="absolute font-display text-sm font-bold text-df-ink tabular-nums"
              >
                {completionPct}%
              </span>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-df-muted">
                  Slots
                </p>
                <p data-testid="planner-slot-count" className="mt-1 font-display text-lg font-bold text-df-ink">
                  {daySlots.length}
                </p>
                <p className="text-[10px] text-df-muted">{formatDuration(totalSlotMinutes)}</p>
              </div>
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-df-muted">
                  Done
                </p>
                <p data-testid="planner-completed-count" className="mt-1 font-display text-lg font-bold text-df-accent">
                  {completedDayTasks}
                </p>
                <p className="text-[10px] text-df-muted">of {dayTasks.length}</p>
              </div>
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-df-muted">
                  Left
                </p>
                <p data-testid="planner-remaining-count" className="mt-1 font-display text-lg font-bold text-df-ink">
                  {remainingDayTasks}
                </p>
                <p className="text-[10px] text-df-muted">{totalUnassignedCount} tray</p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Daily vs Weekly Workspace */}
      {state.planningMode === 'weekly' ? (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {weekDates.map((dateStr) => {
            const wd = getWeekdayFromIso(dateStr);
            const slotsForDay = state.slots.filter((s) => s.date === dateStr);
            const isSelectedDay = dateStr === state.planningDate;
            const totalTasksForDay = slotsForDay.reduce(
              (sum, s) => sum + (tasksBySlot.get(s.id)?.length ?? 0),
              0
            );
            const doneForDay = slotsForDay.reduce(
              (sum, s) =>
                sum + (tasksBySlot.get(s.id)?.filter((t) => t.status === 'completed').length ?? 0),
              0
            );

            return (
              <div
                key={dateStr}
                className={`flex min-h-[300px] flex-col rounded-2xl border p-3 transition ${
                  isSelectedDay
                    ? 'df-card-featured df-selected-glow'
                    : 'df-card'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-1 border-b border-df-line pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(dateStr);
                      onChangeMode('daily');
                    }}
                    className="text-left transition hover:opacity-85"
                  >
                    <p className="font-display text-sm font-bold text-df-ink">
                      {WEEKDAY_SHORT[wd]}
                    </p>
                    <p className="font-mono text-[10px] text-df-muted tabular-nums">
                      {formatDateShort(dateStr).split(', ')[1] ?? dateStr.slice(5)}
                    </p>
                  </button>

                  <span className="rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 font-mono text-[10px] font-semibold text-df-accent-text tabular-nums">
                    {doneForDay}/{totalTasksForDay}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2">
                  {slotsForDay.length === 0 ? (
                    <p className="my-auto text-center text-[11px] text-df-muted/80">
                      No custom slots
                    </p>
                  ) : (
                    slotsForDay.map((slot) => {
                      const catStyle = getCategoryStyle(slot.category);
                      const slotTasks = tasksBySlot.get(slot.id) ?? [];
                      const doneCount = slotTasks.filter((t) => t.status === 'completed').length;
                      return (
                        <div
                          key={slot.id}
                          onClick={() => {
                            onSelectDate(dateStr);
                            onChangeMode('daily');
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectDate(dateStr);
                              onChangeMode('daily');
                            }
                          }}
                          className={`cursor-pointer rounded-xl border p-2.5 text-[11px] transition hover:brightness-110 ${catStyle.cardBg} ${catStyle.cardBorder}`}
                        >
                          <p className="truncate font-display text-xs font-semibold text-df-ink">
                            {slot.name}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-df-soft tabular-nums">
                            {formatTimeDisplay(slot.startTime)}–{formatTimeDisplay(slot.endTime)}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-df-muted">
                            <span>{slotTasks.length} task{slotTasks.length === 1 ? '' : 's'}</span>
                            <span className="text-df-accent-text tabular-nums">
                              {doneCount} done
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSlotModal({ mode: 'create', defaultDate: dateStr })}
                  className="df-btn-ghost mt-3 inline-flex w-full items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold"
                >
                  <Plus className="h-3 w-3 text-df-accent" />
                  <span>Add Slot</span>
                </button>
              </div>
            );
          })}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_356px]">
          {/* Left: Custom Time Slots Timeline */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-df-ink">
                Custom Time Slots · {formatDateShort(state.planningDate)}
              </h2>
              <span className="text-xs text-df-muted">
                Drag tasks between slots or use the Slot dropdown
              </span>
            </div>

            {daySlots.length === 0 ? (
              <div className="df-card rounded-2xl border-dashed px-6 py-14 text-center">
                <Clock className="mx-auto h-7 w-7 text-df-accent" />
                <h3 className="mt-3 font-display text-base font-bold text-df-ink">
                  No time slots for {formatDateShort(state.planningDate)} yet
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-df-muted">
                  Create custom blocks like 7:00 AM – 8:15 AM, 9:30 AM – 11:00 AM, or
                  12:15 PM – 12:50 PM. Add as many slots as you like — you&apos;re in full control.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSlotModal({ mode: 'create', defaultDate: state.planningDate })}
                    className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Create First Time Slot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskModal({ mode: 'create', defaultSlotId: null })}
                    className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <span>Add Unassigned Task</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <AnimatePresence initial={false}>
                  {daySlots.map((slot, idx) => {
                    const slotTasks = tasksBySlot.get(slot.id) ?? [];
                    const doneCount = slotTasks.filter((t) => t.status === 'completed').length;
                    const slotPct =
                      slotTasks.length > 0
                        ? Math.round((doneCount / slotTasks.length) * 100)
                        : 0;
                    const catStyle = getCategoryStyle(slot.category);
                    let durationMins = 0;
                    try {
                      durationMins = Math.max(
                        0,
                        timeToMinutes(slot.endTime) - timeToMinutes(slot.startTime)
                      );
                    } catch {
                      durationMins = 0;
                    }
                    const isDropActive = dragOverTarget === slot.id;

                    return (
                      <motion.article
                        key={slot.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.2, ease: DF_EASE }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverTarget(slot.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverTarget === slot.id) setDragOverTarget(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          void handleDropOnTarget(slot.id);
                        }}
                        data-testid={`custom-slot-${slot.id}`}
                        className={`df-card relative overflow-hidden rounded-2xl transition ${
                          isDropActive ? 'df-selected-glow' : ''
                        }`}
                      >
                        <div className={`absolute inset-y-0 left-0 w-1 ${catStyle.accentBar}`} />

                        {/* Slot Header */}
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-df-line px-5 py-4 pl-6">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-df-accent-text tabular-nums">
                                {formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)}
                              </span>
                              <span className="rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 font-mono text-[10px] text-df-muted tabular-nums">
                                {formatDuration(durationMins)}
                              </span>
                              <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                                {slot.category}
                              </span>
                            </div>

                            <h3 className="mt-1.5 font-display text-lg font-bold text-df-ink">
                              {slot.name}
                            </h3>
                            {slot.notes && (
                              <p className="mt-0.5 text-xs text-df-muted">{slot.notes}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg border border-df-line bg-df-inset px-2 py-1 font-mono text-[10.5px] font-semibold text-df-soft tabular-nums">
                              {doneCount}/{slotTasks.length} done
                            </span>
                            <button
                              type="button"
                              aria-label={`Add task to ${slot.name}`}
                              onClick={() => setTaskModal({ mode: 'create', defaultSlotId: slot.id })}
                              className="df-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add Task</span>
                            </button>
                            <button
                              type="button"
                              title="Move slot up"
                              aria-label={`Move ${slot.name} up`}
                              disabled={isBusy || idx === 0}
                              onClick={() => void onMoveSlot(slot.id, 'up')}
                              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-df-accent/35 hover:text-df-ink disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move slot down"
                              aria-label={`Move ${slot.name} down`}
                              disabled={isBusy || idx === daySlots.length - 1}
                              onClick={() => void onMoveSlot(slot.id, 'down')}
                              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-df-accent/35 hover:text-df-ink disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Edit slot"
                              aria-label={`Edit slot ${slot.name}`}
                              onClick={() => setSlotModal({ mode: 'edit', slot })}
                              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-df-accent/35 hover:text-df-ink"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete slot"
                              aria-label={`Delete slot ${slot.name}`}
                              onClick={() => setPendingDeleteSlot(slot)}
                              className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Slot Progress Hairline */}
                        {slotTasks.length > 0 && (
                          <div className="h-1 w-full bg-df-inset">
                            <div
                              className="df-progress-fill h-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                              style={{ width: `${slotPct}%` }}
                            />
                          </div>
                        )}

                        {/* Assigned Tasks */}
                        <div className="space-y-2.5 p-4 pl-6">
                          {slotTasks.length === 0 ? (
                            <div className="df-surface-inset rounded-xl border-dashed px-4 py-5 text-center text-xs text-df-muted">
                              Empty slot — drag a task here or click{' '}
                              <button
                                type="button"
                                onClick={() => setTaskModal({ mode: 'create', defaultSlotId: slot.id })}
                                className="font-semibold text-df-accent-text hover:underline"
                              >
                                + Add Task
                              </button>
                            </div>
                          ) : (
                            <AnimatePresence initial={false}>
                              {slotTasks.map((t) => renderTaskRow(t))}
                            </AnimatePresence>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {/* Right: Unassigned Tasks Tray & Completion History */}
          <aside className="space-y-4">
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverTarget('__unassigned__');
              }}
              onDragLeave={() => {
                if (dragOverTarget === '__unassigned__') setDragOverTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void handleDropOnTarget(null);
              }}
              className={`df-card rounded-2xl p-4 transition ${
                dragOverTarget === '__unassigned__' ? 'df-selected-glow' : ''
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Inbox className="h-4 w-4 text-df-accent" />
                  <div>
                    <h2 className="font-display text-sm font-bold text-df-ink">
                      Unassigned Tasks ({totalUnassignedCount})
                    </h2>
                    <p className="text-[11px] text-df-muted">
                      Drag into any slot or assign anytime
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Quick add unassigned task"
                  onClick={() => setTaskModal({ mode: 'create', defaultSlotId: null })}
                  className="rounded-lg border border-df-accent/30 bg-df-accent/12 p-1.5 text-df-accent transition hover:bg-df-accent/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="df-surface-inset mb-3 grid grid-cols-3 gap-1 rounded-xl p-1 text-[11px]">
                {(['all', 'pending', 'completed'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setUnassignedFilter(mode)}
                    className={`rounded-lg py-1 font-medium capitalize transition ${
                      unassignedFilter === mode
                        ? 'df-pill-active font-semibold'
                        : 'text-df-muted hover:text-df-ink'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {unassignedTasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-df-muted">
                  {totalUnassignedCount === 0
                    ? 'Every task is assigned to a time slot.'
                    : 'No tasks match this filter.'}
                </p>
              ) : (
                <div className="max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
                  <AnimatePresence initial={false}>
                    {unassignedTasks.map((t) => renderTaskRow(t))}
                  </AnimatePresence>
                </div>
              )}
            </section>

            {/* Recent Completion History */}
            <section className="df-card rounded-2xl p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-df-ink">
                  Completion History
                </h2>
                <History className="h-4 w-4 text-df-muted" />
              </div>

              {state.completionHistory.length === 0 ? (
                <p className="text-xs text-df-muted">
                  Completed and reopened tasks are recorded here automatically.
                </p>
              ) : (
                <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {state.completionHistory.slice(0, 10).map((entry) => (
                    <li
                      key={entry.id}
                      className="df-surface-inset flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-df-ink">{entry.taskTitle}</p>
                        <p className="text-[10px] text-df-muted tabular-nums">
                          {entry.date}
                          {formatCompletedTime(entry.recordedAt)
                            ? ` · ${formatCompletedTime(entry.recordedAt)}`
                            : ''}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                          entry.action === 'completed'
                            ? 'df-status-completed'
                            : entry.action === 'skipped'
                              ? 'df-status-skipped'
                              : 'df-status-planned'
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
      )}

      {/* Modals */}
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
            ? `"${pendingDeleteTask.title}" will be permanently removed from your tasks and timetable with no ghost entries left behind. Past completion log records stay preserved.`
            : ''
        }
        confirmLabel="Delete Permanently"
        isBusy={isBusy}
        onCancel={() => setPendingDeleteTask(null)}
        onConfirm={async () => {
          if (!pendingDeleteTask) return;
          const id = pendingDeleteTask.id;
          await onDeleteTask(id);
          setPendingDeleteTask(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteSlot)}
        title="Remove time slot?"
        description={
          pendingDeleteSlot
            ? (() => {
                const count = tasksBySlot.get(pendingDeleteSlot.id)?.length ?? 0;
                return count > 0
                  ? `"${pendingDeleteSlot.name}" currently holds ${count} task${count === 1 ? '' : 's'}. You can keep those tasks safely in Unassigned or permanently delete them too.`
                  : `Remove "${pendingDeleteSlot.name}" (${formatTimeDisplay(pendingDeleteSlot.startTime)}–${formatTimeDisplay(pendingDeleteSlot.endTime)}) from your schedule?`;
              })()
            : ''
        }
        confirmLabel={
          pendingDeleteSlot && (tasksBySlot.get(pendingDeleteSlot.id)?.length ?? 0) > 0
            ? 'Delete Slot & Unassign Tasks'
            : 'Delete Slot'
        }
        tone="accent"
        secondaryActionLabel={
          pendingDeleteSlot && (tasksBySlot.get(pendingDeleteSlot.id)?.length ?? 0) > 0
            ? 'Delete Slot & Tasks'
            : undefined
        }
        isBusy={isBusy}
        onCancel={() => setPendingDeleteSlot(null)}
        onConfirm={async () => {
          if (!pendingDeleteSlot) return;
          await onDeleteSlot(pendingDeleteSlot.id, 'unassign');
          setPendingDeleteSlot(null);
        }}
        onSecondaryAction={async () => {
          if (!pendingDeleteSlot) return;
          await onDeleteSlot(pendingDeleteSlot.id, 'delete');
          setPendingDeleteSlot(null);
        }}
      />
    </div>
  );
}
