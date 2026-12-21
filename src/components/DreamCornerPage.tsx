import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getDreamCoverPreset } from '../../shared/covers';
import { diffDaysIso, getTodayIsoDate } from '../../shared/time';
import type { CreateDreamInput, Dream } from '../../shared/types';
import { DF_EASE } from '../lib/motion';
import { ConfirmDialog } from './ConfirmDialog';
import { DreamFormModal, type DreamModalState } from './DreamFormModal';

interface DreamCornerPageProps {
  dreams: Dream[];
  isBusy: boolean;
  onCreateDream: (input: CreateDreamInput) => Promise<void>;
  onUpdateDream: (id: string, patch: Partial<CreateDreamInput>) => Promise<void>;
  onSetDreamAchieved: (id: string, achieved: boolean) => Promise<void>;
  onDeleteDream: (id: string) => Promise<void>;
  onCreateMilestone: (dreamId: string, title: string) => Promise<void>;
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

export function DreamCornerPage({
  dreams,
  isBusy,
  onCreateDream,
  onUpdateDream,
  onSetDreamAchieved,
  onDeleteDream,
  onCreateMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}: DreamCornerPageProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'achieved'>('all');
  const [dreamModal, setDreamModal] = useState<DreamModalState>(null);
  const [pendingDeleteDream, setPendingDeleteDream] = useState<Dream | null>(null);
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});

  const activeCount = dreams.filter((d) => d.status === 'active').length;
  const achievedCount = dreams.filter((d) => d.status === 'achieved').length;
  const milestonesDone = dreams.reduce(
    (sum, d) => sum + d.milestones.filter((m) => m.completed).length,
    0
  );
  const milestonesTotal = dreams.reduce((sum, d) => sum + d.milestones.length, 0);

  const visibleDreams = useMemo(() => {
    return dreams.filter((d) => (filter === 'all' ? true : d.status === filter));
  }, [dreams, filter]);

  const handleAddMilestoneSubmit = async (dreamId: string, e: React.FormEvent) => {
    e.preventDefault();
    const title = (milestoneDrafts[dreamId] ?? '').trim();
    if (!title) return;
    await onCreateMilestone(dreamId, title);
    setMilestoneDrafts((prev) => ({ ...prev, [dreamId]: '' }));
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      {/* 1. Inspiring Sanctuary Hero */}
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

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-df-accent/30 bg-df-accent/12 px-3 py-1 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase text-df-accent-text">
              <Sparkles className="h-3 w-3" />
              <span>Dream Corner · Personal Vision Space</span>
            </div>

            <h1 className="mt-4 font-display text-3xl leading-[1.06] font-bold tracking-[-0.035em] text-df-ink sm:text-[40px]">
              Turn quiet ambitions
              <br />
              <span className="text-df-muted">into lived milestones.</span>
            </h1>

            <p className="mt-3 text-[13.5px] leading-relaxed text-df-muted">
              A calm sanctuary for the big goals guiding your days. Visualize your future, break
              visions into meaningful milestones, and celebrate every step achieved.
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
                      filter === tab ? 'df-pill-active font-semibold' : 'text-df-muted hover:text-df-ink'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="df-elevated grid grid-cols-3 gap-4 rounded-2xl p-5 sm:min-w-[340px]">
            <div>
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                Active
              </p>
              <p
                data-testid="dream-active-count"
                className="mt-1.5 font-display text-2xl font-bold text-df-ink tabular-nums"
              >
                {activeCount}
              </p>
              <p className="text-[10.5px] text-df-muted">In motion</p>
            </div>
            <div className="border-l border-df-line pl-4">
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                Achieved
              </p>
              <p
                data-testid="dream-achieved-count"
                className="mt-1.5 font-display text-2xl font-bold text-df-accent tabular-nums"
              >
                {achievedCount}
              </p>
              <p className="text-[10.5px] text-df-muted">Realized</p>
            </div>
            <div className="border-l border-df-line pl-4">
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-df-muted">
                Milestones
              </p>
              <p
                data-testid="dream-milestones-count"
                className="mt-1.5 font-display text-2xl font-bold text-df-ink tabular-nums"
              >
                {milestonesDone}/{milestonesTotal}
              </p>
              <p className="text-[10.5px] text-df-muted">Completed</p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Dream Vision Cards Gallery */}
      {visibleDreams.length === 0 ? (
        <section className="df-card rounded-[24px] border-dashed px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-df-accent/14 text-df-accent df-accent-dot-glow">
            <Award className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-df-ink">
            {dreams.length === 0
              ? 'Your Dream Corner awaits its first vision'
              : `No ${filter} dreams yet`}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-df-muted">
            Add a career goal, creative project, personal milestone, or place you want to experience
            — complete with cover visuals and step-by-step milestones.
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {visibleDreams.map((dream, idx) => {
              const preset = getDreamCoverPreset(dream.coverPreset);
              const isAchieved = dream.status === 'achieved';
              const countdown = getCountdownLabel(dream.targetDate, isAchieved);
              const coverStyle = dream.coverImageUrl
                ? {
                    backgroundImage: `linear-gradient(180deg, rgba(6,16,13,0.18) 0%, rgba(6,16,13,0.82) 100%), url("${dream.coverImageUrl}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : {
                    background: `linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(6,16,13,0.68) 100%), ${preset.gradient}`,
                  };

              const doneMilestones = dream.milestones.filter((m) => m.completed).length;

              return (
                <motion.article
                  key={dream.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.24, delay: idx * 0.04, ease: DF_EASE }}
                  data-testid={`dream-card-${dream.id}`}
                  className={`df-card-lift flex flex-col overflow-hidden rounded-[22px] ${
                    isAchieved ? 'df-card-featured df-selected-glow' : 'df-card'
                  }`}
                >
                  {/* Visual Cover Banner */}
                  <div className="relative flex min-h-[164px] flex-col justify-between p-5" style={coverStyle}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-black/45 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-md">
                        {dream.category}
                      </span>

                      {isAchieved ? (
                        <span className="df-pill-active inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold shadow-sm">
                          <Award className="h-3 w-3" />
                          Achieved
                        </span>
                      ) : countdown ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 font-mono text-[10px] font-medium text-white/95 backdrop-blur-md tabular-nums">
                          <Calendar className="h-3 w-3" />
                          {countdown}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-8 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display text-xl leading-tight font-bold text-white drop-shadow-xs sm:text-2xl">
                          {dream.title}
                        </h2>
                        {dream.targetDate && (
                          <p className="mt-1 font-mono text-[10.5px] text-white/80 tabular-nums">
                            Target: {dream.targetDate}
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
                  <div className="flex flex-1 flex-col gap-4 p-5">
                    {dream.description && (
                      <p className="text-[13px] leading-relaxed text-df-soft">
                        {dream.description}
                      </p>
                    )}

                    {/* Progress Bar */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-df-muted">
                          {dream.milestones.length > 0
                            ? `${doneMilestones} of ${dream.milestones.length} milestones complete`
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
                      <p className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-df-muted">
                        Milestones
                      </p>

                      {dream.milestones.length === 0 ? (
                        <p className="text-[11px] text-df-muted/85">
                          Break this dream into milestones below — completing them automatically
                          updates your progress bar.
                        </p>
                      ) : (
                        <ul className="space-y-1.5">
                          {dream.milestones.map((ms) => (
                            <li
                              key={ms.id}
                              className="group flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs transition hover:bg-df-elevated/60"
                            >
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void onToggleMilestone(ms.id, !ms.completed)}
                                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                              >
                                {ms.completed ? (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-df-accent" />
                                ) : (
                                  <Circle className="h-4 w-4 shrink-0 text-df-muted" />
                                )}
                                <span
                                  className={`truncate ${
                                    ms.completed
                                      ? 'text-df-muted line-through decoration-df-accent/55'
                                      : 'text-df-ink'
                                  }`}
                                >
                                  {ms.title}
                                </span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete milestone ${ms.title}`}
                                onClick={() => void onDeleteMilestone(ms.id)}
                                className="rounded-md p-1 text-df-muted opacity-60 transition hover:text-[var(--df-danger-text)] group-hover:opacity-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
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
                          placeholder="Add a milestone step…"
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
                      <p className="rounded-xl border border-df-line bg-df-elevated/45 px-3 py-2 text-[11.5px] italic text-df-muted">
                        &ldquo;{dream.notes}&rdquo;
                      </p>
                    )}

                    {/* Action Bar */}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-df-line pt-3">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onSetDreamAchieved(dream.id, !isAchieved)}
                        className={
                          isAchieved
                            ? 'df-btn-ghost inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold'
                            : 'df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold'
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
            })}
          </AnimatePresence>
        </div>
      )}

      <DreamFormModal
        modal={dreamModal}
        isBusy={isBusy}
        onClose={() => setDreamModal(null)}
        onCreateDream={onCreateDream}
        onUpdateDream={onUpdateDream}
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
