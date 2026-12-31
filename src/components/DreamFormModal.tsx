import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DREAM_CATEGORIES, DREAM_COVER_PRESETS } from '../../shared/covers';
import type { CreateDreamInput, Dream } from '../../shared/types';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { useModalA11y } from '../lib/useModalA11y';

export type DreamModalState =
  | { mode: 'create' }
  | { mode: 'edit'; dream: Dream }
  | null;

interface DreamFormModalProps {
  modal: DreamModalState;
  isBusy: boolean;
  onClose: () => void;
  onCreateDream: (input: CreateDreamInput) => Promise<void>;
  onUpdateDream: (id: string, patch: Partial<CreateDreamInput>) => Promise<void>;
}

export function DreamFormModal({
  modal,
  isBusy,
  onClose,
  onCreateDream,
  onUpdateDream,
}: DreamFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [motivation, setMotivation] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [category, setCategory] = useState<string>(DREAM_CATEGORIES[0]);
  const [coverPreset, setCoverPreset] = useState<string>(DREAM_COVER_PRESETS[0].id);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [progressPercentage, setProgressPercentage] = useState(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useModalA11y(Boolean(modal), onClose);

  const hasMilestones = modal?.mode === 'edit' && modal.dream.milestones.length > 0;

  useEffect(() => {
    setError(null);
    if (!modal) return;
    if (modal.mode === 'edit') {
      const d = modal.dream;
      setTitle(d.title);
      setDescription(d.description);
      setMotivation(d.motivation ?? '');
      setTargetDate(d.targetDate ?? '');
      setCategory(d.category);
      setCoverPreset(d.coverPreset);
      setCoverImageUrl(d.coverImageUrl ?? '');
      setProgressPercentage(d.progressPercentage);
      setNotes(d.notes);
    } else {
      setTitle('');
      setDescription('');
      setMotivation('');
      setTargetDate('');
      setCategory(DREAM_CATEGORIES[0]);
      setCoverPreset(DREAM_COVER_PRESETS[0].id);
      setCoverImageUrl('');
      setProgressPercentage(0);
      setNotes('');
    }
  }, [modal]);

  const handleImageFile = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Please choose a PNG, JPEG, WebP, or GIF image.');
      return;
    }
    if (file.size > 1_500_000) {
      setError('Image must be under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImageUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setError(null);
    if (!title.trim()) {
      setError('Please enter a dream title.');
      return;
    }

    const payload: CreateDreamInput = {
      title: title.trim(),
      description: description.trim(),
      motivation: motivation.trim(),
      targetDate: targetDate || null,
      category,
      coverPreset,
      coverImageUrl: coverImageUrl.trim() || null,
      progressPercentage: hasMilestones ? undefined : progressPercentage,
      notes: notes.trim(),
    };

    try {
      if (modal.mode === 'edit') {
        await onUpdateDream(modal.dream.id, payload);
      } else {
        await onCreateDream(payload);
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
            aria-labelledby="dream-modal-title"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-5 focus:outline-none sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-df-accent/14 text-df-accent">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 id="dream-modal-title" className="font-display text-base font-bold text-df-ink">
                    {modal.mode === 'edit' ? 'Edit Dream' : 'Create a New Dream'}
                  </h3>
                  <p className="text-xs text-df-muted">
                    Capture your vision, target date, cover atmosphere, and personal notes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close dream modal"
                onClick={onClose}
                className="rounded-lg p-1 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="df-danger-box mb-3 rounded-xl px-3 py-2 text-xs">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="dream-title" className="mb-1 block text-xs font-medium text-df-muted">
                  Dream Title
                </label>
                <input
                  id="dream-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Launch my first independent product or Run a half marathon"
                  className="df-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="dream-desc" className="mb-1 block text-xs font-medium text-df-muted">
                  Description / Vision Statement
                </label>
                <textarea
                  id="dream-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what achieving this dream looks like…"
                  className="df-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label htmlFor="dream-motivation" className="mb-1 block text-xs font-medium text-df-muted">
                  Personal Motivation / Reason
                </label>
                <textarea
                  id="dream-motivation"
                  rows={2}
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  placeholder="Why does this dream matter deeply to you? What keeps you committed?"
                  className="df-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="dream-category" className="mb-1 block text-xs font-medium text-df-muted">
                    Category
                  </label>
                  <select
                    id="dream-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs font-medium"
                  >
                    {DREAM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dream-target" className="mb-1 block text-xs font-medium text-df-muted">
                    Target Date (optional)
                  </label>
                  <input
                    id="dream-target"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="df-input w-full rounded-xl px-2.5 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              {/* Cover Atmosphere Presets */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-df-muted">
                  Cover Atmosphere
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {DREAM_COVER_PRESETS.map((preset) => {
                    const active = coverPreset === preset.id && !coverImageUrl;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.label}
                        onClick={() => {
                          setCoverPreset(preset.id);
                          setCoverImageUrl('');
                        }}
                        className={`h-10 rounded-xl border transition ${
                          active ? 'df-selected-glow scale-[1.04]' : 'border-df-line opacity-80 hover:opacity-100'
                        }`}
                        style={{ background: preset.gradient }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Optional Personal Image URL or Upload */}
              <div className="space-y-2">
                <label htmlFor="dream-cover-url" className="block text-xs font-medium text-df-muted">
                  Personal Cover Image (optional URL or upload)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="dream-cover-url"
                    type="url"
                    value={coverImageUrl.startsWith('data:') ? '' : coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://… or upload an image"
                    className="df-input min-w-0 flex-1 rounded-xl px-3 py-2 text-xs"
                  />
                  <label className="df-btn-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium">
                    <ImagePlus className="h-3.5 w-3.5 text-df-accent" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => handleImageFile(e.target.files?.[0])}
                    />
                  </label>
                  {coverImageUrl && (
                    <button
                      type="button"
                      onClick={() => setCoverImageUrl('')}
                      aria-label="Remove custom cover image"
                      className="rounded-xl border border-df-line bg-df-inset p-2 text-df-muted hover:text-[var(--df-danger-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Manual progress slider (auto-managed when milestones exist) */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="dream-progress" className="font-medium text-df-muted">
                    {modal.mode === 'create' ? 'Starting Progress' : 'Progress Percentage'}
                  </label>
                  <span className="font-mono font-semibold text-df-accent-text tabular-nums">
                    {progressPercentage}%
                  </span>
                </div>
                {hasMilestones ? (
                  <p className="df-surface-inset rounded-xl px-3 py-2 text-[11px] text-df-muted">
                    Automatically calculated from your completed milestones.
                  </p>
                ) : (
                  <input
                    id="dream-progress"
                    type="range"
                    min={0}
                    max={100}
                    value={progressPercentage}
                    onChange={(e) => setProgressPercentage(Number(e.target.value))}
                    className="w-full accent-[var(--df-accent)]"
                  />
                )}
              </div>

              <div>
                <label htmlFor="dream-notes" className="mb-1 block text-xs font-medium text-df-muted">
                  Personal Notes / Reflections (optional)
                </label>
                <textarea
                  id="dream-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Affirmations, ideas, inspirations, or next steps…"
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
                  <span>{modal.mode === 'edit' ? 'Save Dream' : 'Create Dream'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
