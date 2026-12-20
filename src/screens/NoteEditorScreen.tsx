import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Eye,
  FilePlus2,
  Folder,
  Link2,
  Loader2,
  MoreVertical,
  Plus,
} from 'lucide-react';
import type { NoteRef } from '../data/vaultModels';
import type { FolioStore } from '../hooks/useFolioStore';
import {
  applyCodeBlockWithLanguage,
  applyMarkdownAction,
  computeActiveFormattingState,
  replaceOrInsertMathEquation,
  type MarkdownAction,
} from '../markdown/markdownFormatEngine';
import { applyDateMention, prepareDateDraft, type DatePickerDraft } from '../markdown/markdownDateEngine';
import { applyWebLink, prepareWebLinkDraft, type WebLinkDraft } from '../markdown/markdownLinkEngine';
import {
  deleteMarkdownTable,
  deleteTableColumn,
  deleteTableRow,
  insertStarterTable,
  insertTableColumn,
  insertTableRow,
  parseDocumentSegments,
  setTableColumnAlignment,
  updateTableCell,
  type ActiveMarkdownTableCell,
  type TableColumnAlignment,
} from '../markdown/markdownTableEngine';
import { applyWikiLink, insertOrCompleteWikiLink, prepareWikiLinkDraft, type WikiLinkDraft } from '../markdown/wikiLinkEngine';
import { countMarkdownWords } from '../table/tableEngine';
import { BacklinksOverviewSheet, NoteConnectionsSection, NoteLinkPickerSheet } from '../components/BacklinksComponents';
import { InlineMarkdownTableEditor } from '../components/InlineMarkdownTableEditor';
import { NoteLabelPill, NoteLabelPickerSheet } from '../components/LabelComponents';
import { MarkdownDatePickerDialog } from '../components/MarkdownDatePickerDialog';
import { MarkdownFormattingToolbar } from '../components/MarkdownToolbar';
import { ProseMarkdownBlock } from '../components/ProseMarkdownBlock';
import { TemplatePickerSheet } from '../components/TemplateComponents';
import { WebLinkEditorSheet } from '../components/WebLinkEditorSheet';

const VisualMathEditorSheet = lazy(() =>
  import('../components/VisualMathEditorSheet').then((m) => ({ default: m.VisualMathEditorSheet }))
);

