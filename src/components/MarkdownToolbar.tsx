import {
  Bell,
  Bold,
  Calendar,
  CheckSquare,
  Code,
  FileCode2,
  Globe,
  Indent,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Outdent,
  Plus,
  Quote,
  Redo2,
  Sigma,
  Strikethrough,
  Table2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import type { NoteRef } from '../data/vaultModels';
import { CODE_LANGUAGES, codeLanguageFromTag } from '../markdown/codeSyntaxHighlighter';
import type { ActiveFormattingState, MarkdownAction } from '../markdown/markdownFormatEngine';
import { LatexEquationView } from './LatexEquationView';

export function MarkdownFormattingToolbar({
  activeState,
  canUndo,
  canRedo,
  allNotes,
  currentNoteId,
  onUndo,
  onRedo,
  onAction,
  onSelectCodeLanguage,
  onOpenMathEditor,
  onInsertTable,
  onOpenDatePicker,
  onOpenWebLinkEditor,
  onOpenWikiLinkPicker,
  onPickWikiSuggestion,
  onCreateWikiSuggestion,
}: {
  activeState: ActiveFormattingState;
  canUndo: boolean;
  canRedo: boolean;
  allNotes: NoteRef[];
  currentNoteId: string;
  onUndo: () => void;
  onRedo: () => void;
  onAction: (action: MarkdownAction) => void;
  onSelectCodeLanguage: (languageId: string) => void;
  onOpenMathEditor: () => void;
  onInsertTable: () => void;
  onOpenDatePicker: () => void;
  onOpenWebLinkEditor: () => void;
  onOpenWikiLinkPicker: () => void;
  onPickWikiSuggestion: (note: NoteRef) => void;
  onCreateWikiSuggestion: (title: string) => void;
}) {
  const wikiSuggestions = useMemo(() => {
    const q = activeState.activeWikiLinkQuery?.query.trim().toLowerCase() ?? '';
    if (!activeState.activeWikiLinkQuery) return [];
    return allNotes
      .filter((n) => n.id !== currentNoteId)
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.folderDisplayName.toLowerCase().includes(q))
      .slice(0, 8);
  }, [activeState.activeWikiLinkQuery, allNotes, currentNoteId]);

  const activeQueryText = activeState.activeWikiLinkQuery?.query.trim() ?? '';
  const hasExactWikiMatch = wikiSuggestions.some(
    (n) => n.title.toLowerCase() === activeQueryText.toLowerCase()
  );

  const btnClass = (active = false, disabled = false) =>
    `shrink-0 inline-flex items-center justify-center min-w-[34px] h-8 px-1.5 rounded-lg text-xs font-semibold transition-colors ${
      disabled
        ? 'opacity-35 cursor-not-allowed text-[var(--folio-ink-muted)]'
        : active
        ? 'bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)]'
        : 'text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)]'
    }`;

  // Prevent toolbar taps from blurring the active textarea so selection stays intact
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  const currentCodeMeta = codeLanguageFromTag(activeState.codeBlockLanguage);

  return (
    <div
      data-folio-toolbar
      className="shrink-0 border-t border-[var(--folio-outline-variant)] bg-[var(--folio-surface-low)]/95 backdrop-blur-xs"
    >
      {/* Contextual Strip 1: Wiki-link Autocomplete */}
      {activeState.activeWikiLinkQuery && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[var(--folio-outline-variant)] overflow-x-auto no-scrollbar bg-[var(--folio-wikilink-bg)]/45">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--folio-link-ink)] shrink-0 mr-1">
            Link Note
          </span>
          {activeQueryText && !hasExactWikiMatch && (
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => onCreateWikiSuggestion(activeQueryText)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-xs font-semibold"
            >
              <Plus className="w-3 h-3" />
              Create [[{activeQueryText}]]
            </button>
          )}
          {wikiSuggestions.map((note) => (
            <button
              key={note.id}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => onPickWikiSuggestion(note)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--folio-surface-lowest)] border border-[var(--folio-link-ink)]/25 text-xs font-medium text-[var(--folio-link-ink)] hover:border-[var(--folio-primary)]"
            >
              <Link2 className="w-3 h-3 opacity-70" />
              {note.title}
            </button>
          ))}
        </div>
      )}

      {/* Contextual Strip 2: Live Math Preview */}
      {activeState.activeMath && (
        <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-b border-[var(--folio-outline-variant)] bg-[var(--folio-math-bg)]/80">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--folio-math-command)] shrink-0">
              {activeState.activeMath.isBlock ? 'Display Math' : 'Inline Math'}
            </span>
            <LatexEquationView latex={activeState.activeMath.latex} size="xs" />
          </div>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={onOpenMathEditor}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-[11px] font-semibold"
          >
            <Sigma className="w-3 h-3" />
            Visual Editor
          </button>
        </div>
      )}

      {/* Contextual Strip 3: Code Language Picker */}
      {activeState.isCodeBlock && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-[var(--folio-outline-variant)] overflow-x-auto no-scrollbar bg-[var(--folio-code-bg)]/60">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)] shrink-0 mr-1">
            Code
          </span>
          {CODE_LANGUAGES.map((lang) => {
            const selected = currentCodeMeta.id === lang.id;
            return (
              <button
                key={lang.id || 'plain'}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => onSelectCodeLanguage(lang.id)}
                className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-mono-code font-semibold border transition-colors ${
                  selected
                    ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)] border-[var(--folio-primary)]'
                    : 'bg-[var(--folio-surface-lowest)] text-[var(--folio-ink-muted)] border-[var(--folio-outline)] hover:border-[var(--folio-primary)]'
                }`}
              >
                {lang.displayName}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Formatting Bar */}
      <div className="flex items-center gap-0.5 px-2.5 py-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onUndo}
          disabled={!canUndo}
          className={btnClass(false, !canUndo)}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onRedo}
          disabled={!canRedo}
          className={btnClass(false, !canRedo)}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('H1')}
          className={btnClass(activeState.headingLevel === 1)}
          title="Heading 1"
        >
          H1
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('H2')}
          className={btnClass(activeState.headingLevel === 2)}
          title="Heading 2"
        >
          H2
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('H3')}
          className={btnClass(activeState.headingLevel === 3)}
          title="Heading 3"
        >
          H3
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('BOLD')}
          className={btnClass(activeState.isBold)}
          title="Bold"
          aria-label="Bold"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('ITALIC')}
          className={btnClass(activeState.isItalic)}
          title="Italic"
          aria-label="Italic"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('STRIKETHROUGH')}
          className={btnClass(activeState.isStrikethrough)}
          title="Strikethrough"
          aria-label="Strikethrough"
        >
          <Strikethrough className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('BULLET')}
          className={btnClass(activeState.isBullet)}
          title="Bullet list"
          aria-label="Bullet list"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('NUMBERED')}
          className={btnClass(activeState.isNumbered)}
          title="Numbered list"
          aria-label="Numbered list"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('CHECKLIST')}
          className={btnClass(activeState.isChecklist)}
          title="Checklist"
          aria-label="Checklist"
        >
          <CheckSquare className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('QUOTE')}
          className={btnClass(activeState.isQuote)}
          title="Blockquote"
          aria-label="Blockquote"
        >
          <Quote className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('INLINE_CODE')}
          className={btnClass(activeState.isInlineCode)}
          title="Inline code"
          aria-label="Inline code"
        >
          <Code className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('CODE_BLOCK')}
          className={btnClass(activeState.isCodeBlock)}
          title="Code block"
          aria-label="Code block"
        >
          <FileCode2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onOpenMathEditor}
          className={btnClass(Boolean(activeState.activeMath))}
          title="Equation builder (LaTeX)"
          aria-label="Equation builder"
        >
          <Sigma className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onInsertTable}
          className={btnClass(false)}
          title="Insert table"
          aria-label="Insert table"
        >
          <Table2 className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onOpenWikiLinkPicker}
          className={btnClass(Boolean(activeState.activeWikiLinkQuery))}
          title="Link to note [[…]]"
          aria-label="Link to note"
        >
          <Link2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onOpenWebLinkEditor}
          className={btnClass(Boolean(activeState.activeWebLink))}
          title="Insert web link"
          aria-label="Insert web link"
        >
          <Globe className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onOpenDatePicker}
          className={btnClass(Boolean(activeState.activeDate))}
          title="Insert date or reminder"
          aria-label="Insert date or reminder"
        >
          {activeState.activeDate?.isReminder ? (
            <Bell className="w-4 h-4 text-[var(--folio-reminder-ink)]" />
          ) : (
            <Calendar className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('DIVIDER')}
          className={btnClass(false)}
          title="Insert divider"
          aria-label="Insert divider"
        >
          <Minus className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-[var(--folio-outline-variant)] mx-1 shrink-0" />

        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('OUTDENT')}
          className={btnClass(false)}
          title="Outdent"
          aria-label="Outdent"
        >
          <Outdent className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={() => onAction('INDENT')}
          className={btnClass(false)}
          title="Indent"
          aria-label="Indent"
        >
          <Indent className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function ClearFilterChip({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-[var(--folio-secondary)] border border-[var(--folio-secondary)]/35 hover:bg-[var(--folio-secondary-container)]/50 transition-colors"
    >
      <X className="w-3 h-3" />
      Clear
    </button>
  );
}
