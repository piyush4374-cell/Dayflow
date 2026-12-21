import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Circle,
  Edit3,
  ListTodo,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatTimeDisplay } from '../../shared/time';
import type {
  CreateStudyTaskInput,
  CustomSlot,
  PlannerBootstrapState,
  Priority,
  StudyTask,
  TaskStatus,
} from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { PRIORITY_DOTS, PRIORITY_STYLES, STUDY_CATEGORIES, getCategoryStyle } from '../lib/theme';
import { ConfirmDialog } from './ConfirmDialog';
import { TaskFormModal, type TaskModalState } from './TaskFormModal';

interface AllTasksPageProps {
  state: PlannerBootstrapState;
  isBusy: boolean;
  onCreateTask: (input: CreateStudyTaskInput) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
  onMoveTask: (taskId: string, slotId: string | null) => Promise<void>;
  onToggleTaskComplete: (taskId: string, completed: boolean) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

function formatCompletedTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function AllTasksPage({
  state,
  isBusy,
  onCreateTask,
  onUpdateTask,
  onMoveTask,
  onToggleTaskComplete,
  onDeleteTask,
}: AllTasksPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [taskModal, setTaskModal] = useState<TaskModalState>(null);
  const [pendingDelete, setPendingDelete] = useState<StudyTask | null>(null);

  const slotById = useMemo(
    () => new Map<string, CustomSlot>(state.slots.map((s) => [s.id, s])),
    [state.slots]
  );

  const allCategories = useMemo(() => {
    const set = new Set<string>(STUDY_CATEGORIES);
    for (const t of state.tasks) set.add(t.category);
    return Array.from(set);
  }, [state.tasks]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
          return false;
        }
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        const isAssigned = Boolean(t.slotId && slotById.has(t.slotId));
        if (assignmentFilter === 'assigned' && !isAssigned) return false;
        if (assignmentFilter === 'unassigned' && isAssigned) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'completed' ? 1 : -1;
        const da = a.deadline ?? '9999-12-31';
        const db = b.deadline ?? '9999-12-31';
        return da < db ? -1 : da > db ? 1 : a.createdAt.localeCompare(b.createdAt);
      });
  }, [state.tasks, query, statusFilter, priorityFilter, categoryFilter, assignmentFilter, slotById]);

  const completedCount = state.tasks.filter((t) => t.status === 'completed').length;
  const pendingCount = state.tasks.length - completedCount;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-7 sm:py-6">
      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: DF_EASE }}
        className="df-hero-glass flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-6"
      >
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] uppercase text-df-muted">
            <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
            <span>Task Index</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] text-df-ink sm:text-[32px]">
            All Tasks
          </h1>
          <p className="mt-1 text-xs text-df-muted tabular-nums">
            {state.tasks.length} total · {completedCount} completed · {pendingCount} pending
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTaskModal({ mode: 'create', defaultSlotId: null })}
          className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Add Task</span>
        </button>
      </motion.section>

      {/* Search & Filters */}
      <section className="df-card grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-df-muted" />
          <input
            type="search"
            aria-label="Search tasks"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks…"
            className="df-input w-full rounded-xl py-2 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | TaskStatus)}
          className="df-input rounded-xl px-3 py-2 text-xs font-medium"
        >
          <option value="All">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'All' | Priority)}
          className="df-input rounded-xl px-3 py-2 text-xs font-medium"
        >
          <option value="All">All priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="df-input rounded-xl px-3 py-2 text-xs font-medium"
        >
          <option value="All">All categories</option>
          {allCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by slot assignment"
          value={assignmentFilter}
          onChange={(e) => setAssignmentFilter(e.target.value as 'all' | 'assigned' | 'unassigned')}
          className="df-input rounded-xl px-3 py-2 text-xs font-medium"
        >
          <option value="all">All assignments</option>
          <option value="assigned">Assigned to slot</option>
          <option value="unassigned">Unassigned</option>
        </select>
      </section>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <section className="df-card rounded-2xl border-dashed px-6 py-14 text-center">
          <ListTodo className="mx-auto h-7 w-7 text-df-accent/80" />
          <p className="mt-3 font-display text-base font-bold text-df-ink">
            {state.tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
          </p>
          <p className="mt-1 text-xs text-df-muted">
            {state.tasks.length === 0
              ? 'Create your first task anytime and assign it to a custom slot when ready.'
              : 'Try clearing your search or changing one of the filters above.'}
          </p>
        </section>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {filteredTasks.map((task) => {
              const isCompleted = task.status === 'completed';
              const catStyle = getCategoryStyle(task.category);
              const assignedSlot = task.slotId ? slotById.get(task.slotId) : null;
              const doneTime = isCompleted ? formatCompletedTime(task.completedAt) : null;

              return (
                <motion.article
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className={`df-card-lift rounded-2xl border p-4 ${
                    isCompleted ? 'df-surface-soft border-df-accent/25 opacity-85' : 'df-card'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={isCompleted ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
                        onClick={() => void onToggleTaskComplete(task.id, !isCompleted)}
                        className={`mt-0.5 shrink-0 rounded-full transition ${
                          isCompleted ? 'text-df-accent' : 'text-df-muted hover:text-df-accent'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-display text-[15px] font-semibold text-df-ink ${
                            isCompleted ? 'line-through decoration-df-accent/55 opacity-75' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="mt-0.5 text-xs text-df-muted">{task.description}</p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium ${PRIORITY_STYLES[task.priority]}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOTS[task.priority]}`} />
                            {task.priority}
                          </span>
                          <span className={`rounded-md px-1.5 py-0.5 font-medium ${catStyle.badgeBg} ${catStyle.badgeText}`}>
                            {task.category}
                          </span>
                          {assignedSlot && (
                            <span className="rounded-md bg-df-accent/12 px-1.5 py-0.5 font-medium text-df-accent-text tabular-nums">
                              {assignedSlot.name} · {formatTimeDisplay(assignedSlot.startTime)}
                            </span>
                          )}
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

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Assign slot for ${task.title}`}
                        value={task.slotId ?? ''}
                        disabled={isBusy}
                        onChange={(e) => void onMoveTask(task.id, e.target.value || null)}
                        className="df-input max-w-[210px] rounded-xl px-2.5 py-1.5 text-[11px]"
                      >
                        <option value="">Unassigned</option>
                        {state.slots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.date.slice(5)} · {s.name} ({formatTimeDisplay(s.startTime)})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        aria-label={`Edit task ${task.title}`}
                        onClick={() => setTaskModal({ mode: 'edit', task })}
                        className="rounded-xl border border-df-line bg-df-inset p-2 text-df-muted hover:border-df-accent/35 hover:text-df-ink"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Delete task ${task.title}`}
                        onClick={() => setPendingDelete(task)}
                        className="rounded-xl border border-df-line bg-df-inset p-2 text-df-muted hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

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
        open={Boolean(pendingDelete)}
        title="Delete task permanently?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" will be permanently removed from your active tasks and timetable. Past completion history stays intact.`
            : ''
        }
        confirmLabel="Delete Permanently"
        isBusy={isBusy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          await onDeleteTask(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
