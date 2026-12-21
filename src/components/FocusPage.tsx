import { motion } from 'framer-motion';
import { CheckCircle2, Play, Timer } from 'lucide-react';
import { useState } from 'react';
import type { PlannerBootstrapState } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { PRIORITY_DOTS, getCategoryStyle } from '../lib/theme';
import { FocusTimerPanel } from './FocusTimerPanel';

interface FocusPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onCompleteTask: (taskId: string) => Promise<void>;
  onOpenTimetable: () => void;
}

export function FocusPage({
  state,
  isBusy,
  onCompleteTask,
  onOpenTimetable,
}: FocusPageProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [autoStartSignal, setAutoStartSignal] = useState(0);

  const pendingTasks = state.tasks.filter((t) => t.status !== 'completed');
  const completedToday = state.tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: DF_EASE }}
        className="df-hero-glass flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-6"
      >
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-df-accent">
            <Timer className="h-3.5 w-3.5" />
            <span>Deep Work Studio</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-df-ink sm:text-[32px]">
            Focus Session
          </h1>
          <p className="mt-1 max-w-lg text-xs text-df-muted">
            Pick any task from your list, start a calm timed block, and mark it complete directly
            into SQLite when finished.
          </p>
        </div>

        <div className="df-elevated rounded-2xl px-5 py-3 text-center">
          <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
            Completed Tasks
          </p>
          <p className="mt-1 font-display text-2xl font-bold text-df-accent tabular-nums">
            {completedToday}
          </p>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="df-card rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-df-ink">
            Select a Task to Focus On ({pendingTasks.length})
          </h2>
          <p className="mt-0.5 text-xs text-df-muted">
            Click Start on any pending task to launch the focus timer immediately.
          </p>

          {pendingTasks.length === 0 ? (
            <div className="df-surface-inset mt-4 rounded-xl border-dashed px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-7 w-7 text-df-accent" />
              <p className="mt-2 font-display text-sm font-semibold text-df-ink">
                All pending tasks are complete
              </p>
              <button
                type="button"
                onClick={onOpenTimetable}
                className="df-btn-ghost mt-3 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                Open My Timetable
              </button>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {pendingTasks.map((task) => {
                const catStyle = getCategoryStyle(task.category);
                const selected = selectedTaskId === task.id;
                return (
                  <li
                    key={task.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      selected
                        ? 'df-selected-glow bg-df-accent/10'
                        : 'border-df-line bg-df-inset hover:border-df-accent/30 hover:bg-df-elevated'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-semibold text-df-ink">
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-df-muted">
                        <span className="inline-flex items-center gap-1">
                          <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[task.priority]}`} />
                          {task.priority}
                        </span>
                        <span className={`rounded-md px-1.5 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                          {task.category}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(task.id);
                        setAutoStartSignal((n) => n + 1);
                      }}
                      className="df-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Focus</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <FocusTimerPanel
          tasks={state.tasks}
          selectedTaskId={selectedTaskId}
          completedSessionsToday={completedToday}
          autoStartSignal={autoStartSignal}
          isBusy={isBusy}
          onSelectTask={setSelectedTaskId}
          onCompleteTask={onCompleteTask}
          onOpenSmartPlanner={onOpenTimetable}
        />
      </div>
    </div>
  );
}