export function NoteEditorScreen({
  store,
  showBackButton,
  onOpenNoteActions,
  onOpenTemplatesFolder,
}: {
  store: FolioStore;
  showBackButton: boolean;
  onOpenNoteActions: (note: NoteRef) => void;
  onOpenTemplatesFolder: () => void;
}) {
  const note = store.activeNote;
  const [selection, setSelection] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [pendingSelection, setPendingSelection] = useState<{ start: number; end: number; nonce: number } | null>(null);
  const [activeTableCell, setActiveTableCell] = useState<ActiveMarkdownTableCell | null>(null);
  const nonceRef = useRef(0);
  const bodyRef = useRef(store.editorBody);
  const selectionRef = useRef(selection);
  bodyRef.current = store.editorBody;
  selectionRef.current = selection;

  // Modals
  const [showLabels, setShowLabels] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showBacklinks, setShowBacklinks] = useState(false);
  const [wikiLinkDraft, setWikiLinkDraft] = useState<WikiLinkDraft | null>(null);
  const [webLinkDraft, setWebLinkDraft] = useState<WebLinkDraft | null>(null);
  const [dateDraft, setDateDraft] = useState<DatePickerDraft | null>(null);
  const [mathModal, setMathModal] = useState<{
    open: boolean;
    latex: string;
    isBlock: boolean;
    isEditingExisting: boolean;
    rangeStart: number;
    rangeEnd: number;
  }>({
    open: false,
    latex: '',
    isBlock: false,
    isEditingExisting: false,
    rangeStart: 0,
    rangeEnd: 0,
  });

  // Reset editor-local UI state whenever active note changes
  useEffect(() => {
    setSelection({ start: 0, end: 0 });
    setPendingSelection(null);
    setActiveTableCell(null);
    setShowLabels(false);
    setShowTemplates(false);
    setShowBacklinks(false);
    setWikiLinkDraft(null);
    setWebLinkDraft(null);
    setDateDraft(null);
    setMathModal({
      open: false,
      latex: '',
      isBlock: false,
      isEditingExisting: false,
      rangeStart: 0,
      rangeEnd: 0,
    });
  }, [note?.id]);

  const segments = useMemo(() => parseDocumentSegments(store.editorBody), [store.editorBody]);
  const wordCount = useMemo(() => countMarkdownWords(store.editorBody), [store.editorBody]);
  const activeFormatting = useMemo(
    () => computeActiveFormattingState(store.editorBody, selection.start),
    [store.editorBody, selection.start]
  );

  // Pick a single matching segment for pendingSelection so boundary offsets don't fire twice
  const pendingSegmentIndex = useMemo(() => {
    if (!pendingSelection) return -1;
    let bestIdx = -1;
    for (const seg of segments) {
      if (seg.kind !== 'prose') continue;
      if (pendingSelection.start >= seg.startOffset && pendingSelection.end <= seg.endOffset) {
        bestIdx = seg.segmentIndex;
        if (seg.text.length > 0) break;
      }
    }
    return bestIdx;
  }, [pendingSelection, segments]);

  const pushSelection = useCallback((start: number, end: number) => {
    nonceRef.current += 1;
    setSelection({ start, end });
    setPendingSelection({ start, end, nonce: nonceRef.current });
  }, []);

  const handleAction = useCallback(
    (action: MarkdownAction) => {
      const sel = selectionRef.current;
      const res = applyMarkdownAction(bodyRef.current, sel.start, sel.end, action);
      store.updateEditorBody(res.text);
      pushSelection(res.selStart, res.selEnd);
    },
    [store, pushSelection]
  );

  const handleSelectCodeLang = useCallback(
    (languageId: string) => {
      const sel = selectionRef.current;
      const res = applyCodeBlockWithLanguage(bodyRef.current, sel.start, sel.end, languageId);
      store.updateEditorBody(res.text);
      pushSelection(res.selStart, res.selEnd);
    },
    [store, pushSelection]
  );

  const handleInsertTable = useCallback(() => {
    const sel = selectionRef.current;
    const res = insertStarterTable(bodyRef.current, sel.start, sel.end, 2, 1);
    store.updateEditorBody(res.text);
    setActiveTableCell(res.focusCell);
    pushSelection(res.cursor, res.cursor);
  }, [store, pushSelection]);

  const handleOpenMathEditor = useCallback(() => {
    const active = activeFormatting.activeMath;
    const sel = selectionRef.current;
    if (active) {
      setMathModal({
        open: true,
        latex: active.latex,
        isBlock: active.isBlock,
        isEditingExisting: true,
        rangeStart: active.rangeStart,
        rangeEnd: active.rangeEnd,
      });
    } else {
      const selectedLatex =
        sel.start !== sel.end ? bodyRef.current.slice(sel.start, sel.end).trim() : '';
      setMathModal({
        open: true,
        latex: selectedLatex,
        isBlock: false,
        isEditingExisting: false,
        rangeStart: sel.start,
        rangeEnd: sel.end,
      });
    }
  }, [activeFormatting.activeMath]);

  const handleApplyMath = useCallback(
    (latex: string, isBlock: boolean) => {
      const clean = latex.trim();
      if (!clean) return;
      const curBody = bodyRef.current;
      if (mathModal.isEditingExisting) {
        const rep = isBlock ? `$$\n${clean}\n$$` : `$${clean.replace(/\n/g, ' ')}$`;
        const next =
          curBody.slice(0, mathModal.rangeStart) +
          rep +
          curBody.slice(mathModal.rangeEnd);
        store.updateEditorBody(next);
        const c = mathModal.rangeStart + rep.length;
        pushSelection(c, c);
      } else {
        const res = replaceOrInsertMathEquation(
          curBody,
          mathModal.rangeStart,
          mathModal.rangeEnd,
          clean,
          isBlock
        );
        store.updateEditorBody(res.text);
        pushSelection(res.selStart, res.selEnd);
      }
    },
    [mathModal, store, pushSelection]
  );

  const handlePickWikiSuggestion = useCallback(
    (target: NoteRef) => {
      const sel = selectionRef.current;
      const res = insertOrCompleteWikiLink(bodyRef.current, sel.start, sel.end, target.title);
      store.updateEditorBody(res.text);
      pushSelection(res.cursor, res.cursor);
    },
    [store, pushSelection]
  );

  const handleCreateWikiSuggestion = useCallback(
    (title: string) => {
      const sel = selectionRef.current;
      const res = insertOrCompleteWikiLink(bodyRef.current, sel.start, sel.end, title);
      store.updateEditorBody(res.text);
      pushSelection(res.cursor, res.cursor);
    },
    [store, pushSelection]
  );

  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void store.flushPendingSaves().then(() => store.showMessage('Saved'));
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'TEXTAREA') {
        if (key === 'b' && !e.shiftKey) {
          e.preventDefault();
          handleAction('BOLD');
        } else if (key === 'i' && !e.shiftKey) {
          e.preventDefault();
          handleAction('ITALIC');
        } else if (key === 'k' && !e.shiftKey) {
          e.preventDefault();
          const sel = selectionRef.current;
          setWebLinkDraft(prepareWebLinkDraft(bodyRef.current, sel.start, sel.end));
        }
      }
    },
    [handleAction, store]
  );

  if (!note) return null;

  const canGoBackHistory = store.noteHistory.length > 0;
  const totalConnections = store.activeBacklinks.length + store.activeOutgoingLinks.length;

  return (
    <div
      onKeyDown={handleEditorKeyDown}
      className="flex flex-col h-full bg-[var(--folio-surface-lowest)] text-[var(--folio-ink)]"
    >
      {/* Top Bar */}
      <header className="shrink-0 h-14 px-3 flex items-center justify-between gap-2 border-b border-[var(--folio-outline-variant)] bg-[var(--folio-paper)]/75 backdrop-blur-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          {(showBackButton || canGoBackHistory) && (
            <button
              type="button"
              onClick={() => {
                if (canGoBackHistory) void store.navigateBackNoteHistory();
                else void store.closeEditor();
              }}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-xs font-medium text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors shrink-0"
              title={canGoBackHistory ? `Back to ${store.noteHistory[0].title}` : 'Back to notes'}
            >
              <ArrowLeft className="w-4 h-4" />
              {canGoBackHistory && (
                <span className="max-w-[110px] truncate hidden sm:inline">{store.noteHistory[0].title}</span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTemplates(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[var(--folio-surface-container)] text-xs font-medium text-[var(--folio-ink-muted)] hover:text-[var(--folio-primary)] transition-colors shrink-0"
            title="Insert template"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Templates</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Save status pill */}
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium text-[var(--folio-ink-muted)]">
            {store.saveStatus === 'saving' ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-[var(--folio-primary)]" />
                <span className="hidden sm:inline">Saving…</span>
              </>
            ) : store.saveStatus === 'unsaved' ? (
              <span className="text-[var(--folio-secondary)]">Unsaved</span>
            ) : (
              <>
                <CheckCircle2 className="w-3 h-3 text-[var(--folio-primary)]" />
                <span className="hidden sm:inline">Saved</span>
              </>
            )}
          </span>

          {/* Live Reader / Source Mode Toggle */}
          <div className="flex items-center p-0.5 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline-variant)]">
            <button
              type="button"
              onClick={() => store.setIsSourceMode(false)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                !store.isSourceMode
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span className="hidden sm:inline">Reader</span>
            </button>
            <button
              type="button"
              onClick={() => store.setIsSourceMode(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                store.isSourceMode
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
            >
              <Code2 className="w-3 h-3" />
              <span className="hidden sm:inline">Source</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenNoteActions(note)}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)]"
            aria-label="Note actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Scrollable Editor Canvas */}
      <div className="flex-1 overflow-y-auto folio-scroll">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 pt-6 pb-20">
          {/* Editable Title */}
          <input
            type="text"
            value={store.editorTitle}
            onChange={(e) => store.updateEditorTitle(e.target.value)}
            onBlur={() => void store.flushPendingSaves()}
            placeholder="Untitled Note"
            className="w-full bg-transparent font-editorial text-[30px] sm:text-[34px] leading-tight font-semibold tracking-tight text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none"
          />

          {/* Metadata row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[var(--folio-ink-muted)]">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--folio-surface-container)] text-[var(--folio-ink-muted)]">
              <Folder className="w-3 h-3 text-[var(--folio-folder-icon)]" />
              {note.folderDisplayName}
            </span>
            <span className="tabular-nums font-mono-code text-[11px] text-[var(--folio-ink-subtle)]">
              {wordCount} word{wordCount === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => setShowBacklinks(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--folio-wikilink-bg)]/70 text-[var(--folio-link-ink)] text-[11px] font-semibold tabular-nums hover:opacity-85 transition-opacity"
            >
              <Link2 className="w-3 h-3" />
              {totalConnections} link{totalConnections === 1 ? '' : 's'}
            </button>
          </div>

          {/* Labels Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 pb-4 border-b border-[var(--folio-outline-variant)]">
            {store.editorLabels.map((label) => (
              <NoteLabelPill
                key={label}
                label={label}
                onRemove={() => {
                  const next = store.editorLabels.filter((l) => l.toLowerCase() !== label.toLowerCase());
                  void store.updateNoteLabels(note, next);
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => setShowLabels(true)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-dashed border-[var(--folio-outline)] text-xs font-medium text-[var(--folio-ink-muted)] hover:border-[var(--folio-primary)] hover:text-[var(--folio-primary)] transition-colors"
            >
              <Plus className="w-3 h-3" />
              Label
            </button>
          </div>

          {/* Body Content */}
          <div className="mt-5 space-y-2">
            {store.isSourceMode ? (
              <ProseMarkdownBlock
                text={store.editorBody}
                isSourceMode
                allNotes={store.allVaultNotes}
                selectionRange={pendingSelection}
                onChange={(next, s, e) => {
                  store.updateEditorBody(next);
                  setSelection({ start: s, end: e });
                }}
                onSelectionChange={(s, e) => setSelection({ start: s, end: e })}
                onUndoShortcut={store.undoEditor}
                onRedoShortcut={store.redoEditor}
                onOpenWikiLink={(t) => void store.openOrCreateNoteByTitle(t)}
                onOpenMathAtRange={(rs, re, latex, isBlock) =>
                  setMathModal({ open: true, latex, isBlock, isEditingExisting: true, rangeStart: rs, rangeEnd: re })
                }
                onOpenDateAtRange={(rs, re) =>
                  setDateDraft(prepareDateDraft(store.editorBody, rs, re))
                }
              />
            ) : (
              segments.map((seg) => {
                if (seg.kind === 'table') {
                  const table = seg.table;
                  return (
                    <InlineMarkdownTableEditor
                      key={`tbl-${seg.tableIndex}-${table.startOffset}`}
                      table={table}
                      activeCell={activeTableCell}
                      onFocusCell={setActiveTableCell}
                      onChangeCell={(row, col, val) => {
                        const res = updateTableCell(bodyRef.current, table.startOffset, row, col, val);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onAddRow={(afterRow) => {
                        const res = insertTableRow(bodyRef.current, table.startOffset, afterRow);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onDeleteRow={(row) => {
                        const res = deleteTableRow(bodyRef.current, table.startOffset, row);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onAddColumn={(afterCol) => {
                        const activeRow = activeTableCell?.tableStartOffset === table.startOffset ? activeTableCell.rowIndex : 0;
                        const res = insertTableColumn(bodyRef.current, table.startOffset, afterCol, activeRow);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onDeleteColumn={(col) => {
                        const activeRow = activeTableCell?.tableStartOffset === table.startOffset ? activeTableCell.rowIndex : 0;
                        const res = deleteTableColumn(bodyRef.current, table.startOffset, col, activeRow);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onSetAlignment={(col, align: TableColumnAlignment) => {
                        const activeRow = activeTableCell?.tableStartOffset === table.startOffset ? activeTableCell.rowIndex : 0;
                        const res = setTableColumnAlignment(bodyRef.current, table.startOffset, col, align, activeRow);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(res.focusCell);
                      }}
                      onDeleteTable={() => {
                        const res = deleteMarkdownTable(bodyRef.current, table.startOffset);
                        store.updateEditorBody(res.text);
                        setActiveTableCell(null);
                      }}
                    />
                  );
                }

                const segPending =
                  pendingSelection && seg.segmentIndex === pendingSegmentIndex
                    ? {
                        start: pendingSelection.start - seg.startOffset,
                        end: pendingSelection.end - seg.startOffset,
                        nonce: pendingSelection.nonce,
                      }
                    : null;

                return (
                  <ProseMarkdownBlock
                    key={`seg-${seg.segmentIndex}-${seg.startOffset}`}
                    text={seg.text}
                    isSourceMode={false}
                    isFirstSegment={seg.segmentIndex === 0}
                    allNotes={store.allVaultNotes}
                    selectionRange={segPending}
                    onChange={(nextSeg, s, e) => {
                      const curBody = bodyRef.current;
                      const lead = seg.needsLeadingNewlineOnInsert && nextSeg ? '\n' : '';
                      const nextFull =
                        curBody.slice(0, seg.startOffset) +
                        lead +
                        nextSeg +
                        curBody.slice(seg.endOffset);
                      store.updateEditorBody(nextFull);
                      setSelection({
                        start: seg.startOffset + lead.length + s,
                        end: seg.startOffset + lead.length + e,
                      });
                    }}
                    onSelectionChange={(s, e) =>
                      setSelection({ start: seg.startOffset + s, end: seg.startOffset + e })
                    }
                    onUndoShortcut={store.undoEditor}
                    onRedoShortcut={store.redoEditor}
                    onOpenWikiLink={(t) => void store.openOrCreateNoteByTitle(t)}
                    onOpenMathAtRange={(rs, re, latex, isBlock) =>
                      setMathModal({
                        open: true,
                        latex,
                        isBlock,
                        isEditingExisting: true,
                        rangeStart: seg.startOffset + rs,
                        rangeEnd: seg.startOffset + re,
                      })
                    }
                    onOpenDateAtRange={(rs, re) =>
                      setDateDraft(prepareDateDraft(bodyRef.current, seg.startOffset + rs, seg.startOffset + re))
                    }
                  />
                );
              })
            )}
          </div>

          {/* Connections Section */}
          <NoteConnectionsSection
            outgoingLinks={store.activeOutgoingLinks}
            backlinks={store.activeBacklinks}
            onOpenNote={(target) => void store.openNote(target, { pushHistory: true })}
            onOpenOrCreateTitle={(title) => void store.openOrCreateNoteByTitle(title)}
          />
        </div>
      </div>

      {/* Formatting Toolbar */}
      <MarkdownFormattingToolbar
        activeState={activeFormatting}
        canUndo={store.canUndo}
        canRedo={store.canRedo}
        allNotes={store.allVaultNotes}
        currentNoteId={note.id}
        onUndo={store.undoEditor}
        onRedo={store.redoEditor}
        onAction={handleAction}
        onSelectCodeLanguage={handleSelectCodeLang}
        onOpenMathEditor={handleOpenMathEditor}
        onInsertTable={handleInsertTable}
        onOpenDatePicker={() => setDateDraft(prepareDateDraft(store.editorBody, selection.start, selection.end))}
        onOpenWebLinkEditor={() => setWebLinkDraft(prepareWebLinkDraft(store.editorBody, selection.start, selection.end))}
        onOpenWikiLinkPicker={() => setWikiLinkDraft(prepareWikiLinkDraft(store.editorBody, selection.start, selection.end))}
        onPickWikiSuggestion={handlePickWikiSuggestion}
        onCreateWikiSuggestion={handleCreateWikiSuggestion}
      />

      {/* Editor Modals */}
      <NoteLabelPickerSheet
        open={showLabels}
        onClose={() => setShowLabels(false)}
        noteTitle={store.editorTitle}
        availableLabels={store.availableLabels}
        selectedLabels={store.editorLabels}
        onToggleLabel={(label) => {
          const exists = store.editorLabels.some((l) => l.toLowerCase() === label.toLowerCase());
          const next = exists
            ? store.editorLabels.filter((l) => l.toLowerCase() !== label.toLowerCase())
            : [...store.editorLabels, label];
          void store.updateNoteLabels(note, next);
        }}
        onAddNewLabel={(raw) => {
          const added = store.addCustomLabel(raw);
          if (added && !store.editorLabels.some((l) => l.toLowerCase() === added.toLowerCase())) {
            void store.updateNoteLabels(note, [...store.editorLabels, added]);
          }
        }}
      />

      <TemplatePickerSheet
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        templates={store.templateNotes}
        mode="insert"
        onSelectTemplate={(t) => void store.applyTemplateToActiveNote(t)}
        onOpenTemplatesFolder={onOpenTemplatesFolder}
      />

      <BacklinksOverviewSheet
        open={showBacklinks}
        onClose={() => setShowBacklinks(false)}
        noteTitle={store.editorTitle}
        backlinks={store.activeBacklinks}
        outgoingLinks={store.activeOutgoingLinks}
        onOpenNote={(t) => void store.openNote(t, { pushHistory: true })}
        onOpenOrCreateTitle={(title) => void store.openOrCreateNoteByTitle(title)}
      />

      {wikiLinkDraft && (
        <NoteLinkPickerSheet
          open={Boolean(wikiLinkDraft)}
          onClose={() => setWikiLinkDraft(null)}
          allNotes={store.allVaultNotes}
          currentNoteId={note.id}
          initialQuery={wikiLinkDraft.initialQuery}
          selectedText={wikiLinkDraft.selectedText}
          onSelectNote={(target) => {
            const res = applyWikiLink(bodyRef.current, target.title, wikiLinkDraft);
            store.updateEditorBody(res.text);
            pushSelection(res.cursor, res.cursor);
          }}
          onCreateAndLink={(title) => {
            const res = applyWikiLink(bodyRef.current, title, wikiLinkDraft);
            store.updateEditorBody(res.text);
            pushSelection(res.cursor, res.cursor);
          }}
        />
      )}

      <WebLinkEditorSheet
        open={Boolean(webLinkDraft)}
        draft={webLinkDraft}
        onClose={() => setWebLinkDraft(null)}
        onApply={(name, url) => {
          if (!webLinkDraft) return;
          const res = applyWebLink(bodyRef.current, name, url, webLinkDraft.replaceStart, webLinkDraft.replaceEnd);
          store.updateEditorBody(res.text);
          pushSelection(res.cursor, res.cursor);
        }}
      />

      <MarkdownDatePickerDialog
        open={Boolean(dateDraft)}
        draft={dateDraft}
        onClose={() => setDateDraft(null)}
        onApply={(day, isReminder) => {
          if (!dateDraft) return;
          const res = applyDateMention(bodyRef.current, day, dateDraft.replaceStart, dateDraft.replaceEnd, isReminder);
          store.updateEditorBody(res.text);
          pushSelection(res.cursor, res.cursor);
        }}
      />

      {mathModal.open && (
        <Suspense fallback={null}>
          <VisualMathEditorSheet
            open={mathModal.open}
            initialLatex={mathModal.latex}
            initialIsBlock={mathModal.isBlock}
            isEditingExisting={mathModal.isEditingExisting}
            onClose={() => setMathModal((m) => ({ ...m, open: false }))}
            onApply={handleApplyMath}
          />
        </Suspense>
      )}
    </div>
  );
}
