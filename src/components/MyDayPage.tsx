import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  ListTodo,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { calculateProgressMetrics } from '../../shared/scheduler';
import {
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getTodayIsoDate,
  parseIsoDateUTC,
} from '../../shared/time';
import type {
  CreateStudyTaskInput,
  PlannerBootstrapState,
  Priority,
  ScheduledSession,
} from '../../shared/types';
import { getGreetingForHour, getTaskDerivedStatus, type DerivedTaskStatus } from '../lib/taskStatus';
import { PRIORITY_DOTS, PRIORITY_STYLES, getCategoryStyle } from '../lib/theme';
import { FocusTimerPanel } from './FocusTimerPanel';
import { TaskFormModal, type TaskModalState } from './TaskFormModal';

interface MyDayPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onCreateTask: (input: CreateStudyTaskInput) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onToggleTaskComplete: (taskId: string, completed: boolean) => Promise<void>;
  onRescheduleTask: (taskId: string, sessionId?: string) => Promise<void>;
  onRescheduleUnfinished: () => Promise<void>;
  onEditSession: (session: ScheduledSession) => void;
  onOpenSmartPlanner: () => void;
}

const SESSION_STATUS_LABELS: Record<ScheduledSession['status'], { label: string; className: string }> = {
  planned: {
    label: 'Pending',
    className: 'bg-white/90 text-[#374151] border-[#DFDBD2]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

const TASK_STATUS_STYLES: Record<DerivedTaskStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'bg-stone-100 text-stone-700 border-stone-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export function MyDayPage({
  state,
  isBusy,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTaskComplete,
  onRescheduleTask,
  onRescheduleUnfinished,
  onEditSession,
  onOpenSmartPlanner,
}: MyDayPageProps) {
  const [taskModal, setTaskModal] = useState<TaskModalState>(null);
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | DerivedTaskStatus>('All');
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [autoStartSignal, setAutoStartSignal] = useState(0);
  const focusColumnRef = useRef<HTMLDivElement | null>(null);

  const greeting = getGreetingForHour(new Date().getHours());
  const todayIso = getTodayIsoDate();
  const displayDate = parseIsoDateUTC(state.planningDate).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const dailyProgress = calculateProgressMetrics(
    state.activeSchedule.sessions,
    state.planningDate
  );

  const todaySessions = useMemo(
    () => state.activeSchedule.sessions.filter((s) => s.date === state.planningDate),
    [state.activeSchedule.sessions, state.planningDate]
  );

  const enrichedTasks = useMemo(() => {
    return state.tasks.map((task) => {
      const info = getTaskDerivedStatus(task, state.activeSchedule.sessions);
      const todayTaskSessions = info.taskSessions.filter((s) => s.date === state.planningDate);
      return {
        task,
        status: info.status,
        taskSessions: info.taskSessions,
        todayTaskSessions,
      };
    });
  }, [state.tasks, state.activeSchedule.sessions, state.planningDate]);

  const totalTasks = state.tasks.length;
  const completedTasks = enrichedTasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = enrichedTasks.filter((t) => t.status !== 'completed').length;
  const hasUnfinishedTasks = pendingTasks > 0;

  const filteredTasks = useMemo(() => {
    return enrichedTasks
      .filter(({ task, status }) => {
        if (priorityFilter !== 'All' && task.priority !== priorityFilter) return false;
        if (statusFilter !== 'All' && status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'completed' && b.status !== 'completed') return 1;
        if (a.status !== 'completed' && b.status === 'completed') return -1;
        const da = a.task.deadline ?? '9999-12-31';
        const db = b.task.deadline ?? '9999-12-31';
        return da < db ? -1 : da > db ? 1 : a.task.createdAt.localeCompare(b.task.createdAt);
      });
  }, [enrichedTasks, priorityFilter, statusFilter]);

  const handleStartFocusForTask = (taskId: string) => {
    setFocusedTaskId(taskId);
    setAutoStartSignal((n) => n + 1);
    focusColumnRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6">
      {/* 1. Header Card */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="df-card flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50/45 p-5 sm:p-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {displayDate}
            </span>
            {state.planningDate !== todayIso && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">
                Viewing {formatDateShort(state.planningDate)}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-[#14171A] sm:text-[26px]">
            {greeting}, ready to focus?
          </h1>

          {/* Inline daily progress bar */}
          <div className="mt-3 flex max-w-md items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#ECEAE2]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${dailyProgress.completionPercentage}%` }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-500"
              />
            </div>
            <span
              data-testid="myday-progress-percentage"
              className="shrink-0 text-xs font-semibold text-[#14171A] tabular-nums"
            >
              {dailyProgress.completionPercentage}% complete
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTaskModal({ mode: 'create' })}
          className="df-btn-primary inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Add Task</span>
        </button>
      </motion.section>

      {/* 2. Daily Summary Strip (real SQLite-derived metrics) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          {
            label: 'Total Tasks',
            value: String(totalTasks),
            sub: 'In DAYFLOW workspace',
            testId: 'myday-total-tasks',
            Icon: ListTodo,
            accent: 'text-[#14171A]',
            highlighted: false,
          },
          {
            label: 'Completed Tasks',
            value: String(completedTasks),
            sub: `${dailyProgress.completedSessions} session${dailyProgress.completedSessions === 1 ? '' : 's'} done today`,
            testId: 'myday-completed-tasks',
            Icon: CheckCircle2,
            accent: 'text-emerald-700',
            highlighted: true,
          },
          {
            label: 'Pending Tasks',
            value: String(pendingTasks),
            sub: 'Remaining to finish',
            testId: 'myday-pending-tasks',
            Icon: CalendarClock,
            accent: 'text-[#14171A]',
            highlighted: false,
          },
          {
            label: 'Remaining Study Time',
            value: formatDuration(dailyProgress.remainingMinutes),
            sub: `Of ${formatDuration(dailyProgress.totalPlannedMinutes)} planned today`,
            testId: 'myday-remaining-time',
            Icon: Clock,
            accent: 'text-emerald-700',
            highlighted: true,
          },
        ].map(({ label, value, sub, testId, Icon, accent, highlighted }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.04, ease: 'easeOut' }}
            className={`df-card df-card-hover relative overflow-hidden rounded-2xl p-4 sm:p-5 ${
              highlighted ? 'bg-gradient-to-br from-white via-white to-emerald-50/45' : ''
            }`}
          >
            {highlighted && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500/70 via-emerald-400/50 to-transparent" />
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#666E7A]">{label}</span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  highlighted
                    ? 'bg-emerald-600/10 text-emerald-700'
                    : 'bg-[#F3F1EB] text-[#565E6B]'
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
            <p className="mt-2 text-[11px] text-[#858C97]">{sub}</p>
          </motion.div>
        ))}
      </section>

      {/* 7. Empty State when there are no tasks */}
      {state.tasks.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#DFDBD2] bg-white px-6 py-14 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-[#17191C]">
            Your day is clear
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#6B7280]">
            Add your first study task to build your daily focus list, or open Smart Planner to set
            weekday availability, fixed commitments, and generate an automatic timetable.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setTaskModal({ mode: 'create' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#17191C] hover:border-emerald-300 hover:bg-white"
            >
              <span>Open Smart Planner</span>
              <ArrowRight className="h-3.5 w-3.5 text-emerald-600" />
            </button>
          </div>
        </section>
      ) : (
        /* Three-Column My Day Workspace */
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_316px]">
          {/* 3. Left Column — Today's Timeline */}
          <section className="df-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#17191C]">
                  Today&apos;s Timeline
                </h2>
                <p className="text-[11px] text-[#6B7280]">
                  {formatDateShort(state.planningDate)} · Click any study session to edit
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="shrink-0 text-[11px] font-medium text-emerald-700 hover:text-emerald-800"
              >
                Full planner →
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DFDBD2] bg-[#FAF8F5] px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#525866]">
                  No sessions scheduled for {formatDateShort(state.planningDate)}
                </p>
                <p className="mt-1 text-[11px] text-[#8A909E]">
                  Click <strong>Reschedule Unfinished</strong> to generate today&apos;s timetable.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todaySessions.map((session) => {
                  if (session.kind === 'break') {
                    return (
                      <div
                        key={session.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#DED9CE] bg-[#FAF8F5] px-3 py-2 text-xs text-[#6B7280]"
                      >
                        <span className="flex items-center gap-1.5 font-medium text-[#525866]">
                          <Coffee className="h-3.5 w-3.5 text-emerald-600" />
                          {session.title}
                        </span>
                        <span className="shrink-0 text-[11px] tabular-nums">
                          {formatTimeDisplay(session.startTime)} · {formatDuration(session.durationMinutes)}
                        </span>
                      </div>
                    );
                  }

                  if (session.kind === 'commitment') {
                    return (
                      <div
                        key={session.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">{session.title}</p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatTimeDisplay(session.startTime)} –{' '}
                              {formatTimeDisplay(session.endTime)} ·{' '}
                              {formatDuration(session.durationMinutes)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          Fixed
                        </span>
                      </div>
                    );
                  }

                  const catStyle = getCategoryStyle(session.category);
                  const badge = SESSION_STATUS_LABELS[session.status];

                  return (
                    <div
                      key={session.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onEditSession(session)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEditSession(session);
                        }
                      }}
                      className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-3 transition hover:shadow-xs ${catStyle.cardBg} ${catStyle.cardBorder} ${
                        session.status === 'skipped' ? 'opacity-70' : ''
                      }`}
                    >
                      <div className={`absolute inset-y-0 left-0 w-1 ${catStyle.accentBar}`} />
                      <div className="flex items-start justify-between gap-2 pl-1.5">
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate font-display text-sm font-semibold text-[#17191C] ${
                              session.status === 'completed' ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {session.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#374151] tabular-nums">
                            <Clock className="h-3 w-3 text-emerald-600" />
                            {formatTimeDisplay(session.startTime)} –{' '}
                            {formatTimeDisplay(session.endTime)} ·{' '}
                            {formatDuration(session.durationMinutes)}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {session.priority && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLES[session.priority]}`}
                              >
                                {session.priority}
                              </span>
                            )}
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}
                            >
                              {session.category}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        </div>

                        {session.taskId && (
                          <button
                            type="button"
                            title="Start focus session for this task"
                            aria-label={`Focus on ${session.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStartFocusForTask(session.taskId!);
                            }}
                            className="shrink-0 rounded-lg border border-[#E5E1D8] bg-white/90 p-1.5 text-emerald-700 transition hover:bg-emerald-50"
                          >
                            <Play className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Center Column — Task Management */}
          <section className="df-card rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#17191C]">
                  Tasks ({filteredTasks.length})
                </h2>
                <p className="text-[11px] text-[#6B7280]">
                  Synced directly with Smart Planner and Overview
                </p>
              </div>
              {hasUnfinishedTasks && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onRescheduleUnfinished()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-1.5 text-[11px] font-semibold text-[#17191C] transition hover:border-emerald-300 hover:bg-white disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 text-emerald-600 ${isBusy ? 'animate-spin' : ''}`} />
                  <span>Reschedule Unfinished</span>
                </button>
              )}
            </div>

            {/* Filters */}
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="myday-filter-priority"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#8A909E]"
                >
                  Priority
                </label>
                <select
                  id="myday-filter-priority"
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
                  className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#8A909E]"
                >
                  Status
                </label>
                <select
                  id="myday-filter-status"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'All' | DerivedTaskStatus)
                  }
                  className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  <option value="All">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DFDBD2] bg-[#FAF8F5] px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#525866]">
                  No tasks match the current filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPriorityFilter('All');
                    setStatusFilter('All');
                  }}
                  className="mt-2 text-xs font-medium text-emerald-700 hover:underline"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredTasks.map(({ task, status, todayTaskSessions, taskSessions }) => {
                  const catStyle = getCategoryStyle(task.category);
                  const statusStyle = TASK_STATUS_STYLES[status];
                  const isCompleted = status === 'completed';
                  const isFocused = focusedTaskId === task.id;
                  const firstOpenSession =
                    todayTaskSessions.find((s) => s.status !== 'completed') ??
                    taskSessions.find((s) => s.status !== 'completed');

                  return (
                    <motion.div
                      key={task.id}
                      layout
                      className={`rounded-2xl border p-3.5 transition ${
                        isFocused
                          ? 'border-emerald-300 bg-emerald-50/30 ring-1 ring-emerald-200'
                          : 'border-[#EAE6DD] bg-[#FAF8F5]/70 hover:border-[#D5CFC2] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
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
                              isCompleted
                                ? 'text-emerald-600'
                                : 'text-[#8A909E] hover:text-emerald-600'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-display text-sm font-semibold text-[#17191C] ${
                                isCompleted ? 'line-through opacity-70' : ''
                              }`}
                            >
                              {task.title}
                            </p>
                            {task.description && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#6B7280]">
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
                                className={`rounded-md border px-1.5 py-0.5 font-medium ${statusStyle.className}`}
                              >
                                {statusStyle.label}
                              </span>
                              <span className="rounded-md bg-white px-1.5 py-0.5 font-medium text-[#374151] tabular-nums ring-1 ring-[#E7E3DA]">
                                {formatDuration(task.estimatedMinutes)}
                              </span>
                              {task.deadline && (
                                <span className="rounded-md bg-white px-1.5 py-0.5 text-[#525866] tabular-nums ring-1 ring-[#E7E3DA]">
                                  Due {task.deadline}
                                </span>
                              )}
                              {todayTaskSessions.length > 0 && (
                                <span className="rounded-md bg-emerald-50/70 px-1.5 py-0.5 font-medium text-emerald-800 tabular-nums">
                                  {formatTimeDisplay(todayTaskSessions[0].startTime)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Task Action Controls */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1 border-t border-[#EFECE4] pt-2">
                        <button
                          type="button"
                          onClick={() => handleStartFocusForTask(task.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          <Play className="h-3 w-3" />
                          <span>Focus</span>
                        </button>
                        {!isCompleted && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void onRescheduleTask(task.id, firstOpenSession?.id)
                            }
                            aria-label={`Reschedule task ${task.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E1D8] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] hover:border-emerald-300"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Reschedule</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Edit task ${task.title}`}
                          onClick={() => setTaskModal({ mode: 'edit', task })}
                          className="rounded-lg border border-[#E5E1D8] bg-white p-1.5 text-[#525866] hover:border-emerald-300 hover:text-[#17191C]"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Delete task ${task.title}`}
                          onClick={() => void onDeleteTask(task.id)}
                          className="rounded-lg border border-[#E5E1D8] bg-white p-1.5 text-[#525866] hover:border-rose-300 hover:text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. Right Column — Focus Section */}
          <div ref={focusColumnRef}>
            <FocusTimerPanel
              tasks={state.tasks}
              selectedTaskId={focusedTaskId}
              completedSessionsToday={dailyProgress.completedSessions}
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

      <TaskFormModal
        modal={taskModal}
        defaultDeadline={state.planningDate}
        isBusy={isBusy}
        onClose={() => setTaskModal(null)}
        onSubmitCreate={onCreateTask}
        onSubmitEdit={onUpdateTask}
      />
    </div>
  );
}
