import { motion } from 'framer-motion';
import { ArrowUpRight, FolderKanban, Sparkles } from 'lucide-react';
import { DF_EASE } from '../lib/motion';

interface ComingSoonPageProps {
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  onOpenTimetable: () => void;
  onOpenAllTasks: () => void;
  onOpenDreamCorner: () => void;
}

export function ComingSoonPage({
  title,
  subtitle,
  description,
  highlights,
  onOpenTimetable,
  onOpenAllTasks,
  onOpenDreamCorner,
}: ComingSoonPageProps) {
  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-7 sm:py-12">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: DF_EASE }}
        className="df-hero-glass relative overflow-hidden rounded-[28px] p-7 text-center sm:p-12"
      >
        <div
          aria-hidden="true"
          className="df-hero-sheen-orb pointer-events-none absolute -top-24 left-1/2 h-72 w-[480px] -translate-x-1/2 rounded-full"
        />

        <div className="relative z-10 mx-auto max-w-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-df-accent/35 bg-df-accent/14 text-df-accent df-accent-dot-glow">
            <FolderKanban className="h-7 w-7" />
          </div>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-df-accent/30 bg-df-accent/12 px-3 py-1 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase text-df-accent-text">
            <Sparkles className="h-3 w-3" />
            <span>Coming Soon</span>
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.035em] text-df-ink sm:text-[40px]">
            {title}
          </h1>
          <p className="mt-1 font-medium text-df-accent-text">{subtitle}</p>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-df-muted">
            {description}
          </p>

          <div className="mt-7 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
            {highlights.map((item, idx) => (
              <div key={item} className="df-surface-inset rounded-2xl p-4">
                <span className="font-mono text-[10px] text-df-accent">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="mt-1.5 text-xs font-medium leading-relaxed text-df-soft">
                  {item}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onOpenTimetable}
              className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              <span>Open My Timetable</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenAllTasks}
              className="df-btn-ghost rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              View All Tasks
            </button>
            <button
              type="button"
              onClick={onOpenDreamCorner}
              className="df-btn-ghost rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              Visit Dream Corner
            </button>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
