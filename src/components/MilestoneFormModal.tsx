import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Flag, Loader2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CreateDreamMilestoneInput, DreamMilestone } from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { useModalA11y } from '../lib/useModalA11y';

export type MilestoneModalState =
  | { mode: 'create'; dreamId: string; dreamTitle: string }
  | { mode: 'edit'; milestone: DreamMilestone; dreamTitle: string }
  | null;

interface MilestoneFormModalProps {
  modal: MilestoneModalState;
  isBusy: boolean;
  onClose: () => void;
  onCreateMilestone: (dreamId: string, input: CreateDreamMilestoneInput) => Promise<void>;
  onUpdateMilestone: (
    id: string,
    patch: Partial<CreateDreamMilestoneInput> & { completed?: boolean }
  ) => Promise<void>;
}

export function MilestoneFormModal({
  modal,
  isBusy,
  onClose,
  onCreateMilestone,
  onUpdateMilestone,
}: MilestoneFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  useEffect(() => {
    setError(null);
    if (!modal) return;
    if (modal.mode === 'edit') {
      setTitle(modal.milestone.title);
      setDescription(modal.milestone.description);
      setTargetDate(modal.milestone.targetDate ?? '');
    } else {
      setTitle('');
      setDescription('');
      setTargetDate('');
    }
  }, [modal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setError(null);
    if (!title.trim()) {
      setError('Milestone title is required.');
      return;
    }

    const payload: CreateDreamMilestoneInput = {
      title: title.trim(),
      description: description.trim(),
      targetDate: targetDate || null,
    };

    try {
      if (modal.mode === 'edit') {
        await onUpdateMilestone(modal.milestone.id, payload);
      } else {
        await onCreateMilestone(modal.dreamId, payload);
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
            aria-labelledby="milestone-modal-title"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass w-full max-w-md rounded-2xl p-5 focus:outline-none sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-df-accent/14 text-df-accent">
                  <Flag className="h-4 w-4" />
                </div>
                <div>
                  <h3 id="milestone-modal-title" className="font-display text-base font-bold text-df-ink">
                    {modal.mode === 'edit' ? 'Edit Milestone' : 'Add Detailed Milestone'}
                  </h3>
                  <p className="truncate text-xs text-df-muted">{modal.dreamTitle}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close milestone modal"
                onClick={onClose}
                className="rounded-lg p-1 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="df-danger-box mb-3 rounded-xl px-3 py-2 text-xs">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="ms-title" className="mb-1 block text-xs font-medium text-df-muted">
                  Milestone Title
                </label>
                <input
                  id="ms-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Launch private beta with 10 users"
                  className="df-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ms-target-date" className="mb-1 block text-xs font-medium text-df-muted">
                  Target Date (optional)
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-df-muted" />
                  <input
                    id="ms-target-date"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="df-input w-full rounded-xl py-2 pr-3 pl-9 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ms-desc" className="mb-1 block text-xs font-medium text-df-muted">
                  Description (optional)
                </label>
                <textarea
                  id="ms-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What concrete deliverable or action marks this step complete?"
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
                  disabled={isBusy}
                  className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-55"
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{modal.mode === 'edit' ? 'Save Milestone' : 'Add Milestone'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
