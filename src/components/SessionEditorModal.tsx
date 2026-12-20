import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { minutesToTime, timeToMinutes } from '../../shared/time';
import type { ScheduledSession, StudyTask, UnscheduledTaskReason } from '../../shared/types';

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
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-md rounded-2xl border border-[rgba(110,220,160,0.14)] bg-[#102019] p-5 shadow-[0_24px_60px_-16px_rgba(20,23,26,0.28)]"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#39E58C]/12 text-[#39E58C]">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F0F7F2]">
                    {modal.mode === 'edit' ? 'Edit & Move Session' : 'Schedule Unscheduled Task'}
                  </h3>
                  <p className="text-xs text-[#91A69A]">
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
                className="rounded-lg p-1 text-[#91A69A] transition hover:bg-[#0B1712] hover:text-[#F0F7F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-xl border border-rose-400/25 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {modal.mode === 'edit' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#91A69A]">
                    Session Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-sm text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-3 sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-[#91A69A]">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#91A69A]">Start</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#91A69A]">End</label>
                  <input
                    type="time"
                    required
                    disabled={modal.mode === 'add-unscheduled'}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-2.5 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none disabled:opacity-65"
                  />
                </div>
              </div>

              {modal.mode === 'edit' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#91A69A]">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ScheduledSession['status'])}
                      className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs font-medium text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
                    >
                      <option value="planned">Planned</option>
                      <option value="completed">Completed</option>
                      <option value="skipped">Skipped</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#91A69A]">Notes</label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Focus notes or materials..."
                      className="w-full rounded-xl border border-[rgba(110,220,160,0.12)] bg-[#0B1712] px-3 py-2 text-xs text-[#F0F7F2] focus:border-[#39E58C] focus:bg-[#102019] focus:outline-none"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#39E58C]/25 bg-[#39E58C]/12 px-3 py-2 text-xs font-medium text-[#39E58C] transition hover:bg-[#39E58C]/20 disabled:opacity-50"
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
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-400/25 bg-rose-500/12 px-2.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/150/20 disabled:opacity-50"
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
                    className="rounded-xl border border-[rgba(110,220,160,0.12)] px-3.5 py-2 text-xs font-medium text-[#91A69A] hover:bg-[#0B1712]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="rounded-xl bg-[#39E58C] px-4 py-2 text-xs font-semibold text-[#07110E] transition hover:bg-[#55EDA0] disabled:opacity-50"
                  >
                    {modal.mode === 'edit' ? 'Save Changes' : 'Place Session'}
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
