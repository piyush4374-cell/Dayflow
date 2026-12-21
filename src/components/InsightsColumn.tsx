import { motion } from 'framer-motion';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Edit3,
  History,
  Loader2,
  RotateCcw,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { calculateProgressMetrics } from '../../shared/scheduler';
import { formatDateShort, formatDuration, formatTimeDisplay } from '../../shared/time';
import type {
  CompletionHistoryEntry,
  SchedulePlan,
  ScheduledSession,
} from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { getCategoryStyle } from '../lib/theme';

interface InsightsColumnProps {
  planningDate: string;
  schedule: SchedulePlan;
  savedSchedules: SchedulePlan[];
  completionHistory: CompletionHistoryEntry[];
  selectedSession: ScheduledSession | null;
  isBusy: boolean;
  onSaveSnapshot: (name?: string) => Promise<void>;
  onLoadSnapshot: (id: string) => Promise<void>;
  onDeleteSnapshot: (id: string) => Promise<void>;
  onEditSession: (session: ScheduledSession) => void;
  onToggleComplete: (session: ScheduledSession) => Promise<void>;
  onSkipSession: (session: ScheduledSession) => Promise<void>;
}

export function InsightsColumn({
  planningDate,
  schedule,
  savedSchedules,
  completionHistory,
  selectedSession,
  isBusy,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onEditSession,
  onToggleComplete,
  onSkipSession,
}: InsightsColumnProps) {
  const [snapshotName, setSnapshotName] = useState('');

  const dailyProgress = calculateProgressMetrics(schedule.sessions, planningDate);
  const overallProgress = calculateProgressMetrics(schedule.sessions);

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeOffset =
    ringCircumference - (dailyProgress.completionPercentage / 100) * ringCircumference;

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSnapshot(snapshotName.trim() || undefined);
    setSnapshotName('');
  };

  return (
    <aside className="flex flex-col gap-4">
      {/* Daily Progress Tracking */}
      <section className="df-card rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-df-ink">
              Progress Tracking
            </h2>
            <p className="text-[11px] text-df-muted">{formatDateShort(planningDate)}</p>
          </div>
          {schedule.mode === 'weekly' && (
            <span className="rounded-full border border-df-accent/25 bg-df-accent/12 px-2 py-0.5 text-[10px] font-semibold text-df-accent-text tabular-nums">
              Week: {overallProgress.completionPercentage}%
            </span>
          )}
        </div>

        <div className="df-surface-inset rounded-2xl p-3.5">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-ring-track)"
                  strokeWidth="7.5"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--df-accent)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: strokeOffset }}
                  transition={{ duration: 0.45, ease: DF_EASE }}
                  className="df-accent-ring-glow"
                />
              </svg>
              <div className="absolute text-center">
                <span
                  data-testid="daily-completion-percentage"
                  className="font-display text-base font-bold text-df-ink tabular-nums"
                >
                  {dailyProgress.completionPercentage}%
                </span>
                <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-df-muted">
                  Done
                </p>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-df-muted">Sessions</span>
                <span
                  data-testid="completed-sessions-count"
                  className="shrink-0 whitespace-nowrap font-semibold text-df-ink tabular-nums"
                >
                  {dailyProgress.completedSessions} / {dailyProgress.totalSessions}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-df-muted">Planned Study</span>
                <span
                  data-testid="total-planned-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-df-ink tabular-nums"
                >
                  {formatDuration(dailyProgress.totalPlannedMinutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-df-muted">Completed Time</span>
                <span
                  data-testid="completed-study-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-df-accent tabular-nums"
                >
                  {formatDuration(dailyProgress.completedMinutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-df-muted">Remaining Time</span>
                <span
                  data-testid="remaining-study-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-df-ink tabular-nums"
                >
                  {formatDuration(dailyProgress.remainingMinutes)}
                </span>
              </div>
            </div>
          </div>

          {/* Real proportional breakdown bar */}
          {dailyProgress.totalPlannedMinutes > 0 && (
            <div className="mt-3.5 border-t border-df-line pt-2.5">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-df-elevated">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(dailyProgress.completedMinutes / dailyProgress.totalPlannedMinutes) * 100}%`,
                  }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="bg-df-accent"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(dailyProgress.skippedMinutes / dailyProgress.totalPlannedMinutes) * 100}%`,
                  }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="bg-[var(--df-chart-skipped)]"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-df-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--df-chart-completed)]" />
                  Completed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--df-chart-skipped)]" />
                  Skipped
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--df-ring-track)]" />
                  Remaining
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Active Session Inspector */}
      <section className="df-card rounded-2xl p-4">
        <h2 className="font-display text-sm font-semibold text-df-ink">
          Session Inspector
        </h2>
        {!selectedSession || selectedSession.kind !== 'study' ? (
          <p className="mt-2 text-xs text-df-muted">
            Click any study session in the timetable to inspect details, edit timing, or update
            status.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl border border-df-line bg-df-inset p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-df-ink">
                  {selectedSession.title}
                </p>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${getCategoryStyle(selectedSession.category).badgeBg} ${getCategoryStyle(selectedSession.category).badgeText}`}
                >
                  {selectedSession.category}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-df-muted tabular-nums">
                <Clock className="h-3.5 w-3.5 text-df-accent" />
                {formatDateShort(selectedSession.date)} ·{' '}
                {formatTimeDisplay(selectedSession.startTime)} –{' '}
                {formatTimeDisplay(selectedSession.endTime)} (
                {formatDuration(selectedSession.durationMinutes)})
              </p>
              {selectedSession.notes && (
                <p className="mt-2 text-xs text-df-muted">{selectedSession.notes}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onToggleComplete(selectedSession)}
                className="df-btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{selectedSession.status === 'completed' ? 'Reopen' : 'Complete'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy || selectedSession.status === 'skipped'}
                onClick={() => void onSkipSession(selectedSession)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-df-line bg-df-inset px-2 py-2 text-[11px] font-medium text-df-soft hover:bg-df-elevated disabled:opacity-45"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Skip</span>
              </button>
              <button
                type="button"
                onClick={() => onEditSession(selectedSession)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-df-line bg-df-elevated px-2 py-2 text-[11px] font-medium text-df-ink hover:bg-df-inset"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Saved Schedules */}
      <section className="df-card rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-df-ink">
            Saved Schedules
          </h2>
          <Bookmark className="h-4 w-4 text-df-accent" />
        </div>

        <form onSubmit={handleSaveSubmit} className="mb-3 flex gap-1.5">
          <input
            type="text"
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            placeholder="Snapshot name (optional)"
            className="min-w-0 flex-1 rounded-xl border border-df-line bg-df-inset px-2.5 py-1.5 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
          />
          <button
            type="submit"
            disabled={isBusy}
            className="df-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
          >
            {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
            <span>Save</span>
          </button>
        </form>

        {savedSchedules.length === 0 ? (
          <p className="text-xs text-df-muted/85">
            Save a generated timetable snapshot to keep milestones or restore later.
          </p>
        ) : (
          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {savedSchedules.map((snap) => (
              <div
                key={snap.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-df-ink">{snap.name}</p>
                  <p className="text-[10px] text-df-muted tabular-nums">
                    {snap.sessions.filter((s) => s.kind === 'study').length} sessions · {snap.mode}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    title="Load saved schedule"
                    aria-label={`Load ${snap.name}`}
                    disabled={isBusy}
                    onClick={() => void onLoadSnapshot(snap.id)}
                    className="rounded-lg p-1 text-df-accent hover:bg-df-accent/12"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete saved schedule"
                    aria-label={`Delete ${snap.name}`}
                    disabled={isBusy}
                    onClick={() => void onDeleteSnapshot(snap.id)}
                    className="rounded-lg p-1 text-df-muted hover:bg-[var(--df-danger-bg)] hover:text-[var(--df-danger-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completion History */}
      <section className="df-card rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-df-ink">
            Completion History
          </h2>
          <History className="h-4 w-4 text-df-muted" />
        </div>

        {completionHistory.length === 0 ? (
          <p className="text-xs text-df-muted/85">
            Completed and skipped session logs will appear here.
          </p>
        ) : (
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {completionHistory.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-df-ink">{entry.taskTitle}</p>
                  <p className="text-[10px] text-df-muted tabular-nums">
                    {entry.date} · {formatDuration(entry.durationMinutes)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                    entry.action === 'completed'
                      ? 'bg-df-accent/12 text-df-accent'
                      : entry.action === 'skipped'
                        ? 'bg-[var(--df-warn-bg)] text-[var(--df-warn-text)]'
                        : 'bg-df-elevated text-df-soft'
                  }`}
                >
                  {entry.action}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
