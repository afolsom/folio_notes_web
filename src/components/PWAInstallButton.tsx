import { useState } from 'react';
import { CheckCircle2, Download, Laptop, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell } from './ModalShell';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed standalone app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Install FolioNotes for offline use"
        aria-label="Install FolioNotes for offline use"
        className={
          compact
            ? 'p-2 rounded-full text-[var(--folio-primary)] bg-[var(--folio-primary-container)]/75 hover:bg-[var(--folio-primary-container)] transition-colors shrink-0'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-xs font-semibold shadow-xs hover:opacity-90 transition-opacity shrink-0'
        }
      >
        <Download className={compact ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {!compact && <span>Install</span>}
      </button>

      <ModalShell
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install FolioNotes Offline"
        subtitle="Add FolioNotes to your computer or phone to launch it like a native app without internet."
        maxWidthClass="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold hover:opacity-90"
          >
            Got it
          </button>
        }
      >
        <div className="space-y-3.5 text-sm text-[var(--folio-ink)]">
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-[var(--folio-primary-container)]/50 border border-[var(--folio-primary)]/20">
            <CheckCircle2 className="w-4 h-4 text-[var(--folio-primary)] mt-0.5 shrink-0" />
            <p className="text-xs leading-relaxed text-[var(--folio-on-primary-container)]">
              Offline caching is enabled. All your notes are saved locally in your browser and stay available even with no connection.
            </p>
          </div>

          {isIOS ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--folio-ink)]">
                <Smartphone className="w-4 h-4 text-[var(--folio-secondary)]" />
                iPhone / iPad (Safari)
              </div>
              <ol className="text-xs text-[var(--folio-ink-muted)] space-y-1.5 pl-4 list-decimal leading-relaxed">
                <li>
                  Tap the <strong className="text-[var(--folio-ink)] inline-flex items-center gap-0.5"><Share className="w-3 h-3" /> Share</strong> button in Safari.
                </li>
                <li>Scroll down and tap <strong className="text-[var(--folio-ink)]">Add to Home Screen</strong>.</li>
                <li>Tap <strong className="text-[var(--folio-ink)]">Add</strong> to finish installing.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--folio-ink)]">
                  <Laptop className="w-4 h-4 text-[var(--folio-primary)]" />
                  Chrome / Edge (Desktop)
                </div>
                <p className="text-xs text-[var(--folio-ink-muted)] leading-relaxed pl-6">
                  Click the install icon in the right side of the address bar, or open the browser menu and select <strong className="text-[var(--folio-ink)]">Install FolioNotes</strong>.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--folio-ink)]">
                  <Laptop className="w-4 h-4 text-[var(--folio-secondary)]" />
                  Safari (macOS)
                </div>
                <p className="text-xs text-[var(--folio-ink-muted)] leading-relaxed pl-6">
                  Choose <strong className="text-[var(--folio-ink)]">File → Add to Dock…</strong> from the top menu bar.
                </p>
              </div>
            </div>
          )}

          {isInIframe && (
            <p className="text-[11px] text-[var(--folio-ink-muted)] border-t border-[var(--folio-outline-variant)] pt-2.5 leading-relaxed">
              Tip: Open your published GitHub Pages site directly in a regular browser tab for one-click installation.
            </p>
          )}
        </div>
      </ModalShell>
    </>
  );
}
