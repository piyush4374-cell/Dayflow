import { motion } from 'framer-motion';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Edit3,
  History,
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
            <h2 className="font-display text-sm font-semibold text-[#14171A]">
              Progress Tracking
            </h2>
            <p className="text-[11px] text-[#717885]">{formatDateShort(planningDate)}</p>
          </div>
          {schedule.mode === 'weekly' && (
            <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 tabular-nums">
              Week: {overallProgress.completionPercentage}%
            </span>
          )}
        </div>

        <div className="rounded-2xl border border-[#14171A]/[0.06] bg-gradient-to-br from-[#F9F8F4] to-emerald-50/35 p-3.5">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#E5E2D9"
                  strokeWidth="7.5"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: strokeOffset }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute text-center">
                <span
                  data-testid="daily-completion-percentage"
                  className="font-display text-base font-bold text-[#14171A] tabular-nums"
                >
                  {dailyProgress.completionPercentage}%
                </span>
                <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#717885]">
                  Done
                </p>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#666E7A]">Sessions</span>
                <span
                  data-testid="completed-sessions-count"
                  className="shrink-0 whitespace-nowrap font-semibold text-[#14171A] tabular-nums"
                >
                  {dailyProgress.completedSessions} / {dailyProgress.totalSessions}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#666E7A]">Planned Study</span>
                <span
                  data-testid="total-planned-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-[#14171A] tabular-nums"
                >
                  {formatDuration(dailyProgress.totalPlannedMinutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#666E7A]">Completed Time</span>
                <span
                  data-testid="completed-study-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-emerald-700 tabular-nums"
                >
                  {formatDuration(dailyProgress.completedMinutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#666E7A]">Remaining Time</span>
                <span
                  data-testid="remaining-study-time"
                  className="shrink-0 whitespace-nowrap font-semibold text-[#14171A] tabular-nums"
                >
                  {formatDuration(dailyProgress.remainingMinutes)}
                </span>
              </div>
            </div>
          </div>

          {/* Real proportional breakdown bar */}
          {dailyProgress.totalPlannedMinutes > 0 && (
            <div className="mt-3.5 border-t border-[#14171A]/[0.06] pt-2.5">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#E5E2D9]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(dailyProgress.completedMinutes / dailyProgress.totalPlannedMinutes) * 100}%`,
                  }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="bg-emerald-600"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(dailyProgress.skippedMinutes / dailyProgress.totalPlannedMinutes) * 100}%`,
                  }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                  className="bg-amber-400"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#717885]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Completed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Skipped
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#D9D5CB]" />
                  Remaining
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Active Session Inspector */}
      <section className="df-card rounded-2xl p-4">
        <h2 className="font-display text-sm font-semibold text-[#17191C]">
          Session Inspector
        </h2>
        {!selectedSession || selectedSession.kind !== 'study' ? (
          <p className="mt-2 text-xs text-[#6B7280]">
            Click any study session in the timetable to inspect details, edit timing, or update
            status.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl border border-[#EAE6DD] bg-[#FAF8F5] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-semibold text-[#17191C]">
                  {selectedSession.title}
                </p>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${getCategoryStyle(selectedSession.category).badgeBg} ${getCategoryStyle(selectedSession.category).badgeText}`}
                >
                  {selectedSession.category}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[#525866] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                {formatDateShort(selectedSession.date)} ·{' '}
                {formatTimeDisplay(selectedSession.startTime)} –{' '}
                {formatTimeDisplay(selectedSession.endTime)} (
                {formatDuration(selectedSession.durationMinutes)})
              </p>
              {selectedSession.notes && (
                <p className="mt-2 text-xs text-[#525866]">{selectedSession.notes}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onToggleComplete(selectedSession)}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 py-2 text-[11px] font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{selectedSession.status === 'completed' ? 'Reopen' : 'Complete'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy || selectedSession.status === 'skipped'}
                onClick={() => void onSkipSession(selectedSession)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2 py-2 text-[11px] font-medium text-[#374151] hover:bg-[#F1EDE4] disabled:opacity-45"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Skip</span>
              </button>
              <button
                type="button"
                onClick={() => onEditSession(selectedSession)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E5E1D8] bg-white px-2 py-2 text-[11px] font-medium text-[#17191C] hover:bg-[#FAF8F5]"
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
          <h2 className="font-display text-sm font-semibold text-[#17191C]">
            Saved Schedules
          </h2>
          <Bookmark className="h-4 w-4 text-emerald-600" />
        </div>

        <form onSubmit={handleSaveSubmit} className="mb-3 flex gap-1.5">
          <input
            type="text"
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            placeholder="Snapshot name (optional)"
            className="min-w-0 flex-1 rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isBusy}
            className="rounded-xl bg-[#17191C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2D33]"
          >
            Save
          </button>
        </form>

        {savedSchedules.length === 0 ? (
          <p className="text-xs text-[#8A909E]">
            Save a generated timetable snapshot to keep milestones or restore later.
          </p>
        ) : (
          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {savedSchedules.map((snap) => (
              <div
                key={snap.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE6DD] bg-[#FAF8F5] px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#17191C]">{snap.name}</p>
                  <p className="text-[10px] text-[#6B7280] tabular-nums">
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
                    className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete saved schedule"
                    aria-label={`Delete ${snap.name}`}
                    disabled={isBusy}
                    onClick={() => void onDeleteSnapshot(snap.id)}
                    className="rounded-lg p-1 text-[#6B7280] hover:bg-rose-50 hover:text-rose-700"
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
          <h2 className="font-display text-sm font-semibold text-[#17191C]">
            Completion History
          </h2>
          <History className="h-4 w-4 text-[#6B7280]" />
        </div>

        {completionHistory.length === 0 ? (
          <p className="text-xs text-[#8A909E]">
            Completed and skipped session logs will appear here.
          </p>
        ) : (
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {completionHistory.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#EFECE4] bg-[#FAF8F5] px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#17191C]">{entry.taskTitle}</p>
                  <p className="text-[10px] text-[#6B7280] tabular-nums">
                    {entry.date} · {formatDuration(entry.durationMinutes)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                    entry.action === 'completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : entry.action === 'skipped'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-stone-100 text-stone-700'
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
