import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const openModalStack: string[] = [];

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-md',
  children,
  footer,
}: ModalShellProps) {
  const modalId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    openModalStack.push(modalId);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openModalStack[openModalStack.length - 1] === modalId) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) openModalStack.splice(idx, 1);
    };
  }, [open, modalId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline)] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-folio-in`}
      >
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-[var(--folio-outline-variant)] shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="font-editorial text-xl font-semibold text-[var(--folio-ink)] leading-tight truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--folio-ink-muted)] mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 -mr-2 -mt-1 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto folio-scroll px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--folio-outline-variant)] bg-[var(--folio-surface-container)]/45 shrink-0 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
