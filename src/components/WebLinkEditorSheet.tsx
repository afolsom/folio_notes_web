import { useEffect, useState } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { normalizeBrowserUrl, type WebLinkDraft } from '../markdown/markdownLinkEngine';
import { ModalShell } from './ModalShell';

export function WebLinkEditorSheet({
  open,
  draft,
  onClose,
  onApply,
}: {
  open: boolean;
  draft: WebLinkDraft | null;
  onClose: () => void;
  onApply: (name: string, url: string) => void;
}) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (open && draft) {
      setName(draft.initialName);
      setUrl(draft.initialUrl);
    }
  }, [open, draft]);

  const normalized = normalizeBrowserUrl(url);
  const canSave = Boolean(normalized);

  const submit = () => {
    if (!normalized) return;
    onApply(name, url);
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={draft?.isEditingExisting ? 'Edit Web Link' : 'Insert Web Link'}
      maxWidthClass="max-w-sm"
      footer={
        <>
          {normalized && (
            <a
              href={normalized}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-auto inline-flex items-center gap-1 text-xs font-semibold text-[var(--folio-primary)] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-sm font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={submit}
            className="px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-sm font-semibold disabled:opacity-40"
          >
            {draft?.isEditingExisting ? 'Update' : 'Insert'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-[var(--folio-ink-muted)] mb-1">
            Display label (optional)
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Documentation"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[var(--folio-ink-muted)] mb-1">
            URL
          </label>
          <div className="relative">
            <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)]" />
            <input
              type="url"
              autoFocus
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canSave) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder="https://example.com"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)] font-mono-code"
            />
          </div>
          {url.trim() && !normalized && (
            <p className="text-[11px] text-[var(--folio-error)] mt-1">
              Enter a valid web address (http://, https://, or domain.com).
            </p>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
