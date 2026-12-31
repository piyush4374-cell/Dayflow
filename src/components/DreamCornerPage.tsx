import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Flame,
  History,
  NotebookPen,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getDreamCoverPreset } from '../../shared/covers';
import { diffDaysIso, formatDateShort, getTodayIsoDate } from '../../shared/time';
import type {
  CreateDreamInput,
  CreateDreamMilestoneInput,
  Dream,
  DreamHistoryAction,
} from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { ConfirmDialog } from './ConfirmDialog';
import { DreamFormModal, type DreamModalState } from './DreamFormModal';
import { MilestoneFormModal, type MilestoneModalState } from './MilestoneFormModal';

interface DreamCornerPageProps {
  dreams: Dream[];
  isBusy: boolean;
  onCreateDream: (input: CreateDreamInput) => Promise<void>;
  onUpdateDream: (id: string, patch: Partial<CreateDreamInput>) => Promise<void>;
  onSetDreamAchieved: (id: string, achieved: boolean) => Promise<void>;
  onDeleteDream: (id: string) => Promise<void>;
  onCreateMilestone: (dreamId: string, input: string | CreateDreamMilestoneInput) => Promise<void>;
  onUpdateMilestone: (
    milestoneId: string,
    patch: Partial<CreateDreamMilestoneInput> & { completed?: boolean }
  ) => Promise<void>;
  onToggleMilestone: (milestoneId: string, completed: boolean) => Promise<void>;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
}

function getCountdownLabel(targetDate: string | null, achieved: boolean): string | null {
  if (achieved) return 'Achieved';
  if (!targetDate) return null;
  const days = diffDaysIso(targetDate, getTodayIsoDate());
  if (days < 0) return `${Math.abs(days)}d past target`;
  if (days === 0) return 'Target is today';
  return `${days}d remaining`;
}

function formatTimestampShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getHistoryBadge(action: DreamHistoryAction): { label: string; className: string } {
  switch (action) {
    case 'dream_achieved':
      return { label: 'Achieved', className: 'df-status-completed' };
    case 'milestone_completed':
      return { label: 'Milestone Done', className: 'df-status-completed' };
    case 'milestone_reopened':
    case 'dream_reopened':
      return { label: 'Reopened', className: 'df-status-skipped' };
    default:
      return { label: 'Created', className: 'df-status-planned' };
  }
}

