import { useEffect } from 'react';

// Modal sheet container shared by the app's overlays.
// variant "center": dialog card in the middle of the screen (task detail, day lists).
// variant "bottom": slides up from the bottom (lists).
// variant "full": full-height panel (AI review flows).
// All stay inside the app's centered max-w-2xl column on wide screens.
export default function Sheet({ open, onClose, title, subtitle, variant = 'bottom', headerRight, footer, children }) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const panelClass =
    variant === 'full'
      ? 'h-full w-full max-w-2xl animate-slide-up'
      : variant === 'center'
        ? 'max-h-[85vh] w-full max-w-lg rounded-3xl animate-pop'
        : 'mt-auto max-h-[88vh] w-full max-w-2xl rounded-t-3xl animate-slide-up';

  return (
    <div
      className={
        'fixed inset-0 z-50 flex flex-col ' +
        (variant === 'center' ? 'items-center justify-center p-4' : '')
      }
    >
      <div
        className="absolute inset-0 bg-black/40 animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative mx-auto flex flex-col bg-white shadow-2xl ${panelClass}`}
        role="dialog"
        aria-modal="true"
      >
        {variant === 'bottom' && (
          <div className="flex justify-center pt-2.5 pb-1">
            <div className="h-1.5 w-10 rounded-full bg-zinc-200" />
          </div>
        )}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-zinc-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 4l10 10M14 4L4 14" />
              </svg>
            </button>
          </div>
        </div>
        <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-zinc-100 bg-white px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}
