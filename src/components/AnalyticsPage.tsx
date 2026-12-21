import { motion } from 'framer-motion';
import { Award, BarChart3, CheckCircle2, Clock, History, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import type { PlannerBootstrapState, Priority } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { PRIORITY_DOTS, getCategoryStyle } from '../lib/theme';

interface AnalyticsPageProps {
  state: PlannerBootstrapState;
}

const PRIORITIES: Priority[] = ['Urgent', 'High', 'Medium', 'Low'];

export function AnalyticsPage({ state }: AnalyticsPageProps) {
  const totalTasks = state.tasks.length;
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = totalTasks - completedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const activeDreams = state.dreams.filter((d) => d.status === 'active').length;
  const achievedDreams = state.dreams.filter((d) => d.status === 'achieved').length;
  const totalMilestones = state.dreams.reduce((s, d) => s + d.milestones.length, 0);
  const doneMilestones = state.dreams.reduce(
    (s, d) => s + d.milestones.filter((m) => m.completed).length,
    0
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const task of state.tasks) {
      const entry = map.get(task.category) ?? { total: 0, done: 0 };
      entry.total += 1;
      if (task.status === 'completed') entry.done += 1;
      map.set(task.category, entry);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [state.tasks]);

  const byPriority = useMemo(() => {
    return PRIORITIES.map((priority) => {
      const list = state.tasks.filter((t) => t.priority === priority);
      return {
        priority,
        total: list.length,
        done: list.filter((t) => t.status === 'completed').length,
      };
    });
  }, [state.tasks]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: DF_EASE }}
        className="df-hero-glass rounded-[24px] p-6 sm:p-7"
      >
        <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-df-accent">
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Analytics · Real SQLite Telemetry</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-df-ink sm:text-[34px]">
          Progress &amp; Insights
        </h1>
        <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-df-muted">
          Every metric below is calculated live from your stored tasks, custom timetable slots,
          dreams, milestones, and completion history.
        </p>
      </motion.section>

      {/* Top KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {[
          { label: 'Completion Rate', value: `${completionRate}%`, sub: `${completedTasks} of ${totalTasks} tasks`, Icon: CheckCircle2, featured: true },
          { label: 'Custom Slots', value: String(state.slots.length), sub: 'Across all dates', Icon: Clock, featured: false },
          { label: 'Pending Tasks', value: String(pendingTasks), sub: 'Ready to complete', Icon: BarChart3, featured: false },
          { label: 'Dreams & Milestones', value: `${achievedDreams}/${state.dreams.length}`, sub: `${doneMilestones}/${totalMilestones} milestones done`, Icon: Sparkles, featured: true },
        ].map(({ label, value, sub, Icon, featured }) => (
          <div
            key={label}
            className={`df-card-lift rounded-2xl p-5 ${featured ? 'df-card-featured' : 'df-card'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-df-muted">{label}</span>
              <Icon className="h-4 w-4 text-df-accent" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-df-ink tabular-nums">
              {value}
            </p>
            <p className="mt-1.5 text-[11px] text-df-muted">{sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Tasks by Category */}
        <section className="df-card rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-df-ink">Tasks by Category</h2>
          {byCategory.length === 0 ? (
            <p className="mt-4 text-xs text-df-muted">
              Add tasks in My Timetable or All Tasks to populate category analytics.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {byCategory.map(([cat, stats]) => {
                const catStyle = getCategoryStyle(cat);
                const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`rounded-md px-2 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                        {cat}
                      </span>
                      <span className="font-mono text-[11px] text-df-muted tabular-nums">
                        {stats.done}/{stats.total} done ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-df-inset">
                      <div
                        className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Tasks by Priority */}
        <section className="df-card rounded-2xl p-5">
          <h2 className="font-display text-base font-bold text-df-ink">Tasks by Priority</h2>
          <div className="mt-4 space-y-3">
            {byPriority.map(({ priority, total, done }) => {
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <div key={priority} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-df-ink">
                      <span className={`h-2 w-2 rounded-full ${PRIORITY_DOTS[priority]}`} />
                      {priority}
                    </span>
                    <span className="font-mono text-[11px] text-df-muted tabular-nums">
                      {done}/{total} done ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-df-inset">
                    <div
                      className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-df-line pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-df-muted">
              <Award className="h-3.5 w-3.5 text-df-accent" />
              Active dreams tracked
            </span>
            <span className="font-display text-sm font-bold text-df-ink tabular-nums">
              {activeDreams}
            </span>
          </div>
        </section>
      </div>

      {/* Completion Log */}
      <section className="df-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-df-ink">Completion Log</h2>
          <History className="h-4 w-4 text-df-muted" />
        </div>
        {state.completionHistory.length === 0 ? (
          <p className="text-xs text-df-muted">No completion events logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-df-line font-mono text-[10px] uppercase tracking-[0.1em] text-df-muted">
                  <th className="py-2 pr-4">Task</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-df-line">
                {state.completionHistory.slice(0, 15).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 font-medium text-df-ink">{entry.taskTitle}</td>
                    <td className="py-2.5 pr-4 text-df-muted">{entry.category}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-df-muted tabular-nums">
                      {entry.date}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          entry.action === 'completed'
                            ? 'df-status-completed'
                            : entry.action === 'skipped'
                              ? 'df-status-skipped'
                              : 'df-status-planned'
                        }`}
                      >
                        {entry.action}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
