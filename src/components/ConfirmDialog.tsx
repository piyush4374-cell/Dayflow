import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { MODAL_BACKDROP_VARIANTS, MODAL_PANEL_VARIANTS } from '../lib/motion';
import { useModalA11y } from '../lib/useModalA11y';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  secondaryActionLabel?: string;
  tone?: 'danger' | 'accent';
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
  onSecondaryAction?: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete Permanently',
  secondaryActionLabel,
  tone = 'danger',
  isBusy = false,
  onCancel,
  onConfirm,
  onSecondaryAction,
}: ConfirmDialogProps) {
  const dialogRef = useModalA11y(open, onCancel);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={MODAL_BACKDROP_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isBusy) onCancel();
          }}
          className="df-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            tabIndex={-1}
            variants={MODAL_PANEL_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="df-modal-glass w-full max-w-md rounded-2xl p-5 focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    tone === 'danger'
                      ? 'df-danger-box text-[var(--df-danger-text)]'
                      : 'bg-df-accent/14 text-df-accent'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h3
                    id="confirm-dialog-title"
                    className="font-display text-base font-bold text-df-ink"
                  >
                    {title}
                  </h3>
                  <p
                    id="confirm-dialog-desc"
                    className="mt-1.5 text-xs leading-relaxed text-df-muted"
                  >
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                disabled={isBusy}
                onClick={onCancel}
                className="rounded-lg p-1 text-df-muted transition hover:bg-df-inset hover:text-df-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onCancel}
                className="df-btn-ghost rounded-xl px-3.5 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              {secondaryActionLabel && onSecondaryAction && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onSecondaryAction()}
                  className="df-danger-box inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:brightness-110 disabled:opacity-55"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{secondaryActionLabel}</span>
                </button>
              )}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onConfirm()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-55 ${
                  tone === 'danger'
                    ? 'df-danger-box bg-[var(--df-danger-bg)] text-[var(--df-danger-text)] hover:brightness-115'
                    : 'df-btn-primary'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : tone === 'danger' ? (
                  <Trash2 className="h-3.5 w-3.5" />
                ) : null}
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
