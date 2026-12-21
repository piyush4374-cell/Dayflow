import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Plus, Scissors, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration } from '../../shared/time';
import type {
  CreateStudyTaskInput,
  Difficulty,
  PreferredTime,
  Priority,
  StudyTask,
} from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { STUDY_CATEGORIES } from '../lib/theme';
import { useModalA11y } from '../lib/useModalA11y';

export type TaskModalState =
  | { mode: 'create' }
  | { mode: 'edit'; task: StudyTask }
  | null;

interface TaskFormModalProps {
  modal: TaskModalState;
  defaultDeadline: string;
  isBusy: boolean;
  onClose: () => void;
  onSubmitCreate: (input: CreateStudyTaskInput) => Promise<void>;
  onSubmitEdit: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
}

const DURATION_PRESETS = [30, 45, 60, 90, 120];
const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];
const PREFERRED_TIMES: PreferredTime[] = ['Morning', 'Afternoon', 'Evening', 'Any time'];
const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];

export function TaskFormModal({
  modal,
  defaultDeadline,
  isBusy,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Algorithms');
  const [customCategory, setCustomCategory] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [priority, setPriority] = useState<Priority>('High');
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [preferredTime, setPreferredTime] = useState<PreferredTime>('Morning');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [allowSplit, setAllowSplit] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  useEffect(() => {
    setError(null);
    if (!modal) return;
    if (modal.mode === 'edit') {
      const t = modal.task;
      setTitle(t.title);
      setDescription(t.description);
      if (STUDY_CATEGORIES.includes(t.category)) {
        setCategory(t.category);
        setCustomCategory('');
      } else {
        setCategory('__custom__');
        setCustomCategory(t.category);
      }
      setEstimatedMinutes(t.estimatedMinutes);
      setPriority(t.priority);
      setDeadline(t.deadline ?? '');
      setPreferredTime(t.preferredTime);
      setDifficulty(t.difficulty);
      setAllowSplit(t.allowSplit);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Algorithms');
      setCustomCategory('');
      setEstimatedMinutes(60);
      setPriority('High');
      setDeadline(defaultDeadline);
      setPreferredTime('Any time');
      setDifficulty('Medium');
      setAllowSplit(true);
    }
  }, [modal, defaultDeadline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!modal) return;
    const resolvedCategory =
      category === '__custom__' ? customCategory.trim() || 'General' : category;
    const payload: CreateStudyTaskInput = {
      title: title.trim(),
      description: description.trim(),
      category: resolvedCategory,
      estimatedMinutes: Number(estimatedMinutes),
      priority,
      deadline: deadline ? deadline : null,
      preferredTime,
      difficulty,
      allowSplit,
    };

    try {
      if (modal.mode === 'edit') {
        await onSubmitEdit(modal.task.id, payload);
      } else {
        await onSubmitCreate(payload);
      }
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          variants={MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="df-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass w-full max-w-lg rounded-2xl p-5 focus:outline-none"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 id="task-modal-title" className="font-display text-base font-semibold text-df-ink">
                  {modal.mode === 'edit' ? 'Edit Task' : 'Add New Task'}
                </h3>
                <p className="text-xs text-df-muted">
                  Saved directly to the shared DAYFLOW task database used by Overview &amp; Smart
                  Planner
                </p>
              </div>
              <button
                type="button"
                aria-label="Close task modal"
                onClick={onClose}
                className="rounded-lg p-1 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-xl border df-danger-box px-3 py-2 text-xs text-[var(--df-danger-text)]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="myday-task-title"
                  className="mb-1 block text-xs font-medium text-df-muted"
                >
                  Task Name
                </label>
                <input
                  id="myday-task-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Operating Systems Chapter 4 Summary"
                  className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-2 text-sm text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-category"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Subject / Category
                  </label>
                  <select
                    id="myday-task-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  >
                    {STUDY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__custom__">Custom category...</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="myday-task-duration"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Duration (min)
                  </label>
                  <input
                    id="myday-task-duration"
                    type="number"
                    min={10}
                    max={720}
                    step={5}
                    required
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink tabular-nums focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  />
                </div>
              </div>

              {category === '__custom__' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category name"
                  className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                />
              )}

              <div className="flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setEstimatedMinutes(mins)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                      estimatedMinutes === mins
                        ? 'border-df-accent/40 bg-df-accent/12 text-df-accent-text'
                        : 'border-df-line bg-df-inset text-df-muted hover:border-df-line-soft'
                    }`}
                  >
                    {formatDuration(mins)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-priority"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Priority
                  </label>
                  <select
                    id="myday-task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="myday-task-deadline"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Deadline
                  </label>
                  <input
                    id="myday-task-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-preferred"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Preferred Time
                  </label>
                  <select
                    id="myday-task-preferred"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value as PreferredTime)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  >
                    {PREFERRED_TIMES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="myday-task-difficulty"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Difficulty
                  </label>
                  <select
                    id="myday-task-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="myday-task-notes"
                  className="mb-1 block text-xs font-medium text-df-muted"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="myday-task-notes"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key objectives or study materials..."
                  className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-1.5 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-df-line bg-df-inset px-3 py-2">
                <span className="flex items-center gap-2 text-xs font-medium text-df-soft">
                  <Scissors className="h-3.5 w-3.5 text-df-accent" />
                  <span>Allow splitting long tasks</span>
                </span>
                <input
                  type="checkbox"
                  checked={allowSplit}
                  onChange={(e) => setAllowSplit(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--df-accent)]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-df-line px-3.5 py-2 text-xs font-medium text-df-muted hover:bg-df-inset"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-55"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{modal.mode === 'edit' ? 'Save Task' : 'Create Task'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
