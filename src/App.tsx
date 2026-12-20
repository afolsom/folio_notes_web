import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Calendar,
  FolderOpen,
  Moon,
  Network,
  NotebookPen,
  Plus,
  Sun,
  Table2,
} from 'lucide-react';
import { FolioTab, type FolderRef, type NoteRef } from './data/vaultModels';
import { useFolioStore } from './hooks/useFolioStore';
import { EmptyVaultIllustration } from './components/EmptyVaultIllustration';
import { FolderActionsSheet, NoteActionsSheet } from './components/FolioActionSheets';
import { ManageLabelsSheet, NoteLabelPickerSheet } from './components/LabelComponents';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TemplatePickerSheet } from './components/TemplateComponents';
import {
  CreateFolderDialog,
  DailyNotesFolderDialog,
  DeleteConfirmDialog,
  MoveNoteDialog,
  RenameDialog,
  VaultSwitcherSheet,
} from './components/VaultDialogs';
import { FolderBrowserScreen } from './screens/FolderBrowserScreen';
import { NoteEditorScreen } from './screens/NoteEditorScreen';

const TableScreen = lazy(() => import('./screens/TableScreen').then((m) => ({ default: m.TableScreen })));
const CalendarScreen = lazy(() => import('./screens/CalendarScreen').then((m) => ({ default: m.CalendarScreen })));
const MindMapScreen = lazy(() => import('./screens/MindMapScreen').then((m) => ({ default: m.MindMapScreen })));

function PaneLoadingFallback() {
  return (
    <div className="h-full w-full flex items-center justify-center bg-[var(--folio-paper)] text-[var(--folio-ink-muted)] text-xs font-medium">
      Loading view…
    </div>
  );
}

const NAV_ITEMS: Array<{ id: FolioTab; label: string; icon: typeof NotebookPen }> = [
  { id: FolioTab.NOTES, label: 'Notes', icon: NotebookPen },
  { id: FolioTab.TABLE, label: 'Table', icon: Table2 },
  { id: FolioTab.CALENDAR, label: 'Calendar', icon: Calendar },
  { id: FolioTab.MINDMAP, label: 'MindMap', icon: Network },
];

function useIsExpandedViewport(): boolean {
  const [expanded, setExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 840 : true
  );
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 840px)');
    const update = () => setExpanded(mql.matches);
    update();
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, []);
  return expanded;
}

