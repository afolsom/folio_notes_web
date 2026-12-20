import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, FilePlus, Link2, Search } from 'lucide-react';
import type { BacklinkMention, NoteRef, OutgoingLinkItem } from '../data/vaultModels';
import { ModalShell } from './ModalShell';

export function NoteLinkPickerSheet({
  open,
  onClose,
  allNotes,
  currentNoteId,
  initialQuery = '',
  selectedText = '',
  onSelectNote,
  onCreateAndLink,
}: {
  open: boolean;
  onClose: () => void;
  allNotes: NoteRef[];
  currentNoteId: string;
  initialQuery?: string;
  selectedText?: string;
  onSelectNote: (note: NoteRef) => void;
  onCreateAndLink: (title: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    if (open) setQuery(initialQuery);
  }, [open, initialQuery]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allNotes
      .filter((n) => n.id !== currentNoteId)
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.folderDisplayName.toLowerCase().includes(q))
      .slice(0, 30);
  }, [allNotes, currentNoteId, query]);

  const cleanQuery = query.trim();
  const hasExactMatch = filtered.some((n) => n.title.toLowerCase() === cleanQuery.toLowerCase());

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Link to Note"
      subtitle={selectedText ? `Linking "${selectedText}"` : 'Insert a [[wiki-link]] to another note'}
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search note title or type a new one…"
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-sm text-[var(--folio-ink)]"
          />
        </div>

        {cleanQuery && !hasExactMatch && (
          <button
            type="button"
            onClick={() => {
              onCreateAndLink(cleanQuery);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)] text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <FilePlus className="w-4 h-4 shrink-0" />
            <span className="truncate">Create & link “{cleanQuery}”</span>
          </button>
        )}

        <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline)] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[var(--folio-ink-muted)]">
              No matching notes found.
            </div>
          ) : (
            filtered.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => {
                  onSelectNote(note);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--folio-surface-container)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--folio-ink)] truncate">{note.title}</div>
                  <div className="text-[11px] text-[var(--folio-ink-muted)] truncate">{note.folderDisplayName}</div>
                </div>
                <Link2 className="w-3.5 h-3.5 text-[var(--folio-primary)] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export function NoteConnectionsSection({
  outgoingLinks,
  backlinks,
  onOpenNote,
  onOpenOrCreateTitle,
}: {
  outgoingLinks: OutgoingLinkItem[];
  backlinks: BacklinkMention[];
  onOpenNote: (note: NoteRef) => void;
  onOpenOrCreateTitle: (title: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const total = outgoingLinks.length + backlinks.length;
  if (total === 0) return null;

  return (
    <section className="mt-8 pt-5 border-t border-[var(--folio-outline-variant)]">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between gap-2 py-1 text-left group"
      >
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[var(--folio-primary)]" />
          <span className="text-xs uppercase tracking-wider font-semibold text-[var(--folio-ink-muted)]">
            Connections
          </span>
          <span className="font-mono-code tabular-nums text-[11px] px-2 py-0.5 rounded-full bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]">
            {total}
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-[var(--folio-ink-subtle)]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--folio-ink-subtle)]" />
        )}
      </button>

      {expanded && (
        <div className="mt-3 space-y-4">
          {outgoingLinks.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--folio-ink-subtle)]">
                Outgoing links ({outgoingLinks.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {outgoingLinks.map((item) => (
                  <button
                    key={item.targetTitle}
                    type="button"
                    onClick={() => {
                      if (item.resolvedNote) onOpenNote(item.resolvedNote);
                      else onOpenOrCreateTitle(item.targetTitle);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                      item.resolvedNote
                        ? 'bg-[var(--folio-wikilink-bg)] text-[var(--folio-link-ink)] border-[var(--folio-link-ink)]/20 hover:opacity-85'
                        : 'bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)] border-dashed border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
                    }`}
                  >
                    <span>{item.displayLabel}</span>
                    <ArrowUpRight className="w-3 h-3 opacity-70" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {backlinks.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--folio-ink-subtle)]">
                Linked mentions ({backlinks.length})
              </div>
              <div className="grid gap-2">
                {backlinks.map((mention) => (
                  <button
                    key={mention.sourceNote.id}
                    type="button"
                    onClick={() => onOpenNote(mention.sourceNote)}
                    className="w-full text-left p-3 rounded-2xl bg-[var(--folio-surface-container)]/65 border border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--folio-ink)] truncate">
                        {mention.sourceNote.title}
                      </span>
                      <span className="font-mono-code tabular-nums text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--folio-wikilink-bg)] text-[var(--folio-link-ink)] shrink-0">
                        {mention.mentionCount}×
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--folio-ink-subtle)] mt-0.5">
                      {mention.sourceNote.folderDisplayName}
                    </div>
                    {mention.contextSnippets.map((snippet, idx) => (
                      <p
                        key={idx}
                        className="text-xs text-[var(--folio-ink-muted)] mt-1.5 pl-2.5 border-l-2 border-[var(--folio-primary)]/40 line-clamp-2"
                      >
                        {snippet}
                      </p>
                    ))}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function BacklinksOverviewSheet({
  open,
  onClose,
  noteTitle,
  backlinks,
  outgoingLinks,
  onOpenNote,
  onOpenOrCreateTitle,
}: {
  open: boolean;
  onClose: () => void;
  noteTitle: string;
  backlinks: BacklinkMention[];
  outgoingLinks: OutgoingLinkItem[];
  onOpenNote: (note: NoteRef) => void;
  onOpenOrCreateTitle: (title: string) => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Backlinks & Outgoing"
      subtitle={noteTitle}
    >
      {backlinks.length === 0 && outgoingLinks.length === 0 ? (
        <p className="text-sm text-[var(--folio-ink-muted)] py-6 text-center">
          No connections yet. Type <code className="font-mono-code">[[Note Title]]</code> in any note to link it here.
        </p>
      ) : (
        <div className="-mt-6">
          <NoteConnectionsSection
            outgoingLinks={outgoingLinks}
            backlinks={backlinks}
            onOpenNote={(n) => {
              onClose();
              onOpenNote(n);
            }}
            onOpenOrCreateTitle={(t) => {
              onClose();
              onOpenOrCreateTitle(t);
            }}
          />
        </div>
      )}
    </ModalShell>
  );
}
