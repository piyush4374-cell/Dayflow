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
    className: 'bg-[#152920]/85 text-[#C6D8CE] border-[rgba(110,220,160,0.16)]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#39E58C]/12 text-[#39E58C] border-[#39E58C]/25',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
  },
};

const TASK_STATUS_STYLES: Record<DerivedTaskStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending',
    className: 'bg-[#152920] text-[#C6D8CE] border-[rgba(145,166,154,0.18)]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#39E58C]/12 text-[#39E58C] border-[#39E58C]/25',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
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
        className="df-card flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-[#102019] via-[#102019] to-[#152920] p-5 sm:p-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#39E58C]/25/70 bg-[#39E58C]/12/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#8AF0BA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#39E58C]/120" />
              {displayDate}
            </span>
            {state.planningDate !== todayIso && (
              <span className="rounded-md bg-amber-500/12 px-2 py-0.5 text-[10px] font-medium text-amber-200 ring-1 ring-amber-200">
                Viewing {formatDateShort(state.planningDate)}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-[#F0F7F2] sm:text-[26px]">
            {greeting}, ready to focus?
          </h1>

          {/* Inline daily progress bar */}
          <div className="mt-3 flex max-w-md items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#152920]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${dailyProgress.completionPercentage}%` }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-[#20B978] to-[#39E58C]"
              />
            </div>
            <span
              data-testid="myday-progress-percentage"
              className="shrink-0 text-xs font-semibold text-[#F0F7F2] tabular-nums"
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
            accent: 'text-[#F0F7F2]',
            highlighted: false,
          },
          {
            label: 'Completed Tasks',
            value: String(completedTasks),
            sub: `${dailyProgress.completedSessions} session${dailyProgress.completedSessions === 1 ? '' : 's'} done today`,
            testId: 'myday-completed-tasks',
            Icon: CheckCircle2,
            accent: 'text-[#39E58C]',
            highlighted: true,
          },
          {
            label: 'Pending Tasks',
            value: String(pendingTasks),
            sub: 'Remaining to finish',
            testId: 'myday-pending-tasks',
            Icon: CalendarClock,
            accent: 'text-[#F0F7F2]',
            highlighted: false,
          },
          {
            label: 'Remaining Study Time',
            value: formatDuration(dailyProgress.remainingMinutes),
            sub: `Of ${formatDuration(dailyProgress.totalPlannedMinutes)} planned today`,
            testId: 'myday-remaining-time',
            Icon: Clock,
            accent: 'text-[#39E58C]',
            highlighted: true,
          },
        ].map(({ label, value, sub, testId, Icon, accent, highlighted }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.04, ease: 'easeOut' }}
            className={`df-card df-card-hover relative overflow-hidden rounded-2xl p-4 sm:p-5 ${
              highlighted ? 'bg-gradient-to-br from-[#102019] via-[#102019] to-[#152920]' : ''
            }`}
          >
            {highlighted && (
              <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#39E58C]/70 via-[#20B978]/40 to-transparent" />
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#91A69A]">{label}</span>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  highlighted
                    ? 'bg-[#39E58C]/12 text-[#39E58C]'
                    : 'bg-[#152920] text-[#91A69A]'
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
            <p className="mt-2 text-[11px] text-[#91A69A]/85">{sub}</p>
          </motion.div>
        ))}
      </section>

      {/* 7. Empty State when there are no tasks */}
      {state.tasks.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#102019] px-6 py-14 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#39E58C]/12 text-[#39E58C]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-[#F0F7F2]">
            Your day is clear
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#91A69A]">
            Add your first study task to build your daily focus list, or open Smart Planner to set
            weekday availability, fixed commitments, and generate an automatic timetable.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setTaskModal({ mode: 'create' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#39E58C] px-4 py-2.5 text-xs font-semibold text-[#07110E] shadow-sm shadow-emerald-600/20 hover:bg-[#55EDA0]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
            <button
              type="button"
              onClick={onOpenSmartPlanner}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-4 py-2.5 text-xs font-semibold text-[#F0F7F2] hover:border-[#39E58C]/40 hover:bg-[#152920]"
            >
              <span>Open Smart Planner</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#39E58C]" />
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
                <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                  Today&apos;s Timeline
                </h2>
                <p className="text-[11px] text-[#91A69A]">
                  {formatDateShort(state.planningDate)} · Click any study session to edit
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSmartPlanner}
                className="shrink-0 text-[11px] font-medium text-[#39E58C] hover:text-[#8AF0BA]"
              >
                Full planner →
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#91A69A]">
                  No sessions scheduled for {formatDateShort(state.planningDate)}
                </p>
                <p className="mt-1 text-[11px] text-[#91A69A]/85">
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
                        className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-3 py-2 text-xs text-[#91A69A]"
                      >
                        <span className="flex items-center gap-1.5 font-medium text-[#91A69A]">
                          <Coffee className="h-3.5 w-3.5 text-[#39E58C]" />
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
                        className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(145,166,154,0.18)] bg-[#0B1712] px-3 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#91A69A]" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#C6D8CE]">{session.title}</p>
                            <p className="text-[11px] text-[#91A69A] tabular-nums">
                              {formatTimeDisplay(session.startTime)} –{' '}
                              {formatTimeDisplay(session.endTime)} ·{' '}
                              {formatDuration(session.durationMinutes)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-[#152920] px-1.5 py-0.5 text-[10px] font-medium text-[#C6D8CE]">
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
                            className={`truncate font-display text-sm font-semibold text-[#F0F7F2] ${
                              session.status === 'completed' ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {session.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-[#C6D8CE] tabular-nums">
                            <Clock className="h-3 w-3 text-[#39E58C]" />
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
                            className="shrink-0 rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#39E58C] transition hover:bg-[#39E58C]/12"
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
                <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                  Tasks ({filteredTasks.length})
                </h2>
                <p className="text-[11px] text-[#91A69A]">
                  Synced directly with Smart Planner and Overview
                </p>
              </div>
              {hasUnfinishedTasks && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onRescheduleUnfinished()}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-[11px] font-semibold text-[#F0F7F2] transition hover:border-[#39E58C]/40 hover:bg-[#152920] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 text-[#39E58C] ${isBusy ? 'animate-spin' : ''}`} />
                  <span>Reschedule Unfinished</span>
                </button>
              )}
            </div>

            {/* Filters */}
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="myday-filter-priority"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#91A69A]/85"
                >
                  Priority
                </label>
                <select
                  id="myday-filter-priority"
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
                  className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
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
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#91A69A]/85"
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
                  className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-1.5 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                >
                  <option value="All">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="skipped">Skipped</option>
                </select>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#91A69A]">
                  No tasks match the current filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPriorityFilter('All');
                    setStatusFilter('All');
                  }}
                  className="mt-2 text-xs font-medium text-[#39E58C] hover:underline"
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
                          ? 'border-[#39E58C]/40 bg-[#39E58C]/[0.08] ring-1 ring-[#39E58C]/30'
                          : 'border-[rgba(110,220,160,0.12)] bg-[#0B1712]/70 hover:border-[rgba(110,220,160,0.22)] hover:bg-[#152920]'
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
                                ? 'text-[#39E58C]'
                                : 'text-[#91A69A]/85 hover:text-[#39E58C]'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-display text-sm font-semibold text-[#F0F7F2] ${
                                isCompleted ? 'line-through opacity-70' : ''
                              }`}
                            >
                              {task.title}
                            </p>
                            {task.description && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#91A69A]">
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
                              <span className="rounded-md bg-[#102019] px-1.5 py-0.5 font-medium text-[#C6D8CE] tabular-nums ring-1 ring-[rgba(110,220,160,0.14)]">
                                {formatDuration(task.estimatedMinutes)}
                              </span>
                              {task.deadline && (
                                <span className="rounded-md bg-[#102019] px-1.5 py-0.5 text-[#91A69A] tabular-nums ring-1 ring-[rgba(110,220,160,0.14)]">
                                  Due {task.deadline}
                                </span>
                              )}
                              {todayTaskSessions.length > 0 && (
                                <span className="rounded-md bg-[#39E58C]/12 px-1.5 py-0.5 font-medium text-[#8AF0BA] tabular-nums">
                                  {formatTimeDisplay(todayTaskSessions[0].startTime)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Task Action Controls */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1 border-t border-[rgba(110,220,160,0.1)] pt-2">
                        <button
                          type="button"
                          onClick={() => handleStartFocusForTask(task.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#39E58C]/25 bg-[#39E58C]/12 px-2 py-1 text-[11px] font-medium text-[#39E58C] hover:bg-[#39E58C]/20"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2 py-1 text-[11px] font-medium text-[#C6D8CE] hover:border-[#39E58C]/40"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Reschedule</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Edit task ${task.title}`}
                          onClick={() => setTaskModal({ mode: 'edit', task })}
                          className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#102019] p-1.5 text-[#91A69A] hover:border-[#39E58C]/40 hover:text-[#F0F7F2]"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-label={`Delete task ${task.title}`}
                          onClick={() => void onDeleteTask(task.id)}
                          className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#102019] p-1.5 text-[#91A69A] hover:border-rose-400/40 hover:text-rose-300"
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
