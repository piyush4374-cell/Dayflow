import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatDateShort, formatTimeDisplay, timeToMinutes } from '../../shared/time';
import type {
  CreateStudyTaskInput,
  CustomSlot,
  Priority,
  StudyTask,
} from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { STUDY_CATEGORIES } from '../lib/theme';
import { useModalA11y } from '../lib/useModalA11y';

export type TaskModalState =
  | { mode: 'create'; defaultSlotId?: string | null; defaultScheduledDate?: string | null }
  | { mode: 'edit'; task: StudyTask }
  | null;

interface TaskFormModalProps {
  modal: TaskModalState;
  slots: CustomSlot[];
  defaultDeadline: string;
  isBusy: boolean;
  onClose: () => void;
  onSubmitCreate: (input: CreateStudyTaskInput) => Promise<void>;
  onSubmitEdit: (id: string, patch: Partial<CreateStudyTaskInput>) => Promise<void>;
}

const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Urgent'];

export function TaskFormModal({
  modal,
  slots,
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
  const [priority, setPriority] = useState<Priority>('High');
  const [deadline, setDeadline] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [slotId, setSlotId] = useState<string>('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  useEffect(() => {
    setError(null);
    if (!modal) return;
    const currentSlots = slotsRef.current;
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
      setPriority(t.priority);
      setDeadline(t.deadline ?? '');
      const linkedSlot = t.slotId ? currentSlots.find((s) => s.id === t.slotId) : undefined;
      setScheduledDate(t.scheduledDate ?? linkedSlot?.date ?? '');
      setSlotId(t.slotId ?? '');
      setEstimatedMinutes(t.estimatedMinutes || 30);
    } else {
      setTitle('');
      setDescription('');
      setCategory('General');
      setCustomCategory('');
      setPriority('Medium');
      setDeadline(defaultDeadline);
      const initialSlotId = modal.defaultSlotId ?? '';
      const linkedSlot = initialSlotId
        ? currentSlots.find((s) => s.id === initialSlotId)
        : undefined;
      setSlotId(initialSlotId);
      setScheduledDate(linkedSlot?.date ?? modal.defaultScheduledDate ?? '');
      setEstimatedMinutes(30);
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
      estimatedMinutes: Math.max(5, Math.round(Number(estimatedMinutes) || 30)),
      priority,
      deadline: deadline ? deadline : null,
      scheduledDate: scheduledDate ? scheduledDate : null,
      slotId: slotId ? slotId : null,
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

  // Group slots neatly by date and sort chronologically inside each day
  const slotsByDate = slots.reduce<Record<string, CustomSlot[]>>((acc, slot) => {
    if (!acc[slot.date]) acc[slot.date] = [];
    acc[slot.date].push(slot);
    return acc;
  }, {});
  for (const d of Object.keys(slotsByDate)) {
    slotsByDate[d].sort((a, b) => {
      try {
        const diff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
        return diff !== 0 ? diff : timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
      } catch {
        return a.startTime.localeCompare(b.startTime);
      }
    });
  }
  const sortedDates = Object.keys(slotsByDate).sort((a, b) => {
    if (scheduledDate && a === scheduledDate) return -1;
    if (scheduledDate && b === scheduledDate) return 1;
    return a.localeCompare(b);
  });

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          variants={MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isBusy) onClose();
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
                <h3 id="task-modal-title" className="font-display text-base font-bold text-df-ink">
                  {modal.mode === 'edit' ? 'Edit Task' : 'Add New Task'}
                </h3>
                <p className="text-xs text-df-muted">
                  Assign to any custom time slot or leave unassigned until you&apos;re ready.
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
              <div className="df-danger-box mb-3 rounded-xl px-3 py-2 text-xs">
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
                  placeholder="e.g., Draft architecture notes or Finish problem set"
                  className="df-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[152px_minmax(0,1fr)]">
                <div>
                  <label
                    htmlFor="task-scheduled-date"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Scheduled Day
                  </label>
                  <input
                    id="task-scheduled-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setScheduledDate(nextDate);
                      if (slotId) {
                        const currentSlot = slots.find((s) => s.id === slotId);
                        if (currentSlot && currentSlot.date !== nextDate) {
                          setSlotId('');
                        }
                      }
                    }}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="task-slot-select"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Assigned Time Slot
                  </label>
                  <select
                    id="task-slot-select"
                    value={slotId}
                    onChange={(e) => {
                      const nextSlotId = e.target.value;
                      setSlotId(nextSlotId);
                      if (nextSlotId) {
                        const matched = slots.find((s) => s.id === nextSlotId);
                        if (matched) setScheduledDate(matched.date);
                      }
                    }}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
                  >
                    <option value="">Unassigned (keep in queue)</option>
                    {sortedDates.map((d) => (
                      <optgroup
                        key={d}
                        label={`${formatDateShort(d)}${scheduledDate && d === scheduledDate ? ' · Selected day' : ''}`}
                      >
                        {slotsByDate[d].map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {slot.name} ({formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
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
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
                  >
                    {STUDY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__custom__">Custom category…</option>
                  </select>
                </div>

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
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {category === '__custom__' && (
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter custom category name"
                  className="df-input w-full rounded-xl px-3 py-2 text-xs"
                />
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="myday-task-deadline"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Deadline (optional)
                  </label>
                  <input
                    id="myday-task-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="myday-task-duration"
                    className="mb-1 block text-xs font-medium text-df-muted"
                  >
                    Duration (min, optional)
                  </label>
                  <input
                    id="myday-task-duration"
                    type="number"
                    min={5}
                    max={720}
                    step={5}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="myday-task-notes"
                  className="mb-1 block text-xs font-medium text-df-muted"
                >
                  Description / Notes (optional)
                </label>
                <textarea
                  id="myday-task-notes"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key objectives, links, or checklist details…"
                  className="df-input w-full rounded-xl px-3 py-1.5 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="df-btn-ghost rounded-xl px-3.5 py-2 text-xs font-medium"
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
