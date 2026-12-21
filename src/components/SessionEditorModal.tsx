import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { minutesToTime, timeToMinutes } from '../../shared/time';
import type { ScheduledSession, StudyTask, UnscheduledTaskReason } from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { useModalA11y } from '../lib/useModalA11y';

export type SessionModalState =
  | { mode: 'edit'; session: ScheduledSession }
  | { mode: 'add-unscheduled'; task: StudyTask; unscheduled?: UnscheduledTaskReason }
  | null;

interface SessionEditorModalProps {
  modal: SessionModalState;
  defaultDate: string;
  isBusy: boolean;
  onClose: () => void;
  onSaveEdit: (
    sessionId: string,
    patch: {
      date: string;
      startTime: string;
      endTime: string;
      title: string;
      notes: string;
      status: ScheduledSession['status'];
    }
  ) => Promise<void>;
  onAddUnscheduled: (params: {
    taskId: string;
    date?: string;
    startTime?: string;
  }) => Promise<void>;
  onAutoReschedule: (taskId: string, sessionId?: string) => Promise<void>;
  onDeleteSession?: (session: ScheduledSession) => Promise<void>;
}

export function SessionEditorModal({
  modal,
  defaultDate,
  isBusy,
  onClose,
  onSaveEdit,
  onAddUnscheduled,
  onAutoReschedule,
  onDeleteSession,
}: SessionEditorModalProps) {
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ScheduledSession['status']>('planned');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  useEffect(() => {
    setError(null);
    if (!modal) return;
    if (modal.mode === 'edit') {
      setDate(modal.session.date);
      setStartTime(modal.session.startTime);
      setEndTime(modal.session.endTime);
      setTitle(modal.session.title);
      setNotes(modal.session.notes);
      setStatus(modal.session.status);
    } else {
      const duration = modal.unscheduled?.unscheduledMinutes ?? modal.task.estimatedMinutes;
      const defaultStart = modal.task.fixedStartTime ?? '09:00';
      setDate(modal.task.fixedDate ?? defaultDate);
      setStartTime(defaultStart);
      setEndTime(minutesToTime(Math.min(23 * 60 + 59, timeToMinutes(defaultStart) + duration)));
      setTitle(modal.task.title);
      setNotes(modal.task.description);
      setStatus('planned');
    }
  }, [modal, defaultDate]);

  const handleStartTimeChange = (nextStart: string) => {
    setStartTime(nextStart);
    if (modal?.mode === 'add-unscheduled' && nextStart) {
      const duration = modal.unscheduled?.unscheduledMinutes ?? modal.task.estimatedMinutes;
      try {
        const startMin = timeToMinutes(nextStart);
        setEndTime(minutesToTime(Math.min(24 * 60, startMin + duration)));
      } catch {
        // Ignore partial input
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setError(null);
    try {
      if (modal.mode === 'edit') {
        await onSaveEdit(modal.session.id, {
          date,
          startTime,
          endTime,
          title,
          notes,
          status,
        });
      } else {
        await onAddUnscheduled({
          taskId: modal.task.id,
          date,
          startTime,
        });
      }
      onClose();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAutoPlace = async () => {
    if (!modal) return;
    setError(null);
    try {
      if (modal.mode === 'edit' && modal.session.taskId) {
        await onAutoReschedule(modal.session.taskId, modal.session.id);
      } else if (modal.mode === 'add-unscheduled') {
        await onAutoReschedule(modal.task.id);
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
            aria-labelledby="session-modal-title"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass w-full max-w-md rounded-2xl p-5 focus:outline-none"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-df-accent/12 text-df-accent">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <div>
                  <h3 id="session-modal-title" className="font-display text-base font-semibold text-df-ink">
                    {modal.mode === 'edit' ? 'Edit & Move Session' : 'Schedule Unscheduled Task'}
                  </h3>
                  <p className="text-xs text-df-muted">
                    {modal.mode === 'edit'
                      ? 'Adjust date, time window, notes, or status'
                      : `Place "${modal.task.title}" onto an open slot`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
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

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {modal.mode === 'edit' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-df-muted">
                    Session Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-2 text-sm text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-3 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-df-muted">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-df-muted">Start</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-df-muted">End</label>
                  <input
                    type="time"
                    required
                    disabled={modal.mode === 'add-unscheduled'}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-df-line bg-df-inset px-2.5 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none disabled:opacity-65"
                  />
                </div>
              </div>

              {modal.mode === 'edit' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-df-muted">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ScheduledSession['status'])}
                      className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-2 text-xs font-medium text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                    >
                      <option value="planned">Planned</option>
                      <option value="completed">Completed</option>
                      <option value="skipped">Skipped</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-df-muted">Notes</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Focus notes or materials..."
                      className="w-full rounded-xl border border-df-line bg-df-inset px-3 py-2 text-xs text-df-ink focus:border-df-accent focus:bg-df-elevated focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1.5">
                  {(modal.mode === 'add-unscheduled' || modal.session.taskId) && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleAutoPlace}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-df-accent/25 bg-df-accent/12 px-3 py-2 text-xs font-medium text-df-accent transition hover:bg-df-accent/20 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Auto-Find Open Slot</span>
                    </button>
                  )}
                  {modal.mode === 'edit' && onDeleteSession && (
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label="Delete session"
                      onClick={async () => {
                        await onDeleteSession(modal.session);
                        onClose();
                      }}
                      className="df-danger-box inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--df-danger-text)] transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <div className="ml-auto flex items-center gap-2">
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
                    {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{modal.mode === 'edit' ? 'Save Changes' : 'Place Session'}</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
