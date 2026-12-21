import { motion } from 'framer-motion';
import {
  Check,
  Eye,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Wand2,
  Waves,
} from 'lucide-react';
import {
  AMBIENT_THEMES,
  DEFAULT_THEME_PREFERENCES,
  getAmbientTheme,
  type AmbientThemeDefinition,
} from '../../shared/themes';
import type { AmbientThemeId, GlowIntensity, ThemePreferences } from '../../shared/types';

interface SettingsPageProps {
  savedThemePreferences: ThemePreferences;
  activeThemePreferences: ThemePreferences;
  isBusy: boolean;
  onPreviewTheme: (themeId: AmbientThemeId) => void;
  onRevertPreview: () => void;
  onApplyTheme: (themeId: AmbientThemeId) => Promise<void>;
  onUpdateAmbient: (patch: Partial<Omit<ThemePreferences, 'themeId'>>) => Promise<void>;
  onResetDefault: () => Promise<void>;
}

const GLOW_LEVELS: Array<{ id: GlowIntensity; label: string; hint: string }> = [
  { id: 'low', label: 'Low', hint: 'Subtle tint' },
  { id: 'medium', label: 'Medium', hint: 'Balanced' },
  { id: 'high', label: 'High', hint: 'Vivid glow' },
];

function ThemeMiniPreview({
  theme,
  animationEnabled,
  effectsEnabled,
}: {
  theme: AmbientThemeDefinition;
  animationEnabled: boolean;
  effectsEnabled: boolean;
}) {
  const { preview } = theme;
  return (
    <div
      className="relative h-36 w-full overflow-hidden rounded-xl border"
      style={{
        background: preview.bgGradient,
        borderColor: preview.border,
      }}
    >
      {/* Ambient Orbs */}
      {effectsEnabled && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-8 h-32 w-40 rounded-full"
            style={{
              background: `radial-gradient(ellipse at center, ${preview.orb1} 0%, transparent 72%)`,
              transform: animationEnabled ? undefined : 'scale(0.96)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -left-8 h-28 w-36 rounded-full"
            style={{
              background: `radial-gradient(ellipse at center, ${preview.orb2} 0%, transparent 72%)`,
            }}
          />
        </>
      )}

      {/* Mini Workspace Layout */}
      <div className="relative z-10 flex h-full">
        {/* Mini Sidebar */}
        <div
          className="flex w-[26%] flex-col gap-1.5 border-r p-2"
          style={{
            backgroundColor: preview.sidebar,
            borderColor: preview.border,
          }}
        >
          <div className="flex items-center gap-1.5 pb-1">
            <span
              className="h-3.5 w-3.5 rounded-[4px]"
              style={{
                backgroundColor: preview.accent,
                boxShadow: effectsEnabled ? `0 0 10px ${preview.accent}66` : 'none',
              }}
            />
            <span
              className="h-1.5 w-9 rounded-full opacity-80"
              style={{ backgroundColor: preview.text }}
            />
          </div>
          <div
            className="flex items-center gap-1 rounded-[5px] px-1.5 py-1"
            style={{
              backgroundColor: `${preview.accent}22`,
              border: `1px solid ${preview.accent}55`,
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: preview.accent }} />
            <span className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: preview.text }} />
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 opacity-60">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: preview.muted }} />
            <span className="h-1 w-8 rounded-full" style={{ backgroundColor: preview.muted }} />
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 opacity-55">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: preview.muted }} />
            <span className="h-1 w-10 rounded-full" style={{ backgroundColor: preview.muted }} />
          </div>
        </div>

        {/* Mini Main Pane */}
        <div className="flex flex-1 flex-col gap-2 p-2.5">
          {/* Mini Header */}
          <div className="flex items-center justify-between">
            <span
              className="h-1.5 w-14 rounded-full opacity-65"
              style={{ backgroundColor: preview.muted }}
            />
            <span
              className="h-3.5 w-12 rounded-md"
              style={{
                backgroundColor: preview.accent,
                boxShadow: effectsEnabled ? `0 0 12px -2px ${preview.accent}99` : 'none',
              }}
            />
          </div>

          {/* Mini Hero + Telemetry */}
          <div
            className="flex flex-1 flex-col justify-between rounded-lg border p-2"
            style={{
              backgroundColor: preview.card,
              borderColor: preview.border,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1">
                <span
                  className="block h-2 w-16 rounded-full"
                  style={{ backgroundColor: preview.text }}
                />
                <span
                  className="block h-1.5 w-24 rounded-full opacity-65"
                  style={{ backgroundColor: preview.muted }}
                />
              </div>
              <div
                className="flex h-7 w-7 items-center justify-center rounded-full border-[2.5px]"
                style={{ borderColor: preview.accent }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: preview.accent2 }}
                />
              </div>
            </div>

            {/* Mini Chart Bars */}
            <div className="flex items-end gap-1.5 pt-2">
              {[38, 62, 48, 86, 56, 72].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-[3px]"
                  style={{
                    height: `${Math.round((h / 100) * 28)}px`,
                    backgroundColor: i === 3 ? preview.accent : i % 2 === 0 ? preview.accent2 : `${preview.muted}55`,
                    opacity: i === 3 ? 1 : 0.72,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsPage({
  savedThemePreferences,
  activeThemePreferences,
  isBusy,
  onPreviewTheme,
  onRevertPreview,
  onApplyTheme,
  onUpdateAmbient,
  onResetDefault,
}: SettingsPageProps) {
  const savedTheme = getAmbientTheme(savedThemePreferences.themeId);
  const currentTheme = getAmbientTheme(activeThemePreferences.themeId);
  const isPreviewingDraft =
    activeThemePreferences.themeId !== savedThemePreferences.themeId;

  const isDefault =
    savedThemePreferences.themeId === DEFAULT_THEME_PREFERENCES.themeId &&
    savedThemePreferences.glowIntensity === DEFAULT_THEME_PREFERENCES.glowIntensity &&
    savedThemePreferences.animationEnabled === DEFAULT_THEME_PREFERENCES.animationEnabled &&
    savedThemePreferences.effectsEnabled === DEFAULT_THEME_PREFERENCES.effectsEnabled &&
    !isPreviewingDraft;

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-7 sm:py-6">
      {/* 1. Header Hero — Settings / Appearance / Ambient Themes */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: 'easeOut' }}
        className="df-hero-glass relative overflow-hidden rounded-[24px] p-6 sm:p-7"
      >
        <div
          aria-hidden="true"
          className="df-hero-sheen-orb pointer-events-none absolute -top-24 -right-20 h-72 w-96 rounded-full"
        />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="min-w-0 max-w-xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tracking-[0.13em] uppercase text-df-muted">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="df-accent-dot-glow h-1.5 w-1.5 rounded-full" />
                <span>Settings</span>
              </span>
              <span className="text-df-muted/45">/</span>
              <span>Appearance</span>
              <span className="text-df-muted/45">/</span>
              <span className="text-df-accent">Ambient Themes</span>
            </div>

            <h1 className="mt-3 font-display text-3xl leading-[1.08] font-bold tracking-[-0.03em] text-df-ink sm:text-[36px]">
              Ambient Theme Studio
            </h1>

            <p className="mt-2.5 text-[13.5px] leading-relaxed text-df-muted">
              Personalize DAYFLOW&apos;s entire visual atmosphere. Click any theme card for an
              instant live preview, then hit <strong className="text-df-soft">Apply Theme</strong>{' '}
              to persist your choice across refreshes in SQLite.
            </p>
          </div>

          {/* Active Theme Summary Plate */}
          <div className="df-elevated flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:min-w-[330px]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-df-muted">
                  {isPreviewingDraft ? 'Saved Theme' : 'Active Theme'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-df-accent/12 px-2 py-0.5 text-[10px] font-semibold text-df-accent-text">
                  {savedTheme.mode === 'light' ? (
                    <Sun className="h-2.5 w-2.5" />
                  ) : (
                    <Moon className="h-2.5 w-2.5" />
                  )}
                  {savedTheme.mode}
                </span>
              </div>
              <p className="mt-1 font-display text-base font-bold text-df-ink">
                {savedTheme.name}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                {savedTheme.swatches.map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    className="h-3.5 w-3.5 rounded-full border border-[var(--df-border-soft)] shadow-xs"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy || isDefault}
              onClick={() => void onResetDefault()}
              className="df-btn-ghost inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5 text-df-accent" />
              <span>Reset to Default</span>
            </button>
          </div>
        </div>
      </motion.section>

      {/* Draft Live-Preview Banner */}
      {isPreviewingDraft && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="df-selected-glow flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-df-elevated px-5 py-3.5"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <Eye className="h-4 w-4 shrink-0 text-df-accent" />
            <span className="text-df-soft">
              Previewing <strong className="text-df-ink">{currentTheme.name}</strong> live. Apply
              to save this atmosphere persistently.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onRevertPreview}
              className="df-btn-ghost rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              Revert to {savedTheme.name}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onApplyTheme(currentTheme.id)}
              className="df-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Apply Theme</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* 2. Section Tabs & Theme Gallery */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-accent">
              <Palette className="h-3.5 w-3.5" />
              <span>Theme Collection · {AMBIENT_THEMES.length} Atmospheres</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-df-ink">
              Choose your workspace mood
            </h2>
          </div>
          <div className="df-surface-inset inline-flex items-center gap-1 rounded-xl p-1 text-xs">
            <span className="df-pill-active inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold">
              <Sparkles className="h-3 w-3" />
              Appearance
            </span>
            <span className="px-2.5 py-1 font-medium text-df-muted">
              Ambient Themes
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {AMBIENT_THEMES.map((theme, idx) => {
            const isSavedActive = savedThemePreferences.themeId === theme.id;
            const isCurrentPreview = activeThemePreferences.themeId === theme.id;
            const isDraftCard = isCurrentPreview && !isSavedActive;

            return (
              <motion.article
                key={theme.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: idx * 0.035, ease: 'easeOut' }}
                data-testid={`theme-card-${theme.id}`}
                className={`df-card-lift flex flex-col rounded-2xl p-4 ${
                  isCurrentPreview
                    ? 'df-card-featured df-selected-glow'
                    : 'df-card'
                }`}
              >
                {/* Clickable Instant-Preview Viewport */}
                <button
                  type="button"
                  aria-label={`Preview ${theme.name} theme`}
                  onClick={() => onPreviewTheme(theme.id)}
                  className="group relative block w-full rounded-xl text-left transition-transform duration-150 active:scale-[0.99]"
                >
                  <ThemeMiniPreview
                    theme={theme}
                    animationEnabled={activeThemePreferences.animationEnabled}
                    effectsEnabled={activeThemePreferences.effectsEnabled}
                  />
                  <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                    <Eye className="h-2.5 w-2.5" />
                    Preview live
                  </span>
                </button>

                {/* Card Copy & Swatches */}
                <div className="mt-4 flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-df-ink">
                          {theme.name}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-md border border-df-line bg-df-inset px-1.5 py-0.5 text-[10px] font-medium capitalize text-df-muted">
                          {theme.mode === 'light' ? (
                            <Sun className="h-2.5 w-2.5" />
                          ) : (
                            <Moon className="h-2.5 w-2.5" />
                          )}
                          {theme.mode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-df-accent-text">
                        {theme.tagline}
                      </p>
                    </div>

                    {isSavedActive && (
                      <span
                        data-testid={`theme-active-badge-${theme.id}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-df-accent/35 bg-df-accent/14 px-2 py-0.5 text-[10px] font-semibold text-df-accent-text"
                      >
                        <Check className="h-2.5 w-2.5" />
                        Active
                      </span>
                    )}
                    {isDraftCard && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-df-accent/30 bg-df-elevated px-2 py-0.5 text-[10px] font-semibold text-df-soft">
                        Preview
                      </span>
                    )}
                  </div>

                  <p className="mt-2 flex-1 text-xs leading-relaxed text-df-muted">
                    {theme.description}
                  </p>

                  {/* Swatches & Apply Action */}
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-df-line pt-3.5">
                    <div className="flex items-center gap-1.5" aria-label={`${theme.name} color palette`}>
                      {theme.swatches.map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          className="h-5 w-5 rounded-full border border-[var(--df-border-soft)] shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy || isSavedActive}
                      onClick={() => void onApplyTheme(theme.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition disabled:cursor-default ${
                        isSavedActive
                          ? 'border border-df-accent/30 bg-df-accent/12 text-df-accent-text'
                          : 'df-btn-primary'
                      }`}
                    >
                      {isSavedActive ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Applied</span>
                        </>
                      ) : (
                        <span>Apply Theme</span>
                      )}
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* 3. Ambient Customization Controls */}
      <section className="space-y-3">
        <div className="inline-flex items-center gap-2 font-mono text-[10.5px] tracking-[0.12em] uppercase text-df-muted">
          <Wand2 className="h-3.5 w-3.5 text-df-accent" />
          <span>Ambient Customization</span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Glow Intensity */}
          <div className="df-card df-card-hover flex flex-col justify-between gap-4 rounded-2xl p-5">
            <div>
              <h3 className="font-display text-sm font-bold text-df-ink">
                Ambient Glow Intensity
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-df-muted">
                Tune the softness of radial lighting, button halos, and active navigation glow.
              </p>
            </div>

            <div
              role="group"
              aria-label="Ambient glow intensity"
              className="df-surface-inset grid grid-cols-3 gap-1 rounded-xl p-1"
            >
              {GLOW_LEVELS.map(({ id, label }) => {
                const selected = activeThemePreferences.glowIntensity === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={selected}
                    onClick={() => void onUpdateAmbient({ glowIntensity: id })}
                    className={`rounded-lg px-2 py-2 text-xs font-semibold transition ${
                      selected
                        ? 'df-pill-active'
                        : 'text-df-muted hover:text-df-ink'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Animation Toggle */}
          <div className="df-card df-card-hover flex flex-col justify-between gap-4 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-df-ink">
                  Background Animation
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-df-muted">
                  Slow, GPU-composited ambient gradient drift. Respects OS reduced-motion preferences.
                </p>
              </div>
              <Waves className="h-4 w-4 shrink-0 text-df-accent" />
            </div>

            <div className="flex items-center justify-between border-t border-df-line pt-3">
              <span className="text-xs font-medium text-df-soft">
                {activeThemePreferences.animationEnabled ? 'On — Gentle drift' : 'Off — Static backdrop'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={activeThemePreferences.animationEnabled}
                aria-label="Toggle background animation"
                disabled={isBusy}
                onClick={() =>
                  void onUpdateAmbient({
                    animationEnabled: !activeThemePreferences.animationEnabled,
                  })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                  activeThemePreferences.animationEnabled
                    ? 'border-df-accent/40 bg-df-accent'
                    : 'border-df-line-soft bg-df-inset'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    activeThemePreferences.animationEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Background Effects Toggle */}
          <div className="df-card df-card-hover flex flex-col justify-between gap-4 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-df-ink">
                  Background Effects
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-df-muted">
                  Enable or disable ambient radial blooms, glass blur, and soft perimeter lighting.
                </p>
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-df-accent" />
            </div>

            <div className="flex items-center justify-between border-t border-df-line pt-3">
              <span className="text-xs font-medium text-df-soft">
                {activeThemePreferences.effectsEnabled ? 'On — Full atmosphere' : 'Off — Clean matte'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={activeThemePreferences.effectsEnabled}
                aria-label="Toggle background effects"
                disabled={isBusy}
                onClick={() =>
                  void onUpdateAmbient({
                    effectsEnabled: !activeThemePreferences.effectsEnabled,
                  })
                }
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                  activeThemePreferences.effectsEnabled
                    ? 'border-df-accent/40 bg-df-accent'
                    : 'border-df-line-soft bg-df-inset'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    activeThemePreferences.effectsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Theme Token Contrast Check Strip */}
      <section className="df-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-df-muted">
              Live Surface Check
            </p>
            <h3 className="mt-0.5 font-display text-sm font-bold text-df-ink">
              Consistent tokens across buttons, inputs, status pills &amp; charts
            </h3>
          </div>
          <span className="text-[11px] text-df-muted">
            Synced across Overview, My Day, My Timetable, All Tasks, Dream Corner, Focus, Analytics &amp; Settings
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="df-btn-primary inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-semibold">
            Primary Action
          </span>
          <span className="df-btn-ghost inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-medium">
            Secondary Action
          </span>
          <input
            type="text"
            readOnly
            value={`Active: ${currentTheme.name}`}
            aria-label="Active theme token sample"
            className="df-input rounded-xl px-3 py-2 text-xs font-medium"
          />
          <span className="df-status-completed rounded-lg border px-2.5 py-1 text-[11px] font-medium">
            Completed
          </span>
          <span className="df-status-planned rounded-lg border px-2.5 py-1 text-[11px] font-medium">
            Planned
          </span>
          <span className="df-status-skipped rounded-lg border px-2.5 py-1 text-[11px] font-medium">
            Skipped
          </span>
          <div className="df-surface-inset ml-auto flex h-9 items-end gap-1.5 rounded-xl px-3 py-1.5">
            {[45, 78, 60, 100].map((h, i) => (
              <span
                key={i}
                className="w-2 rounded-t-[2px]"
                style={{
                  height: `${Math.round((h / 100) * 22)}px`,
                  backgroundColor:
                    i === 3
                      ? 'var(--df-chart-completed)'
                      : i === 2
                        ? 'var(--df-chart-skipped)'
                        : 'var(--df-chart-planned)',
                }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
