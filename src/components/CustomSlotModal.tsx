import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Loader2, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration, timeToMinutes } from '../../shared/time';
import type { CreateCustomSlotInput, CustomSlot } from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { STUDY_CATEGORIES, getCategoryStyle } from '../lib/theme';
import { useModalA11y } from '../lib/useModalA11y';

export type SlotModalState =
  | { mode: 'create'; defaultDate: string }
  | { mode: 'edit'; slot: CustomSlot }
  | null;

interface CustomSlotModalProps {
  modal: SlotModalState;
  isBusy: boolean;
  onClose: () => void;
  onCreateSlot: (input: CreateCustomSlotInput) => Promise<void>;
  onUpdateSlot: (id: string, patch: Partial<CreateCustomSlotInput>) => Promise<void>;
}

export function CustomSlotModal({
  modal,
  isBusy,
  onClose,
  onCreateSlot,
  onUpdateSlot,
}: CustomSlotModalProps) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:15');
  const [category, setCategory] = useState('General');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  useEffect(() => {
    setError(null);
    if (!modal) return;
    if (modal.mode === 'edit') {
      setName(modal.slot.name);
      setDate(modal.slot.date);
      setStartTime(modal.slot.startTime);
      setEndTime(modal.slot.endTime);
      setCategory(modal.slot.category);
      setNotes(modal.slot.notes);
    } else {
      setName('');
      setDate(modal.defaultDate);
      setStartTime('07:00');
      setEndTime('08:15');
      setCategory('General');
      setNotes('');
    }
  }, [modal]);

  let computedDuration = 0;
  let durationValid = false;
  try {
    computedDuration = timeToMinutes(endTime) - timeToMinutes(startTime);
    durationValid = computedDuration > 0;
  } catch {
    durationValid = false;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setError(null);
    if (!name.trim()) {
      setError('Please enter a custom slot name.');
      return;
    }
    if (!durationValid) {
      setError('End time must be after start time.');
      return;
    }
    try {
      const payload: CreateCustomSlotInput = {
        name: name.trim(),
        date,
        startTime,
        endTime,
        category: category.trim() || 'General',
        notes: notes.trim(),
      };
      if (modal.mode === 'edit') {
        await onUpdateSlot(modal.slot.id, payload);
      } else {
        await onCreateSlot(payload);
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
            if (e.target === e.currentTarget && !isBusy) onClose();
          }}
          className="df-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="slot-modal-title"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass w-full max-w-md rounded-2xl p-5 focus:outline-none"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-df-accent/14 text-df-accent">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <h3 id="slot-modal-title" className="font-display text-base font-bold text-df-ink">
                    {modal.mode === 'edit' ? 'Edit Time Slot' : 'Create Custom Time Slot'}
                  </h3>
                  <p className="text-xs text-df-muted">
                    Choose any start &amp; end time — no rigid hourly grid.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close slot modal"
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

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="slot-name" className="mb-1 block text-xs font-medium text-df-muted">
                  Slot Name
                </label>
                <input
                  id="slot-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Morning Deep Focus, Gym, Study Block"
                  className="df-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="slot-date" className="mb-1 block text-xs font-medium text-df-muted">
                    Date
                  </label>
                  <input
                    id="slot-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="slot-category" className="mb-1 block text-xs font-medium text-df-muted">
                    Slot Colour / Category
                  </label>
                  <select
                    id="slot-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
                  >
                    {STUDY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Slot colour presets">
                {STUDY_CATEGORIES.map((cat) => {
                  const style = getCategoryStyle(cat);
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition ${
                        active
                          ? 'border-df-accent/45 bg-df-elevated text-df-ink'
                          : 'border-df-line bg-df-inset text-df-muted hover:border-df-accent/30 hover:text-df-ink'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${style.accentBar}`} />
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="slot-start" className="mb-1 block text-xs font-medium text-df-muted">
                    Start Time
                  </label>
                  <input
                    id="slot-start"
                    type="time"
                    required
                    step={60}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="slot-end" className="mb-1 block text-xs font-medium text-df-muted">
                    End Time
                  </label>
                  <input
                    id="slot-end"
                    type="time"
                    required
                    step={60}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="df-surface-inset flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                <span className="text-df-muted">Block duration</span>
                <span
                  className={`font-semibold tabular-nums ${
                    durationValid ? 'text-df-accent-text' : 'text-[var(--df-danger-text)]'
                  }`}
                >
                  {durationValid ? formatDuration(computedDuration) : 'End must be after start'}
                </span>
              </div>

              <div>
                <label htmlFor="slot-notes" className="mb-1 block text-xs font-medium text-df-muted">
                  Description (optional)
                </label>
                <textarea
                  id="slot-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional description, focus goal, or reminder for this time slot…"
                  className="df-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="df-btn-ghost rounded-xl px-3.5 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy || !durationValid}
                  className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-55"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{modal.mode === 'edit' ? 'Save Slot' : 'Create Slot'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