export default function App() {
  const store = useFolioStore();
  const isExpanded = useIsExpandedViewport();

  // Global dialogs / sheets
  const [showVaultSwitcher, setShowVaultSwitcher] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [showManageLabels, setShowManageLabels] = useState(false);
  const [showDailyFolderPicker, setShowDailyFolderPicker] = useState(false);
  const [showTemplateCreate, setShowTemplateCreate] = useState(false);

  const [actionNote, setActionNote] = useState<NoteRef | null>(null);
  const [actionFolder, setActionFolder] = useState<FolderRef | null>(null);
  const [labelsTargetNote, setLabelsTargetNote] = useState<NoteRef | null>(null);
  const [moveTargetNote, setMoveTargetNote] = useState<NoteRef | null>(null);
  const [renameTarget, setRenameTarget] = useState<
    | { kind: 'note'; item: NoteRef }
    | { kind: 'folder'; item: FolderRef }
    | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'note'; item: NoteRef }
    | { kind: 'folder'; item: FolderRef }
    | null
  >(null);

  const handleOpenTemplatesFolder = () => {
    if (store.templateFolderId) {
      store.setActiveTab(FolioTab.NOTES);
      store.setSearchQuery('');
      store.clearLabelFilters();
      void store.loadFolder(store.templateFolderId);
      if (!isExpanded && store.activeNote) void store.closeEditor();
    }
  };

  if (store.isBooting) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[var(--folio-paper)] text-[var(--folio-ink)] gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] flex items-center justify-center font-editorial text-2xl font-bold shadow-sm">
          F
        </div>
        <div className="text-xs font-medium text-[var(--folio-ink-muted)] tracking-wide">
          Opening FolioNotes…
        </div>
      </div>
    );
  }

  const currentFolderName = store.breadcrumbs[store.breadcrumbs.length - 1]?.name ?? 'Vault';

  const renderPrimaryPane = () => {
    switch (store.activeTab) {
      case FolioTab.NOTES:
        return (
          <FolderBrowserScreen
            store={store}
            onOpenVaultSwitcher={() => setShowVaultSwitcher(true)}
            onOpenCreateFolder={() => setShowCreateFolder(true)}
            onOpenManageLabels={() => setShowManageLabels(true)}
            onOpenNoteActions={(n) => setActionNote(n)}
            onOpenFolderActions={(f) => setActionFolder(f)}
            onOpenTemplateCreate={() => setShowTemplateCreate(true)}
          />
        );
      case FolioTab.TABLE:
        return (
          <Suspense fallback={<PaneLoadingFallback />}>
            <TableScreen store={store} onOpenNoteActions={(n) => setActionNote(n)} />
          </Suspense>
        );
      case FolioTab.CALENDAR:
        return (
          <Suspense fallback={<PaneLoadingFallback />}>
            <CalendarScreen
              store={store}
              onOpenDailyFolderPicker={() => setShowDailyFolderPicker(true)}
            />
          </Suspense>
        );
      case FolioTab.MINDMAP:
        return (
          <Suspense fallback={<PaneLoadingFallback />}>
            <MindMapScreen store={store} />
          </Suspense>
        );
    }
  };

  const renderEditorEmptyState = () => (
    <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-[var(--folio-surface-lowest)]">
      <EmptyVaultIllustration className="w-44 h-36 mb-4 opacity-90" />
      <h2 className="font-editorial text-2xl font-semibold text-[var(--folio-ink)]">
        Select a note or create a new one
      </h2>
      <p className="text-sm text-[var(--folio-ink-muted)] mt-1.5 max-w-sm">
        Write in clean Markdown with live formatting, math equations, inline tables, reminders, and connected wiki-links.
      </p>
      <div className="mt-6 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void store.openOrCreateDailyNote()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--folio-secondary-container)] text-[var(--folio-on-secondary-container)] text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <Calendar className="w-4 h-4" />
          Today’s Note
        </button>
        <button
          type="button"
          onClick={() => void store.createNewNote()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          New Note
        </button>
      </div>
    </div>
  );

  // Determine pane widths on expanded desktop
  const primaryWidthClass =
    store.activeTab === FolioTab.NOTES
      ? 'w-[348px] shrink-0'
      : store.activeTab === FolioTab.CALENDAR
      ? 'w-[400px] shrink-0'
      : store.activeNote
      ? 'w-[46%] min-w-[380px] max-w-[660px] shrink-0'
      : 'flex-1';

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--folio-paper)] text-[var(--folio-ink)]">
      {isExpanded ? (
        <>
          {/* Left Navigation Rail */}
          <aside className="w-[74px] shrink-0 h-full flex flex-col items-center justify-between py-4 bg-[var(--folio-surface-low)] border-r border-[var(--folio-outline-variant)]">
            <div className="flex flex-col items-center gap-4 w-full">
              <button
                type="button"
                onClick={() => store.setActiveTab(FolioTab.NOTES)}
                className="w-10 h-10 rounded-2xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] flex items-center justify-center font-editorial text-xl font-bold shadow-xs hover:opacity-95 transition-opacity"
                title="FolioNotes"
              >
                F
              </button>

              <nav className="flex flex-col items-center gap-1.5 w-full px-1.5">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const active = store.activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => store.setActiveTab(id)}
                      className="w-full flex flex-col items-center gap-1 py-1.5 rounded-2xl group transition-colors"
                    >
                      <span
                        className={`w-12 h-8 rounded-full flex items-center justify-center transition-colors ${
                          active
                            ? 'bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)]'
                            : 'text-[var(--folio-ink-muted)] group-hover:bg-[var(--folio-surface-container)] group-hover:text-[var(--folio-ink)]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <span
                        className={`text-[10.5px] font-medium ${
                          active ? 'text-[var(--folio-primary)] font-semibold' : 'text-[var(--folio-ink-muted)]'
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={store.toggleTheme}
                className="p-2.5 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors"
                title={store.isDark ? 'Light mode' : 'Dark mode'}
                aria-label="Toggle theme"
              >
                {store.isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setShowVaultSwitcher(true)}
                className="p-2.5 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-primary)] transition-colors"
                title="Vaults & Storage"
                aria-label="Open vaults & storage"
              >
                <FolderOpen className="w-4 h-4" />
              </button>
            </div>
          </aside>

          {/* Primary Pane */}
          <div className={`${primaryWidthClass} h-full border-r border-[var(--folio-outline-variant)] overflow-hidden`}>
            {renderPrimaryPane()}
          </div>

          {/* Right Editor Pane (always shown on Notes & Calendar; shown when note open on Table & MindMap) */}
          {(store.activeTab === FolioTab.NOTES ||
            store.activeTab === FolioTab.CALENDAR ||
            store.activeNote !== null) && (
            <main className="flex-1 min-w-0 h-full overflow-hidden">
              {store.activeNote ? (
                <NoteEditorScreen
                  store={store}
                  showBackButton={store.activeTab === FolioTab.TABLE || store.activeTab === FolioTab.MINDMAP}
                  onOpenNoteActions={(n) => setActionNote(n)}
                  onOpenTemplatesFolder={handleOpenTemplatesFolder}
                />
              ) : (
                renderEditorEmptyState()
              )}
            </main>
          )}
        </>
      ) : (
        /* Mobile Single-Pane Layout */
        <div className="flex flex-col w-full h-full">
          {store.activeNote ? (
            <NoteEditorScreen
              store={store}
              showBackButton
              onOpenNoteActions={(n) => setActionNote(n)}
              onOpenTemplatesFolder={handleOpenTemplatesFolder}
            />
          ) : (
            <>
              <div className="flex-1 min-h-0 overflow-hidden">{renderPrimaryPane()}</div>
              <nav className="shrink-0 h-16 px-2 flex items-center justify-around bg-[var(--folio-surface-low)] border-t border-[var(--folio-outline-variant)]">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const active = store.activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => store.setActiveTab(id)}
                      className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full"
                    >
                      <span
                        className={`px-4 py-1 rounded-full transition-colors ${
                          active
                            ? 'bg-[var(--folio-primary-container)] text-[var(--folio-on-primary-container)]'
                            : 'text-[var(--folio-ink-muted)]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <span
                        className={`text-[10.5px] font-medium ${
                          active ? 'text-[var(--folio-primary)] font-semibold' : 'text-[var(--folio-ink-muted)]'
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </>
          )}
        </div>
      )}

      {/* Global Dialogs & Action Sheets */}
      <VaultSwitcherSheet
        open={showVaultSwitcher}
        onClose={() => setShowVaultSwitcher(false)}
        activeSource={store.activeSource}
        recentExternalVaults={store.recentExternalVaults}
        dailyPrefDisplay={store.dailyPrefDisplay}
        onSwitchLocal={() => void store.switchToLocalVault()}
        onLinkNewFolder={() => void store.connectExternalFolder()}
        onOpenRecent={(id) => void store.openRecentVault(id)}
        onForgetRecent={store.forgetRecentVault}
        onOpenDailyFolderPicker={() => setShowDailyFolderPicker(true)}
        onExportBackup={() => void store.exportVaultBackup()}
        onImportFiles={(files) => void store.importFiles(files)}
      />

      <CreateFolderDialog
        open={showCreateFolder}
        onClose={() => setShowCreateFolder(false)}
        parentName={currentFolderName}
        onCreate={(name) => void store.createFolderAction(name)}
      />

      <ManageLabelsSheet
        open={showManageLabels}
        onClose={() => setShowManageLabels(false)}
        availableLabels={store.availableLabels}
        onAddLabel={(raw) => {
          const added = store.addCustomLabel(raw);
          if (added) store.showMessage(`Added label "${added}"`);
        }}
        onRemoveCustomLabel={(label) => void store.removeCustomLabel(label)}
      />

      <DailyNotesFolderDialog
        open={showDailyFolderPicker}
        onClose={() => setShowDailyFolderPicker(false)}
        currentDisplayName={store.dailyPrefDisplay}
        targets={store.moveTargets}
        onSelect={(folderId, displayName) => store.setDailyNotesFolder(folderId, displayName)}
      />

      <TemplatePickerSheet
        open={showTemplateCreate}
        onClose={() => setShowTemplateCreate(false)}
        templates={store.templateNotes}
        mode="create"
        onSelectTemplate={(t) => void store.createNoteFromTemplate(t)}
        onOpenTemplatesFolder={handleOpenTemplatesFolder}
      />

      <NoteActionsSheet
        open={Boolean(actionNote)}
        note={actionNote}
        onClose={() => setActionNote(null)}
        onManageLabels={(n) => setLabelsTargetNote(n)}
        onRename={(n) => setRenameTarget({ kind: 'note', item: n })}
        onMove={(n) => setMoveTargetNote(n)}
        onExportMd={(n) => void store.exportNoteMarkdown(n)}
        onDelete={(n) => setDeleteTarget({ kind: 'note', item: n })}
      />

      <FolderActionsSheet
        open={Boolean(actionFolder)}
        folder={actionFolder}
        onClose={() => setActionFolder(null)}
        onRename={(f) => setRenameTarget({ kind: 'folder', item: f })}
        onDelete={(f) => setDeleteTarget({ kind: 'folder', item: f })}
      />

      {labelsTargetNote && (
        <NoteLabelPickerSheet
          open={Boolean(labelsTargetNote)}
          onClose={() => setLabelsTargetNote(null)}
          noteTitle={labelsTargetNote.title}
          availableLabels={store.availableLabels}
          selectedLabels={
            store.allVaultNotes.find((n) => n.id === labelsTargetNote.id)?.labels ?? labelsTargetNote.labels
          }
          onToggleLabel={(label) => {
            const current =
              store.allVaultNotes.find((n) => n.id === labelsTargetNote.id)?.labels ?? labelsTargetNote.labels;
            const exists = current.some((l) => l.toLowerCase() === label.toLowerCase());
            const next = exists
              ? current.filter((l) => l.toLowerCase() !== label.toLowerCase())
              : [...current, label];
            void store.updateNoteLabels(labelsTargetNote, next);
          }}
          onAddNewLabel={(raw) => {
            const added = store.addCustomLabel(raw);
            if (added) {
              const current =
                store.allVaultNotes.find((n) => n.id === labelsTargetNote.id)?.labels ?? labelsTargetNote.labels;
              if (!current.some((l) => l.toLowerCase() === added.toLowerCase())) {
                void store.updateNoteLabels(labelsTargetNote, [...current, added]);
              }
            }
          }}
        />
      )}

      {moveTargetNote && (
        <MoveNoteDialog
          open={Boolean(moveTargetNote)}
          onClose={() => setMoveTargetNote(null)}
          noteTitle={moveTargetNote.title}
          currentFolderId={moveTargetNote.parentFolderId}
          targets={store.moveTargets}
          onMove={(targetId) => void store.moveNoteAction(moveTargetNote, targetId)}
        />
      )}

      <RenameDialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={renameTarget?.kind === 'folder' ? 'Rename Folder' : 'Rename Note'}
        initialValue={
          renameTarget
            ? renameTarget.kind === 'folder'
              ? renameTarget.item.name
              : renameTarget.item.title
            : ''
        }
        onConfirm={(nextName) => {
          if (!renameTarget) return;
          if (renameTarget.kind === 'folder') void store.renameFolderAction(renameTarget.item, nextName);
          else void store.renameNoteAction(renameTarget.item, nextName);
        }}
      />

      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.kind === 'folder' ? 'Delete Folder?' : 'Delete Note?'}
        message={
          deleteTarget?.kind === 'folder'
            ? `Delete "${deleteTarget.item.name}" and all notes inside it? This cannot be undone.`
            : deleteTarget
            ? `Delete "${deleteTarget.item.title}" permanently? This cannot be undone.`
            : ''
        }
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'folder') void store.deleteFolderAction(deleteTarget.item);
          else void store.deleteNoteAction(deleteTarget.item);
        }}
      />

      {/* Offline Status Pill */}
      <OfflineIndicator />

      {/* Snackbar Toast */}
      {store.snackbarMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 min-[840px]:bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[var(--folio-ink)] text-[var(--folio-paper)] text-xs font-medium shadow-lg animate-folio-in whitespace-nowrap"
        >
          {store.snackbarMessage}
        </div>
      )}
    </div>
  );
}
