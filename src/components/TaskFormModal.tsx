import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Scissors, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration } from '../../shared/time';
import type {
  CreateStudyTaskInput,
  Difficulty,
  PreferredTime,
  Priority,
  StudyTask,
} from '../../shared/types';
import { STUDY_CATEGORIES } from '../lib/theme';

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
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171A]/30 p-4 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-lg rounded-2xl border border-[#14171A]/[0.09] bg-white p-5 shadow-[0_24px_60px_-16px_rgba(20,23,26,0.28)]"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[#17191C]">
                  {modal.mode === 'edit' ? 'Edit Task' : 'Add New Task'}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Saved directly to the shared DAYFLOW task database used by Overview &amp; Smart
                  Planner
                </p>
              </div>
              <button
                type="button"
                aria-label="Close task modal"
                onClick={onClose}
                className="rounded-lg p-1 text-[#6B7280] transition hover:bg-[#F4F1EA] hover:text-[#17191C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="myday-task-title"
                  className="mb-1 block text-xs font-medium text-[#525866]"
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
                  className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-3 py-2 text-sm text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 items-end gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-category"
                    className="mb-1 block text-xs font-medium text-[#525866]"
                  >
                    Subject / Category
                  </label>
                  <select
                    id="myday-task-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                    className="mb-1 block text-xs font-medium text-[#525866]"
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
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#17191C] tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {category === '__custom__' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category name"
                  className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-3 py-2 text-xs text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-[#EAE6DD] bg-[#FAF8F5] text-[#525866] hover:border-[#D4CFC4]'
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
                    className="mb-1 block text-xs font-medium text-[#525866]"
                  >
                    Priority
                  </label>
                  <select
                    id="myday-task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                    className="mb-1 block text-xs font-medium text-[#525866]"
                  >
                    Deadline
                  </label>
                  <input
                    id="myday-task-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-preferred"
                    className="mb-1 block text-xs font-medium text-[#525866]"
                  >
                    Preferred Time
                  </label>
                  <select
                    id="myday-task-preferred"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value as PreferredTime)}
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                    className="mb-1 block text-xs font-medium text-[#525866]"
                  >
                    Difficulty
                  </label>
                  <select
                    id="myday-task-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                    className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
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
                  className="mb-1 block text-xs font-medium text-[#525866]"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="myday-task-notes"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key objectives or study materials..."
                  className="w-full rounded-xl border border-[#E5E1D8] bg-[#FAF8F5] px-3 py-1.5 text-xs text-[#17191C] focus:border-emerald-500 focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#EAE6DD] bg-[#FAF8F5] px-3 py-2">
                <span className="flex items-center gap-2 text-xs font-medium text-[#374151]">
                  <Scissors className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Allow splitting long tasks</span>
                </span>
                <input
                  type="checkbox"
                  checked={allowSplit}
                  onChange={(e) => setAllowSplit(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#E5E1D8] px-3.5 py-2 text-xs font-medium text-[#525866] hover:bg-[#FAF8F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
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
