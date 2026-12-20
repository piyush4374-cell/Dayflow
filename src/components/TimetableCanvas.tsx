import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  ListOrdered,
  Lock,
  PlusCircle,
  RefreshCw,
  Scissors,
  SkipForward,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  WEEKDAY_SHORT,
  formatDateShort,
  formatDuration,
  formatTimeDisplay,
  getWeekDatesMondayStart,
  getWeekdayFromIso,
  minutesToTime,
  timeToMinutes,
} from '../../shared/time';
import type {
  SchedulePlan,
  ScheduledSession,
  StudyTask,
  UnscheduledTaskReason,
  WeekdayAvailability,
} from '../../shared/types';
import { PRIORITY_DOTS, PRIORITY_STYLES, getCategoryStyle } from '../lib/theme';

export type TimetableView = 'timeline' | 'weekly' | 'list';

interface TimetableCanvasProps {
  view: TimetableView;
  planningDate: string;
  schedule: SchedulePlan;
  tasks: StudyTask[];
  availability: WeekdayAvailability[];
  selectedSessionId: string | null;
  isBusy: boolean;
  onChangeView: (view: TimetableView) => void;
  onSelectDate: (date: string) => void;
  onSelectSession: (session: ScheduledSession) => void;
  onGenerate: () => void;
  onToggleComplete: (session: ScheduledSession) => Promise<void>;
  onSkipSession: (session: ScheduledSession) => Promise<void>;
  onEditSession: (session: ScheduledSession) => void;
  onMoveSessionMinutes: (session: ScheduledSession, deltaMinutes: number) => Promise<void>;
  onRescheduleSession: (session: ScheduledSession) => Promise<void>;
  onDeleteSessionOnly: (session: ScheduledSession) => Promise<void>;
  onAutoAddUnscheduled: (taskId: string) => Promise<void>;
  onManualAddUnscheduled: (item: UnscheduledTaskReason) => void;
  onEnableSplitAndRegenerate: (taskId: string) => Promise<void>;
}

