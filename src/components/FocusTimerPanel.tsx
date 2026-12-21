import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration } from '../../shared/time';
import type { StudyTask } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { getCategoryStyle } from '../lib/theme';

interface FocusTimerState {
  taskId: string | null;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  lastTickAt: number | null;
}

const STORAGE_KEY = 'dayflow_focus_timer_v1';
const FOCUS_PRESETS_MIN = [25, 45, 60];

function loadTimerState(): FocusTimerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        taskId: null,
        totalSeconds: 25 * 60,
        remainingSeconds: 25 * 60,
        isRunning: false,
        lastTickAt: null,
      };
    }
    const parsed = JSON.parse(raw) as FocusTimerState;
    if (parsed.isRunning && parsed.lastTickAt) {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - parsed.lastTickAt) / 1000));
      const nextRemaining = Math.max(0, parsed.remainingSeconds - elapsedSec);
      return {
        ...parsed,
        remainingSeconds: nextRemaining,
        isRunning: nextRemaining > 0,
        lastTickAt: nextRemaining > 0 ? Date.now() : null,
      };
    }
    return parsed;
  } catch {
    return {
      taskId: null,
      totalSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      isRunning: false,
      lastTickAt: null,
    };
  }
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface FocusTimerPanelProps {
  tasks: StudyTask[];
  selectedTaskId: string | null;
  completedSessionsToday: number;
  autoStartSignal: number;
  isBusy: boolean;
  onSelectTask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => Promise<void>;
  onOpenSmartPlanner: () => void;
}