export function DreamCornerPage({
  dreams,
  isBusy,
  onCreateDream,
  onUpdateDream,
  onSetDreamAchieved,
  onDeleteDream,
  onCreateMilestone,
  onUpdateMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}: DreamCornerPageProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'achieved'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedDreamId, setSelectedDreamId] = useState<string | null>(null);
  const [dreamModal, setDreamModal] = useState<DreamModalState>(null);
  const [milestoneModal, setMilestoneModal] = useState<MilestoneModalState>(null);
  const [pendingDeleteDream, setPendingDeleteDream] = useState<Dream | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});

  // Details view composer & personal notes drafts
  const [detailMsTitle, setDetailMsTitle] = useState('');
  const [detailMsDate, setDetailMsDate] = useState('');
  const [detailMsDesc, setDetailMsDesc] = useState('');
  const [notesDraft, setNotesDraft] = useState('');

  const selectedDream = useMemo(
    () => (selectedDreamId ? dreams.find((d) => d.id === selectedDreamId) ?? null : null),
    [dreams, selectedDreamId]
  );

  useEffect(() => {
    if (selectedDreamId && !selectedDream) {
      setSelectedDreamId(null);
    }
  }, [selectedDreamId, selectedDream]);

  useEffect(() => {
    setNotesDraft(selectedDream?.notes ?? '');
    setDetailMsTitle('');
    setDetailMsDate('');
    setDetailMsDesc('');
  }, [selectedDream?.id, selectedDream?.notes]);

  const totalDreams = dreams.length;
  const activeCount = dreams.filter((d) => d.status === 'active').length;
  const achievedCount = dreams.filter((d) => d.status === 'achieved').length;
  const overallProgress =
    totalDreams > 0
      ? Math.round(dreams.reduce((sum, d) => sum + d.progressPercentage, 0) / totalDreams)
      : 0;
  const milestonesDone = dreams.reduce(
    (sum, d) => sum + d.milestones.filter((m) => m.completed).length,
    0
  );
  const milestonesTotal = dreams.reduce((sum, d) => sum + d.milestones.length, 0);

  const availableCategories = useMemo(
    () => ['All', ...Array.from(new Set(dreams.map((d) => d.category)))],
    [dreams]
  );

  const recentlyUpdatedDreams = useMemo(
    () =>
      [...dreams]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
    [dreams]
  );

  const filteredDreams = useMemo(() => {
    return dreams.filter((d) => {
      const statusOk = filter === 'all' ? true : d.status === filter;
      const catOk = categoryFilter === 'All' ? true : d.category === categoryFilter;
      return statusOk && catOk;
    });
  }, [dreams, filter, categoryFilter]);

  const activeVisibleDreams = useMemo(
    () => filteredDreams.filter((d) => d.status === 'active'),
    [filteredDreams]
  );

  const achievedVisibleDreams = useMemo(
    () => filteredDreams.filter((d) => d.status === 'achieved'),
    [filteredDreams]
  );

  const handleAddMilestoneSubmit = async (dreamId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (milestoneDrafts[dreamId] ?? '').trim();
    if (!title) return;
    await onCreateMilestone(dreamId, title);
    setMilestoneDrafts((prev) => ({ ...prev, [dreamId]: '' }));
  };

  const handleAddDetailedMilestoneSubmit = async (dreamId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = detailMsTitle.trim();
    if (!title) return;
    await onCreateMilestone(dreamId, {
      title,
      description: detailMsDesc.trim(),
      targetDate: detailMsDate || null,
    });
    setDetailMsTitle('');
    setDetailMsDate('');
    setDetailMsDesc('');
  };

  const renderDreamCard = (dream: Dream, idx: number) => {
    const preset = getDreamCoverPreset(dream.coverPreset);
    const isAchieved = dream.status === 'achieved';
    const countdown = getCountdownLabel(dream.targetDate, isAchieved);
    const doneMilestones = dream.milestones.filter((m) => m.completed).length;
    const allMilestonesDone =
      dream.milestones.length > 0 && doneMilestones === dream.milestones.length;

    const coverStyle = dream.coverImageUrl
      ? {
          backgroundImage: `linear-gradient(180deg, rgba(6,16,13,0.2) 0%, rgba(6,16,13,0.84) 100%), url("${dream.coverImageUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : {
          background: `linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(6,16,13,0.72) 100%), ${preset.gradient}`,
        };

    return (
      <motion.article
        key={dream.id}
        layout
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.24, delay: Math.min(idx, 5) * 0.04, ease: DF_EASE }}
        data-testid={`dream-card-${dream.id}`}
        className={`df-card-lift flex flex-col overflow-hidden rounded-[22px] ${
          isAchieved || allMilestonesDone ? 'df-card-featured df-selected-glow' : 'df-card'
        }`}
      >
        {/* Visual Cover Banner */}
        <div
          className="relative flex min-h-[168px] cursor-pointer flex-col justify-between p-5"
          style={coverStyle}
          onClick={() => setSelectedDreamId(dream.id)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-md">
                {dream.category}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md ${
                  isAchieved
                    ? 'df-pill-active shadow-sm'
                    : 'bg-white/12 text-white/95'
                }`}
              >
                {isAchieved ? <Award className="h-3 w-3" /> : <Sparkles className="h-3 w-3 text-df-accent" />}
                <span>{isAchieved ? 'Achieved' : 'Active'}</span>
              </span>
            </div>

            {!isAchieved && countdown && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] font-medium text-white/95 backdrop-blur-md tabular-nums">
                <Calendar className="h-3 w-3" />
                {countdown}
              </span>
            )}
          </div>

          <div className="mt-8 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-xl leading-tight font-bold text-white drop-shadow-xs sm:text-2xl">
                {dream.title}
              </h3>
              {dream.targetDate && (
                <p className="mt-1 font-mono text-[10.5px] text-white/85 tabular-nums">
                  Target: {formatDateShort(dream.targetDate)}
                </p>
              )}
            </div>
            <div className="shrink-0 rounded-xl bg-black/45 px-2.5 py-1.5 text-center backdrop-blur-md">
              <span className="font-display text-base font-bold text-white tabular-nums">
                {dream.progressPercentage}%
              </span>
            </div>
          </div>
        </div>

        {/* Card Body */}
        <div className="flex flex-1 flex-col gap-3.5 p-5">
          {dream.description && (
            <p className="line-clamp-2 text-[13px] leading-relaxed text-df-soft">
              {dream.description}
            </p>
          )}

          {dream.motivation && (
            <div className="flex items-start gap-2 rounded-xl border border-df-accent/20 bg-df-accent/[0.05] px-3 py-2 text-[11.5px] text-df-muted">
              <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-df-accent" />
              <p className="line-clamp-2">
                <span className="font-semibold text-df-ink">Why:</span> {dream.motivation}
              </p>
            </div>
          )}

          {/* Celebration Prompt when all milestones complete */}
          {!isAchieved && allMilestonesDone && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-df-accent/40 bg-df-accent/12 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-df-accent-text">
                <Trophy className="h-4 w-4 text-df-accent" />
                <span>All milestones complete! Ready to celebrate.</span>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onSetDreamAchieved(dream.id, true)}
                className="df-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Celebrate &amp; Achieve
              </button>
            </div>
          )}

          {/* Progress Bar */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-df-muted">
                {dream.milestones.length > 0
                  ? `${doneMilestones} of ${dream.milestones.length} milestones completed`
                  : 'Journey progress'}
              </span>
              <span className="font-mono font-semibold text-df-accent-text tabular-nums">
                {dream.progressPercentage}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-df-inset">
              <div
                className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                style={{
                  width: `${dream.progressPercentage}%`,
                  boxShadow:
                    dream.progressPercentage > 0
                      ? '0 0 12px rgba(var(--df-accent-rgb), var(--df-glow-ring-alpha))'
                      : 'none',
                }}
              />
            </div>
          </div>

          {/* Interactive Milestones */}
          <div className="df-surface-inset space-y-2.5 rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-df-muted">
                Milestones ({doneMilestones}/{dream.milestones.length})
              </p>
              <button
                type="button"
                onClick={() =>
                  setMilestoneModal({
                    mode: 'create',
                    dreamId: dream.id,
                    dreamTitle: dream.title,
                  })
                }
                className="text-[10.5px] font-semibold text-df-accent-text transition hover:text-df-accent"
              >
                + Detailed milestone
              </button>
            </div>

            {dream.milestones.length === 0 ? (
              <p className="text-[11px] text-df-muted/85">
                Break this dream into milestones below — completing them automatically updates
                your progress bar.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {dream.milestones.map((ms) => (
                  <li
                    key={ms.id}
                    className="group flex items-start justify-between gap-2 rounded-lg px-1.5 py-1.5 text-xs transition hover:bg-df-elevated/60"
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onToggleMilestone(ms.id, !ms.completed)}
                      className="flex min-w-0 flex-1 items-start gap-2 text-left"
                    >
                      {ms.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-df-accent" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-df-muted" />
                      )}
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block truncate ${
                            ms.completed
                              ? 'text-df-muted line-through decoration-df-accent/55'
                              : 'text-df-ink'
                          }`}
                        >
                          {ms.title}
                        </span>
                        {(ms.targetDate || ms.description) && (
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-df-muted">
                            {ms.targetDate && (
                              <span className="font-mono tabular-nums">
                                Target: {ms.targetDate}
                              </span>
                            )}
                            {ms.description && (
                              <span className="truncate">{ms.description}</span>
                            )}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Edit milestone ${ms.title}`}
                        onClick={() =>
                          setMilestoneModal({
                            mode: 'edit',
                            milestone: ms,
                            dreamTitle: dream.title,
                          })
                        }
                        className="rounded-md p-1 text-df-muted opacity-60 transition hover:text-df-ink group-hover:opacity-100"
                      >
                        <Edit3 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete milestone ${ms.title}`}
                        onClick={() => void onDeleteMilestone(ms.id)}
                        className="rounded-md p-1 text-df-muted opacity-60 transition hover:text-[var(--df-danger-text)] group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={(e) => void handleAddMilestoneSubmit(dream.id, e)}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={milestoneDrafts[dream.id] ?? ''}
                onChange={(e) =>
                  setMilestoneDrafts((prev) => ({
                    ...prev,
                    [dream.id]: e.target.value,
                  }))
                }
                placeholder="Quick add a milestone step…"
                aria-label={`New milestone for ${dream.title}`}
                className="df-input min-w-0 flex-1 rounded-xl px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={isBusy || !(milestoneDrafts[dream.id] ?? '').trim()}
                className="df-btn-ghost inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <Plus className="h-3 w-3 text-df-accent" />
                <span>Add</span>
              </button>
            </form>
          </div>

          {dream.notes && (
            <p className="line-clamp-2 rounded-xl border border-df-line bg-df-elevated/45 px-3 py-2 text-[11.5px] italic text-df-muted">
              &ldquo;{dream.notes}&rdquo;
            </p>
          )}

          {/* Action Bar */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-df-line pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-label={`Open details for ${dream.title}`}
                onClick={() => setSelectedDreamId(dream.id)}
                className="df-btn-ghost inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-df-ink"
              >
                <span>Open Details</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-df-accent" />
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onSetDreamAchieved(dream.id, !isAchieved)}
                className={
                  isAchieved
                    ? 'df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold'
                    : 'df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold'
                }
              >
                {isAchieved ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 text-df-accent" />
                    <span>Reopen</span>
                  </>
                ) : (
                  <>
                    <Award className="h-3.5 w-3.5" />
                    <span>Mark Achieved</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Edit dream ${dream.title}`}
                onClick={() => setDreamModal({ mode: 'edit', dream })}
                className="df-btn-ghost inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                aria-label={`Delete dream ${dream.title}`}
                onClick={() => setPendingDeleteDream(dream)}
                className="rounded-xl border border-df-line bg-df-inset p-2 text-df-muted transition hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.article>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      {selectedDream ? (
        /* ================================================================= */
        /* DREAM DETAILS VIEW                                                */
        /* ================================================================= */
        (() => {
          const preset = getDreamCoverPreset(selectedDream.coverPreset);
          const isAchieved = selectedDream.status === 'achieved';
          const countdown = getCountdownLabel(selectedDream.targetDate, isAchieved);
          const doneMs = selectedDream.milestones.filter((m) => m.completed).length;
          const totalMs = selectedDream.milestones.length;
          const allMsDone = totalMs > 0 && doneMs === totalMs;

          const coverStyle = selectedDream.coverImageUrl
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(6,16,13,0.22) 0%, rgba(6,16,13,0.88) 100%), url("${selectedDream.coverImageUrl}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : {
                background: `linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(6,16,13,0.74) 100%), ${preset.gradient}`,
              };

          const ringRadius = 38;
          const ringCirc = 2 * Math.PI * ringRadius;
          const ringOffset = ringCirc - (selectedDream.progressPercentage / 100) * ringCirc;
          const notesModified = notesDraft.trim() !== selectedDream.notes.trim();

          return (
            <motion.div
              key={selectedDream.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: DF_EASE }}
              className="space-y-6"
              data-testid="dream-details-view"
            >
              {/* Top Breadcrumb Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedDreamId(null)}
                  className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-df-accent" />
                  <span>Back to Dream Corner</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSetDreamAchieved(selectedDream.id, !isAchieved)}
                    className={
                      isAchieved
                        ? 'df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold'
                        : 'df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold'
                    }
                  >
                    {isAchieved ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 text-df-accent" />
                        <span>Reopen Dream</span>
                      </>
                    ) : (
                      <>
                        <Award className="h-3.5 w-3.5" />
                        <span>Mark Achieved</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDreamModal({ mode: 'edit', dream: selectedDream })}
                    className="df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Dream</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete dream ${selectedDream.title}`}
                    onClick={() => setPendingDeleteDream(selectedDream)}
                    className="rounded-xl border border-df-line bg-df-inset px-3 py-2 text-xs text-df-muted transition hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Cover Hero */}
              <section
                className="relative overflow-hidden rounded-[26px] border border-df-border-soft p-6 sm:p-8"
                style={coverStyle}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                      {selectedDream.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                        isAchieved ? 'df-pill-active' : 'bg-white/15 text-white'
                      }`}
                    >
                      {isAchieved ? (
                        <>
                          <Trophy className="h-3.5 w-3.5" />
                          <span>Achieved</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-df-accent" />
                          <span>Active Vision</span>
                        </>
                      )}
                    </span>
                  </div>

                  {countdown && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 font-mono text-xs text-white/95 backdrop-blur-md tabular-nums">
                      <Calendar className="h-3.5 w-3.5" />
                      {countdown}
                    </span>
                  )}
                </div>

                <div className="mt-10">
                  <h1 className="font-display text-3xl leading-tight font-bold text-white sm:text-[38px]">
                    {selectedDream.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-white/80 tabular-nums">
                    {selectedDream.targetDate && (
                      <span>Target date: {formatDateShort(selectedDream.targetDate)}</span>
                    )}
                    {isAchieved && selectedDream.achievedAt && (
                      <span>Achieved on {formatTimestampShort(selectedDream.achievedAt)}</span>
                    )}
                    <span>Last updated {formatTimestampShort(selectedDream.updatedAt)}</span>
                  </div>
                </div>
              </section>

              {/* Achievement Banner */}
              {isAchieved ? (
                <section className="df-card-featured df-selected-glow flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-df-accent/18 text-df-accent">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-df-ink">
                        Dream Achieved
                      </h2>
                      <p className="text-xs text-df-muted">
                        Completed {doneMs} of {totalMs} milestones and preserved in your Achieved
                        Dreams archive.
                      </p>
                    </div>
                  </div>
                  <span className="df-status-completed rounded-full border px-3 py-1 font-mono text-xs font-semibold">
                    100% Realized
                  </span>
                </section>
              ) : allMsDone ? (
                <section className="df-card-featured df-selected-glow flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-df-accent/18 text-df-accent">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-bold text-df-ink">
                        Every milestone complete!
                      </h2>
                      <p className="text-xs text-df-muted">
                        You&apos;ve completed all planned steps for this dream. Mark it as
                        achieved whenever you&apos;re ready to celebrate.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSetDreamAchieved(selectedDream.id, true)}
                    className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Trophy className="h-4 w-4" />
                    <span>Mark Dream as Achieved</span>
                  </button>
                </section>
              ) : null}

              {/* Details Two-Column Workspace */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(310px,0.95fr)]">
                {/* Left Column: Description, Motivation & Milestone Timeline */}
                <div className="space-y-5">
                  <section className="df-card grid grid-cols-1 gap-4 rounded-2xl p-5 sm:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-df-accent-text">
                        Vision Description
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-df-soft">
                        {selectedDream.description || 'No description added yet.'}
                      </p>
                    </div>
                    <div className="border-t border-df-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-df-accent-text">
                        Personal Motivation
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-df-soft">
                        {selectedDream.motivation ||
                          'Add your personal reason why this matters via Edit Dream.'}
                      </p>
                    </div>
                  </section>

                  {/* Milestone Timeline */}
                  <section className="df-card space-y-4 rounded-2xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-bold text-df-ink">
                          Milestone Timeline ({doneMs}/{totalMs})
                        </h2>
                        <p className="text-xs text-df-muted">
                          Dream progress updates automatically from milestone completions.
                        </p>
                      </div>
                    </div>

                    {selectedDream.milestones.length === 0 ? (
                      <div className="df-surface-inset rounded-xl border-dashed px-4 py-6 text-center text-xs text-df-muted">
                        No milestones yet. Add your first concrete step below to start building
                        momentum.
                      </div>
                    ) : (
                      <ol className="relative space-y-3 pl-6">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-3 bottom-3 left-[9px] w-px bg-gradient-to-b from-df-accent/55 via-df-line to-transparent"
                        />
                        {selectedDream.milestones.map((ms) => (
                          <li
                            key={ms.id}
                            className={`relative rounded-xl border p-3.5 transition ${
                              ms.completed
                                ? 'border-df-accent/35 bg-df-accent/[0.06]'
                                : 'bg-df-elevated/60 border-df-line'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute top-4 -left-[20px] h-2.5 w-2.5 rounded-full border-2 border-df-deep ${
                                ms.completed ? 'bg-df-accent' : 'bg-df-muted/60'
                              }`}
                            />
                            <div className="flex items-start justify-between gap-3">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void onToggleMilestone(ms.id, !ms.completed)}
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                              >
                                {ms.completed ? (
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-df-accent" />
                                ) : (
                                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-df-muted" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`font-display text-sm font-semibold ${
                                      ms.completed
                                        ? 'text-df-soft line-through decoration-df-accent/60'
                                        : 'text-df-ink'
                                    }`}
                                  >
                                    {ms.title}
                                  </p>
                                  {ms.description && (
                                    <p className="mt-1 text-xs leading-relaxed text-df-muted">
                                      {ms.description}
                                    </p>
                                  )}
                                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] text-df-muted">
                                    {ms.targetDate && (
                                      <span className="inline-flex items-center gap-1 rounded-md border border-df-line bg-df-inset px-2 py-0.5 font-mono tabular-nums">
                                        <Calendar className="h-3 w-3 text-df-accent" />
                                        Target {ms.targetDate}
                                      </span>
                                    )}
                                    {ms.completed && ms.completedAt && (
                                      <span className="df-status-completed rounded-md border px-2 py-0.5 font-medium">
                                        Completed {formatTimestampShort(ms.completedAt)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit milestone ${ms.title}`}
                                  onClick={() =>
                                    setMilestoneModal({
                                      mode: 'edit',
                                      milestone: ms,
                                      dreamTitle: selectedDream.title,
                                    })
                                  }
                                  className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-df-accent/35 hover:text-df-ink"
                                >
                                  <Edit3 className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete milestone ${ms.title}`}
                                  onClick={() => void onDeleteMilestone(ms.id)}
                                  className="rounded-lg border border-df-line bg-df-inset p-1.5 text-df-muted transition hover:border-[var(--df-danger-border)] hover:text-[var(--df-danger-text)]"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}

                    {/* Detailed Milestone Composer */}
                    <form
                      onSubmit={(e) => void handleAddDetailedMilestoneSubmit(selectedDream.id, e)}
                      className="df-surface-inset space-y-2.5 rounded-2xl p-4"
                    >
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-df-muted">
                        Add Milestone Step
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_165px]">
                        <input
                          type="text"
                          value={detailMsTitle}
                          onChange={(e) => setDetailMsTitle(e.target.value)}
                          placeholder="Milestone title…"
                          aria-label="Detail milestone title"
                          className="df-input rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          type="date"
                          value={detailMsDate}
                          onChange={(e) => setDetailMsDate(e.target.value)}
                          aria-label="Detail milestone target date"
                          className="df-input rounded-xl px-2.5 py-2 text-xs tabular-nums"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={detailMsDesc}
                        onChange={(e) => setDetailMsDesc(e.target.value)}
                        placeholder="Optional milestone description…"
                        aria-label="Detail milestone description"
                        className="df-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={isBusy || !detailMsTitle.trim()}
                          className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Milestone</span>
                        </button>
                      </div>
                    </form>
                  </section>
                </div>

                {/* Right Column: Progress Tracker, Personal Notes, Achievement History */}
                <aside className="space-y-5">
                  <section className="df-card rounded-2xl p-5">
                    <h2 className="font-display text-sm font-bold text-df-ink">
                      Progress Tracker
                    </h2>
                    <div className="mt-4 flex items-center gap-4">
                      <div className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
                        <svg className="h-[88px] w-[88px] -rotate-90" viewBox="0 0 92 92">
                          <circle
                            cx="46"
                            cy="46"
                            r={ringRadius}
                            fill="none"
                            stroke="var(--df-ring-track)"
                            strokeWidth="6"
                          />
                          <motion.circle
                            cx="46"
                            cy="46"
                            r={ringRadius}
                            fill="none"
                            stroke="var(--df-accent)"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={ringCirc}
                            initial={{ strokeDashoffset: ringCirc }}
                            animate={{ strokeDashoffset: ringOffset }}
                            transition={{ duration: 0.5, ease: DF_EASE }}
                            className="df-accent-ring-glow"
                          />
                        </svg>
                        <span className="absolute font-display text-base font-bold text-df-ink tabular-nums">
                          {selectedDream.progressPercentage}%
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <p className="text-df-soft">
                          <strong className="font-semibold text-df-ink">{doneMs}</strong> of{' '}
                          <strong className="font-semibold text-df-ink">{totalMs}</strong>{' '}
                          milestones complete
                        </p>
                        <p className="text-df-muted">
                          {totalMs - doneMs} remaining milestone{totalMs - doneMs === 1 ? '' : 's'}
                        </p>
                        <p className="font-mono text-[10.5px] text-df-muted tabular-nums">
                          Started {formatTimestampShort(selectedDream.createdAt)}
                        </p>
                      </div>
                    </div>
                  </section>

                  <section className="df-card space-y-3 rounded-2xl p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-sm font-bold text-df-ink">
                        <NotebookPen className="h-4 w-4 text-df-accent" />
                        <span>Personal Notes</span>
                      </h2>
                      <button
                        type="button"
                        disabled={isBusy || !notesModified}
                        onClick={() =>
                          void onUpdateDream(selectedDream.id, { notes: notesDraft })
                        }
                        className="df-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold disabled:opacity-45"
                      >
                        <Save className="h-3 w-3" />
                        <span>Save Notes</span>
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Reflections, reminders, affirmations, or links for this dream…"
                      aria-label={`Personal notes for ${selectedDream.title}`}
                      className="df-input w-full rounded-xl px-3 py-2.5 text-xs leading-relaxed"
                    />
                  </section>

                  <section className="df-card space-y-3 rounded-2xl p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-sm font-bold text-df-ink">
                        <History className="h-4 w-4 text-df-accent" />
                        <span>Achievement History</span>
                      </h2>
                      <span className="font-mono text-[10.5px] text-df-muted tabular-nums">
                        {selectedDream.history.length} event
                        {selectedDream.history.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {selectedDream.history.length === 0 ? (
                      <p className="text-xs text-df-muted">
                        Milestone completions and achievements are preserved here automatically.
                      </p>
                    ) : (
                      <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {selectedDream.history.map((entry) => {
                          const badge = getHistoryBadge(entry.action);
                          return (
                            <li
                              key={entry.id}
                              className="df-surface-inset flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-df-ink">{entry.summary}</p>
                                <p className="mt-0.5 text-[10.5px] text-df-muted tabular-nums">
                                  {formatTimestampShort(entry.recordedAt)}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </aside>
              </div>
            </motion.div>
          );
        })()
      ) : (
        /* ================================================================= */
        /* DREAM DASHBOARD & GALLERY VIEW                                    */
        /* ================================================================= */
        <>
          {/* 1. Inspiring Sanctuary Hero & Dashboard Metrics */}
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: DF_EASE }}
            className="df-hero-glass relative overflow-hidden rounded-[26px] p-6 sm:p-8"
          >
            <div
              aria-hidden="true"
              className="df-hero-sheen-orb pointer-events-none absolute -top-28 -right-24 h-80 w-[440px] rounded-full"
            />

            <div className="relative z-10 flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-df-accent/30 bg-df-accent/12 px-3 py-1 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase text-df-accent-text">
                  <Sparkles className="h-3 w-3" />
                  <span>Dream Corner · Personal Vision Space</span>
                </div>

                <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-df-ink sm:text-[40px]">
                  Your dreams deserve a plan.
                </h1>

                <p className="mt-3 text-[13.5px] leading-relaxed text-df-muted">
                  Turn bold ambitions into concrete milestones, track meaningful progress from real
                  completions, and celebrate every dream you bring to life.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDreamModal({ mode: 'create' })}
                    className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Dream</span>
                  </button>

                  <div className="df-surface-inset inline-flex rounded-xl p-1 text-xs">
                    {(['all', 'active', 'achieved'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setFilter(tab)}
                        className={`rounded-lg px-3 py-1 font-medium capitalize transition ${
                          filter === tab
                            ? 'df-pill-active font-semibold'
                            : 'text-df-muted hover:text-df-ink'
                        }`}
                      >
                        {tab === 'achieved' ? `Achieved (${achievedCount})` : tab}
                      </button>
                    ))}
                  </div>

                  {availableCategories.length > 2 && (
                    <select
                      aria-label="Filter dreams by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="df-input rounded-xl px-2.5 py-1.5 text-xs font-medium"
                    >
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat === 'All' ? 'All Categories' : cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* 5 Real Dashboard Metrics */}
              <div className="df-elevated grid grid-cols-2 gap-3.5 rounded-2xl p-4 sm:grid-cols-5 sm:gap-4 sm:p-5">
                <div>
                  <p className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-df-muted">
                    Total Dreams
                  </p>
                  <p
                    data-testid="dream-total-count"
                    className="mt-1.5 font-display text-2xl font-bold text-df-ink tabular-nums"
                  >
                    {totalDreams}
                  </p>
                </div>
                <div className="sm:border-l sm:border-df-line sm:pl-4">
                  <p className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-df-muted">
                    Active
                  </p>
                  <p
                    data-testid="dream-active-count"
                    className="mt-1.5 font-display text-2xl font-bold text-df-ink tabular-nums"
                  >
                    {activeCount}
                  </p>
                </div>
                <div className="sm:border-l sm:border-df-line sm:pl-4">
                  <p className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-df-muted">
                    Completed
                  </p>
                  <p
                    data-testid="dream-achieved-count"
                    className="mt-1.5 font-display text-2xl font-bold text-df-accent tabular-nums"
                  >
                    {achievedCount}
                  </p>
                </div>
                <div className="sm:border-l sm:border-df-line sm:pl-4">
                  <p className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-df-muted">
                    Overall
                  </p>
                  <p
                    data-testid="dream-overall-progress"
                    className="mt-1.5 font-display text-2xl font-bold text-df-accent-text tabular-nums"
                  >
                    {overallProgress}%
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1 sm:border-l sm:border-df-line sm:pl-4">
                  <p className="font-mono text-[9.5px] tracking-[0.1em] uppercase text-df-muted">
                    Milestones
                  </p>
                  <p
                    data-testid="dream-milestones-count"
                    className="mt-1.5 font-display text-2xl font-bold text-df-ink tabular-nums"
                  >
                    {milestonesDone}/{milestonesTotal}
                  </p>
                </div>
              </div>
            </div>
          </motion.section>

          {/* 2. Recently Updated Dreams */}
          {recentlyUpdatedDreams.length > 0 && (
            <section className="space-y-3" aria-label="Recently updated dreams">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-df-accent" />
                  <h2 className="font-display text-sm font-bold text-df-ink">
                    Recently Updated Dreams
                  </h2>
                </div>
                <span className="text-[11px] text-df-muted">
                  Click any dream to open full details &amp; timeline
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {recentlyUpdatedDreams.map((dream) => {
                  const isAchieved = dream.status === 'achieved';
                  return (
                    <button
                      key={dream.id}
                      type="button"
                      onClick={() => setSelectedDreamId(dream.id)}
                      className="df-card df-card-hover flex flex-col justify-between gap-2.5 rounded-2xl p-3.5 text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-display text-sm font-semibold text-df-ink">
                          {dream.title}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            isAchieved ? 'df-status-completed' : 'df-status-planned'
                          }`}
                        >
                          {isAchieved ? 'Achieved' : 'Active'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px] text-df-muted tabular-nums">
                          <span>{dream.category}</span>
                          <span className="font-semibold text-df-accent-text">
                            {dream.progressPercentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-df-inset">
                          <div
                            className="df-progress-fill h-full rounded-full bg-gradient-to-r from-df-accent-2 to-df-accent"
                            style={{ width: `${dream.progressPercentage}%` }}
                          />
                        </div>
                      </div>
                      <p className="font-mono text-[10px] text-df-muted tabular-nums">
                        Updated {formatTimestampShort(dream.updatedAt)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Dreams Gallery + Achieved Dreams Showcase */}
          {filteredDreams.length === 0 ? (
            <section className="df-card rounded-[24px] border-dashed px-6 py-16 text-center">
              <div className="df-accent-dot-glow mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-df-accent/14 text-df-accent">
                <Award className="h-7 w-7" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-df-ink">
                {dreams.length === 0
                  ? 'Your Dream Corner awaits its first vision'
                  : `No ${filter === 'all' ? '' : `${filter} `}dreams match right now`}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-df-muted">
                Add a career goal, creative project, personal milestone, or life experience —
                complete with cover visuals, personal motivation, and milestone tracking.
              </p>
              {dreams.length === 0 && (
                <button
                  type="button"
                  onClick={() => setDreamModal({ mode: 'create' })}
                  className="df-btn-primary mt-5 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Create First Dream</span>
                </button>
              )}
            </section>
          ) : (
            <div className="space-y-8">
              {activeVisibleDreams.length > 0 && (
                <section className="space-y-4">
                  {achievedVisibleDreams.length > 0 && filter === 'all' && (
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-df-accent" />
                      <h2 className="font-display text-base font-bold text-df-ink">
                        Active Dreams ({activeVisibleDreams.length})
                      </h2>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <AnimatePresence initial={false}>
                      {activeVisibleDreams.map((dream, idx) => renderDreamCard(dream, idx))}
                    </AnimatePresence>
                  </div>
                </section>
              )}

              {achievedVisibleDreams.length > 0 && (
                <section
                  aria-label="Achieved Dreams"
                  className="space-y-4 rounded-[26px] border border-df-accent/25 bg-df-accent/[0.04] p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-df-accent/16 text-df-accent">
                        <Trophy className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="font-display text-base font-bold text-df-ink">
                          Achieved Dreams ({achievedVisibleDreams.length})
                        </h2>
                        <p className="text-xs text-df-muted">
                          Realized ambitions &amp; preserved milestone history
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <AnimatePresence initial={false}>
                      {achievedVisibleDreams.map((dream, idx) => renderDreamCard(dream, idx))}
                    </AnimatePresence>
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      <DreamFormModal
        modal={dreamModal}
        isBusy={isBusy}
        onClose={() => setDreamModal(null)}
        onCreateDream={onCreateDream}
        onUpdateDream={onUpdateDream}
      />

      <MilestoneFormModal
        modal={milestoneModal}
        isBusy={isBusy}
        onClose={() => setMilestoneModal(null)}
        onCreateMilestone={onCreateMilestone}
        onUpdateMilestone={onUpdateMilestone}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteDream)}
        title="Delete dream permanently?"
        description={
          pendingDeleteDream
            ? `"${pendingDeleteDream.title}" and its ${pendingDeleteDream.milestones.length} milestone${pendingDeleteDream.milestones.length === 1 ? '' : 's'} will be permanently removed.`
            : ''
        }
        confirmLabel="Delete Dream"
        isBusy={isBusy}
        onCancel={() => setPendingDeleteDream(null)}
        onConfirm={async () => {
          if (!pendingDeleteDream) return;
          await onDeleteDream(pendingDeleteDream.id);
          setPendingDeleteDream(null);
        }}
      />
    </div>
  );
}