const STATUS_BADGES: Record<ScheduledSession['status'], { label: string; className: string }> = {
  planned: {
    label: 'Planned',
    className: 'bg-[#152920]/85 text-[#C6D8CE] border-[rgba(110,220,160,0.16)]',
  },
  completed: {
    label: 'Completed',
    className: 'bg-[#39E58C]/12 text-[#39E58C] border-[#39E58C]/25',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-[#152920] text-[#91A69A] border-[rgba(145,166,154,0.18)]',
  },
};

export function TimetableCanvas({
  view,
  planningDate,
  schedule,
  tasks,
  availability,
  selectedSessionId,
  isBusy,
  onChangeView,
  onSelectDate,
  onSelectSession,
  onGenerate,
  onToggleComplete,
  onSkipSession,
  onEditSession,
  onMoveSessionMinutes,
  onRescheduleSession,
  onDeleteSessionOnly,
  onAutoAddUnscheduled,
  onManualAddUnscheduled,
  onEnableSplitAndRegenerate,
}: TimetableCanvasProps) {
  const daySessions = schedule.sessions.filter((s) => s.date === planningDate);
  const weekDates = getWeekDatesMondayStart(planningDate);
  const dayWeekday = getWeekdayFromIso(planningDate);
  const dayAvailability = availability.find((a) => a.weekday === dayWeekday);

  const renderSessionCard = (session: ScheduledSession, compact = false) => {
    if (session.kind === 'break') {
      return (
        <motion.div
          key={session.id}
          layout
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center justify-between rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-3.5 py-2 text-xs text-[#91A69A]"
        >
          <div className="flex items-center gap-2">
            <Coffee className="h-3.5 w-3.5 text-[#39E58C]" />
            <span className="font-medium text-[#91A69A]">{session.title}</span>
          </div>
          <span className="tabular-nums text-[11px]">
            {formatTimeDisplay(session.startTime)} – {formatTimeDisplay(session.endTime)} ·{' '}
            {formatDuration(session.durationMinutes)}
          </span>
        </motion.div>
      );
    }

    if (session.kind === 'commitment') {
      return (
        <motion.div
          key={session.id}
          layout
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between rounded-xl border border-[rgba(145,166,154,0.18)] bg-[#0B1712]/90 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#152920] text-[#91A69A]">
              <Lock className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate font-semibold text-[#C6D8CE]">{session.title}</p>
                <span className="shrink-0 whitespace-nowrap rounded-md bg-[#152920] px-1.5 py-0.5 text-[10px] font-medium text-[#C6D8CE]">
                  Fixed Commitment
                </span>
              </div>
              <p className="text-[11px] text-[#91A69A] tabular-nums">
                {formatTimeDisplay(session.startTime)} – {formatTimeDisplay(session.endTime)} ·{' '}
                {formatDuration(session.durationMinutes)}
              </p>
            </div>
          </div>
        </motion.div>
      );
    }

    const catStyle = getCategoryStyle(session.category);
    const statusBadge = STATUS_BADGES[session.status];
    const isSelected = selectedSessionId === session.id;
    const isCompleted = session.status === 'completed';
    const isSkipped = session.status === 'skipped';

    return (
      <motion.div
        key={session.id}
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => onSelectSession(session)}
        className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-3.5 transition ${catStyle.cardBg} ${catStyle.cardBorder} ${
          isSelected ? 'ring-2 ring-[#39E58C]/200/70 shadow-sm' : 'hover:shadow-xs'
        } ${isSkipped ? 'opacity-65' : ''}`}
      >
        <div className={`absolute inset-y-0 left-0 w-1 ${catStyle.accentBar}`} />

        <div className="flex flex-wrap items-start justify-between gap-2 pl-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-label={isCompleted ? `Mark ${session.title} planned` : `Mark ${session.title} completed`}
                onClick={(e) => {
                  e.stopPropagation();
                  void onToggleComplete(session);
                }}
                className={`rounded-full transition ${
                  isCompleted
                    ? 'text-[#39E58C]'
                    : 'text-[#91A69A]/85 hover:text-[#39E58C]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>

              <h3
                className={`font-display text-sm font-semibold text-[#F0F7F2] ${
                  isCompleted ? 'line-through decoration-[#39E58C]/60' : ''
                }`}
              >
                {session.title}
              </h3>

              {session.partIndex && session.totalParts && (
                <span className="rounded-md bg-[#152920]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#8AF0BA] ring-1 ring-[#39E58C]/30">
                  Part {session.partIndex}/{session.totalParts}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-[#C6D8CE] tabular-nums">
                <Clock className="h-3 w-3 text-[#39E58C]" />
                {formatTimeDisplay(session.startTime)} – {formatTimeDisplay(session.endTime)}
              </span>
              <span className="rounded-md bg-[#152920]/75 px-1.5 py-0.5 font-semibold text-[#F0F7F2] tabular-nums">
                {formatDuration(session.durationMinutes)}
              </span>
              {session.priority && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLES[session.priority]}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[session.priority]}`} />
                  {session.priority}
                </span>
              )}
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}
              >
                {session.category}
              </span>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            </div>
          </div>

          {!compact && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-wrap items-center gap-1"
            >
              <button
                type="button"
                title="Move earlier by 15m"
                aria-label={`Move ${session.title} earlier`}
                disabled={isBusy}
                onClick={() => void onMoveSessionMinutes(session, -15)}
                className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-[#39E58C]/40 hover:text-[#F0F7F2]"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Move later by 15m"
                aria-label={`Move ${session.title} later`}
                disabled={isBusy}
                onClick={() => void onMoveSessionMinutes(session, 15)}
                className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-[#39E58C]/40 hover:text-[#F0F7F2]"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Edit or move session"
                aria-label={`Edit session ${session.title}`}
                onClick={() => onEditSession(session)}
                className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-[#39E58C]/40 hover:text-[#F0F7F2]"
              >
                <Edit3 className="h-3 w-3" />
              </button>
              {session.taskId && (
                <button
                  type="button"
                  title="Auto-reschedule to next open slot"
                  aria-label={`Reschedule ${session.title}`}
                  disabled={isBusy}
                  onClick={() => void onRescheduleSession(session)}
                  className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-[#39E58C]/40 hover:text-[#39E58C]"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                title={isSkipped ? 'Session skipped' : 'Skip session'}
                aria-label={`Skip ${session.title}`}
                disabled={isBusy || isSkipped}
                onClick={() => void onSkipSession(session)}
                className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-amber-400/40 hover:text-amber-300 disabled:opacity-40"
              >
                <SkipForward className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Delete session without deleting original task"
                aria-label={`Delete session ${session.title}`}
                disabled={isBusy}
                onClick={() => void onDeleteSessionOnly(session)}
                className="rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#152920]/85 p-1.5 text-[#91A69A] transition hover:border-rose-400/40 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  const renderTimelineHourMarkers = () => {
    if (!dayAvailability || !dayAvailability.enabled) {
      return (
        <div className="mb-3 rounded-xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-3.5 py-2.5 text-xs text-[#91A69A]">
          {WEEKDAY_SHORT[dayWeekday]} is marked unavailable in Availability settings.
        </div>
      );
    }

    const startHr = Math.floor(timeToMinutes(dayAvailability.startTime) / 60);
    const endHr = Math.ceil(timeToMinutes(dayAvailability.endTime) / 60);
    return (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3.5 py-2 text-xs">
        <span className="font-medium text-[#C6D8CE]">
          {formatDateShort(planningDate)} · Available{' '}
          <span className="tabular-nums font-semibold">
            {formatTimeDisplay(dayAvailability.startTime)} –{' '}
            {formatTimeDisplay(dayAvailability.endTime)}
          </span>
        </span>
        <span className="text-[11px] text-[#91A69A] tabular-nums">
          Daily limit: {formatDuration(dayAvailability.dailyStudyLimitMinutes)} · Break:{' '}
          {dayAvailability.preferredBreakMinutes}m · Window {minutesToTime(startHr * 60)}–
          {minutesToTime(Math.min(24 * 60, endHr * 60))}
        </span>
      </div>
    );
  };

  return (
    <main className="flex flex-col gap-4">
      {/* View Switcher & Context Bar */}
      <section className="df-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-base font-bold text-[#F0F7F2]">
              Study Timetable
            </h1>
            <p className="text-xs text-[#91A69A]">
              {schedule.mode === 'weekly'
                ? `Weekly plan around ${formatDateShort(schedule.planningDate)}`
                : `Daily plan for ${formatDateShort(planningDate)}`}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Timetable views"
            className="inline-flex rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] p-1"
          >
            {[
              { id: 'timeline' as const, label: 'Daily Timeline', Icon: CalendarDays },
              { id: 'weekly' as const, label: 'Weekly Calendar', Icon: CalendarRange },
              { id: 'list' as const, label: 'Task List', Icon: ListOrdered },
            ].map(({ id, label, Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onChangeView(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[#102019] text-[#F0F7F2] shadow-xs'
                      : 'text-[#91A69A] hover:text-[#F0F7F2]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#39E58C]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active View Content */}
        <div className="mt-4">
          {view === 'timeline' && (
            <div>
              {renderTimelineHourMarkers()}

              {daySessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-6 py-12 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-[#39E58C]" />
                  <p className="mt-2 font-display text-sm font-semibold text-[#F0F7F2]">
                    No sessions scheduled for {formatDateShort(planningDate)}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-[#91A69A]">
                    Add tasks in the left studio, verify your available hours, and generate your
                    deterministic timetable.
                  </p>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onGenerate}
                    className="df-btn-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Generate Plan Now</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {daySessions.map((session) => {
                      const dotClass =
                        session.kind === 'commitment'
                          ? 'h-2.5 w-2.5 rounded-[3px] bg-[#0B1712]0 ring-[3px] ring-white'
                          : session.kind === 'break'
                            ? 'h-2 w-2 rounded-full bg-[#20B978]/50 ring-[3px] ring-white'
                            : session.status === 'completed'
                              ? 'h-2.5 w-2.5 rounded-full bg-[#39E58C] ring-[3px] ring-[#39E58C]/20'
                              : session.status === 'skipped'
                                ? 'h-2.5 w-2.5 rounded-full bg-amber-400 ring-[3px] ring-amber-400/20'
                                : 'h-2.5 w-2.5 rounded-full border-2 border-emerald-600 bg-[#102019] ring-[3px] ring-white';
                      return (
                        <div key={session.id} className="flex items-stretch gap-3">
                          <div className="hidden w-16 shrink-0 pt-3.5 text-right text-[11px] font-medium text-[#91A69A]/85 tabular-nums sm:block">
                            {formatTimeDisplay(session.startTime)}
                          </div>
                          <div className="relative flex-1 pl-4 before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-gradient-to-b before:from-[#E5E2D9] before:via-[#E5E2D9] before:to-transparent">
                            <div className={`absolute top-4 -left-[4.5px] ${dotClass}`} />
                            {renderSessionCard(session)}
                          </div>
                        </div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {view === 'weekly' && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-7">
              {weekDates.map((dateStr) => {
                const wd = getWeekdayFromIso(dateStr);
                const avail = availability.find((a) => a.weekday === wd);
                const sessionsForDay = schedule.sessions.filter(
                  (s) => s.date === dateStr && s.kind !== 'break'
                );
                const studyMins = sessionsForDay
                  .filter((s) => s.kind === 'study')
                  .reduce((acc, s) => acc + s.durationMinutes, 0);
                const isActiveDay = dateStr === planningDate;

                return (
                  <div
                    key={dateStr}
                    className={`flex min-h-[240px] flex-col rounded-2xl border p-2.5 transition ${
                      isActiveDay
                        ? 'border-[#39E58C]/40 bg-[#39E58C]/[0.08]'
                        : 'border-[rgba(110,220,160,0.12)] bg-[#0B1712]/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDate(dateStr);
                        onChangeView('timeline');
                      }}
                      className="mb-2 flex items-center justify-between border-b border-[rgba(110,220,160,0.12)] pb-1.5 text-left"
                    >
                      <div>
                        <p className="font-display text-xs font-semibold text-[#F0F7F2]">
                          {WEEKDAY_SHORT[wd]}
                        </p>
                        <p className="text-[10px] text-[#91A69A] tabular-nums">{dateStr.slice(5)}</p>
                      </div>
                      <span className="rounded-md bg-[#102019] px-1.5 py-0.5 text-[10px] font-semibold text-[#39E58C] tabular-nums ring-1 ring-[rgba(110,220,160,0.14)]">
                        {avail?.enabled ? formatDuration(studyMins) : 'Off'}
                      </span>
                    </button>

                    <div className="flex flex-1 flex-col gap-1.5">
                      {sessionsForDay.length === 0 ? (
                        <p className="my-auto text-center text-[10px] text-[#91A69A]/70">
                          No sessions
                        </p>
                      ) : (
                        sessionsForDay.map((s) => {
                          if (s.kind === 'commitment') {
                            return (
                              <div
                                key={s.id}
                                className="rounded-lg border border-[rgba(145,166,154,0.18)] bg-[#152920] px-2 py-1.5 text-[10px]"
                              >
                                <p className="truncate font-semibold text-[#C6D8CE]">{s.title}</p>
                                <p className="text-[#91A69A] tabular-nums">
                                  {s.startTime}–{s.endTime}
                                </p>
                              </div>
                            );
                          }
                          const catStyle = getCategoryStyle(s.category);
                          return (
                            <div
                              key={s.id}
                              onClick={() => onSelectSession(s)}
                              className={`cursor-pointer rounded-lg border p-2 text-[10px] transition ${catStyle.cardBg} ${catStyle.cardBorder} ${
                                s.status === 'completed' ? 'opacity-70' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <p
                                  className={`line-clamp-2 font-semibold text-[#F0F7F2] ${
                                    s.status === 'completed' ? 'line-through' : ''
                                  }`}
                                >
                                  {s.title}
                                </p>
                                <button
                                  type="button"
                                  aria-label={`Toggle ${s.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void onToggleComplete(s);
                                  }}
                                  className={
                                    s.status === 'completed'
                                      ? 'text-[#39E58C]'
                                      : 'text-[#91A69A]/85 hover:text-[#39E58C]'
                                  }
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                </button>
                              </div>
                              <p className="mt-1 text-[#91A69A] tabular-nums">
                                {s.startTime}–{s.endTime} · {formatDuration(s.durationMinutes)}
                              </p>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === 'list' && (
            <div className="space-y-2.5">
              {schedule.sessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[rgba(110,220,160,0.16)] bg-[#0B1712] px-6 py-10 text-center text-xs text-[#91A69A]">
                  No scheduled sessions yet. Click <strong>Generate Plan</strong> to populate your
                  ordered task list.
                </div>
              ) : (
                schedule.sessions.map((session) => (
                  <div key={session.id}>
                    {schedule.mode === 'weekly' && (
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#91A69A]/85">
                        {formatDateShort(session.date)}
                      </div>
                    )}
                    {renderSessionCard(session)}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* Unscheduled Tasks & Diagnostic Reasons */}
      {schedule.unscheduledTasks.length > 0 && (
        <section className="rounded-2xl border border-amber-400/25 bg-amber-500/120/[0.08] p-4 shadow-2xs">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#F0F7F2]">
                  Unscheduled Tasks ({schedule.unscheduledTasks.length})
                </h2>
                <p className="text-[11px] text-[#91A69A]">
                  Preserved tasks that could not fit automatically, with exact constraint reasons
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {schedule.unscheduledTasks.map((item) => {
              const originalTask = tasks.find((t) => t.id === item.taskId);
              return (
                <div
                  key={item.taskId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/22 bg-[#102019] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-semibold text-[#F0F7F2]">{item.title}</p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_STYLES[item.priority]}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[item.priority]}`} />
                        {item.priority}
                      </span>
                      <span className="rounded-md bg-[#152920] px-1.5 py-0.5 text-[10px] font-medium text-[#C6D8CE] tabular-nums">
                        {formatDuration(item.unscheduledMinutes)} remaining
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-amber-200">{item.reasonMessage}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.reasonCode === 'NO_CONTIGUOUS_SLOT' && originalTask && !originalTask.allowSplit && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onEnableSplitAndRegenerate(item.taskId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#39E58C]/25 bg-[#39E58C]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#39E58C] hover:bg-[#39E58C]/20"
                      >
                        <Scissors className="h-3 w-3" />
                        <span>Enable Split & Regenerate</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onAutoAddUnscheduled(item.taskId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#39E58C] px-2.5 py-1.5 text-[11px] font-semibold text-[#07110E] hover:bg-[#55EDA0]"
                    >
                      <PlusCircle className="h-3 w-3" />
                      <span>Auto-Add</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onManualAddUnscheduled(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[rgba(110,220,160,0.12)] bg-[#102019] px-2.5 py-1.5 text-[11px] font-medium text-[#C6D8CE] hover:bg-[#0B1712]"
                    >
                      <span>Pick Slot</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