export function FocusTimerPanel({
  tasks,
  selectedTaskId,
  completedSessionsToday,
  autoStartSignal,
  isBusy,
  onSelectTask,
  onCompleteTask,
  onOpenSmartPlanner,
}: FocusTimerPanelProps) {
  const [timer, setTimer] = useState<FocusTimerState>(loadTimerState);
  const [lastSignal, setLastSignal] = useState(0);

  const activeTaskId = selectedTaskId ?? timer.taskId ?? tasks[0]?.id ?? null;
  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage quota errors
    }
  }, [timer]);

  useEffect(() => {
    if (autoStartSignal === 0 || autoStartSignal === lastSignal) return;
    setLastSignal(autoStartSignal);
    const task = tasks.find((t) => t.id === selectedTaskId);
    const durationMin = task ? Math.min(90, Math.max(15, task.estimatedMinutes)) : 25;
    setTimer({
      taskId: task?.id ?? null,
      totalSeconds: durationMin * 60,
      remainingSeconds: durationMin * 60,
      isRunning: true,
      lastTickAt: Date.now(),
    });
  }, [autoStartSignal, lastSignal, selectedTaskId, tasks]);

  useEffect(() => {
    if (!timer.isRunning) return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev.isRunning) return prev;
        const nextRemaining = Math.max(0, prev.remainingSeconds - 1);
        return {
          ...prev,
          remainingSeconds: nextRemaining,
          isRunning: nextRemaining > 0,
          lastTickAt: nextRemaining > 0 ? Date.now() : null,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timer.isRunning]);

  const progressRatio =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(1, (timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds))
      : 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - progressRatio * circumference;

  const handleSetDurationMinutes = (mins: number) => {
    const secs = Math.max(60, Math.round(mins * 60));
    setTimer({
      taskId: activeTaskId,
      totalSeconds: secs,
      remainingSeconds: secs,
      isRunning: false,
      lastTickAt: null,
    });
  };

  const handleToggleRun = () => {
    setTimer((prev) => {
      if (prev.remainingSeconds <= 0) {
        return {
          ...prev,
          taskId: activeTaskId,
          remainingSeconds: prev.totalSeconds,
          isRunning: true,
          lastTickAt: Date.now(),
        };
      }
      const nextRunning = !prev.isRunning;
      return {
        ...prev,
        taskId: activeTaskId,
        isRunning: nextRunning,
        lastTickAt: nextRunning ? Date.now() : null,
      };
    });
  };

  const handleReset = () => {
    setTimer((prev) => ({
      ...prev,
      remainingSeconds: prev.totalSeconds,
      isRunning: false,
      lastTickAt: null,
    }));
  };

  const handleCompleteFocusedTask = async () => {
    if (!activeTask) return;
    await onCompleteTask(activeTask.id);
    setTimer((prev) => ({
      ...prev,
      isRunning: false,
      remainingSeconds: prev.totalSeconds,
      lastTickAt: null,
    }));
  };

  return (
    <aside className="flex flex-col gap-4">
      <section className="df-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-df-ink">Focus Timer</h2>
            <p className="text-[11px] text-df-muted">
              Dedicated deep-work session for your selected task
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-df-accent/12 text-df-accent">
            <Timer className="h-4 w-4" />
          </div>
        </div>

        {/* Selected Task Picker */}
        <div className="mb-3">
          <label
            htmlFor="focus-task-select"
            className="mb-1 block text-[11px] font-medium text-df-muted"
          >
            Focus Task
          </label>
          <select
            id="focus-task-select"
            value={activeTaskId ?? ''}
            onChange={(e) => {
              const id = e.target.value;
              onSelectTask(id);
              setTimer((prev) => ({ ...prev, taskId: id || null }));
            }}
            className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
          >
            {tasks.length === 0 ? (
              <option value="">No tasks available</option>
            ) : (
              tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({formatDuration(t.estimatedMinutes)})
                </option>
              ))
            )}
          </select>
        </div>

        {activeTask && (
          <div
            className={`mb-3 rounded-xl border px-3 py-2 text-xs ${getCategoryStyle(activeTask.category).cardBg} ${getCategoryStyle(activeTask.category).cardBorder}`}
          >
            <p className="truncate font-semibold text-df-ink">{activeTask.title}</p>
            <p className="mt-0.5 text-[11px] text-df-muted">
              {activeTask.category} · {activeTask.priority} · Est.{' '}
              {formatDuration(activeTask.estimatedMinutes)}
            </p>
          </div>
        )}

        {/* Timer Ring */}
        <div className="df-surface-inset my-3 flex flex-col items-center justify-center rounded-2xl py-5">
          <div className="relative flex h-32 w-32 items-center justify-center">
            <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="var(--df-ring-track)"
                strokeWidth="8"
              />
              <motion.circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="var(--df-accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{ duration: 0.35, ease: DF_EASE }}
                className="df-accent-ring-glow"
              />
            </svg>
            <div className="absolute text-center">
              <span
                data-testid="focus-timer-clock"
                className="font-display text-2xl font-bold tracking-tight text-df-ink tabular-nums"
              >
                {formatClock(timer.remainingSeconds)}
              </span>
              <p className="text-[10px] font-medium uppercase tracking-wider text-df-muted">
                {timer.remainingSeconds === 0
                  ? 'Finished'
                  : timer.isRunning
                    ? 'Focusing'
                    : 'Ready'}
              </p>
            </div>
          </div>

          {/* Presets */}
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {FOCUS_PRESETS_MIN.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleSetDurationMinutes(mins)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium tabular-nums transition ${
                  timer.totalSeconds === mins * 60
                    ? 'border-df-accent/40 bg-df-accent/12 text-df-accent-text'
                    : 'border-df-line bg-df-elevated text-df-muted hover:border-df-accent/25'
                }`}
              >
                {mins}m
              </button>
            ))}
            {activeTask && (
              <button
                type="button"
                onClick={() => handleSetDurationMinutes(activeTask.estimatedMinutes)}
                className="rounded-lg border border-df-line bg-df-elevated px-2.5 py-1 text-[11px] font-medium text-df-muted hover:border-df-accent/25"
              >
                Task ({formatDuration(activeTask.estimatedMinutes)})
              </button>
            )}
          </div>
        </div>

        {/* Timer Controls */}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!activeTask && !timer.isRunning}
            onClick={handleToggleRun}
            className="df-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {timer.isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{timer.isRunning ? 'Pause Focus' : 'Start Focus'}</span>
          </button>
          <button
            type="button"
            aria-label="Reset timer"
            onClick={handleReset}
            className="inline-flex items-center justify-center rounded-xl border border-df-line bg-df-elevated px-3 py-2.5 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {activeTask && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleCompleteFocusedTask()}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-df-accent/25 bg-df-accent/12 px-3 py-2 text-xs font-semibold text-df-accent-text transition hover:bg-df-accent/20 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Complete Task &amp; Log</span>
          </button>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-df-line pt-3 text-[11px] text-df-muted">
          <span>Completed sessions today</span>
          <span className="font-semibold text-df-ink tabular-nums">
            {completedSessionsToday}
          </span>
        </div>
      </section>

      {/* Shortcut Card to Smart Planner */}
      <section className="df-card df-card-lift rounded-2xl p-4">
        <h3 className="font-display text-sm font-semibold text-df-ink">
          Need a Full Timetable?
        </h3>
        <p className="mt-1 text-xs text-df-muted">
          Adjust weekday hours, fixed commitments, and task splitting inside Smart Planner.
        </p>
        <button
          type="button"
          onClick={onOpenSmartPlanner}
          className="group mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-df-line bg-df-inset px-3 py-2 text-xs font-semibold text-df-ink transition hover:border-df-accent/40 hover:bg-df-elevated"
        >
          <span>Open Smart Planner</span>
          <ArrowRight className="h-3.5 w-3.5 text-df-accent transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      </section>
    </aside>
  );
}
